import { useRef } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BuildOutline } from "./BuildOutline";
import type { StudyBlock } from "@/lib/blocks";

const blocks: StudyBlock[] = [
  { id: "one", study_id: "study", position: 0, kind: "question", settings: { questions: [{ label: "First prompt" }] } },
  { id: "two", study_id: "study", position: 1, kind: "first_click", settings: { task: "Second prompt" } },
];
let secondTop = 700;
function Fixture({ visible = true, list = blocks }) {
  const ref = useRef<HTMLDivElement>(null);
  return <div ref={ref}>
    <BuildOutline blocks={list} container={ref} visible={visible} />
    {list.map((block, i) => <article key={block.id} id={`block-${block.id}`} data-block-id={block.id}>
      <textarea className="document-text" aria-label={`Edit ${block.id}`} defaultValue={i ? "Second prompt" : "First prompt"} />
    </article>)}
  </div>;
}

describe("Build outline navigation", () => {
  beforeEach(() => {
    secondTop = 700;
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function () {
      return { top: this.getAttribute("data-block-id") === "two" ? secondTop : 100, bottom: 800, width: 200, height: 200, left: 0, right: 200, x: 0, y: 0, toJSON() {} };
    });
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1280 });
  });

  it("scrolls a selected block below the sticky headers", () => {
    render(<Fixture />);
    fireEvent.click(screen.getByRole("link", { name: "2. Second prompt" }));
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 564, behavior: "smooth" });
  });

  it("follows the current block as the document scrolls", async () => {
    render(<Fixture />);
    expect(screen.getByRole("link", { name: "1. First prompt" })).toHaveAttribute("aria-current", "location");
    secondTop = 120;
    fireEvent.scroll(window);
    await waitFor(() => expect(screen.getByRole("link", { name: "2. Second prompt" })).toHaveAttribute("aria-current", "location"));
    expect(screen.getByRole("link", { name: "1. First prompt" })).not.toHaveAttribute("aria-current");
  });

  it("updates titles from unsaved editor input", async () => {
    render(<Fixture />);
    fireEvent.input(screen.getByRole("textbox", { name: "Edit one" }), { target: { value: "Updated prompt" } });
    await waitFor(() => expect(screen.getByRole("link", { name: "1. Updated prompt" })).toBeInTheDocument());
  });

  it("tracks reordered and removed blocks without remounting editors", () => {
    const view = render(<Fixture />);
    view.rerender(<Fixture list={[blocks[1]]} />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link")).toHaveAttribute("href", "#block-two");
    expect(screen.getByRole("link")).toHaveAttribute("aria-current", "location");
  });
});