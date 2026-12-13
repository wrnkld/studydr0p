import type { CardRow, FirstClickConfig, SurveyConfig, TreeTestConfig } from "@/lib/types";
import { blockPrompts } from "@/lib/blockPrompts";
import { plural } from "@/lib/format";
import { SectionHeader } from "@/components/study/primitives";
import { BLOCK_META, responsesForBlock, type StudyBlock } from "@/lib/blocks";
import { skippedCounts } from "@/lib/branching";
import type { TreeNodeRow } from "@/pages/participant/TreeTestParticipant";
import FirstClickResults from "@/pages/results/FirstClickResults";
import SurveyResults from "@/pages/results/SurveyResults";
import CardSortResults from "@/pages/results/CardSortResults";
import TreeTestResults from "@/pages/results/TreeTestResults";

export interface BlockResponseRow {
  id: string;
  session_id: string;
  block_id: string | null;
  data: Record<string, unknown>;
  created_at: string;
}

/**
 * One section per block, each with that method's results screen. Participants
 * that branching sent past a block are counted as skipped, not as responses.
 */
export function BlockResults({
  studyId,
  blocks,
  responses,
  cardsFor,
  nodesFor,
}: {
  studyId: string;
  blocks: StudyBlock[];
  responses: BlockResponseRow[];
  cardsFor: (b: StudyBlock) => CardRow[];
  nodesFor: (b: StudyBlock) => TreeNodeRow[];
}) {
  const skipped = skippedCounts(blocks, responses);
  return (
    <div className="space-y-12 py-2">
      {blocks.map((b, i) => {
        const blockResponses = responsesForBlock(blocks, responses, b);
        const skip = skipped[b.id] ?? 0;
        return (
          <section key={b.id} className="space-y-6 border-b border-border pb-12 last:border-b-0">
            <p className="text-small font-medium text-foreground">
              {i + 1} · {BLOCK_META[b.kind].label} · {plural(blockResponses.length, "response")}
              {skip > 0 && ` · ${skip} skipped`}
            </p>
            {blockResponses.length === 0 ? (
              <>
                {blockPrompts(b).map((p, pi) => (
                  <SectionHeader key={pi} kicker={p.kicker} title={p.title} />
                ))}
                <p className="text-body text-muted-foreground">
                  {skip > 0 ? "Every participant so far skipped this block." : "No responses yet."}
                </p>
              </>
            ) : (
              <>
                {b.kind === "question" && (
                  <SurveyResults
                    studyId={studyId}
                    config={(b.settings as SurveyConfig) ?? { questions: [] }}
                    responses={blockResponses}
                  />
                )}
                {(b.kind === "card_sort" || b.kind === "first_click") &&
                  blockPrompts(b).map((p, pi) => <SectionHeader key={pi} title={p.title} />)}
                {b.kind === "card_sort" && (
                  <CardSortResults studyId={studyId} cards={cardsFor(b)} responses={blockResponses} />
                )}
                {b.kind === "first_click" && (
                  <FirstClickResults
                    config={(b.settings as FirstClickConfig) ?? { task: "", image_url: "" }}
                    responses={blockResponses}
                  />
                )}
                {b.kind === "tree_test" && (
                  <TreeTestResults
                    studyId={studyId}
                    config={(b.settings as TreeTestConfig) ?? { tasks: [] }}
                    responses={blockResponses}
                    initialNodes={nodesFor(b)}
                  />
                )}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
