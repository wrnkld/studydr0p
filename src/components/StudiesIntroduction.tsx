import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "sonner";

function PixelBackground() {
  return <svg viewBox="0 0 288 144" aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 h-36 w-72 fill-primary" shapeRendering="crispEdges">
    {Array.from({ length: 162 }, (_, index) => {
      const column = index % 18;
      const row = Math.floor(index / 18);
      const density = ((column + 1) / 18) ** 1.1 * ((row + 1) / 9) ** 0.7;
      // Stable, irregular thresholds fade by omission rather than transparency.
      const noise = Math.sin((column + 1) * 127.1 + (row + 1) * 311.7) * 43758.5453;
      if (noise - Math.floor(noise) >= density) return null;
      return <rect key={index} x={column * 16} y={row * 16} width="12" height="12" />;
    })}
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
    <PixelBackground />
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