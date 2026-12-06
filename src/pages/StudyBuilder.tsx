import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BranchRule } from "@/lib/branching";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { generateSlug } from "@/lib/slug";
import { BLOCK_KINDS, BLOCK_META, defaultSettings, type BlockKind, type StudyBlock } from "@/lib/blocks";
import type { CardSortConfig, FirstClickConfig, SurveyConfig, TreeTestConfig } from "@/lib/types";
import QuestionBlockEditor from "./builders/QuestionBlockEditor";
import CardSortBuilder from "./builders/CardSortBuilder";
import TreeTestBuilder from "./builders/TreeTestBuilder";
import FirstClickBuilder from "./builders/FirstClickBuilder";
import StudyResultsView from "@/components/StudyResultsView";
import BlockRunner from "@/components/study/BlockRunner";
import { BlockSaveProvider } from "@/components/study/BlockSaveContext";
import { PageContainer } from "@/components/study/primitives";
import { ParticipantShell } from "@/components/study/ParticipantShell";
import { StudyPageHeader } from "@/components/study/StudyPageHeader";
import { useStudyToolbar } from "@/components/StudyToolbarContext";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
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
  const [pendingResponse, setPendingResponse] = useState(false);
  const registry = useRef(new Map<string, () => Promise<boolean>>()).current;
  const { exportCsv, setMeta } = useStudyToolbar();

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

  useEffect(() => {
    if (!study) return;
    setMeta({ title: title.trim() || "Untitled", status: "live", shareUrl });
    return () => setMeta(null);
  }, [study, title, shareUrl, setMeta]);

  const renumber = async (list: StudyBlock[]) => {
    await Promise.all(
      list.map((b, i) => (b.position === i ? null : supabase.from("study_blocks").update({ position: i }).eq("id", b.id))),
    );
    await loadBlocks();
  };

  const addBlock = async (kind: BlockKind, at: number) => {
    if (!study || busy) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("study_blocks")
      .insert({ study_id: study.id, kind, position: at, settings: defaultSettings(kind) as never })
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
              id: nodeIds.get(n.id)!, study_id: study.id, block_id: copy.id,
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
        <div aria-hidden className="sticky top-16 z-30 w-full border-b border-border bg-card">
          <div className="container h-16 max-w-5xl" />
        </div>
        <PageContainer width="wide">
          <p className="py-24 text-center text-base text-muted-foreground">Loading…</p>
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
        onExport={exportCsv ?? undefined}
        onDelete={() => setConfirmDelete(true)}
      />
      <PageContainer width="wide" space="md">
        <div className="mx-auto w-full max-w-5xl">
          <div className={activeTab === "build" ? "" : "hidden"}>
            <BlockSaveProvider registry={registry} onDirty={markDirty}>
              <p aria-live="polite" className="mb-2 flex h-5 items-center justify-end gap-2 font-mono text-xs text-muted-foreground">
                {saveStatus === "error" ? (
                  <>
                    Couldn't save
                    <button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={() => void flush()}>
                      Retry
                    </button>
                  </>
                ) : saveStatus === "saved" ? (
                  "Saved"
                ) : (
                  "Saving…"
                )}
              </p>
              <div className="space-y-2">
                <input
                  aria-label="Title"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    markDirty();
                  }}
                  placeholder="Untitled"
                  className="w-full bg-transparent font-serif text-4xl font-semibold leading-tight tracking-tight outline-none placeholder:text-muted-foreground"
                />
                <textarea
                  aria-label="Description"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    markDirty();
                  }}
                  placeholder="Add a description for participants"
                  rows={Math.max(1, description.split("\n").length)}
                  className="w-full resize-none bg-transparent text-base leading-relaxed text-muted-foreground outline-none placeholder:text-muted-foreground/60"
                />
              </div>

              <div className="mt-6">
                {blocks.map((b, i) => (
                  <div key={b.id}>
                    <article className="rounded-lg border border-border p-6">
                      <div className="mb-4 flex items-center gap-1">
                        <p className="mr-auto font-mono text-xs text-muted-foreground">
                          {i + 1} · {BLOCK_META[b.kind].label}
                        </p>
                        <IconAction label="Move up" disabled={busy || i === 0} onClick={() => moveBlock(i, -1)}><ArrowUp /></IconAction>
                        <IconAction label="Move down" disabled={busy || i === blocks.length - 1} onClick={() => moveBlock(i, 1)}><ArrowDown /></IconAction>
                        <IconAction label="Duplicate" disabled={busy} onClick={() => duplicateBlock(i)}><Copy /></IconAction>
                        <IconAction label="Delete block" disabled={busy} onClick={() => setBlockToDelete(b)}><Trash2 /></IconAction>
                      </div>
                      <BlockEditor
                        block={b}
                        laterBlocks={blocks.slice(i + 1).map((later, j) => ({ id: later.id, label: blockLabel(later, i + j + 1) }))}
                      />
                    </article>
                    {i < blocks.length - 1 && <InsertBlock onAdd={(k) => addBlock(k, i + 1)} disabled={busy} />}
                  </div>
                ))}
                <AddBlock onAdd={(k) => addBlock(k, blocks.length)} disabled={busy} spaced={blocks.length > 0} />
              </div>
            </BlockSaveProvider>
          </div>

          {activeTab === "preview" && (
            <ParticipantShell title={shownTitle} description={description.trim() || undefined}>
              <InlinePreview
                study={{ id: study.id, title: shownTitle, description: description.trim() || null }}
                blocks={blocks}
                onSubmitted={() => {
                  toast.success("Thank you");
                  setPendingResponse(true);
                  setTab("results");
                }}
              />
            </ParticipantShell>
          )}

          <div className={activeTab === "results" ? "" : "hidden"}>
            <ParticipantShell title={shownTitle} description={description.trim() || undefined}>
              <StudyResultsView
                studyId={study.id}
                pendingResponse={pendingResponse}
                onResponsesLoaded={() => setPendingResponse(false)}
              />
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

function IconAction({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          disabled={disabled}
          onClick={onClick}
          className="h-8 w-8 text-muted-foreground hover:text-foreground [&_svg]:h-4 [&_svg]:w-4"
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

/** The main "Add a block" button, aligned with the study content. */
function AddBlock({ onAdd, disabled, spaced }: { onAdd: (kind: BlockKind) => void; disabled?: boolean; spaced?: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" disabled={disabled} className={spaced ? "mt-6" : ""}>
          <Plus className="h-4 w-4" strokeWidth={1.5} />
          Add a block
        </Button>
      </DropdownMenuTrigger>
      <BlockKindMenu onAdd={onAdd} />
    </DropdownMenu>
  );
}

/** A quiet "+" between two blocks, for inserting in the middle. */
function InsertBlock({ onAdd, disabled }: { onAdd: (kind: BlockKind) => void; disabled?: boolean }) {
  return (
    <div className="group flex items-center gap-2 py-2">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" disabled={disabled} aria-label="Insert block here" className="h-8 w-8 text-muted-foreground">
            <Plus className="h-4 w-4" strokeWidth={1.5} />
          </Button>
        </DropdownMenuTrigger>
        <BlockKindMenu onAdd={onAdd} />
      </DropdownMenu>
      <div className="h-px flex-1 bg-border opacity-0 transition-opacity group-hover:opacity-100" />
    </div>
  );
}

function BlockKindMenu({ onAdd }: { onAdd: (kind: BlockKind) => void }) {
  return (
    <DropdownMenuContent align="start">
      {BLOCK_KINDS.map((k) => (
        <DropdownMenuItem key={k} onSelect={() => onAdd(k)}>
          {BLOCK_META[k].label}
        </DropdownMenuItem>
      ))}
    </DropdownMenuContent>
  );
}

function InlinePreview({
  study,
  blocks,
  onSubmitted,
}: {
  study: { id: string; title: string; description: string | null };
  blocks: StudyBlock[];
  onSubmitted: () => void;
}) {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const ua = navigator.userAgent;
      const isMobile = /Mobi|Android|iPhone/.test(ua);
      const { data, error } = await supabase
        .from("sessions")
        .insert({ study_id: study.id, metadata: { device: isMobile ? "mobile" : "desktop", ua, source: "builder_preview" } })
        .select("id")
        .single();
      if (cancelled) return;
      if (error || !data) {
        toast.error(error?.message ?? "Could not start preview session");
        return;
      }
      setSessionId(data.id);
      setStartedAt(Date.now());
    })();
    return () => {
      cancelled = true;
    };
  }, [study.id]);

  if (!sessionId) return <p className="py-16 text-center text-base text-muted-foreground">Loading preview…</p>;
  return (
    <BlockRunner study={study} blocks={blocks} sessionId={sessionId} startedAt={startedAt} preview onDone={onSubmitted} />
  );
}
