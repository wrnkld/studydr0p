import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { IconButton } from "@/components/ui/icon-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "sonner";
import { CardSortConfig, CardRow, CategoryRow } from "@/lib/types";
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

  useRegisterBlockSave(
    blockId,
    save,
    loadingChildren ? undefined : { sortType, cards: cards.map(({ position: _p, ...c }) => c), categories: categories.map(({ position: _p, ...c }) => c) },
  );

  

  if (loadingChildren) {
    return <p className="py-6 text-base text-foreground">Loading…</p>;
  }


  return (
    <div className="space-y-6">

      <section className="space-y-4">
        <div className="space-y-3">
          <Label>Sort type</Label>
          <RadioGroup
            value={sortType}
            onValueChange={(v) => setSortType(v as "open" | "closed")}
            className="flex flex-wrap gap-6"
          >
            <label className="flex cursor-pointer items-start gap-2 text-base font-normal">
              <RadioGroupItem value="open" id={`${blockId}-sort-open`} className="mt-0.5" />
              <span className="flex flex-col">
                <span className="font-normal">Open</span>
                <span className="text-base text-foreground">Participants name categories</span>
              </span>
            </label>
            <label className="flex cursor-pointer items-start gap-2 text-base font-normal">
              <RadioGroupItem value="closed" id={`${blockId}-sort-closed`} className="mt-0.5" />
              <span className="flex flex-col">
                <span className="font-normal">Closed</span>
                <span className="text-base text-foreground">You define categories</span>
              </span>
            </label>
          </RadioGroup>
        </div>
      </section>

      <section className="space-y-3">
        <div><h3 className="text-xl font-medium">Cards</h3></div>
        {cards.length > 0 && (
          <ul className="divide-y divide-border border-y border-border">
            {cards.map((c, i) => (
              <li key={c.id} className="flex items-center gap-2 py-2">
                <div className="w-6 text-base text-foreground">{i + 1}.</div>
                <Input
                  className="document-input rounded-none border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                  aria-label={`Card ${i + 1}`}
                  placeholder="Card label"
                  value={c.label}
                  onChange={(e) => updateCard(c.id, { label: e.target.value })}
                />
                <IconButton label={`Remove card ${i + 1}`} onClick={() => removeCard(c.id)}><Trash2 className="h-4 w-4" /></IconButton>
              </li>
            ))}
          </ul>
        )}
        <Button variant="outline" size="sm" onClick={addCard} className="self-start">
          <Plus className="h-4 w-4" strokeWidth={1.5} />Add card
        </Button>
      </section>

      {sortType === "closed" && (
        <section className="space-y-3">
          <div><h3 className="text-xl font-medium">Categories</h3></div>
          {categories.length > 0 && (
            <ul className="space-y-3">
              {categories.map((c, i) => (
                <li key={c.id} className="flex items-center gap-2 py-2">
                  <div className="w-6 text-base text-foreground">{i + 1}.</div>
                  <Input
                    className="document-input rounded-none border-0 bg-transparent px-0 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                    aria-label={`Category ${i + 1}`}
                    placeholder="Category label"
                    value={c.label}
                    onChange={(e) => updateCategory(c.id, { label: e.target.value })}
                  />
                  <IconButton label={`Remove category ${i + 1}`} onClick={() => removeCategory(c.id)}><Trash2 className="h-4 w-4" /></IconButton>
                </li>
              ))}
            </ul>
          )}
          <Button variant="outline" size="sm" onClick={addCategory} className="self-start">
            <Plus className="h-4 w-4" strokeWidth={1.5} />Add category
          </Button>
        </section>
      )}
    </div>
  );
}

