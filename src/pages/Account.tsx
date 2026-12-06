import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { supabase } from "@/integrations/supabase/client";
import { PageContainer, PageHeader } from "@/components/study/primitives";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";

export default function Account() {
  useDocumentTitle("Account · StudyDrop");
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const fallback = user.user_metadata?.full_name || [user.user_metadata?.first_name, user.user_metadata?.last_name].filter(Boolean).join(" ");
    setName(fallback || "Not provided");
    void supabase.from("researchers").select("first_name, last_name").eq("id", user.id).maybeSingle().then(({ data }) => {
      const fullName = [data?.first_name, data?.last_name].filter(Boolean).join(" ");
      if (!cancelled && fullName) setName(fullName);
    });
    return () => { cancelled = true; };
  }, [user]);
  if (!user) return null;
  return <PageContainer width="wide" space="lg" className="max-w-4xl">
    <Button asChild variant="ghost" className="-ml-3 w-fit"><Link to="/studies"><ArrowLeft />Studies</Link></Button>
    <PageHeader title="Account" />
    <dl className="border-t border-foreground">
      <div className="grid grid-cols-[100px_1fr] gap-4 border-b border-border py-5"><dt>Name</dt><dd className="break-words">{name}</dd></div>
      <div className="grid grid-cols-[100px_1fr] gap-4 border-b border-border py-5"><dt>Email</dt><dd className="break-all">{user.email}</dd></div>
    </dl>
    <nav aria-label="Legal" className="flex gap-6 py-2">
      <Link to="/privacy" className="underline underline-offset-4">Privacy</Link>
      <Link to="/terms" className="underline underline-offset-4">Terms</Link>
    </nav>
    <div className="border-t border-border pt-6">
      <Button variant="ghost" onClick={() => void signOut().then(() => navigate("/studies"))}>Sign out</Button>
    </div>
    <div className="border-t border-border pt-6">
      <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirming(true)}>Delete account</Button>
    </div>
    <AlertDialog open={confirming} onOpenChange={next => { if (!deleting) setConfirming(next); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete your account permanently?</AlertDialogTitle>
          <AlertDialogDescription>This deletes your account, all your studies and every response. This cannot be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={async event => {
              event.preventDefault();
              if (deleting) return;
              setDeleting(true);
              try {
                const { error } = await supabase.functions.invoke("delete-account", { body: {} });
                if (error) throw error;
                await signOut();
                setConfirming(false);
                toast.success("Your account has been deleted"); navigate("/studies");
              } catch { toast.error("Could not delete account. Try again."); }
              finally { setDeleting(false); }
            }}>{deleting ? "Deleting…" : "Permanently delete account"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </PageContainer>;
}