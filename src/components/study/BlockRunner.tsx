import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { StudyBlock } from "@/lib/blocks";
import type { CardSortConfig, FirstClickConfig, SurveyConfig, TreeTestConfig } from "@/lib/types";
import SurveyParticipant from "@/pages/participant/SurveyParticipant";
import CardSortParticipant from "@/pages/participant/CardSortParticipant";
import TreeTestParticipant from "@/pages/participant/TreeTestParticipant";
import FirstClickParticipant from "@/pages/participant/FirstClickParticipant";

interface Props {
  study: { id: string; title: string; description: string | null };
  blocks: StudyBlock[];
  sessionId: string;
  startedAt: number;
  preview?: boolean;
  onDone: () => void;
}

/** Steps a participant through a study's blocks in order, reusing each method's participant screen. */
export default function BlockRunner({ study, blocks, sessionId, startedAt, preview, onDone }: Props) {
  const [index, setIndex] = useState(0);

  if (blocks.length === 0) {
    return <p className="py-6 text-base text-muted-foreground">This study has no blocks yet.</p>;
  }

  const block = blocks[Math.min(index, blocks.length - 1)];
  const isLast = index >= blocks.length - 1;
  const next = () => (isLast ? onDone() : setIndex((i) => i + 1));
  const common = {
    blockId: block.id,
    completeSession: isLast,
    sessionId,
    startedAt,
    onDone: next,
  };
  const s = block.settings as Record<string, unknown> | null;
  const notReady = (
    <div className="space-y-4 py-6">
      <p className="text-base text-muted-foreground">This block isn't set up yet.</p>
      <Button variant="outline" onClick={next}>Continue</Button>
    </div>
  );

  let body: JSX.Element;
  if (block.kind === "question") {
    const cfg = (s as unknown as SurveyConfig) ?? { questions: [] };
    body = cfg.questions?.length ? (
      <SurveyParticipant {...common} preview={preview} study={{ ...study, config: cfg }} />
    ) : notReady;
  } else if (block.kind === "card_sort") {
    const cfg = (s as unknown as CardSortConfig) ?? { sort_type: "open" };
    body = <CardSortParticipant {...common} preview={preview} study={{ ...study, config: cfg }} />;
  } else if (block.kind === "tree_test") {
    const cfg = (s as unknown as TreeTestConfig) ?? { tasks: [] };
    body = cfg.tasks?.length ? (
      <TreeTestParticipant {...common} study={{ ...study, config: cfg }} />
    ) : notReady;
  } else {
    const cfg = (s as unknown as FirstClickConfig) ?? { task: "", image_url: "" };
    body = cfg.image_url ? (
      <FirstClickParticipant {...common} preview={preview} study={{ ...study, config: cfg }} />
    ) : notReady;
  }

  return (
    <div className="space-y-4">
      {blocks.length > 1 && (
        <p className="font-mono text-xs text-muted-foreground">
          {index + 1} / {blocks.length}
        </p>
      )}
      <div key={block.id}>{body}</div>
    </div>
  );
}
