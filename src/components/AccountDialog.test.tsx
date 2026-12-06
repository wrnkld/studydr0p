import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ invoke: vi.fn(), signOut: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "test-user", email: "test@example.test" }, signOut: mocks.signOut }) }));
import { AccountDialog } from "@/components/AccountDialog";

describe("account deletion confirmation", () => {
  beforeEach(() => { vi.clearAllMocks(); });
  it("does not delete when opening the confirmation or cancelling it", () => {
    render(<MemoryRouter><AccountDialog open name="Test Person" onOpenChange={vi.fn()} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    expect(mocks.invoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("only deletes after the explicit permanent-deletion confirmation", async () => {
    mocks.invoke.mockResolvedValue({ error: null });
    mocks.signOut.mockResolvedValue(undefined);
    const close = vi.fn();
    render(<MemoryRouter><AccountDialog open name="Test Person" onOpenChange={close} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
    fireEvent.click(screen.getByRole("button", { name: "Permanently delete account" }));
    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith("delete-account", { body: {} }));
    await waitFor(() => expect(close).toHaveBeenCalledWith(false));
    expect(mocks.signOut).toHaveBeenCalledTimes(1);
  });
});