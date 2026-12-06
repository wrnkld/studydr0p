import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), signOut: vi.fn(), user: { id: "test-user", email: "test@example.test" } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke }, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => Promise.resolve({ data: { first_name: "Test", last_name: "Person" } }) }) }) }) } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.user, signOut: mocks.signOut }) }));
import Account from "@/pages/Account";
import { TooltipProvider } from "@/components/ui/tooltip";

describe("account deletion confirmation", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("does not delete when opening the confirmation or cancelling it", async () => {
    render(<MemoryRouter><TooltipProvider><Account /></TooltipProvider></MemoryRouter>);
    await screen.findByText("Test Person");
    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    expect(mocks.invoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("only deletes after the explicit permanent-deletion confirmation", async () => {
    mocks.invoke.mockResolvedValue({ error: null });
    mocks.signOut.mockResolvedValue(undefined);
    render(<MemoryRouter><TooltipProvider><Account /></TooltipProvider></MemoryRouter>);
    await screen.findByText("Test Person");
    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    fireEvent.click(screen.getByRole("button", { name: "Permanently delete account" }));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith("delete-account", { body: {} }));
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });
});