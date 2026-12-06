import { DocumentText } from "@/components/study/DocumentText";
import { IconButton } from "@/components/ui/icon-button";
import { CircleDot, Square, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type SurveyQuestion, type SurveyQuestionType, type LikertPreset, LIKERT_PRESETS, isChoiceQuestion } from "@/lib/types";

const isChoiceType = (type: SurveyQuestionType) => type === "single_choice" || type === "multiple_choice";

export function QuestionFields({ question: q, updateQuestion }: {
  question: SurveyQuestion;
  updateQuestion: (id: string, patch: Partial<SurveyQuestion>) => void;
}) {
  return <div className="min-w-0 space-y-4">
          <div className="flex items-center gap-2">
            <Select
              value={q.type}
              onValueChange={(v) => {
                const next = v as SurveyQuestionType;
                updateQuestion(q.id, {
                  type: next,
                  options: isChoiceType(next)
                    ? q.options ?? ["Option 1", "Option 2"]
                    : undefined,
                });
              }}
            >
              <SelectTrigger aria-label="Question type" className="w-auto min-w-40 border-0 bg-transparent px-0 shadow-none text-base text-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="single_choice">Single choice</SelectItem>
                <SelectItem value="multiple_choice">Multiple choice</SelectItem>
                <SelectItem value="likert">Rating scale (1-5)</SelectItem>
                <SelectItem value="open_text">Open text</SelectItem>
              </SelectContent>
            </Select>

          </div>
          <DocumentText label="Question" placeholder="Write your question…" value={q.label}
            onChange={(value) => updateQuestion(q.id, { label: value })} />
          {isChoiceQuestion(q) && (
            <div className="space-y-2">
              {(q.options ?? []).map((opt, oi) => (
                <div key={oi} className="flex items-center gap-2">
                  {q.type === "single_choice" ? <CircleDot className="h-4 w-4 shrink-0 text-foreground" /> : <Square className="h-4 w-4 shrink-0 text-foreground" />}
                  <Input
                    aria-label={`Option ${oi + 1}`}
                    className="h-8 document-input rounded-none border-0 bg-transparent px-0 text-base shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                    value={opt}
                    onChange={(e) => {
                      const opts = [...(q.options ?? [])];
                      opts[oi] = e.target.value;
                      updateQuestion(q.id, { options: opts });
                    }}
                  />
                  <IconButton label={`Remove option ${oi + 1}`}
                    onClick={() => updateQuestion(q.id, { options: (q.options ?? []).filter((_, idx) => idx !== oi) })}><Trash2 className="h-4 w-4" /></IconButton>
                </div>
              ))}
              <Button
                variant="ghost"
                size="sm"
                className="-ml-3"
                onClick={() =>
                  updateQuestion(q.id, {
                    options: [
                      ...(q.options ?? []),
                      `Option ${(q.options?.length ?? 0) + 1}`,
                    ],
                  })
                }
              >
                <Plus className="h-4 w-4" strokeWidth={1.5} />Add option
              </Button>
            </div>
          )}
          {q.type === "likert" && (
            <div className="space-y-3">
              <div className="space-y-2">
                <Label className="text-base font-normal text-foreground">Scale type</Label>
                <Select
                  value={q.scale_preset ?? "agreement"}
                  onValueChange={(v) => {
                    const preset = v as LikertPreset;
                    if (preset === "custom") {
                      const current = LIKERT_PRESETS[(q.scale_preset ?? "agreement") as Exclude<LikertPreset, "custom">];
                      updateQuestion(q.id, {
                        scale_preset: "custom",
                        scale_left: q.scale_left ?? current?.left ?? "",
                        scale_right: q.scale_right ?? current?.right ?? "",
                      });
                    } else {
                      updateQuestion(q.id, {
                        scale_preset: preset,
                        scale_left: undefined,
                        scale_right: undefined,
                      });
                    }
                  }}
                >
                  <SelectTrigger className="w-[200px]">
                    <SelectValue>
                      {q.scale_preset === "custom"
                        ? "Custom…"
                        : LIKERT_PRESETS[(q.scale_preset ?? "agreement") as Exclude<LikertPreset, "custom">]?.label}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(LIKERT_PRESETS).map(([key, p]) => (
                      <SelectItem
                        key={key}
                        value={key}
                        textValue={`${p.label} (${p.left} → ${p.right})`}
                      >
                        <div className="flex flex-col leading-tight py-0.5">
                          <span>{p.label}</span>
                          <span className="text-base text-foreground">
                            {p.left} → {p.right}
                          </span>
                        </div>
                      </SelectItem>
                    ))}
                    <SelectItem value="custom" textValue="Custom…">
                      <span>Custom…</span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {q.scale_preset === "custom" && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-base font-normal text-foreground">Left label</Label>
                    <Input
                      value={q.scale_left ?? ""}
                      onChange={(e) => updateQuestion(q.id, { scale_left: e.target.value })}
                      placeholder="e.g. Not at all"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-base font-normal text-foreground">Right label</Label>
                    <Input
                      value={q.scale_right ?? ""}
                      onChange={(e) => updateQuestion(q.id, { scale_right: e.target.value })}
                      placeholder="e.g. Extremely"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
  </div>;
}
