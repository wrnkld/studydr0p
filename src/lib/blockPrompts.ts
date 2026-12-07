import type { StudyBlock } from "@/lib/blocks";
import type { CardSortConfig, FirstClickConfig, SurveyConfig, TreeTestConfig } from "@/lib/types";

export interface BlockPrompt {
  kicker?: string;
  title: string;
}

/**
 * What the participant was asked in a block, for headings in Responses.
 * Blocks without their own wording get a plain description of the activity.
 */
export function blockPrompts(block: Pick<StudyBlock, "kind" | "settings">): BlockPrompt[] {
  switch (block.kind) {
    case "question": {
      const questions = (block.settings as SurveyConfig | null)?.questions ?? [];
      return questions.map((q) => ({ title: q.label?.trim() || "Untitled question" }));
    }
    case "card_sort": {
      const open = (block.settings as CardSortConfig | null)?.sort_type !== "closed";
      return [
        {
          title: open
            ? "Sort the cards into groups and name each group"
            : "Sort the cards into the categories provided",
        },
      ];
    }
    case "first_click": {
      const task = (block.settings as FirstClickConfig | null)?.task?.trim();
      return [{ title: task || "Click where you would start" }];
    }
    case "tree_test": {
      const cfg = (block.settings as TreeTestConfig | null) ?? { tasks: [] };
      const tasks = cfg.tasks?.length ? cfg.tasks.map((t) => t.text) : cfg.task ? [cfg.task] : [];
      return tasks.map((text, i) => ({ kicker: `Task ${i + 1}`, title: text?.trim() || "Untitled task" }));
    }
  }
}
