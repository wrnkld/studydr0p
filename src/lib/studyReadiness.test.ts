import { describe, expect, it } from "vitest";
import { firstUnfinishedBlockId, studyIssues, type BlockContent } from "./studyReadiness";
import type { StudyBlock } from "./blocks";

const empty: BlockContent = { cards: {}, categories: {}, nodes: {} };
const block = (id: string, kind: StudyBlock["kind"], settings: unknown): StudyBlock => ({ id, study_id: "s", position: 0, kind, settings });
const question = (label: string, options = ["Yes", "No"]) =>
  block("q", "question", { questions: [{ id: "q1", type: "single_choice", label, options }] });

describe("studyIssues", () => {
  it("targets the first unfinished block in study order and none when complete", () => {
    const complete = question("Do you cook?");
    const unfinished = block("sort", "card_sort", { sort_type: "closed" });
    const later = block("click", "first_click", { task: "", image_url: "" });
    expect(firstUnfinishedBlockId([complete, unfinished, later], empty)).toBe("sort");
    expect(firstUnfinishedBlockId([later, unfinished, complete], empty)).toBe("click");
    expect(firstUnfinishedBlockId([complete], empty)).toBeUndefined();
  });
  it("blocks sharing a study with no blocks", () => {
    expect(studyIssues([], empty)).toEqual(["Add at least one block."]);
  });
  it("allows a complete question", () => {
    expect(studyIssues([question("Do you cook?")], empty)).toEqual([]);
  });
  it("requires question text and two options", () => {
    expect(studyIssues([question("")], empty)).toEqual(["Block 1: write the question."]);
    expect(studyIssues([question("Pick", ["Only", " "])], empty)).toEqual(["Block 1: add at least two options."]);
  });
  it("requires cards, and categories for closed sorts", () => {
    const sort = block("c", "card_sort", { sort_type: "closed" });
    expect(studyIssues([sort], empty)).toHaveLength(2);
    const cards = [{ id: "1", label: "A", description: null, position: 0 }, { id: "2", label: "B", description: null, position: 1 }];
    expect(studyIssues([sort], { ...empty, cards: { c: cards }, categories: { c: [{ id: "k", label: "K", position: 0 }] } })).toEqual([]);
  });
  it("requires tree tasks to point at a node in the tree", () => {
    const tree = block("t", "tree_test", { tasks: [{ id: "x", text: "Find milk", correct_node_id: "gone" }] });
    const nodes = { t: [{ id: "n", parent_id: null, label: "Dairy", position: 0 }] };
    expect(studyIssues([tree], { ...empty, nodes })).toEqual(["Block 1: give every task a prompt and a correct answer."]);
  });
  it("requires an image and task for first click", () => {
    expect(studyIssues([block("f", "first_click", { task: "", image_url: "" })], empty)).toHaveLength(2);
  });
});
