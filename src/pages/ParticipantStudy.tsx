import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { supabase } from "@/integrations/supabase/client";
import { StudyType } from "@/lib/types";
import { toast } from "sonner";
import BlockRunner from "@/components/study/BlockRunner";
import type { StudyBlock } from "@/lib/blocks";
import { ParticipantShell } from "@/components/study/ParticipantShell";
import { PageContainer } from "@/components/study/primitives";

interface StudyData {
  id: string;
  title: string;
  description: string | null;
  type: StudyType;
  status: string;
  config: unknown;
}

export default function ParticipantStudy() {
  const { slug } = useParams();
  const [study, setStudy] = useState<StudyData | null>(null);
  const [blocks, setBlocks] = useState<StudyBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<"not_found" | "closed" | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [done, setDone] = useState(false);
  useDocumentTitle(study?.title ?? "Study");

  // Load the study.
  useEffect(() => {
    if (!slug) return;
    (async () => {
      const { data, error: e } = await supabase
        .from("studies")
        .select("id, title, description, type, status, config")
        .eq("slug", slug)
        .maybeSingle();
      if (e || !data) {
        setError("not_found");
        setLoading(false);
        return;
      }
      const { data: blockRows } = await supabase
        .from("study_blocks")
        .select("id, study_id, position, kind, settings, rules")
        .eq("study_id", data.id)
        .order("position");
      setBlocks((blockRows ?? []) as StudyBlock[]);
      setStudy(data as StudyData);
      setLoading(false);
    })();
  }, [slug]);

  // Auto-start the session as soon as the study is loaded — no welcome screen.
  // The participant link drops people directly into the study, just like the
  // Preview tab in the builder. One UI for both.
  useEffect(() => {
    if (!study || sessionId) return;
    let cancelled = false;
    (async () => {
      const ua = navigator.userAgent;
      const isMobile = /Mobi|Android|iPhone/.test(ua);
      const { data, error: e } = await supabase
        .from("sessions")
        .insert({
          study_id: study.id,
          metadata: { device: isMobile ? "mobile" : "desktop", ua },
        })
        .select("id")
        .single();
      if (cancelled) return;
      if (e || !data) {
        toast.error("Could not start session");
        return;
      }
      setSessionId(data.id);
      setStartedAt(Date.now());
    })();
    return () => {
      cancelled = true;
    };
  }, [study, sessionId]);

  if (loading) {
    return (
      <PageContainer space="md" className="pt-6 sm:pt-8">
        <ParticipantShell title="Loading…">
          <p className="text-base text-muted-foreground">One moment.</p>
        </ParticipantShell>
      </PageContainer>
    );
  }

  if (error === "not_found") {
    return (
      <PageContainer space="md" className="pt-6 sm:pt-8">
        <ParticipantShell title="Study not found">
          <p className="text-muted-foreground">This link doesn't lead anywhere.</p>
        </ParticipantShell>
      </PageContainer>
    );
  }

  if (error === "closed") {
    return (
      <PageContainer space="md" className="pt-6 sm:pt-8">
        <ParticipantShell title="This study is closed">
          <p className="text-muted-foreground">
            Thanks for your interest — the researcher is no longer collecting responses.
          </p>
        </ParticipantShell>
      </PageContainer>
    );
  }

  if (!study) return null;

  if (done) {
    return (
      <PageContainer space="md" className="pt-16 sm:pt-24">
        <ParticipantShell
          title="Thank you!"
          description="Your response has been recorded."
          className="text-center [&_header]:border-0 [&_header]:pb-0 [&_h1]:text-[48px] [&_h1]:font-[700] sm:[&_h1]:text-[64px]"
        >
          <div aria-hidden="true" className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-[3px] border-primary-foreground bg-background shadow-primary-rest">
            <svg viewBox="0 0 48 48" className="h-12 w-12 text-primary" fill="none">
              <path d="m10 24 9 9 19-19" stroke="currentColor" strokeWidth="5" strokeLinecap="square" strokeLinejoin="miter" />
            </svg>
          </div>
        </ParticipantShell>
      </PageContainer>
    );
  }

  if (!sessionId) return null;

  const body = (
    <BlockRunner
      study={study}
      blocks={blocks}
      sessionId={sessionId}
      startedAt={startedAt}
      onDone={() => setDone(true)}
    />
  );

  return (
    <PageContainer space="md" className="pt-6 sm:pt-8">
      <ParticipantShell title={study.title} description={study.description}>
        {body}
      </ParticipantShell>
    </PageContainer>
  );
}
