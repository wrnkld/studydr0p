import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BlockSaveProvider, useRegisterBlockSave } from "./BlockSaveContext";

describe("block autosave registration", () => {
  it("marks edited content dirty and saves the latest snapshot rather than the original text", async () => {
    const registry = new Map<string, () => Promise<boolean>>();
    const onDirty = vi.fn();
    const save = vi.fn(async (_text: string) => true);
    const { rerender } = renderHook(({ text }) => {
      useRegisterBlockSave("question-block", () => save(text), { text });
    }, {
      initialProps: { text: "Original question" },
      wrapper: ({ children }) => <BlockSaveProvider registry={registry} onDirty={onDirty}>{children}</BlockSaveProvider>,
    });
    expect(onDirty).not.toHaveBeenCalled();
    rerender({ text: "Edited question" });
    expect(onDirty).toHaveBeenCalledWith("question-block");
    const registered = registry.get("question-block");
    if (!registered) throw new Error("Missing save registration");
    await act(async () => { await registered(); });
    expect(save).toHaveBeenCalledWith("Edited question");
  });
});