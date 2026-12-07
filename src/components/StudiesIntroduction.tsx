import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "sonner";

/** Abstract method diagrams, using the application's existing color tokens. */
function ResearchMethods() {
  return <svg viewBox="0 0 248 168" aria-hidden="true" className="h-auto w-56 shrink-0 text-foreground lg:w-64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter">
    <g transform="translate(8 8)">
      <circle cx="8" cy="8" r="7" />
      <circle cx="8" cy="8" r="3" className="fill-primary stroke-primary" />
      <circle cx="8" cy="30" r="7" />
      <circle cx="8" cy="52" r="7" />
      <path d="M28 8h58M28 30h42M28 52h50" />
    </g>
    <g transform="translate(142 8)">
      <path d="M0 0h38v24H0zM48 0h38v24H48zM48 34h38v24H48z" />
      <path d="M0 34h38v24H0z" className="fill-primary" />
      <path d="M9 12h20M57 12h20M9 46h20M57 46h20" />
    </g>
    <g transform="translate(8 102)">
      <path d="M35 0h22v16H35zM46 16v16M10 46V32h72v14M46 32v14M0 46h20v16H0zM36 46h20v16H36z" />
      <path d="M72 46h20v16H72z" className="fill-primary" />
    </g>
    <g transform="translate(142 98)">
      <path d="M0 0h86v64H0zM0 12h86" />
      <circle cx="44" cy="38" r="14" />
      <circle cx="44" cy="38" r="5" className="fill-primary stroke-primary" />
      <path d="m53 44 7 22 4-9 10-3z" className="fill-secondary" />
    </g>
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
    <ResearchMethods />
    <div className="absolute right-2 top-2">
      <IconButton label="Dismiss introduction" disabled={dismiss.isPending || (!!user && preference.isError)}
        onClick={() => user ? dismiss.mutate(user.id) : setVisitorDismissed(true)}><X /></IconButton>
    </div>
  </section>;
}