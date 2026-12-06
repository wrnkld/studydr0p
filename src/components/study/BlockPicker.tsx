import { useState } from "react";
import { AlignLeft, CheckSquare, CircleDot, ListTree, MousePointer2, Plus, SlidersHorizontal, Layers, LayoutList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { BlockKind } from "@/lib/blocks";
import type { SurveyQuestionType } from "@/lib/types";

export type BlockSelection = { kind: BlockKind; questionType?: SurveyQuestionType; sortType?: "open" | "closed" };
const questions: { label: string; type: SurveyQuestionType; icon: typeof AlignLeft }[] = [
  { label: "Single choice", type: "single_choice", icon: CircleDot },
  { label: "Multiple choice", type: "multiple_choice", icon: CheckSquare },
  { label: "Open text", type: "open_text", icon: AlignLeft },
  { label: "Rating scale", type: "likert", icon: SlidersHorizontal },
];

export function BlockPicker({ onAdd, disabled, insert = false }: { onAdd: (selection: BlockSelection) => void; disabled?: boolean; insert?: boolean }) {
  const [open, setOpen] = useState(false);
  const select = (selection: BlockSelection) => { setOpen(false); onAdd(selection); };
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild>
      <Button variant={insert ? "ghost" : "outline"} disabled={disabled} aria-label={insert ? "Insert block here" : "Add a block"}
        className={insert ? "-ml-3 shrink-0 text-muted-foreground hover:bg-transparent hover:text-foreground focus-visible:text-foreground" : "px-3 text-base"}>
        <Plus className="h-4 w-4" />{insert ? "Insert block" : "Add a block"}
      </Button>
    </DialogTrigger>
    <DialogContent aria-describedby={undefined} className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-lg p-6 sm:p-8">
      <DialogHeader><DialogTitle className="font-sans text-xl font-semibold">Add a block</DialogTitle></DialogHeader>
      <section className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground">Questions</h3>
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          {questions.map(({ label, type, icon: Icon }) => <Button key={type} variant="ghost" className="justify-start gap-3 px-2 text-left text-base" onClick={() => select({ kind: "question", questionType: type })}><Icon className="h-4 w-4" />{label}</Button>)}
        </div>
      </section>
      <section className="space-y-2 pt-2">
        <h3 className="text-xs font-medium text-muted-foreground">Research tasks</h3>
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
          <Button variant="ghost" className="justify-start gap-3 px-2 text-left" onClick={() => select({ kind: "card_sort", sortType: "open" })}><Layers className="h-4 w-4" />Open card sort</Button>
          <Button variant="ghost" className="justify-start gap-3 px-2 text-left" onClick={() => select({ kind: "card_sort", sortType: "closed" })}><LayoutList className="h-4 w-4" />Closed card sort</Button>
          <Button variant="ghost" className="justify-start gap-3 px-2 text-left" onClick={() => select({ kind: "tree_test" })}><ListTree className="h-4 w-4" />Tree test</Button>
          <Button variant="ghost" className="justify-start gap-3 px-2 text-left" onClick={() => select({ kind: "first_click" })}><MousePointer2 className="h-4 w-4" />First click</Button>
        </div>
      </section>
    </DialogContent>
  </Dialog>;
}