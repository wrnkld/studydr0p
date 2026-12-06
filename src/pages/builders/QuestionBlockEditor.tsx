import { useState } from "react";
import { DndContext } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SurveyConfig, SurveyQuestion, isChoiceQuestion } from "@/lib/types";
import { useRegisterBlockSave } from "@/components/study/BlockSaveContext";
import { SortableQuestionRow } from "./SurveyBuilder";

interface Props {
  blockId: string;
  initial: { config: SurveyConfig };
}

/** One question per block, edited with the same fields as the survey builder. */
export default function QuestionBlockEditor({ blockId, initial }: Props) {
  const [question, setQuestion] = useState<SurveyQuestion>(
    () =>
      initial.config.questions?.[0] ?? {
        id: crypto.randomUUID(),
        type: "single_choice",
        label: "",
        options: ["Option 1", "Option 2"],
      },
  );

  useRegisterBlockSave(blockId, async () => {
    if (!question.label.trim()) {
      toast.error("Every question needs a label");
      return false;
    }
    if (isChoiceQuestion(question) && (question.options ?? []).filter((o) => o.trim()).length < 2) {
      toast.error("Choice questions need at least 2 options");
      return false;
    }
    const settings: SurveyConfig = { questions: [question], layout: "one_per_page" };
    const { error } = await supabase
      .from("study_blocks")
      .update({ settings: settings as unknown as never })
      .eq("id", blockId);
    if (error) {
      toast.error(error.message);
      return false;
    }
    return true;
  });

  return (
    <DndContext>
      <SortableContext items={[question.id]}>
        <ul>
          <SortableQuestionRow
            question={question}
            index={0}
            hideIndex
            updateQuestion={(_, patch) => setQuestion((q) => ({ ...q, ...patch }))}
          />
        </ul>
      </SortableContext>
    </DndContext>
  );
}
