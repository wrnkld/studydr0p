import type { StudyBlock } from "@/lib/blocks";

/** "If this question's answer is `equals`, go to block `goto` (or "end")." Stored in study_blocks.rules. */
export interface BranchRule {
  question_id: string;
  equals: string;
  goto: string;
}

export const END_OF_STUDY = "end";

type Answers = Record<string, string | string[] | undefined>;
type BlockLike = Pick<StudyBlock, "id" | "rules">;

export function rulesOf(block: Pick<StudyBlock, "rules">): BranchRule[] {
  return Array.isArray(block.rules) ? (block.rules as BranchRule[]) : [];
}

/**
 * Index of the block to show after `index`, or -1 when the study ends.
 * The first matching rule wins; rules only jump forward, so a rule pointing
 * at an earlier or deleted block falls back to the next block.
 */
export function nextBlockIndex(blocks: BlockLike[], index: number, answers: Answers): number {
  const block = blocks[index];
  if (block) {
    for (const rule of rulesOf(block)) {
      const v = answers[rule.question_id];
      const hit = Array.isArray(v) ? v.includes(rule.equals) : v === rule.equals;
      if (!hit) continue;
      if (rule.goto === END_OF_STUDY) return -1;
      const target = blocks.findIndex((b) => b.id === rule.goto);
      if (target > index) return target;
      break;
    }
  }
  return index + 1 < blocks.length ? index + 1 : -1;
}

/** Ids of the blocks a participant with these answers is shown, in order. */
export function blockPath(blocks: BlockLike[], answers: Answers): string[] {
  const path: string[] = [];
  let i = blocks.length ? 0 : -1;
  while (i >= 0 && path.length <= blocks.length) {
    path.push(blocks[i].id);
    i = nextBlockIndex(blocks, i, answers);
  }
  return path;
}

/** Per block id, the number of participants that branching sent past it. */
export function skippedCounts(
  blocks: BlockLike[],
  responses: { session_id: string; data: unknown }[],
): Record<string, number> {
  const answersBySession = new Map<string, Answers>();
  for (const r of responses) {
    const a = (r.data as { answers?: Answers } | null)?.answers ?? {};
    answersBySession.set(r.session_id, { ...(answersBySession.get(r.session_id) ?? {}), ...a });
  }
  const counts: Record<string, number> = Object.fromEntries(blocks.map((b) => [b.id, 0]));
  for (const answers of answersBySession.values()) {
    const path = new Set(blockPath(blocks, answers));
    for (const b of blocks) if (!path.has(b.id)) counts[b.id] += 1;
  }
  return counts;
}
