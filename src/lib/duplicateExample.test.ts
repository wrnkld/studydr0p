import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { exampleCopyPayload } from "@/lib/duplicateExample";
import { WEEKNIGHT_STUDY } from "@/lib/exampleStudies";
import { blockPath, rulesOf, skippedCounts } from "@/lib/branching";
import type { SurveyConfig, TreeTestConfig } from "@/lib/types";

describe("editable example copies", () => {
  let sequence = 0;
  const fresh = () => `new-${++sequence}`;
  it("copies all five blocks and content with fresh identifiers, without sample responses", () => {
    const copy = exampleCopyPayload(WEEKNIGHT_STUDY, "my-study", fresh);
    expect(copy.blocks.map(b => b.kind)).toEqual(["question", "card_sort", "question", "tree_test", "first_click"]);
    expect(copy.cards).toHaveLength(12);
    expect(copy.categories).toHaveLength(6);
    expect(copy.nodes).toHaveLength(WEEKNIGHT_STUDY.nodes["wk-aisle"].length);
    expect(Object.keys(copy).sort()).toEqual(["blocks", "cards", "categories", "nodes"]);
    for (const block of copy.blocks) {
      expect(block.study_id).toBe("my-study");
      expect(WEEKNIGHT_STUDY.blocks.some(b => b.id === block.id)).toBe(false);
    }
    expect(copy.cards.every(c => c.study_id === "my-study" && c.block_id === copy.blocks[1].id)).toBe(true);
  });
  it("remaps question identifiers and branching so Rarely still skips to first click", () => {
    const copy = exampleCopyPayload(WEEKNIGHT_STUDY, "my-study", fresh);
    const question = (copy.blocks[0].settings as SurveyConfig).questions[0];
    expect(question.id).not.toBe("wk-q-cook");
    expect(rulesOf(copy.blocks[0])).toEqual([{ question_id: question.id, equals: "Rarely", goto: copy.blocks[4].id }]);
    expect(blockPath(copy.blocks, { [question.id]: "Rarely" })).toEqual([copy.blocks[0].id, copy.blocks[4].id]);
    const shopping = (copy.blocks[2].settings as SurveyConfig).questions[0];
    expect(rulesOf(copy.blocks[2])[0]).toEqual({ question_id: shopping.id, equals: "No", goto: copy.blocks[4].id });
  });
  it("remaps tree parents and correct task answers to copied nodes", () => {
    const copy = exampleCopyPayload(WEEKNIGHT_STUDY, "my-study", fresh);
    const tasks = (copy.blocks[3].settings as TreeTestConfig).tasks;
    expect(copy.nodes.find(n => n.id === tasks[0].correct_node_id)?.label).toBe("Dairy & Eggs");
    expect(copy.nodes.find(n => n.id === tasks[1].correct_node_id)?.label).toBe("Condiments & Sauces");
    for (const node of copy.nodes.filter(n => n.parent_id)) {
      expect(copy.nodes.some(parent => parent.id === node.parent_id)).toBe(true);
    }
  });
  it("keeps the source example intact and its sample skip counts consistent", () => {
    const before = JSON.stringify(WEEKNIGHT_STUDY);
    exampleCopyPayload(WEEKNIGHT_STUDY, "my-study", fresh);
    expect(JSON.stringify(WEEKNIGHT_STUDY)).toBe(before);
    expect(new Set(WEEKNIGHT_STUDY.seedResponses.map(r => r.session_id)).size).toBe(16);
    const counts = skippedCounts(WEEKNIGHT_STUDY.blocks, WEEKNIGHT_STUDY.seedResponses);
    expect(counts["wk-fridge"]).toBe(4);
    expect(counts["wk-list"]).toBe(4);
    expect(counts["wk-aisle"]).toBe(8);
  });
});