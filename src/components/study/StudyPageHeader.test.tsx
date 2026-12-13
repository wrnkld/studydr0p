import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudyPageHeader } from "./StudyPageHeader";
import { TooltipProvider } from "@/components/ui/tooltip";

afterEach(cleanup);

describe("Share block requirement", () => {
  it("closes the unfinished-study dialog before returning to editing", async () => {
    const back = vi.fn();
    render(<MemoryRouter><TooltipProvider>
      <StudyPageHeader tabs={[{ value: "build", label: "Build" }]} activeTab="build"
        onTabChange={vi.fn()} shareUrl="https://example.com/s/study" blockCount={2}
        onBeforeShare={async () => ["Block 2: write the question."]} onBackToEditing={back} />
    </TooltipProvider></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /^Share$/ }));
    await screen.findByRole("dialog");
    fireEvent.click(screen.getByRole("button", { name: /^Back to editing$/ }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(back).toHaveBeenCalledTimes(1));
  });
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