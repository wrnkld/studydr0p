import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Layers, PanelLeftClose, PanelLeftOpen, UserRound, LogIn, ChevronUp, LogOut, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { EXAMPLE_STUDIES } from "@/lib/exampleStudies";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import AuthDialog from "@/components/AuthDialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authDestination, setAuthDestination] = useState("/studies");
  const [personName, setPersonName] = useState("Your account");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setDeleteOpen(false);
    if (!user) return;
    let cancelled = false;
    setPersonName(user.user_metadata?.full_name || user.user_metadata?.first_name || "Your account");
    void supabase.from("researchers").select("first_name, last_name").eq("id", user.id).maybeSingle().then(({ data }) => {
      const name = [data?.first_name, data?.last_name].filter(Boolean).join(" ");
      if (!cancelled && name) setPersonName(name);
    });
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  if (location.pathname.startsWith("/s/")) return <>{children}</>;

  const requestAuth = (destination: string) => {
    setAuthDestination(destination);
    setMobileOpen(false);
    setAuthOpen(true);
  };
  const navigation = (compact = false) => (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-16 shrink-0 items-center border-b border-border px-5", compact && "justify-center px-2")}>
        <NavLink to="/" className="font-serif text-base font-semibold" aria-label="StudyDrop">
          {compact ? "SD" : "StudyDrop"}
        </NavLink>
      </div>
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 py-5">
        <NavItem to="/studies" icon={Layers} label="Studies" compact={compact} />
      </nav>
      <div className="shrink-0 border-t border-border px-3 py-4">
        {user ? <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" aria-label={personName} title={compact ? personName : undefined} className={cn("h-10 w-full justify-start px-2", compact && "justify-center px-0")}>
              <UserRound />{!compact && <><span className="min-w-0 truncate">{personName}</span><ChevronUp className="ml-auto" /></>}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start">
            <p className="max-w-64 truncate px-2 py-2 text-xs text-muted-foreground">{user.email}</p>
            <DropdownMenuItem asChild><Link to="/privacy">Privacy</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link to="/terms">Terms</Link></DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => { void signOut().then(() => navigate("/")); }}><LogOut />Sign out</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => { setMobileOpen(false); setDeleteOpen(true); }} className="text-destructive"><Trash2 />Delete account</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu> :
          <Button variant="ghost" className={cn("h-10 w-full justify-start px-2", compact && "justify-center px-0")}
            title={compact ? "Sign in" : undefined} onClick={() => requestAuth("/studies")}>
            <LogIn />{!compact && "Sign in"}
          </Button>}
      </div>
    </div>
  );
  const currentExample = EXAMPLE_STUDIES.find((study) => location.pathname === `/examples/${study.id}`);
  const pageLabel = currentExample ? currentExample.title : location.pathname === "/privacy" ? "Privacy" : location.pathname === "/terms" ? "Terms" : location.pathname.startsWith("/studies") ? "Studies" : "StudyDrop";

  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className={cn("sticky top-0 hidden h-screen shrink-0 border-r border-border bg-muted/40 md:block", collapsed ? "w-16" : "w-64")}>
        {navigation(collapsed)}
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-border bg-background px-4 sm:px-6">
          <Button variant="ghost" size="icon" className="hidden md:inline-flex"
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"} title={collapsed ? "Expand navigation" : "Collapse navigation"}
            onClick={() => setCollapsed((value) => !value)}>
            {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
          </Button>
          <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><PanelLeftOpen /></Button>
          <span className="min-w-0 truncate text-base font-medium">{pageLabel}</span>
          {currentExample && <span className="ml-auto shrink-0 font-mono text-xs text-muted-foreground">20 responses</span>}
        </header>
        {children}
      </div>
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent aria-describedby={undefined} className="mobile-navigation left-0 top-0 h-[100dvh] w-72 max-w-[85vw] translate-x-0 translate-y-0 gap-0 rounded-none p-0 sm:rounded-none">
          <DialogTitle className="sr-only">Navigation</DialogTitle>
          {navigation()}
        </DialogContent>
      </Dialog>
      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} onAuthed={() => navigate(authDestination)} />
      <AlertDialog open={deleteOpen} onOpenChange={open => { if (!deleting) setDeleteOpen(open); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete your account?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete your account, all of your studies, and every response. You cannot undo this.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async event => {
                event.preventDefault();
                setDeleting(true);
                try {
                  const { error } = await supabase.functions.invoke("delete-account", { body: {} });
                  if (error) throw error;
                  await signOut();
                  setDeleteOpen(false);
                  toast.success("Your account has been deleted");
                  navigate("/studies");
                } catch { toast.error("Could not delete account. Try again."); }
                finally { setDeleting(false); }
              }}>{deleting ? "Deleting…" : "Delete account"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function NavItem({ to, icon: Icon, label, compact }: { to: string; icon: typeof Layers; label: string; compact: boolean }) {
  return <Button asChild variant="ghost" className="mb-1 h-10 w-full justify-start rounded-lg px-2">
    <NavLink to={to} end title={compact ? label : undefined} className={({ isActive }) => cn(isActive && "bg-accent text-accent-foreground", compact && "justify-center")}>
      <Icon />{!compact && label}
    </NavLink>
  </Button>;
}