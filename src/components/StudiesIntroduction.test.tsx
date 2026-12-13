import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MemoryRouter } from "react-router-dom";

const auth = vi.hoisted(() => ({ user: null as { id: string } | null, loading: false }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
vi.mock("@/components/AuthDialog", () => ({ default: () => null }));
import { StudiesIntroduction } from "./StudiesIntroduction";

function mount() {
  return render(<MemoryRouter><TooltipProvider><StudiesIntroduction /></TooltipProvider></MemoryRouter>);
}

describe("Studies introduction visibility", () => {
  beforeEach(() => {
    auth.user = null;
    auth.loading = false;
  });

  it("shows the introduction to signed-out visitors", () => {
    mount();
    expect(screen.getByRole("region", { name: "About StudyDrop" })).toBeVisible();
  });

  it("hides the introduction for signed-in users", () => {
    auth.user = { id: "researcher-a" };
    mount();
    expect(screen.queryByRole("region", { name: "About StudyDrop" })).not.toBeInTheDocument();
  });

  it("hides the introduction while authentication loads", () => {
    auth.loading = true;
    mount();
    expect(screen.queryByRole("region", { name: "About StudyDrop" })).not.toBeInTheDocument();
  });

  it("lets visitors dismiss the introduction", () => {
    mount();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss introduction" }));
    expect(screen.queryByRole("region", { name: "About StudyDrop" })).not.toBeInTheDocument();
  });

  it("removes the visible introduction when the visitor signs in", () => {
    const view = mount();
    expect(screen.getByRole("region", { name: "About StudyDrop" })).toBeVisible();
    auth.user = { id: "researcher-a" };
    view.rerender(<MemoryRouter><TooltipProvider><StudiesIntroduction /></TooltipProvider></MemoryRouter>);
    expect(screen.queryByRole("region", { name: "About StudyDrop" })).not.toBeInTheDocument();
  });
});
