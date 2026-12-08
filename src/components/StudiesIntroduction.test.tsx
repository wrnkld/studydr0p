import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  user: { id: "researcher-a" },
  saved: new Map<string, boolean>(),
  writes: vi.fn(),
  fail: false,
  errorToast: vi.fn(),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.user, loading: false }) }));
vi.mock("sonner", () => ({ toast: { error: mocks.errorToast } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({
    select: () => ({ eq: (_: string, id: string) => ({ single: async () => ({
      data: { studies_intro_dismissed: mocks.saved.get(id) ?? false }, error: null,
    }) }) }),
    update: (value: { studies_intro_dismissed: boolean }) => ({ eq: (_: string, id: string) => ({
      select: () => ({ single: async () => {
        mocks.writes(id, value);
        if (mocks.fail) return { data: null, error: new Error("offline") };
        mocks.saved.set(id, value.studies_intro_dismissed);
        return { data: value, error: null };
      } }),
    }) }),
  }),
} }));
import { StudiesIntroduction } from "./StudiesIntroduction";

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { ...render(<MemoryRouter><QueryClientProvider client={client}><TooltipProvider><StudiesIntroduction /></TooltipProvider></QueryClientProvider></MemoryRouter>), client };
}

describe("Studies introduction dismissal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.user = { id: "researcher-a" };
    mocks.saved.clear();
    mocks.fail = false;
  });

  it("saves dismissal for the account and keeps it hidden on a fresh visit", async () => {
    const first = mount();
    fireEvent.click(await screen.findByRole("button", { name: "Dismiss introduction" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "About StudyDrop" })).not.toBeInTheDocument());
    expect(mocks.writes).toHaveBeenCalledWith("researcher-a", { studies_intro_dismissed: true });
    first.unmount();
    const second = mount();
    await waitFor(() => expect(second.client.getQueryState(["studies-introduction", "researcher-a"])?.status).toBe("success"));
    expect(screen.queryByRole("region", { name: "About StudyDrop" })).not.toBeInTheDocument();
  });

  it("reads an already saved dismissal without showing the introduction", async () => {
    mocks.saved.set("researcher-a", true);
    const view = mount();
    await waitFor(() => expect(view.client.getQueryState(["studies-introduction", "researcher-a"])?.status).toBe("success"));
    expect(view.container).toBeEmptyDOMElement();
    expect(mocks.writes).not.toHaveBeenCalled();
  });

  it("does not apply one account's dismissal to another account", async () => {
    mocks.saved.set("researcher-a", true);
    const first = mount();
    await waitFor(() => expect(first.client.getQueryState(["studies-introduction", "researcher-a"])?.status).toBe("success"));
    first.unmount();
    mocks.user = { id: "researcher-b" };
    mount();
    expect(await screen.findByRole("button", { name: "Dismiss introduction" })).toBeVisible();
  });

  it("keeps the introduction visible and allows retry if saving fails", async () => {
    mocks.fail = true;
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Dismiss introduction" }));
    await waitFor(() => expect(mocks.errorToast).toHaveBeenCalled());
    expect(screen.getByRole("region", { name: "About StudyDrop" })).toBeVisible();
    expect(mocks.saved.has("researcher-a")).toBe(false);
    mocks.fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Dismiss introduction" }));
    await waitFor(() => expect(screen.queryByRole("region", { name: "About StudyDrop" })).not.toBeInTheDocument());
  });
});