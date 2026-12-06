import { describe, it, expect } from "vitest";
import { blockPath, nextBlockIndex, skippedCounts } from "./branching";

const blocks = [
  { id: "a", rules: [{ question_id: "q1", equals: "Rarely", goto: "d" }, { question_id: "q1", equals: "Never", goto: "end" }] },
  { id: "b", rules: [] },
  { id: "c", rules: [{ question_id: "q2", equals: "Back", goto: "a" }] },
  { id: "d", rules: [] },
];

describe("branching", () => {
  it("goes to the next block when no rule matches", () => {
    expect(nextBlockIndex(blocks, 0, { q1: "Often" })).toBe(1);
  });
  it("jumps forward to the rule's block", () => {
    expect(nextBlockIndex(blocks, 0, { q1: "Rarely" })).toBe(3);
  });
  it("ends the study on an end rule", () => {
    expect(nextBlockIndex(blocks, 0, { q1: "Never" })).toBe(-1);
  });
  it("matches a multiple-choice answer that includes the option", () => {
    expect(nextBlockIndex(blocks, 0, { q1: ["Often", "Rarely"] })).toBe(3);
  });
  it("never jumps backwards", () => {
    expect(nextBlockIndex(blocks, 2, { q2: "Back" })).toBe(3);
  });
  it("falls back to the next block when the target was deleted", () => {
    const withoutD = blocks.filter((b) => b.id !== "d");
    expect(nextBlockIndex(withoutD, 0, { q1: "Rarely" })).toBe(1);
  });
  it("follows the target by id after reordering", () => {
    const reordered = [blocks[0], blocks[3], blocks[1], blocks[2]];
    expect(nextBlockIndex(reordered, 0, { q1: "Rarely" })).toBe(1);
    const targetFirst = [blocks[3], blocks[0], blocks[1], blocks[2]];
    expect(nextBlockIndex(targetFirst, 1, { q1: "Rarely" })).toBe(2);
  });
  it("ends after the last block", () => {
    expect(nextBlockIndex(blocks, 3, {})).toBe(-1);
  });
  it("lists the blocks a participant sees", () => {
    expect(blockPath(blocks, { q1: "Rarely" })).toEqual(["a", "d"]);
  });
  it("counts participants sent past each block", () => {
    const counts = skippedCounts(blocks, [
      { session_id: "s1", data: { answers: { q1: "Rarely" } } },
      { session_id: "s2", data: { answers: { q1: "Often" } } },
      { session_id: "s2", data: { groups: [] } },
      { session_id: "s3", data: { answers: { q1: "Never" } } },
    ]);
    expect(counts).toEqual({ a: 0, b: 2, c: 2, d: 1 });
  });
});
