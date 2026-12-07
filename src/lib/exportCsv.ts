import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { BLOCK_META, responsesForBlock, type StudyBlock } from "@/lib/blocks";
import { skippedCounts } from "@/lib/branching";
import type { CardSortResponseData, FirstClickConfig, SurveyConfig, SurveyQuestion } from "@/lib/types";

export interface CsvResponse { id: string; session_id: string; block_id: string | null; data: Record<string, unknown>; created_at: string }
export interface CsvCard { id: string; label: string; block_id: string | null }

function csvEscape(v: string) {
  if (v == null) return "";
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

/** One row per answer, plus a "(skipped)" row for each block branching sent a participant past. */
export function buildStudyCsv(blocks: StudyBlock[], responses: CsvResponse[], cards: CsvCard[]): string {
  const headers = ["session_id", "submitted_at", "block", "block_type", "item", "answer", "correct", "duration_ms", "detail"];
  const rows: string[][] = [];
  const sessions = [...new Set(responses.map((r) => r.session_id))];
  blocks.forEach((b, bi) => {
    const label = `${bi + 1}`;
    const kind = BLOCK_META[b.kind].label;
    const blockResponses = responsesForBlock(blocks, responses, b);
    // Participants branching sent past this block get one "(skipped)" row.
    sessions.forEach((sid) => {
      const own = responses.filter((r) => r.session_id === sid);
      if (skippedCounts(blocks, own)[b.id]) rows.push([sid, "", label, kind, "", "(skipped)", "", "", ""]);
    });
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
      const blockCards = cards.filter((c) => c.block_id === b.id || (!c.block_id && blocks.find((x) => x.kind === b.kind)?.id === b.id));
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
  return [headers, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
}

/** Loads a study's saved blocks and responses and downloads them as a CSV file. */
export async function exportStudyCsv(studyId: string): Promise<void> {
  const [study, blocks, responses, cards] = await Promise.all([
    supabase.from("studies").select("title").eq("id", studyId).single(),
    supabase.from("study_blocks").select("id, study_id, position, kind, settings, rules").eq("study_id", studyId).order("position"),
    supabase.from("responses").select("id, session_id, block_id, data, created_at").eq("study_id", studyId),
    supabase.from("cards").select("id, label, block_id").eq("study_id", studyId).order("position"),
  ]);
  if (study.error || blocks.error || responses.error || cards.error) { toast.error("Couldn't export the CSV. Try again."); return; }
  const csv = buildStudyCsv((blocks.data ?? []) as StudyBlock[], (responses.data ?? []) as CsvResponse[], cards.data ?? []);
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(study.data.title || "untitled").replace(/\W+/g, "-").toLowerCase()}-results.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
