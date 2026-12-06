import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { supabase } from "@/integrations/supabase/client";
import { SurveyConfig, SurveyQuestion, getLikertLabels, isMultiSelect } from "@/lib/types";
import { toast } from "sonner";
import { submitErrorMessage } from "@/lib/submitError";
import { SectionHeader } from "@/components/study/primitives";

interface Props {
  /** Block this response belongs to; children are loaded by block when set. */
  blockId?: string;
  /** Mark the session complete after submitting (false for all but the last block). */
  completeSession?: boolean;
  finalStep?: boolean;
  isFinalStep?: (answers: Record<string, string | string[]>) => boolean;
  study: {
    id: string;
    title: string;
    description: string | null;
    config: SurveyConfig;
  };
  sessionId: string;
  startedAt: number;
  preview?: boolean;
  /**
   * In-memory mode: skip all Supabase writes. The submitted answers are
   * passed back via `onSubmitInMemory`. Used by canned example studies
   * so they exercise the same component as real studies.
   */
  inMemory?: boolean;
  onSubmitInMemory?: (answers: Record<string, string | string[]>) => void;
  /** Called with the submitted answers before onDone, so the study can branch on them. */
  onAnswers?: (answers: Record<string, string | string[]>) => void;
  onDone: () => void;
}

export default function SurveyParticipant({
  blockId,
  completeSession = true,
  finalStep = true,
  isFinalStep,
  study,
  sessionId,
  startedAt,
  preview = false,
  inMemory = false,
  onSubmitInMemory,
  onAnswers,
  onDone,
}: Props) {
  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    for (const q of study.config.questions) {
      const a = answers[q.id];
      // Multi-select: empty array is valid (means "none of the above")
      if (isMultiSelect(q)) {
        if (a === undefined) {
          // Treat as explicitly empty
          setAnswers((prev) => ({ ...prev, [q.id]: [] }));
        }
        continue;
      }
      if (a === undefined || a === "" || (Array.isArray(a) && a.length === 0)) {
        toast.error("Please answer all questions");
        return;
      }
    }
    setSubmitting(true);
    onAnswers?.(answers);
    if (inMemory) {
      onSubmitInMemory?.(answers);
      setSubmitting(false);
      onDone();
      return;
    }
    const { error: respErr } = await supabase.from("responses").insert({
      study_id: study.id,
      block_id: blockId ?? null,
      session_id: sessionId,
      data: { answers },
    });
    if (respErr) {
      setSubmitting(false);
      toast.error(submitErrorMessage(respErr));
      return;
    }
    if (completeSession) await supabase
      .from("sessions")
      .update({
        completed_at: new Date().toISOString(),
        metadata: { duration_ms: Date.now() - startedAt },
      })
      .eq("id", sessionId);
    setSubmitting(false);
    if (preview) {
      onDone();
      return;
    }
    if (completeSession) toast.success("Thanks! Your response was recorded.");
    onDone();
  };

  const questions = study.config.questions;
  const finalSubmission = isFinalStep?.(answers) ?? finalStep;

  const content = (
    <div className="space-y-6">
      <ol className="space-y-8">
        {questions.map((q, i) => (
          <li key={q.id} className="space-y-4">
            <SectionHeader

              title={q.label || q.id}
            />
            <QuestionInput
              q={q}
              value={answers[q.id]}
              onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
            />
          </li>
        ))}
      </ol>
      <Button onClick={submit} disabled={submitting}>
        {submitting ? (finalSubmission ? "Submitting…" : "Continuing…") : finalSubmission ? "Submit" : "Continue"}
      </Button>
    </div>
  );

  // Always return just the content. The ParticipantShell (used in both the
  // builder Preview tab and the public participant link) is responsible for
  // the title, description, and outer width.
  return content;
}

function QuestionInput({
  q,
  value,
  onChange,
}: {
  q: SurveyQuestion;
  value: string | string[] | undefined;
  onChange: (v: string | string[]) => void;
}) {
  if (q.type === "open_text") {
    return (
      <Textarea
        rows={4}
        value={(value as string) ?? ""}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  if (q.type === "likert") {
    const { left, right } = getLikertLabels(q);
    return (
      <div className="space-y-3">
      <div className="inline-flex flex-col">
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <Button
                key={n}
                type="button"
                variant="outline"
                onClick={() => onChange(String(n))}
                className={`w-10 text-base ${value === String(n) ? "bg-foreground text-background hover:bg-foreground hover:text-background" : ""}`}
              >
                {n}
              </Button>
            ))}
          </div>
          {(left || right) && (
            <div className="flex justify-between gap-4 text-base text-foreground mt-1.5">
              <span>{left}</span>
              <span>{right}</span>
            </div>
          )}
        </div>
      </div>
    );
  }
  if (isMultiSelect(q)) {
    const selected = Array.isArray(value) ? value : [];
    const toggle = (opt: string) => {
      if (selected.includes(opt)) onChange(selected.filter((o) => o !== opt));
      else onChange([...selected, opt]);
    };
    return (
      <div className="space-y-0 border-t border-border">
        {(q.options ?? []).map((opt, i) => {
          const checked = selected.includes(opt);
          return (
            <label
              key={i}
              className="flex cursor-pointer items-center gap-3 border-b border-border px-2 py-3 hover:bg-muted has-[[data-state=checked]]:bg-muted"
            >
              <Checkbox
                checked={checked}
                onCheckedChange={() => toggle(opt)}
                className="h-4 w-4"
              />
              <span>{opt}</span>
            </label>
          );
        })}
      </div>
    );
  }
  return (
    <RadioGroup className="gap-0 border-t border-border" value={(value as string) ?? ""} onValueChange={onChange}>
      {(q.options ?? []).map((opt, i) => (
        <label
          key={i}
          className="flex cursor-pointer items-center gap-3 border-b border-border px-2 py-3 hover:bg-muted has-[[data-state=checked]]:bg-muted"
        >
          <RadioGroupItem value={opt} id={`${q.id}-${i}`} />
          <span>{opt}</span>
        </label>
      ))}
    </RadioGroup>
  );
}
