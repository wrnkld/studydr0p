import { render, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StudyBlock } from "@/lib/blocks";
import BlockRunner from "./BlockRunner";

const captured = vi.hoisted(() => ({
  isFinalStep: undefined as undefined | ((answers: Record<string, string | string[]>) => boolean),
  finalStep: undefined as boolean | undefined,
}));
vi.mock("@/pages/participant/SurveyParticipant", () => ({
  default: (props: typeof captured) => { Object.assign(captured, props); return null; },
}));
afterEach(cleanup);

const blocks: StudyBlock[] = [
  { id: "first", study_id: "study", position: 0, kind: "question", settings: {
    questions: [{ id: "q", type: "single_choice", label: "Choose", options: ["Keep going", "Finish now"] }],
  }, rules: [{ question_id: "q", equals: "Finish now", goto: "end" }] },
  { id: "last", study_id: "study", position: 1, kind: "question", settings: {
    questions: [{ id: "last-q", type: "open_text", label: "Final answer" }],
  }, rules: [] },
];
function run(list: StudyBlock[]) {
  render(<BlockRunner study={{ id: "study", title: "Study", description: null }} blocks={list}
    sessionId="session" startedAt={0} memory={{ onResponse: vi.fn() }} onDone={vi.fn()} />);
}
describe("participant final submission", () => {
  it("keeps intermediate blocks non-final", () => {
    run(blocks);
    expect(captured.finalStep).toBe(false);
    expect(captured.isFinalStep?.({ q: "Keep going" })).toBe(false);
  });
  it("makes a branching end final using the current unsent answer", () => {
    run(blocks);
    expect(captured.isFinalStep?.({ q: "Finish now" })).toBe(true);
  });
  it("makes the final block a final submission", () => {
    run([blocks[1]]);
    expect(captured.finalStep).toBe(true);
    expect(captured.isFinalStep?.({ "last-q": "Answer" })).toBe(true);
  });
});