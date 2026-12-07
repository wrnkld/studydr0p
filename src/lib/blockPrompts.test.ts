import { describe, expect, it } from "vitest";
import { blockPrompts } from "@/lib/blockPrompts";

describe("response headings", () => {
  it("shows the first-click task", () => {
    expect(blockPrompts({ kind: "first_click", settings: { task: "Where would you click?", image_url: "" } }))
      .toEqual([{ title: "Where would you click?" }]);
  });
  it("describes a card sort that has no instruction", () => {
    expect(blockPrompts({ kind: "card_sort", settings: { sort_type: "closed" } })[0].title)
      .toBe("Sort the cards into the categories provided");
    expect(blockPrompts({ kind: "card_sort", settings: { sort_type: "open" } })[0].title)
      .toBe("Sort the cards into groups and name each group");
  });
  it("keeps tree-test task headings", () => {
    expect(blockPrompts({ kind: "tree_test", settings: { tasks: [{ id: "a", text: "Find yogurt", correct_node_id: "x" }] } }))
      .toEqual([{ kicker: "Task 1", title: "Find yogurt" }]);
  });
});
