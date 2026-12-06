import type {
  CardSortConfig,
  FirstClickConfig,
  StudyType,
  SurveyConfig,
  TreeTestConfig,
} from "@/lib/types";

/** A study is an ordered list of blocks; each block reuses one existing research method. */
export type BlockKind = "question" | "card_sort" | "tree_test" | "first_click";

export interface StudyBlock {
  id: string;
  study_id: string;
  position: number;
  kind: BlockKind;
  /** question → SurveyConfig with one question; other kinds → that method's config. */
  settings: unknown;
  /** Reserved for future conditional branching. Nothing reads it yet. */
  rules?: unknown;
}

export const BLOCK_KINDS: BlockKind[] = ["question", "card_sort", "tree_test", "first_click"];

export const BLOCK_META: Record<BlockKind, { label: string; type: StudyType }> = {
  question: { label: "Question", type: "survey" },
  card_sort: { label: "Card sort", type: "card_sort" },
  tree_test: { label: "Tree test", type: "tree_test" },
  first_click: { label: "First click", type: "first_click" },
};

export function defaultSettings(kind: BlockKind): unknown {
  switch (kind) {
    case "question":
      return {
        questions: [
          { id: crypto.randomUUID(), type: "single_choice", label: "", options: ["Option 1", "Option 2"] },
        ],
        layout: "one_per_page",
      } satisfies SurveyConfig;
    case "card_sort":
      return { sort_type: "open" } satisfies CardSortConfig;
    case "tree_test":
      return { tasks: [] } satisfies TreeTestConfig;
    case "first_click":
      return { task: "", image_url: "", correct_zone: null } satisfies FirstClickConfig;
  }
}

/**
 * Which responses belong to a block. Responses saved before blocks existed have
 * no block: question blocks read answers by question id, so they all see them;
 * other kinds attribute them to the first block of that kind.
 */
export function responsesForBlock<R extends { block_id?: string | null }>(
  blocks: Pick<StudyBlock, "id" | "kind">[],
  responses: R[],
  block: Pick<StudyBlock, "id" | "kind">,
): R[] {
  const firstOfKind = blocks.find((b) => b.kind === block.kind)?.id === block.id;
  return responses.filter(
    (r) => r.block_id === block.id || (!r.block_id && (block.kind === "question" || firstOfKind)),
  );
}
