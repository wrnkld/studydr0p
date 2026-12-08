import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "sonner";

/** Solid geometry and deliberate negative space form abstract brand artwork. */
function GeometricArtwork() {
  return <svg viewBox="0 0 248 168" aria-hidden="true" className="h-auto w-56 shrink-0 fill-foreground lg:w-64">
    <circle cx="50" cy="48" r="38" className="fill-primary" />
    <rect x="104" y="10" width="24" height="76" />
    <path d="M152 10a38 38 0 0 1 0 76Z" />
    <path d="M12 104h88a44 44 0 0 1-88 0Z" />
    <rect x="116" y="104" width="64" height="52" className="fill-primary" />
    <circle cx="216" cy="130" r="22" />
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
    <div className="min-w-0 flex-1 space-y-3">
      <h1 className="text-4xl font-medium">UX research without the complexity.</h1>
      <p className="text-base">Create surveys, card sorts, tree tests, and first-click tests. Combine them in a single study and share it with a link.</p>
    </div>
    <GeometricArtwork />
    <div className="absolute right-2 top-2">
      <IconButton label="Dismiss introduction" disabled={dismiss.isPending || (!!user && preference.isError)}
        onClick={() => user ? dismiss.mutate(user.id) : setVisitorDismissed(true)}><X /></IconButton>
    </div>
  </section>;
}