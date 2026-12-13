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
          <Link to="/studies" aria-label="StudyDrop" className="mr-auto inline-flex items-center gap-2 font-sans text-[18px] lowercase" style={{ fontWeight: 800, fontVariationSettings: "'ROND' 100" }}>
            <svg aria-hidden="true" viewBox="0 0 512 512" className="h-4 w-4 shrink-0 text-primary">
              <path d="M256 0A256 256 0 0 1 512 256A256 256 0 0 1 256 512H0V256A256 256 0 0 1 256 0Z" fill="currentColor" />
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
