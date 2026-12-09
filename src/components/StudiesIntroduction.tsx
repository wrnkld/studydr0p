import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { IconButton } from "@/components/ui/icon-button";
import AuthDialog from "@/components/AuthDialog";
import { toast } from "sonner";
import cornerGrid from "@/assets/corner-grid.svg.asset.json";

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

  return <section aria-label="About StudyDrop" className="relative mb-8 bg-secondary p-6 sm:p-8 lg:p-10">
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -bottom-12 right-0 h-64 w-64 bg-foreground opacity-[0.04]"
        style={{ maskImage: `url(${cornerGrid.url})`, maskSize: "contain", maskRepeat: "no-repeat",
          WebkitMaskImage: `url(${cornerGrid.url})`, WebkitMaskSize: "contain", WebkitMaskRepeat: "no-repeat" }} />
    </div>
    <div className="relative min-w-0 space-y-3">
      <h1 className="text-[28px] font-medium">A simpler way to do UX research.</h1>
      <p className="text-base">Build surveys, card sorts, tree tests and first-click tests. Share a link and collect responses. Completely free.</p>
      <p className="text-base"><Link to="/examples/weeknight" className="text-primary hover:underline focus-visible:underline">Explore the example study</Link> or <button type="button" className="text-primary hover:underline focus-visible:underline" onClick={() => setAuthOpen(true)}>sign in</button> to create your own.</p>
    </div>
    <div className="absolute right-2 top-2">
      <IconButton label="Dismiss introduction" disabled={dismiss.isPending || (!!user && preference.isError)}
        onClick={() => user ? dismiss.mutate(user.id) : setVisitorDismissed(true)}><X /></IconButton>
    </div>
    <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
  </section>;
}