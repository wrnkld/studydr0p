import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, LogIn, LogOut, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import AuthDialog from "@/components/AuthDialog";
import NewStudyMenu from "@/components/NewStudyMenu";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";

export default function AppShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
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

  if (location.pathname.startsWith("/s/")) return <>{children}</>;

  const requestAuth = (destination: string) => { setAuthDestination(destination); setAuthOpen(true); };

  return (
    <div className="min-h-screen w-full bg-background">
      <header className="sticky top-0 z-40 h-16 border-b border-border bg-background">
        <div className="container flex h-full max-w-5xl items-center gap-2">
          <Link to="/studies" className="mr-auto font-serif text-base font-semibold">StudyDrop</Link>
          <NewStudyMenu onSelect={type => {
            const destination = `/studies/new?type=${type}`;
            user ? navigate(destination) : requestAuth(destination);
          }} />
          {user ? <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-10 max-w-48 px-2" aria-label={personName}>
                <UserRound /><span className="hidden min-w-0 truncate sm:inline">{personName}</span><ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <p className="max-w-64 truncate px-2 py-2 text-xs text-muted-foreground">{user.email}</p>
              <DropdownMenuItem asChild><Link to="/privacy">Privacy</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to="/terms">Terms</Link></DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => { void signOut().then(() => navigate("/studies")); }}><LogOut />Sign out</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setDeleteOpen(true)} className="text-destructive"><Trash2 />Delete account</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu> : <Button variant="ghost" className="h-10 px-2" onClick={() => requestAuth("/studies")}><LogIn />Sign in</Button>}
        </div>
      </header>
      {children}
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
