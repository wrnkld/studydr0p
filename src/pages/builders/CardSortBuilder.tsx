import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { generateSlug } from "@/lib/slug";
import { CardSortConfig, CardRow, CategoryRow, StudyStatus } from "@/lib/types";
import { Trash2, Plus } from "lucide-react";
import { useRegisterBlockSave } from "@/components/study/BlockSaveContext";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface Props {
  studyId: string;
  blockId: string;
  initial: { config: CardSortConfig };
}

interface DraftCard {
  id: string;
  label: string;
  description: string;
  position: number;
  // tracks if this row already exists in DB
  persisted: boolean;
}
interface DraftCategory {
  id: string;
  label: string;
  position: number;
  persisted: boolean;
}

export default function CardSortBuilder({ studyId, blockId, initial }: Props) {
  const navigate = useNavigate();
  const [loadingChildren, setLoadingChildren] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sortType, setSortType] = useState<"open" | "closed">(
    initial.config.sort_type ?? "open",
  );
  const [cards, setCards] = useState<DraftCard[]>([]);
  const [categories, setCategories] = useState<DraftCategory[]>([]);

  useEffect(() => {
    (async () => {
      const [cardsRes, catsRes] = await Promise.all([
        supabase
          .from("cards")
          .select("id, label, description, position")
          .eq("block_id", blockId)
          .order("position"),
        supabase
          .from("categories")
          .select("id, label, position")
          .eq("block_id", blockId)
          .order("position"),
      ]);
      setCards(
        (cardsRes.data ?? []).map((c) => ({
          id: c.id,
          label: c.label,
          description: c.description ?? "",
          position: c.position,
          persisted: true,
        })),
      );
      setCategories(
        (catsRes.data ?? []).map((c) => ({
          id: c.id,
          label: c.label,
          position: c.position,
          persisted: true,
        })),
      );
      setLoadingChildren(false);
    })();
  }, [studyId]);

  const addCard = () => {
    setCards((cs) => [
      ...cs,
      {
        id: crypto.randomUUID(),
        label: "",
        description: "",
        position: cs.length,
        persisted: false,
      },
    ]);
  };
  const updateCard = (id: string, patch: Partial<DraftCard>) => {
    setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };
  const removeCard = async (id: string) => {
    const card = cards.find((c) => c.id === id);
    setCards((cs) => cs.filter((c) => c.id !== id));
    if (card?.persisted) {
      await supabase.from("cards").delete().eq("id", id);
    }
  };

  const addCategory = () => {
    setCategories((cs) => [
      ...cs,
      {
        id: crypto.randomUUID(),
        label: "",
        position: cs.length,
        persisted: false,
      },
    ]);
  };
  const updateCategory = (id: string, patch: Partial<DraftCategory>) => {
    setCategories((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };
  const removeCategory = async (id: string) => {
    const cat = categories.find((c) => c.id === id);
    setCategories((cs) => cs.filter((c) => c.id !== id));
    if (cat?.persisted) {
      await supabase.from("categories").delete().eq("id", id);
    }
  };

  const persistChildren = async () => {
    // Upsert cards
    const cardRows = cards.map((c, i) => ({
      id: c.id,
      study_id: studyId,
            block_id: blockId,
      label: c.label.trim() || "Untitled card",
      description: c.description.trim() || null,
      position: i,
    }));
    if (cardRows.length) {
      const { error } = await supabase.from("cards").upsert(cardRows);
      if (error) {
        console.error("[CardSortBuilder] cards upsert failed", error);
        throw new Error(`Couldn't save cards: ${error.message}`);
      }
    }

    if (sortType === "closed") {
      const catRows = categories.map((c, i) => ({
        id: c.id,
        study_id: studyId,
            block_id: blockId,
        label: c.label.trim() || "Untitled category",
        position: i,
      }));
      if (catRows.length) {
        const { error } = await supabase.from("categories").upsert(catRows);
        if (error) {
          console.error("[CardSortBuilder] categories upsert failed", error);
          throw new Error(`Couldn't save categories: ${error.message}`);
        }
      }
    } else {
      // open sort: drop any leftover categories
      if (categories.some((c) => c.persisted)) {
        await supabase.from("categories").delete().eq("block_id", blockId);
      }
    }

    // mark all as persisted
    setCards((cs) => cs.map((c, i) => ({ ...c, persisted: true, position: i })));
    setCategories((cs) =>
      cs.map((c, i) => ({ ...c, persisted: true, position: i })),
    );
  };

  const save = async (): Promise<boolean> => {
    setSaving(true);
    try {
      const { error } = await supabase
        .from("study_blocks")
        .update({ settings: { sort_type: sortType } as unknown as never })
        .eq("id", blockId);
      if (error) throw new Error(error.message);
      await persistChildren();
      return true;
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (): Promise<boolean> => {
    if (cards.length < 2) {
      toast.error("Add at least 2 cards");
      return false;
    }
    if (cards.some((c) => !c.label.trim())) {
      toast.error("All cards need a label");
      return false;
    }
    if (sortType === "closed") {
      if (categories.length < 2) {
        toast.error("Closed sort needs at least 2 categories");
        return false;
      }
      if (categories.some((c) => !c.label.trim())) {
        toast.error("All categories need a label");
        return false;
      }
    }
    return save();
  };

  useRegisterBlockSave(blockId, handleSave);

  

  if (loadingChildren) {
    return <p className="py-6 text-base text-muted-foreground">Loading…</p>;
  }


  return (
    <div className="space-y-6">

      <section className="space-y-4">
        <div className="space-y-2">
          <Label>Sort type</Label>
          <RadioGroup
            value={sortType}
            onValueChange={(v) => setSortType(v as "open" | "closed")}
            className="gap-2"
          >
            <label className="flex cursor-pointer items-start gap-2 text-base font-normal">
              <RadioGroupItem value="open" id="sort-open" className="mt-0.5" />
              <span className="flex flex-col">
                <span className="font-medium">Open</span>
                <span className="text-base text-muted-foreground">Participants name categories</span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 text-base font-normal">
              <RadioGroupItem value="closed" id="sort-closed" className="mt-0.5" />
              <span className="flex flex-col">
                <span className="font-medium">Closed</span>
                <span className="text-base text-muted-foreground">You define categories</span>
              </span>
            </label>
          </RadioGroup>
        </div>
      </section>

      <section className="space-y-2">
        <div><Label>Cards</Label></div>
        {cards.length > 0 && (
          <ul className="space-y-3">
            {cards.map((c, i) => (
              <li key={c.id} className="flex items-center gap-2">
                <div className="w-6 text-base text-muted-foreground">{i + 1}.</div>
                <Input
                  placeholder="Card label"
                  value={c.label}
                  onChange={(e) => updateCard(c.id, { label: e.target.value })}
                />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="icon" className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive" onClick={() => removeCard(c.id)} aria-label="Remove card">
                      <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Remove card</TooltipContent>
                </Tooltip>
              </li>
            ))}
          </ul>
        )}
        <Button variant="outline" size="sm" onClick={addCard} className="self-start">
          <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />Add card
        </Button>
      </section>

      {sortType === "closed" && (
        <section className="space-y-2">
          <div><Label>Categories</Label></div>
          {categories.length > 0 && (
            <ul className="space-y-2">
              {categories.map((c, i) => (
                <li key={c.id} className="flex items-center gap-2">
                  <div className="w-6 text-base text-muted-foreground">{i + 1}.</div>
                  <Input
                    placeholder="Category label"
                    value={c.label}
                    onChange={(e) => updateCategory(c.id, { label: e.target.value })}
                  />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => removeCategory(c.id)}
                        aria-label="Remove category"
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">Remove category</TooltipContent>
                  </Tooltip>
                </li>
              ))}
            </ul>
          )}
          <Button variant="outline" size="sm" onClick={addCategory} className="self-start">
            <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />Add category
          </Button>
        </section>
      )}
    </div>
  );
}

