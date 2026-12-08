import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "sonner";

/** One aligned sequence communicates the builder's modular structure. */
function StudyBuilderDiagram() {
  return <svg viewBox="0 0 248 168" aria-hidden="true" className="h-auto w-56 shrink-0 text-foreground lg:w-64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="miter">
    <path d="M124 40v16m0 32v16m0 32v16" />
    <g>
      <path d="M60 8h128v32H60zM84 8v32" />
      <path d="M68 20h8v8h-8z" className="fill-primary" />
      <path d="M96 20h64m-64 8h40" />
    </g>
    <g>
      <path d="M60 56h128v32H60zM84 56v32" />
      <path d="M68 68h8v8h-8zM96 68h24v8H96zM128 68h24v8h-24z" />
      <path d="M160 68h16v8h-16z" className="fill-primary" />
    </g>
    <g>
      <path d="M60 104h128v32H60zM84 104v32" />
      <path d="M68 116h8v8h-8zM96 116h64m-64 8h48" />
    </g>
    <path d="M120 152h8v8h-8z" className="fill-primary" />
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
    <StudyBuilderDiagram />
    <div className="absolute right-2 top-2">
      <IconButton label="Dismiss introduction" disabled={dismiss.isPending || (!!user && preference.isError)}
        onClick={() => user ? dismiss.mutate(user.id) : setVisitorDismissed(true)}><X /></IconButton>
    </div>
  </section>;
}