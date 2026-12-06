import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { PageContainer } from "@/components/study/primitives";

/** Creates one empty "Untitled" study and opens it. Guarded against repeated inserts. */
export default function NewStudy() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const started = useRef(false);

  useEffect(() => {
    if (!user || started.current) return;
    started.current = true;
    void supabase
      .from("studies")
      .insert({ researcher_id: user.id, title: "Untitled", type: "survey", config: {} })
      .select("id")
      .single()
      .then(({ data, error }) => {
        if (error || !data) {
          toast.error(error?.message ?? "Failed to create study");
          navigate("/studies", { replace: true });
          return;
        }
        navigate(`/studies/${data.id}`, { replace: true });
      });
  }, [user, navigate]);

  return (
    <PageContainer width="wide">
      <p className="py-24 text-center text-base text-muted-foreground">Creating study…</p>
    </PageContainer>
  );
}
