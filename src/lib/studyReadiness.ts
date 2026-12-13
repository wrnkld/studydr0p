import { supabase } from "@/integrations/supabase/client";
import type { StudyBlock } from "@/lib/blocks";
import { isChoiceQuestion, type CardRow, type CardSortConfig, type CategoryRow, type FirstClickConfig, type SurveyConfig, type TreeTestConfig } from "@/lib/types";
import type { TreeNodeRow } from "@/pages/participant/TreeTestParticipant";

/** Child rows of every block, keyed by block id. Preview runs on these in memory. */
export interface BlockContent {
  cards: Record<string, CardRow[]>;
  categories: Record<string, CategoryRow[]>;
  nodes: Record<string, TreeNodeRow[]>;
}

export async function loadBlockContent(blocks: StudyBlock[]): Promise<BlockContent> {
  const ids = blocks.map((b) => b.id);
  const content: BlockContent = { cards: {}, categories: {}, nodes: {} };
  if (!ids.length) return content;
  const [cards, cats, nodes] = await Promise.all([
    supabase.from("cards").select("id, label, description, position, block_id").in("block_id", ids).order("position"),
    supabase.from("categories").select("id, label, position, block_id").in("block_id", ids).order("position"),
    supabase.from("tree_nodes").select("id, parent_id, label, position, block_id").in("block_id", ids).order("position"),
  ]);
  const error = cards.error ?? cats.error ?? nodes.error;
  if (error) throw error;
  const group = <T extends { block_id: string | null }>(rows: T[] | null, into: Record<string, Omit<T, "block_id">[]>) => {
    for (const { block_id, ...row } of rows ?? []) if (block_id) (into[block_id] ??= []).push(row);
  };
  group(cards.data, content.cards);
  group(cats.data, content.categories);
  group(nodes.data, content.nodes);
  return content;
}

/** What must be fixed before participants can take the study. Empty means it can be shared. */
export function studyIssues(blocks: StudyBlock[], content: BlockContent): string[] {
  if (blocks.length === 0) return ["Add at least one block."];
  const issues: string[] = [];
  blocks.forEach((block, i) => {
    const at = `Block ${i + 1}`;
    if (block.kind === "question") {
      const q = (block.settings as SurveyConfig | null)?.questions?.[0];
      if (!q?.label?.trim()) issues.push(`${at}: write the question.`);
      else if (isChoiceQuestion(q) && (q.options ?? []).filter((o) => o.trim()).length < 2)
        issues.push(`${at}: add at least two options.`);
    } else if (block.kind === "card_sort") {
      const cfg = (block.settings as CardSortConfig | null) ?? { sort_type: "open" };
      if ((content.cards[block.id]?.length ?? 0) < 2) issues.push(`${at}: add at least two cards.`);
      if (cfg.sort_type === "closed" && !(content.categories[block.id]?.length))
        issues.push(`${at}: add categories for the closed sort.`);
    } else if (block.kind === "tree_test") {
      const tasks = (block.settings as TreeTestConfig | null)?.tasks ?? [];
      const nodeIds = new Set((content.nodes[block.id] ?? []).map((n) => n.id));
      if (nodeIds.size === 0) issues.push(`${at}: build the tree.`);
      if (tasks.length === 0) issues.push(`${at}: add a task.`);
      else if (tasks.some((t) => !t.text?.trim() || !nodeIds.has(t.correct_node_id)))
        issues.push(`${at}: give every task a prompt and a correct answer.`);
    } else {
      const cfg = (block.settings as FirstClickConfig | null) ?? { task: "", image_url: "" };
      if (!cfg.image_url) issues.push(`${at}: upload an image.`);
      if (!cfg.task?.trim()) issues.push(`${at}: write the task.`);
    }
  });
  return issues;
}

/** Use the same saved-content checks as Share, in the current block order. */
export function firstUnfinishedBlockId(blocks: StudyBlock[], content: BlockContent): string | undefined {
  return blocks.find(block => studyIssues([block], content).length > 0)?.id;
}
