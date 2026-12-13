import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { IconButton } from "@/components/ui/icon-button";
import { Button } from "@/components/ui/button";
import AuthDialog from "@/components/AuthDialog";
import { toast } from "sonner";

export function StudiesIntroduction() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [visitorDismissed, setVisitorDismissed] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const key = ["studies-introduction", user?.id];
  const preference = useQuery({
    queryKey: key,
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("researchers")
        .select("studies_intro_dismissed").eq("id", user!.id).single();
      if (error) throw error;
      return data.studies_intro_dismissed;
    },
  });
  const dismiss = useMutation({
    mutationFn: async (userId: string) => {
      const { data, error } = await supabase.from("researchers")
        .update({ studies_intro_dismissed: true }).eq("id", userId)
        .select("studies_intro_dismissed").single();
      if (error) throw error;
      return data.studies_intro_dismissed;
    },
    onSuccess: (dismissed, userId) => {
      const savedKey = ["studies-introduction", userId];
      queryClient.setQueryData(savedKey, dismissed);
      void queryClient.invalidateQueries({ queryKey: savedKey });
    },
    onError: () => toast.error("Couldn't save that preference. Please try again."),
  });

  if (loading || (user ? preference.isPending || preference.data === true : visitorDismissed)) return null;

  return <section aria-label="About StudyDrop" className="relative mb-8 border border-primary-foreground bg-background p-6 shadow-large sm:p-8 lg:p-10">
    <div className="relative min-w-0 space-y-3">
      <h1 className="text-large font-medium">A simpler way to do UX research.</h1>
      <p className="text-body">Build surveys, card sorts, tree tests and first-click tests. Share a link and collect responses. Completely free.</p>
      <div className="flex flex-wrap items-center gap-2 sm:gap-actions">
        <Button asChild><Link to="/examples/weeknight">Explore the example study</Link></Button>
        <Button type="button" variant="outline" onClick={() => setAuthOpen(true)}>Sign in</Button>
      </div>
    </div>
    <div className="absolute right-2 top-2">
      <IconButton label="Dismiss introduction" disabled={dismiss.isPending || (!!user && preference.isError)}
        onClick={() => user ? dismiss.mutate(user.id) : setVisitorDismissed(true)}><X /></IconButton>
    </div>
    <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
  </section>;
}