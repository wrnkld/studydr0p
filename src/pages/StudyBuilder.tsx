import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BranchRule } from "@/lib/branching";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Copy, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { generateSlug } from "@/lib/slug";
import { BLOCK_META, defaultSettings, type StudyBlock } from "@/lib/blocks";
import type { CardSortConfig, FirstClickConfig, SurveyConfig, TreeTestConfig } from "@/lib/types";
import QuestionBlockEditor from "./builders/QuestionBlockEditor";
import CardSortBuilder from "./builders/CardSortBuilder";
import TreeTestBuilder from "./builders/TreeTestBuilder";
import FirstClickBuilder from "./builders/FirstClickBuilder";
import StudyResultsView from "@/components/StudyResultsView";
import BlockRunner from "@/components/study/BlockRunner";
import { BlockSaveProvider } from "@/components/study/BlockSaveContext";
import { BuildOutline } from "@/components/study/BuildOutline";
import { PageContainer } from "@/components/study/primitives";
import { firstUnfinishedBlockId, loadBlockContent, studyIssues, type BlockContent } from "@/lib/studyReadiness";
import { ParticipantShell } from "@/components/study/ParticipantShell";
import { StudyPageHeader } from "@/components/study/StudyPageHeader";
import { useStudyToolbar } from "@/components/StudyToolbarContext";
import { Button } from "@/components/ui/button";
import { DocumentText } from "@/components/study/DocumentText";
import { IconButton } from "@/components/ui/icon-button";
import { BlockPicker, type BlockSelection } from "@/components/study/BlockPicker";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface StudyRow {
  id: string;
  title: string;
  description: string | null;
  slug: string | null;
}

type TabKey = "build" | "preview" | "results";
const BLOCK_SELECT = "id, study_id, position, kind, settings, rules";

export default function StudyBuilder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [study, setStudy] = useState<StudyRow | null>(null);
  const [blocks, setBlocks] = useState<StudyBlock[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [saveStatus, setSaveStatus] = useState<"saved" | "pending" | "saving" | "error">("saved");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [blockToDelete, setBlockToDelete] = useState<StudyBlock | null>(null);
  const registry = useRef(new Map<string, () => Promise<boolean>>()).current;
  const buildContainer = useRef<HTMLDivElement>(null);
  const unfinishedBlock = useRef<string>();
  const [editingTarget, setEditingTarget] = useState<string>();
  const [highlightedBlock, setHighlightedBlock] = useState<string>();
  useEffect(() => {
    if (!editingTarget) return;
    const frame = requestAnimationFrame(() => {
      const section = document.getElementById(`block-${editingTarget}`);
      if (!section) { setEditingTarget(undefined); return; }
      const toolbar = buildContainer.current?.closest("main")?.previousElementSibling;
      const outline = buildContainer.current?.querySelector<HTMLElement>('nav[aria-label="Study block outline"]');
      const clearance = (toolbar?.getBoundingClientRect().bottom ?? 120) + 16 +
        (window.innerWidth < 768 ? (outline?.offsetHeight ?? 0) + 16 : 0);
      section.focus({ preventScroll: true });
      window.scrollTo({ top: window.scrollY + section.getBoundingClientRect().top - clearance,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      setHighlightedBlock(editingTarget);
    });
    const timer = window.setTimeout(() => { setHighlightedBlock(undefined); setEditingTarget(undefined); }, 2000);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer); };
  }, [editingTarget]);
  const { exportCsv } = useStudyToolbar();

  // ---- Autosave: edits mark the study or a block dirty; a short pause saves them. ----
  const dirtyStudy = useRef(false);
  const dirtyBlocks = useRef(new Set<string>());
  const running = useRef<Promise<void> | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef({ id, title, description });
  latest.current = { id, title, description };

  const flush = useCallback(async (): Promise<void> => {
    window.clearTimeout(timer.current);
    if (running.current) await running.current;
    if (!dirtyStudy.current && dirtyBlocks.current.size === 0) return;
    const saveStudy = dirtyStudy.current;
    const blockIds = [...dirtyBlocks.current];
    dirtyStudy.current = false;
    dirtyBlocks.current.clear();
    setSaveStatus("saving");
    const run = (async () => {
      let ok = true;
      const { id: studyId, title: t, description: d } = latest.current;
      if (saveStudy && studyId) {
        const { error } = await supabase
          .from("studies")
          .update({ title: t.trim() || "Untitled", description: d.trim() || null })
          .eq("id", studyId);
        if (error) {
          ok = false;
          dirtyStudy.current = true;
        }
      }
      for (const blockId of blockIds) {
        const save = registry.get(blockId);
        if (save && !(await save())) {
          ok = false;
          dirtyBlocks.current.add(blockId);
        }
      }
      const stillDirty = dirtyStudy.current || dirtyBlocks.current.size > 0;
      setSaveStatus(!ok ? "error" : stillDirty ? "pending" : "saved");
    })();
    running.current = run;
    await run;
    running.current = null;
  }, [registry]);

  const markDirty = useCallback(
    (blockId?: string) => {
      if (blockId) dirtyBlocks.current.add(blockId);
      else dirtyStudy.current = true;
      setSaveStatus("pending");
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void flush(), 800);
    },
    [flush],
  );

  // Save whatever is left when leaving the page; warn if the tab closes mid-save.
  useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirtyStudy.current || dirtyBlocks.current.size > 0 || running.current) {
        void flush();
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", onUnload);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      void flush();
    };
  }, [flush]);

  const tabParam = searchParams.get("tab");
  const activeTab: TabKey = tabParam === "preview" || tabParam === "results" ? tabParam : "build";
  const setTab = async (next: TabKey) => {
    if (next !== "build") {
      await flush();
      await loadBlocks();
    }
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      if (next === "build") params.delete("tab");
      else params.set("tab", next);
      return params;
    }, { replace: true });
  };

  const loadBlocks = useCallback(async () => {
    if (!id) return [];
    const { data } = await supabase.from("study_blocks").select(BLOCK_SELECT).eq("study_id", id).order("position");
    const list = (data ?? []) as StudyBlock[];
    setBlocks(list);
    return list;
  }, [id]);

  useEffect(() => {
    if (!id || authLoading) return;
    if (!user) {
      navigate("/");
      return;
    }
    (async () => {
      const { data, error } = await supabase
        .from("studies")
        .select("id, title, description, slug")
        .eq("id", id)
        .eq("researcher_id", user.id)
        .single();
      if (error || !data) {
        toast.error("Study not found");
        navigate("/");
        return;
      }
      if (!data.slug) {
        // Every study is shareable from the start: give it its one link now.
        const slug = generateSlug();
        const { error: slugError } = await supabase.from("studies").update({ slug }).eq("id", data.id);
        if (!slugError) data.slug = slug;
      }
      setStudy(data);
      setTitle(data.title);
      setDescription(data.description ?? "");
      await loadBlocks();
    })();
  }, [id, navigate, user, authLoading, loadBlocks]);

  const shareUrl = useMemo(() => (study?.slug ? `${window.location.origin}/s/${study.slug}` : null), [study?.slug]);

  const renumber = async (list: StudyBlock[]) => {
    await Promise.all(
      list.map((b, i) => (b.position === i ? null : supabase.from("study_blocks").update({ position: i }).eq("id", b.id))),
    );
    await loadBlocks();
  };

  const addBlock = async (selection: BlockSelection, at: number) => {
    const { kind, questionType, sortType } = selection;
    const settings = defaultSettings(kind);
    if (kind === "question" && questionType) {
      const config = settings as SurveyConfig;
      config.questions[0].type = questionType;
      config.questions[0].options = questionType === "single_choice" || questionType === "multiple_choice" ? ["Option 1", "Option 2"] : undefined;
    }
    if (kind === "card_sort" && sortType) (settings as CardSortConfig).sort_type = sortType;
    if (!study || busy) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("study_blocks")
      .insert({ study_id: study.id, kind, position: at, settings: settings as never })
      .select(BLOCK_SELECT)
      .single();
    if (error || !data) toast.error(error?.message ?? "Couldn't add block");
    else {
      const list = [...blocks];
      list.splice(at, 0, data as StudyBlock);
      await renumber(list);
    }
    setBusy(false);
  };

  const moveBlock = async (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (busy || target < 0 || target >= blocks.length) return;
    setBusy(true);
    const list = [...blocks];
    [list[index], list[target]] = [list[target], list[index]];
    setBlocks(list);
    await renumber(list);
    setBusy(false);
  };

  const duplicateBlock = async (index: number) => {
    const source = blocks[index];
    if (!study || busy) return;
    await flush();
    setBusy(true);
    try {
      const { data: fresh } = await supabase.from("study_blocks").select(BLOCK_SELECT).eq("id", source.id).single();
      let settings = (fresh?.settings ?? source.settings) as Record<string, unknown>;
      if (source.kind === "question") {
        const cfg = settings as unknown as SurveyConfig;
        settings = { ...cfg, questions: cfg.questions.map((q) => ({ ...q, id: crypto.randomUUID() })) } as never;
      }
      const nodeIds = new Map<string, string>();
      if (source.kind === "tree_test") {
        const { data: nodes } = await supabase
          .from("tree_nodes").select("id, parent_id, label, position").eq("block_id", source.id);
        (nodes ?? []).forEach((n) => nodeIds.set(n.id, crypto.randomUUID()));
        const cfg = settings as unknown as TreeTestConfig;
        settings = {
          ...cfg,
          tasks: (cfg.tasks ?? []).map((t) => ({ ...t, id: crypto.randomUUID(), correct_node_id: nodeIds.get(t.correct_node_id) ?? "" })),
        } as never;
        const { data: copy, error } = await supabase
          .from("study_blocks")
          .insert({ study_id: study.id, kind: source.kind, position: index + 1, settings: settings as never })
          .select(BLOCK_SELECT).single();
        if (error || !copy) throw error;
        if (nodes?.length) {
          const { error: e } = await supabase.from("tree_nodes").insert(
            nodes.map((n) => ({
              id: nodeIds.get(n.id) ?? crypto.randomUUID(), study_id: study.id, block_id: copy.id,
              parent_id: n.parent_id ? nodeIds.get(n.parent_id) ?? null : null, label: n.label, position: n.position,
            })),
          );
          if (e) throw e;
        }
        const list = [...blocks];
        list.splice(index + 1, 0, copy as StudyBlock);
        await renumber(list);
        return;
      }
      const { data: copy, error } = await supabase
        .from("study_blocks")
        .insert({ study_id: study.id, kind: source.kind, position: index + 1, settings: settings as never })
        .select(BLOCK_SELECT).single();
      if (error || !copy) throw error;
      if (source.kind === "card_sort") {
        const [cards, cats] = await Promise.all([
          supabase.from("cards").select("label, description, position").eq("block_id", source.id),
          supabase.from("categories").select("label, position").eq("block_id", source.id),
        ]);
        if (cards.data?.length)
          await supabase.from("cards").insert(cards.data.map((c) => ({ ...c, study_id: study.id, block_id: copy.id })));
        if (cats.data?.length)
          await supabase.from("categories").insert(cats.data.map((c) => ({ ...c, study_id: study.id, block_id: copy.id })));
      }
      const list = [...blocks];
      list.splice(index + 1, 0, copy as StudyBlock);
      await renumber(list);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't duplicate block");
    } finally {
      setBusy(false);
    }
  };

  const deleteBlock = async (block: StudyBlock) => {
    setBusy(true);
    dirtyBlocks.current.delete(block.id);
    const { error } = await supabase.from("study_blocks").delete().eq("id", block.id);
    if (error) toast.error(error.message);
    else await renumber(blocks.filter((b) => b.id !== block.id));
    setBusy(false);
    setBlockToDelete(null);
  };

  const handleDeleteStudy = async () => {
    if (!id) return;
    setDeleting(true);
    const { error } = await supabase.from("studies").delete().eq("id", id).eq("researcher_id", user?.id ?? "");
    setDeleting(false);
    setConfirmDelete(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Study deleted");
    navigate("/studies", { replace: true });
  };

  if (!study) {
    return (
      <>
        <div aria-hidden className="sticky top-16 z-30 h-14 w-full border-b border-border bg-card" />
        <PageContainer>
          <p className="py-24 text-center text-body text-muted-foreground">Loading…</p>
        </PageContainer>
      </>
    );
  }

  const shownTitle = title.trim() || "Untitled";

  return (
    <>
      <StudyPageHeader
        backTo="/studies"
        tabs={[
          { value: "build", label: "Build" },
          { value: "preview", label: "Preview" },
          { value: "results", label: "Responses" },
        ]}
        activeTab={activeTab}
        onTabChange={(v) => setTab(v as TabKey)}
        shareUrl={shareUrl}
        blockCount={blocks.length}
        onBeforeShare={async () => {
          await flush();
          if (dirtyStudy.current || dirtyBlocks.current.size > 0) throw new Error("Unsaved changes");
          const saved = await loadBlocks();
          const content = await loadBlockContent(saved);
          unfinishedBlock.current = firstUnfinishedBlockId(saved, content);
          return studyIssues(saved, content);
        }}
        onBackToEditing={() => { setTab("build"); setEditingTarget(unfinishedBlock.current); }}
        actions={<span aria-live="polite" className="flex items-center gap-actions text-body text-muted-foreground">
          {saveStatus === "error"
            ? <>Couldn't save<Button variant="ghost" onClick={() => void flush()}>Retry</Button></>
            : saveStatus === "saved" ? "Saved" : "Saving…"}
        </span>}
        onExport={exportCsv ?? undefined}
        onDelete={() => setConfirmDelete(true)}
      />
      <PageContainer space="md" className="pt-6 sm:pt-8">
        <div className="w-full">
          <div ref={buildContainer} className={`study-builder-fields ${activeTab === "build" ? "grid items-start gap-6 md:grid-cols-[180px_minmax(0,1fr)] md:gap-8" : "hidden"}`}>
            <BuildOutline blocks={blocks} container={buildContainer} visible={activeTab === "build"} />
            <div className={blocks.length ? "min-w-0" : "min-w-0 md:col-span-2"}>
            <BlockSaveProvider registry={registry} onDirty={markDirty}>
              <div className="space-y-2 pb-6">
                <DocumentText title label="Title" value={title} placeholder="Untitled"
                  onChange={(value) => { setTitle(value); markDirty(); }} />
                <DocumentText label="Description" value={description} placeholder="Add a description for participants"
                  className="text-body font-normal" onChange={(value) => { setDescription(value); markDirty(); }} />
              </div>

              <div>
                {blocks.length > 0 && <InsertBlock onAdd={(k) => addBlock(k, 0)} disabled={busy} />}
                {blocks.map((b, i) => (
                  <div key={b.id}>
                    <article id={`block-${b.id}`} data-block-id={b.id} tabIndex={-1} className={`study-document-section border border-primary-foreground bg-background px-4 pb-6 pt-3 shadow-large ${highlightedBlock === b.id ? "outline outline-2 outline-offset-4 outline-primary" : "outline-none"}`} aria-label={`Block ${i + 1}`}>
                      <div className="mb-3 flex items-center gap-1">
                        <p className="mr-auto text-small font-medium tabular-nums text-muted-foreground">
                          {i + 1} · {BLOCK_META[b.kind].label}
                        </p>
                        <IconButton label="Move up" disabled={busy || i === 0} onClick={() => moveBlock(i, -1)}><ArrowUp /></IconButton>
                        <IconButton label="Move down" disabled={busy || i === blocks.length - 1} onClick={() => moveBlock(i, 1)}><ArrowDown /></IconButton>
                        <IconButton label="Duplicate" disabled={busy} onClick={() => duplicateBlock(i)}><Copy /></IconButton>
                        <IconButton label={`Delete block ${i + 1}`} onClick={() => setBlockToDelete(b)}><Trash2 className="h-4 w-4" /></IconButton>
                      </div>
                      <BlockEditor
                        block={b}
                        laterBlocks={blocks.slice(i + 1).map((later, j) => ({ id: later.id, label: blockLabel(later, i + j + 1) }))}
                      />
                    </article>
                    {i < blocks.length - 1 && <InsertBlock onAdd={(k) => addBlock(k, i + 1)} disabled={busy} />}
                  </div>
                ))}
                <div className="border-t border-border pt-4"><BlockPicker onAdd={(k) => addBlock(k, blocks.length)} disabled={busy} /></div>
              </div>
            </BlockSaveProvider>
            </div>
          </div>

          {activeTab === "preview" && (
            <ParticipantShell title={shownTitle} description={description.trim() || undefined}>
              <InlinePreview
                study={{ id: study.id, title: shownTitle, description: description.trim() || null }}
                blocks={blocks}
              />
            </ParticipantShell>
          )}

          <div className={activeTab === "results" ? "" : "hidden"}>
            <ParticipantShell title={shownTitle} description={description.trim() || undefined}>
              <StudyResultsView studyId={study.id} />
            </ParticipantShell>
          </div>
        </div>

        <AlertDialog open={!!blockToDelete} onOpenChange={(o) => !o && setBlockToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this block?</AlertDialogTitle>
              <AlertDialogDescription>
                This removes the block and any responses to it. This can't be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="justify-start sm:justify-start">
              <AlertDialogAction
                onClick={() => blockToDelete && deleteBlock(blockToDelete)}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this study?</AlertDialogTitle>
              <AlertDialogDescription>
                This permanently removes the study and all of its responses. This action can't be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="justify-start sm:justify-start">
              <AlertDialogAction
                onClick={handleDeleteStudy}
                disabled={deleting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleting ? "Deleting…" : "Delete"}
              </AlertDialogAction>
              <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </PageContainer>
    </>
  );
}

function blockLabel(block: StudyBlock, index: number) {
  const question = block.kind === "question" ? (block.settings as SurveyConfig)?.questions?.[0]?.label?.trim() : "";
  return `${index + 1} · ${question || BLOCK_META[block.kind].label}`;
}

function BlockEditor({ block, laterBlocks }: { block: StudyBlock; laterBlocks: { id: string; label: string }[] }) {
  const s = block.settings;
  if (block.kind === "question")
    return (
      <QuestionBlockEditor
        blockId={block.id}
        laterBlocks={laterBlocks}
        initial={{ config: s as SurveyConfig, rules: Array.isArray(block.rules) ? (block.rules as BranchRule[]) : [] }}
      />
    );
  if (block.kind === "card_sort")
    return <CardSortBuilder studyId={block.study_id} blockId={block.id} initial={{ config: (s as CardSortConfig) ?? { sort_type: "open" } }} />;
  if (block.kind === "tree_test")
    return <TreeTestBuilder studyId={block.study_id} blockId={block.id} initial={{ config: (s as TreeTestConfig) ?? { tasks: [] } }} />;
  return (
    <FirstClickBuilder
      studyId={block.study_id}
      blockId={block.id}
      initial={{ config: (s as FirstClickConfig) ?? { task: "", image_url: "", correct_zone: null } }}
    />
  );
}

/** Every boundary, including before the first block, uses the same picker; it stays quiet until hovered or focused. */
function InsertBlock({ onAdd, disabled }: { onAdd: (selection: BlockSelection) => void; disabled?: boolean }) {
  return <div className="group/insert flex h-8 items-center">
    <BlockPicker insert onAdd={onAdd} disabled={disabled} />
  </div>;
}

/**
 * Preview runs the participant flow on the saved blocks entirely in memory:
 * the same BlockRunner and branching as the public link, but nothing is recorded.
 */
function InlinePreview({ study, blocks }: { study: { id: string; title: string; description: string | null }; blocks: StudyBlock[] }) {
  const [content, setContent] = useState<BlockContent | null>(null);
  const [run, setRun] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setContent(null);
    loadBlockContent(blocks)
      .then((c) => { if (!cancelled) setContent(c); })
      .catch(() => toast.error("Couldn't load the preview"));
    return () => { cancelled = true; };
  }, [blocks]);

  if (!content) return <p className="py-16 text-body text-muted-foreground">Loading preview…</p>;
  if (done) {
    return (
      <div className="space-y-4 py-6">
        <p className="text-body text-foreground">Preview complete. Nothing was recorded.</p>
        <Button variant="outline" onClick={() => { setDone(false); setRun((r) => r + 1); }}>Start again</Button>
      </div>
    );
  }
  return (
    <BlockRunner
      key={run}
      study={study}
      blocks={blocks}
      sessionId="preview"
      startedAt={Date.now()}
      preview
      memory={{ ...content, onResponse: () => undefined }}
      onDone={() => setDone(true)}
    />
  );
}
