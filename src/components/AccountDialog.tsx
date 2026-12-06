import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";

export function AccountDialog({ open, onOpenChange, name }: { open: boolean; onOpenChange: (open: boolean) => void; name: string }) {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => { if (!open || !user) setConfirming(false); }, [open, user]);
  if (!user) return null;
  return <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} className="w-[calc(100%-2rem)] rounded-lg sm:max-w-sm">
        <DialogHeader><DialogTitle className="font-serif text-xl">Account</DialogTitle></DialogHeader>
        <dl className="space-y-4 text-base">
          <div><dt className="text-muted-foreground">Name</dt><dd className="break-words">{name}</dd></div>
          <div><dt className="text-muted-foreground">Email</dt><dd className="break-all">{user.email}</dd></div>
        </dl>
        <div className="border-t border-border pt-4">
          <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setConfirming(true)}><Trash2 />Delete account</Button>
        </div>
      </DialogContent>
    </Dialog>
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
                setConfirming(false); onOpenChange(false);
                toast.success("Your account has been deleted"); navigate("/studies");
              } catch { toast.error("Could not delete account. Try again."); }
              finally { setDeleting(false); }
            }}>{deleting ? "Deleting…" : "Permanently delete account"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </>;
}