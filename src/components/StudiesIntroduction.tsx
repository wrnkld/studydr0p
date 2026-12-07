import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "sonner";

/** Hand-drawn vector artwork; colors inherit the application's existing tokens. */
function StudySheets() {
  return <svg viewBox="0 0 224 152" aria-hidden="true" className="h-auto w-24 shrink-0 text-foreground sm:w-40 md:w-48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <g transform="rotate(-12 80 75)">
      <path d="M34 20h92v112H34z" className="fill-background" />
      <path d="M46 34h38m-38 7h25M46 56h65M46 67h65M46 78h65" />
      <circle cx="50" cy="95" r="4" className="fill-primary" /><path d="m48 95 2 2 4-5m7 3h36M46 114h38" />
    </g>
    <g transform="rotate(7 136 77)">
      <path d="M91 23h91l13 13v100H91z" className="fill-background" />
      <path d="M182 23v13h13M103 39h39m-39 7h25" />
      <path d="M104 58v37h70" />
      <path d="M114 95V80h11v15" />
      <path d="M135 95V70h11v25z" className="fill-primary" />
      <path d="M157 95V60h11v35" className="fill-primary" />
      <path d="M104 110h27m-27 7h17m31-7h24m-24 7h17" />
    </g>
    <path d="M20 131h13m-6-6v12M199 58l9-9m-9 0h9v9" />
    <circle cx="203" cy="111" r="4" className="fill-primary" />
    <path d="m49 143 12-3m5-1 12-3" />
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

  return <section aria-label="About StudyDrop" className="relative mb-6 flex items-center gap-3 py-3 pr-8 sm:gap-6">
    <div className="min-w-0 flex-[0_1_auto] space-y-1.5">
      <h1 className="text-4xl font-medium">Less guessing. More asking.</h1>
      <p className="text-base">Create a study, share a link, and see what people do.</p>
    </div>
    <StudySheets />
    <div className="absolute right-0 top-0">
      <IconButton label="Dismiss introduction" disabled={dismiss.isPending || (!!user && preference.isError)}
        onClick={() => user ? dismiss.mutate(user.id) : setVisitorDismissed(true)}><X /></IconButton>
    </div>
  </section>;
}