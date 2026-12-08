import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "sonner";

function BlockComposition() {
  return <svg viewBox="0 0 288 144" aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 h-36 w-72 fill-primary" shapeRendering="crispEdges">
    <rect x="224" y="32" width="32" height="32" />
    <rect x="160" y="72" width="96" height="32" />
    <rect x="96" y="112" width="120" height="32" />
    <rect x="224" y="112" width="32" height="32" />
  </svg>;
}

export function StudiesIntroduction() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [visitorDismissed, setVisitorDismissed] = useState(false);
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

  return <section aria-label="About StudyDrop" className="relative mb-8 flex flex-col items-start gap-8 bg-secondary p-6 sm:flex-row sm:items-center sm:p-8 lg:gap-12 lg:p-10">
    <BlockComposition />
    <div className="relative min-w-0 flex-1 self-stretch space-y-3">
      <h1 className="text-4xl font-medium">UX research without the complexity.</h1>
      <p className="text-base">Build studies with surveys, card sorts, tree tests, and first-click tests. Share a link and collect responses.</p>
    </div>
    <div className="absolute right-2 top-2">
      <IconButton label="Dismiss introduction" disabled={dismiss.isPending || (!!user && preference.isError)}
        onClick={() => user ? dismiss.mutate(user.id) : setVisitorDismissed(true)}><X /></IconButton>
    </div>
  </section>;
}