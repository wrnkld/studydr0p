import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
const BLOCK_SELECT = "id, study_id, position, kind, settings";

export default function StudyBuilder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [study, setStudy] = useState<StudyRow | null>(null);
  const [blocks, setBlocks] = useState<StudyBlock[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [blockToDelete, setBlockToDelete] = useState<StudyBlock | null>(null);
  const [pendingResponse, setPendingResponse] = useState(false);
  const registry = useRef(new Map<string, () => Promise<boolean>>()).current;
  const { exportCsv, setMeta } = useStudyToolbar();

  const tabParam = searchParams.get("tab");
  const activeTab: TabKey = tabParam === "preview" || tabParam === "results" ? tabParam : "build";
  const setTab = (next: TabKey) => {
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

  /** Saves title, description and every block; gives the study a link the first time. */
  const saveAll = async (): Promise<boolean> => {
    if (!study) return false;
    setSaving(true);
    try {
      const slug = study.slug ?? generateSlug();
      const { error } = await supabase
        .from("studies")
        .update({ title: title.trim() || "Untitled", description: description.trim() || null, slug, status: "live" })
        .eq("id", study.id);
      if (error) {
        toast.error(error.message);
        return false;
      }
      setStudy({ ...study, slug });
      for (const b of blocks) {
        const save = registry.get(b.id);
        if (save && !(await save())) return false;
      }
      await loadBlocks();
      return true;
    } finally {
      setSaving(false);
    }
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
    const save = registry.get(source.id);
    if (save && !(await save())) return;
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
            <BlockSaveProvider registry={registry}>
              <div className="space-y-2">
                <input
                  aria-label="Title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Untitled"
                  className="w-full bg-transparent font-serif text-4xl font-semibold leading-tight tracking-tight outline-none placeholder:text-muted-foreground"
                />
                <textarea
                  aria-label="Description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add a description for participants"
                  rows={Math.max(1, description.split("\n").length)}
                  className="w-full resize-none bg-transparent text-base leading-relaxed text-muted-foreground outline-none placeholder:text-muted-foreground/60"
                />
              </div>

              <div className="mt-6">
                <AddBlock onAdd={(k) => addBlock(k, 0)} disabled={busy} label={blocks.length === 0 ? "Add a block" : undefined} />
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
                      <BlockEditor block={b} />
                    </article>
                    <AddBlock onAdd={(k) => addBlock(k, i + 1)} disabled={busy} />
                  </div>
                ))}
              </div>

              <Button
                className="mt-4"
                disabled={saving || busy}
                onClick={async () => {
                  if (await saveAll()) {
                    toast.success("Study saved");
                    setTab("preview");
                  }
                }}
              >
                {saving ? "Saving…" : "Save"}
              </Button>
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

function BlockEditor({ block }: { block: StudyBlock }) {
  const s = block.settings;
  if (block.kind === "question")
    return <QuestionBlockEditor blockId={block.id} initial={{ config: s as SurveyConfig }} />;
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

/** The "+" between blocks. */
function AddBlock({ onAdd, disabled, label }: { onAdd: (kind: BlockKind) => void; disabled?: boolean; label?: string }) {
  return (
    <div className="group flex items-center gap-2 py-2">
      <div className="h-px flex-1 bg-border opacity-0 transition-opacity group-hover:opacity-100" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm" disabled={disabled} aria-label="Add block" className="text-muted-foreground">
            <Plus className="h-4 w-4" strokeWidth={1.5} />
            {label}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center">
          {BLOCK_KINDS.map((k) => (
            <DropdownMenuItem key={k} onSelect={() => onAdd(k)}>
              {BLOCK_META[k].label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <div className="h-px flex-1 bg-border opacity-0 transition-opacity group-hover:opacity-100" />
    </div>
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
