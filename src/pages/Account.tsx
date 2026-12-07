import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { supabase } from "@/integrations/supabase/client";
import { PageContainer, PageHeader } from "@/components/study/primitives";
import { Button } from "@/components/ui/button";
import { LegalContent } from "@/components/legal/LegalContent";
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
  return <PageContainer space="lg">
    <Button asChild variant="ghost" className="-ml-3 mr-2 w-fit px-3 text-foreground"><Link to="/studies"><ArrowLeft className="h-4 w-4" strokeWidth={1.5} />Studies</Link></Button>
    <PageHeader title="Account" />
    <div className="divide-y divide-border border-y border-border">
      <div className="grid grid-cols-[100px_1fr] gap-4 py-5"><span>Name</span><span className="break-words">{name}</span></div>
      <div className="grid grid-cols-[100px_1fr] gap-4 py-5"><span>Email</span><span className="break-all">{user.email}</span></div>
      <section aria-labelledby="privacy-heading" className="grid gap-4 py-5 sm:grid-cols-[100px_1fr]">
        <h2 id="privacy-heading" className="text-base font-medium">Privacy</h2>
        <div className="min-w-0"><LegalContent type="privacy" /></div>
      </section>
      <section aria-labelledby="terms-heading" className="grid gap-4 py-5 sm:grid-cols-[100px_1fr]">
        <h2 id="terms-heading" className="text-base font-medium">Terms</h2>
        <div className="min-w-0"><LegalContent type="terms" /></div>
      </section>
      <section aria-labelledby="delete-heading" className="grid grid-cols-[100px_1fr] items-center gap-4 py-5">
        <h2 id="delete-heading" className="text-base font-medium">Uh-oh</h2>
        <div><Button variant="link" className="h-auto p-0 text-destructive hover:text-destructive" onClick={() => setConfirming(true)}>Delete account</Button></div>
      </section>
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