import { useState } from "react";
import { DndContext } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SurveyConfig, SurveyQuestion, isChoiceQuestion } from "@/lib/types";
import { useRegisterBlockSave } from "@/components/study/BlockSaveContext";
import { END_OF_STUDY, type BranchRule } from "@/lib/branching";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SortableQuestionRow } from "./SurveyBuilder";
import { Button } from "@/components/ui/button";
import { GitBranch, Plus } from "lucide-react";

interface Props {
  blockId: string;
  initial: { config: SurveyConfig; rules?: BranchRule[] };
  /** Blocks after this one, which an answer can jump to. */
  laterBlocks: { id: string; label: string }[];
}

const NEXT = "__next";

/** One question per block, edited with the same fields as the survey builder, plus where each answer leads. */
export default function QuestionBlockEditor({ blockId, initial, laterBlocks }: Props) {
  const [question, setQuestion] = useState<SurveyQuestion>(
    () =>
      initial.config.questions?.[0] ?? {
        id: crypto.randomUUID(),
        type: "single_choice",
        label: "",
        options: ["Option 1", "Option 2"],
      },
  );
  const [rules, setRules] = useState<BranchRule[]>(() => initial.rules ?? []);
  const [addingLogic, setAddingLogic] = useState(false);

  const options = isChoiceQuestion(question) ? (question.options ?? []).filter((o) => o.trim()) : [];
  // Only rules for this question's current options are kept.
  const liveRules = rules.filter((r) => r.question_id === question.id && options.includes(r.equals));

  useRegisterBlockSave(
    blockId,
    async () => {
      const settings: SurveyConfig = { questions: [question], layout: "one_per_page" };
      const { error } = await supabase
        .from("study_blocks")
        .update({ settings: settings as unknown as never, rules: liveRules as unknown as never })
        .eq("id", blockId);
      if (error) {
        toast.error(error.message);
        return false;
      }
      return true;
    },
    { question, liveRules },
  );

  const setGoto = (option: string, goto: string) =>
    setRules(() => {
      const rest = liveRules.filter((r) => r.equals !== option);
      if (goto === NEXT) return rest;
      // Keep rules in option order so the first match is predictable.
      return [...rest, { question_id: question.id, equals: option, goto }].sort(
        (a, b) => options.indexOf(a.equals) - options.indexOf(b.equals),
      );
    });

  return (
    <div className="space-y-6">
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

      {options.length > 0 && (
        <div className="space-y-3">
          {options.filter((option) => addingLogic || liveRules.some((r) => r.equals === option)).map((option) => {
            const goto = liveRules.find((r) => r.equals === option)?.goto ?? NEXT;
            const known = goto === NEXT || goto === END_OF_STUDY || laterBlocks.some((b) => b.id === goto);
            return (
              <div key={option} className="flex flex-wrap items-center gap-3">
                <GitBranch className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 break-words text-base">If “{option}”</span>
                <Select value={known ? goto : NEXT} onValueChange={(v) => setGoto(option, v)}>
                  <SelectTrigger aria-label={`After “${option}”`} className="w-full text-base sm:w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NEXT}>Continue to next block</SelectItem>
                    {laterBlocks.map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        Go to {b.label}
                      </SelectItem>
                    ))}
                    <SelectItem value={END_OF_STUDY}>End the study</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            );
          })}
          <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground" onClick={() => setAddingLogic((v) => !v)}>
            <Plus className="h-4 w-4" />{addingLogic ? "Done adding logic" : "Add logic"}
          </Button>
        </div>
      )}
    </div>
  );
}
