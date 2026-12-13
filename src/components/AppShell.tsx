import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import AuthDialog from "@/components/AuthDialog";
import { LayoutContainer } from "@/components/LayoutContainer";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [authOpen, setAuthOpen] = useState(false);
  const [authDestination, setAuthDestination] = useState("/studies");
  const [personName, setPersonName] = useState("Your account");

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setPersonName(user.user_metadata?.full_name || user.user_metadata?.first_name || "Your account");
    void supabase.from("researchers").select("first_name, last_name").eq("id", user.id).maybeSingle().then(({ data }) => {
      const name = [data?.first_name, data?.last_name].filter(Boolean).join(" ");
      if (!cancelled && name) setPersonName(name);
    });
    return () => { cancelled = true; };
  }, [user]);

  if (location.pathname.startsWith("/s/")) return <>{children}</>;

  const requestAuth = (destination: string) => { setAuthDestination(destination); setAuthOpen(true); };

  return (
    <div className="min-h-screen w-full bg-background">
      <header className="sticky top-0 z-40 h-16 border-b border-border bg-background">
        <LayoutContainer className="flex h-full items-center gap-actions">
          <Link to="/studies" aria-label="StudyDrop" className="mr-auto inline-flex items-center gap-2 font-sans text-body tracking-normal lowercase" style={{ fontWeight: 900 }}>
            <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 shrink-0 overflow-visible text-primary" style={{ filter: "drop-shadow(var(--shadow-small))" }}>
              <path d="M3.5.5H12.5A3 3 0 0 1 15.5 3.5V9.5A3 3 0 0 1 12.5 12.5H5.5L.5 15.5V3.5A3 3 0 0 1 3.5.5Z" fill="currentColor" className="stroke-primary-foreground" strokeWidth={1} strokeLinejoin="round" />
            </svg>
            StudyDrop
          </Link>
          <Button variant={/^\/studies\/(?!new(?:\/|$))[^/]+(?:\/|$)/.test(location.pathname) || location.pathname === "/examples/weeknight" ? "outline" : "default"} className="px-3" onClick={() => {
            const destination = "/studies/new";
            user ? navigate(destination) : requestAuth(destination);
          }}>New study</Button>
          {user ? <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="max-w-48 px-2" aria-label={personName}>
                <span className="hidden min-w-0 truncate sm:inline">{personName}</span><UserRound className="sm:hidden" /><ChevronDown className="hidden sm:block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild><Link to="/account"><UserRound />Account</Link></DropdownMenuItem>
              <DropdownMenuItem onSelect={() => { void signOut().then(() => navigate("/studies")); }}><LogOut />Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu> : <Button variant="ghost" className="px-2" onClick={() => requestAuth("/studies")}>Sign in</Button>}
        </LayoutContainer>
      </header>
      {children}
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} onAuthed={() => navigate(authDestination)} />
    </div>
  );
}
