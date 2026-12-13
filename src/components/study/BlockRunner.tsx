import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import type { StudyBlock } from "@/lib/blocks";
import { nextBlockIndex } from "@/lib/branching";
import type { CardRow, CategoryRow, CardSortConfig, FirstClickConfig, SurveyConfig, TreeTestConfig } from "@/lib/types";
import SurveyParticipant from "@/pages/participant/SurveyParticipant";
import CardSortParticipant from "@/pages/participant/CardSortParticipant";
import TreeTestParticipant, { type TreeNodeRow } from "@/pages/participant/TreeTestParticipant";
import FirstClickParticipant from "@/pages/participant/FirstClickParticipant";

/** Seeded child rows and a response sink, for example studies that never touch the database. */
export interface InMemoryRun {
  cards?: Record<string, CardRow[]>;
  categories?: Record<string, CategoryRow[]>;
  nodes?: Record<string, TreeNodeRow[]>;
  onResponse: (blockId: string, data: Record<string, unknown>) => void;
}

interface Props {
  study: { id: string; title: string; description: string | null };
  blocks: StudyBlock[];
  sessionId: string;
  startedAt: number;
  preview?: boolean;
  memory?: InMemoryRun;
  onDone: () => void;
}

/**
 * Steps a participant through a study's blocks, reusing each method's
 * participant screen. Question answers decide the next block (see branching.ts).
 */
export default function BlockRunner({ study, blocks, sessionId, startedAt, preview, memory, onDone }: Props) {
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(1);
  const answers = useRef<Record<string, string | string[]>>({});
  const finishing = useRef(false);

  if (blocks.length === 0) {
    return <p className="py-6 text-body text-muted-foreground">This study has no blocks yet.</p>;
  }

  const block = blocks[Math.min(index, blocks.length - 1)];

  const finish = async () => {
    if (finishing.current) return;
    finishing.current = true;
    if (!memory) {
      await supabase
        .from("sessions")
        .update({ completed_at: new Date().toISOString(), metadata: { duration_ms: Date.now() - startedAt } })
        .eq("id", sessionId);
    }
    onDone();
  };
  const next = () => {
    const n = nextBlockIndex(blocks, index, answers.current);
    if (n < 0) void finish();
    else {
      setIndex(n);
      setStep((s) => s + 1);
    }
  };
  const recordAnswers = (a: Record<string, string | string[]>) => {
    answers.current = { ...answers.current, ...a };
  };

  const isFinalStep = (currentAnswers: Record<string, string | string[]> = {}) =>
    nextBlockIndex(blocks, index, { ...answers.current, ...currentAnswers }) < 0;
  const common = { blockId: block.id, completeSession: false, finalStep: isFinalStep(), sessionId, startedAt, onDone: next, inMemory: !!memory };
  const sink = (data: Record<string, unknown>) => memory?.onResponse(block.id, data);
  const s = block.settings as Record<string, unknown> | null;
  const notReady = (
    <div className="space-y-4 py-6">
      <p className="text-body text-muted-foreground">This block isn't set up yet.</p>
      <Button variant="outline" onClick={next}>Continue</Button>
    </div>
  );

  let body: JSX.Element;
  if (block.kind === "question") {
    const cfg = (s as unknown as SurveyConfig) ?? { questions: [] };
    body = cfg.questions?.[0]?.label?.trim() ? (
      <SurveyParticipant
        {...common}
        preview={preview}
        study={{ ...study, config: cfg }}
        onAnswers={recordAnswers}
        isFinalStep={isFinalStep}
        onSubmitInMemory={(a) => sink({ answers: a })}
      />
    ) : notReady;
  } else if (block.kind === "card_sort") {
    const cfg = (s as unknown as CardSortConfig) ?? { sort_type: "open" };
    body = (
      <CardSortParticipant
        {...common}
        preview={preview}
        study={{ ...study, config: cfg }}
        initialCards={memory?.cards?.[block.id]}
        initialCategories={memory?.categories?.[block.id]}
        onSubmitInMemory={(d) => sink(d as unknown as Record<string, unknown>)}
      />
    );
  } else if (block.kind === "tree_test") {
    const cfg = (s as unknown as TreeTestConfig) ?? { tasks: [] };
    body = cfg.tasks?.length ? (
      <TreeTestParticipant
        {...common}
        study={{ ...study, config: cfg }}
        initialNodes={memory?.nodes?.[block.id]}
        onSubmitInMemory={(d) => sink(d as unknown as Record<string, unknown>)}
      />
    ) : notReady;
  } else {
    const cfg = (s as unknown as FirstClickConfig) ?? { task: "", image_url: "" };
    body = cfg.image_url ? (
      <FirstClickParticipant
        {...common}
        preview={preview}
        study={{ ...study, config: cfg }}
        onSubmitInMemory={(d) => sink(d as unknown as Record<string, unknown>)}
      />
    ) : notReady;
  }

  return (
    <div className="space-y-4">
      {blocks.length > 1 && (
        <p className="text-small text-foreground">Step {step} of {blocks.length}</p>
      )}
      <div key={block.id}>{body}</div>
    </div>
  );
}
