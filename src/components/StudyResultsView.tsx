import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  CardRow,
  CardSortConfig,
  CardSortResponseData,
  CategoryRow,
  FirstClickConfig,
  StudyStatus,
  StudyType,
  SurveyConfig,
  SurveyQuestion,
  TreeTestConfig,
} from "@/lib/types";
import FirstClickResults from "@/pages/results/FirstClickResults";
import SurveyResults from "@/pages/results/SurveyResults";
import CardSortResults from "@/pages/results/CardSortResults";
import TreeTestResults from "@/pages/results/TreeTestResults";
import { useStudyToolbar } from "@/components/StudyToolbarContext";
import { Link as LinkIcon, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BLOCK_META, responsesForBlock, type StudyBlock } from "@/lib/blocks";

interface StudyData {
  id: string;
  title: string;
  slug: string | null;
}

interface SessionRow {
  id: string;
  started_at: string;
  completed_at: string | null;
  metadata: { duration_ms?: number } | null;
}

interface ResponseRow {
  id: string;
  session_id: string;
  block_id: string | null;
  data: Record<string, unknown>;
  created_at: string;
}

interface Props {
  studyId: string;
  /** When true, show the export button + stats header. Defaults to true. */
  showHeader?: boolean;
  /** Hint that a response was just submitted — suppress empty state briefly. */
  pendingResponse?: boolean;
  /** Called once responses have loaded after a pending submission. */
  onResponsesLoaded?: () => void;
}

function EmptyCopyLink({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/s/${slug}`);
    setCopied(true);
    toast.success("Link copied");
    setTimeout(() => setCopied(false), 1500);
  }, [slug]);
  return (
    <Button variant="outline" size="sm" className="mt-4 gap-1.5 text-base" onClick={copy}>
      {copied ? <Check className="h-3.5 w-3.5" strokeWidth={1.5} /> : <LinkIcon className="h-3.5 w-3.5" strokeWidth={1.5} />}
      {copied ? "Copied" : "Copy link"}
    </Button>
  );
}

/**
 * Responses for one study: one section per block, each rendered with that
 * method's existing results screen. Used by the Responses tab in the builder.
 */
export default function StudyResultsView({ studyId, pendingResponse, onResponsesLoaded }: Props) {
  const [study, setStudy] = useState<StudyData | null>(null);
  const [blocks, setBlocks] = useState<StudyBlock[]>([]);
  const [responses, setResponses] = useState<ResponseRow[]>([]);
  const [cards, setCards] = useState<(CardRow & { block_id: string | null })[]>([]);
  const [nodes, setNodes] = useState<{ id: string; parent_id: string | null; label: string; position: number; block_id: string | null }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!studyId) return;
    let cancelled = false;
    const load = async () => {
      const [studyRes, blocksRes, respRes, cardsRes, nodesRes] = await Promise.all([
        supabase.from("studies").select("id, title, slug").eq("id", studyId).single(),
        supabase
          .from("study_blocks")
          .select("id, study_id, position, kind, settings")
          .eq("study_id", studyId)
          .order("position"),
        supabase
          .from("responses")
          .select("id, session_id, block_id, data, created_at")
          .eq("study_id", studyId),
        supabase
          .from("cards")
          .select("id, label, description, position, block_id")
          .eq("study_id", studyId)
          .order("position"),
        supabase
          .from("tree_nodes")
          .select("id, parent_id, label, position, block_id")
          .eq("study_id", studyId)
          .order("position"),
      ]);
      if (cancelled) return;
      if (studyRes.error || !studyRes.data) {
        toast.error("Study not found");
        return;
      }
      setStudy(studyRes.data as StudyData);
      setBlocks((blocksRes.data ?? []) as StudyBlock[]);
      setResponses((respRes.data ?? []) as ResponseRow[]);
      setCards((cardsRes.data ?? []) as (CardRow & { block_id: string | null })[]);
      setNodes(nodesRes.data ?? []);
      setLoading(false);
    };

    load();

    const channel = supabase
      .channel(`results-${studyId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "responses", filter: `study_id=eq.${studyId}` },
        () => load(),
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [studyId]);

  useEffect(() => {
    if (pendingResponse && responses.length > 0) {
      onResponsesLoaded?.();
    }
  }, [pendingResponse, responses.length, onResponsesLoaded]);

  // Legacy rows without a block keep the first block of their kind.
  const ownCards = (b: StudyBlock) =>
    cards.filter((c) => c.block_id === b.id || (!c.block_id && blocks.find((x) => x.kind === b.kind)?.id === b.id));
  const ownNodes = (b: StudyBlock) =>
    nodes.filter((n) => n.block_id === b.id || (!n.block_id && blocks.find((x) => x.kind === b.kind)?.id === b.id));

  const exportCsv = () => {
    if (!study) return;
    const headers = ["session_id", "submitted_at", "block", "block_type", "item", "answer", "correct", "duration_ms", "detail"];
    const rows: string[][] = [];
    blocks.forEach((b, bi) => {
      const label = `${bi + 1}`;
      const kind = BLOCK_META[b.kind].label;
      const blockResponses = responsesForBlock(blocks, responses, b);
      if (b.kind === "question") {
        const questions = ((b.settings as SurveyConfig)?.questions ?? []) as SurveyQuestion[];
        blockResponses.forEach((r) => {
          const answers = (r.data as { answers?: Record<string, string | string[]> })?.answers ?? {};
          questions.forEach((q) => {
            const v = answers[q.id];
            if (v === undefined) return;
            rows.push([r.session_id, r.created_at, label, kind, q.label || q.id, Array.isArray(v) ? v.join("; ") : String(v), "", "", ""]);
          });
        });
      } else if (b.kind === "card_sort") {
        const blockCards = ownCards(b);
        blockResponses.forEach((r) => {
          const data = r.data as unknown as CardSortResponseData;
          (data.groups ?? []).forEach((g) =>
            g.card_ids.forEach((cid) => {
              const card = blockCards.find((c) => c.id === cid);
              rows.push([r.session_id, r.created_at, label, kind, card?.label ?? cid, g.category_label, "", "", ""]);
            }),
          );
        });
      } else if (b.kind === "first_click") {
        blockResponses.forEach((r) => {
          const d = r.data as { x_pct?: number; y_pct?: number; time_to_click_ms?: number; in_zone?: boolean | null };
          rows.push([
            r.session_id,
            r.created_at,
            label,
            kind,
            (b.settings as FirstClickConfig)?.task ?? "",
            d.x_pct != null && d.y_pct != null ? `${d.x_pct.toFixed(2)}%, ${d.y_pct.toFixed(2)}%` : "",
            d.in_zone == null ? "" : d.in_zone ? "yes" : "no",
            d.time_to_click_ms != null ? String(d.time_to_click_ms) : "",
            "",
          ]);
        });
      } else if (b.kind === "tree_test") {
        blockResponses.forEach((r) => {
          const d = r.data as {
            tasks?: {
              task_text?: string;
              correct_node_id?: string;
              selected_node_id?: string;
              selected_label?: string;
              path?: { label?: string }[];
              duration_ms?: number;
            }[];
          };
          (d.tasks ?? []).forEach((t) =>
            rows.push([
              r.session_id,
              r.created_at,
              label,
              kind,
              t.task_text ?? "",
              t.selected_label ?? t.selected_node_id ?? "",
              t.selected_node_id && t.correct_node_id ? (t.selected_node_id === t.correct_node_id ? "yes" : "no") : "",
              t.duration_ms != null ? String(t.duration_ms) : "",
              (t.path ?? []).map((p) => p.label ?? "").filter(Boolean).join(" > "),
            ]),
          );
        });
      }
    });
    const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${study.title.replace(/\W+/g, "-").toLowerCase()}-results.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const canExport = !!study && responses.length > 0;

  const { setExportCsv } = useStudyToolbar();
  useEffect(() => {
    if (!canExport) {
      setExportCsv(null);
      return;
    }
    setExportCsv(() => exportCsv);
    return () => setExportCsv(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canExport, study?.id, responses.length, cards.length, blocks.length]);

  if (loading || !study) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-base text-muted-foreground">
          {pendingResponse ? "Loading responses…" : "Loading…"}
        </p>
      </div>
    );
  }

  if (responses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        {pendingResponse ? (
          <p className="text-base text-muted-foreground">Loading responses…</p>
        ) : (
          <>
            <p className="text-base font-medium text-foreground">No responses yet</p>
            <p className="mt-1 text-base text-muted-foreground">
              Share your study link with participants to start collecting data.
            </p>
            {study.slug && <EmptyCopyLink slug={study.slug} />}
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-12 py-6">
      {blocks.map((b, i) => {
        const blockResponses = responsesForBlock(blocks, responses, b);
        return (
          <section key={b.id} className="space-y-4">
            <p className="font-mono text-xs text-muted-foreground">
              {i + 1} · {BLOCK_META[b.kind].label} · {blockResponses.length} responses
            </p>
            {b.kind === "question" && (
              <SurveyResults
                studyId={study.id}
                config={(b.settings as SurveyConfig) ?? { questions: [] }}
                responses={blockResponses}
              />
            )}
            {b.kind === "card_sort" && (
              <CardSortResults studyId={study.id} cards={ownCards(b)} responses={blockResponses} />
            )}
            {b.kind === "first_click" && (
              <FirstClickResults
                config={(b.settings as FirstClickConfig) ?? { task: "", image_url: "" }}
                responses={blockResponses}
              />
            )}
            {b.kind === "tree_test" && (
              <TreeTestResults
                studyId={study.id}
                config={(b.settings as TreeTestConfig) ?? { tasks: [] }}
                responses={blockResponses}
                initialNodes={ownNodes(b)}
              />
            )}
          </section>
        );
      })}
    </div>
  );
}

// (local Stat removed — now imported from @/components/study/primitives)

function csvEscape(v: string) {
  if (v == null) return "";
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}
