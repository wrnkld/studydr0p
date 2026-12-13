import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudyPageHeader } from "./StudyPageHeader";
import { TooltipProvider } from "@/components/ui/tooltip";

afterEach(cleanup);

describe("Share block requirement", () => {
  it("disables Share with no blocks and enables it when at least one exists", () => {
    const beforeShare = vi.fn(async () => []);
    const header = (blockCount: number) => <MemoryRouter><TooltipProvider>
      <StudyPageHeader tabs={[{ value: "build", label: "Build" }]} activeTab="build"
        onTabChange={vi.fn()} shareUrl="https://example.com/s/study"
        blockCount={blockCount} onBeforeShare={beforeShare} />
    </TooltipProvider></MemoryRouter>;
    const view = render(header(0));
    const share = screen.getByRole("button", { name: /^Share$/ });
    expect(share).toBeDisabled();
    fireEvent.click(share);
    expect(beforeShare).not.toHaveBeenCalled();
    view.rerender(header(1));
    expect(share).toBeEnabled();
    view.rerender(header(2));
    expect(share).toBeEnabled();
    view.rerender(header(0));
    expect(share).toBeDisabled();
  });
});