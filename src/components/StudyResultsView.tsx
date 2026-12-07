import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CardRow } from "@/lib/types";
import { exportStudyCsv } from "@/lib/exportCsv";
import { useStudyToolbar } from "@/components/StudyToolbarContext";
import { Link as LinkIcon, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type StudyBlock } from "@/lib/blocks";
import { BlockResults } from "@/components/study/BlockResults";

interface StudyData {
  id: string;
  title: string;
  slug: string | null;
}

interface ResponseRow {
  id: string;
  session_id: string;
  block_id: string | null;
  data: Record<string, unknown>;
  created_at: string;
}

interface Props {
  studyId: string;
}

function EmptyCopyLink({ slug }: { slug: string }) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/s/${slug}`);
    setCopied(true);
    toast.success("Link copied");
    setTimeout(() => setCopied(false), 1500);
  }, [slug]);
  return (
    <Button variant="outline" className="mt-4 gap-1.5 text-base" onClick={copy}>
      {copied ? <Check className="h-3.5 w-3.5" strokeWidth={1.5} /> : <LinkIcon className="h-3.5 w-3.5" strokeWidth={1.5} />}
      {copied ? "Copied" : "Copy link"}
    </Button>
  );
}

/**
 * Responses for one study: one section per block, each rendered with that
 * method's existing results screen. Used by the Responses tab in the builder.
 */
export default function StudyResultsView({ studyId }: Props) {
  const [study, setStudy] = useState<StudyData | null>(null);
  const [blocks, setBlocks] = useState<StudyBlock[]>([]);
  const [responses, setResponses] = useState<ResponseRow[]>([]);
  const [cards, setCards] = useState<(CardRow & { block_id: string | null })[]>([]);
  const [nodes, setNodes] = useState<{ id: string; parent_id: string | null; label: string; position: number; block_id: string | null }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!studyId) return;
    let cancelled = false;
    const load = async () => {
      const [studyRes, blocksRes, respRes, cardsRes, nodesRes] = await Promise.all([
        supabase.from("studies").select("id, title, slug").eq("id", studyId).single(),
        supabase
          .from("study_blocks")
          .select("id, study_id, position, kind, settings, rules")
          .eq("study_id", studyId)
          .order("position"),
        supabase
          .from("responses")
          .select("id, session_id, block_id, data, created_at")
          .eq("study_id", studyId),
        supabase
          .from("cards")
          .select("id, label, description, position, block_id")
          .eq("study_id", studyId)
          .order("position"),
        supabase
          .from("tree_nodes")
          .select("id, parent_id, label, position, block_id")
          .eq("study_id", studyId)
          .order("position"),
      ]);
      if (cancelled) return;
      if (studyRes.error || !studyRes.data) {
        toast.error("Study not found");
        return;
      }
      setStudy(studyRes.data as StudyData);
      setBlocks((blocksRes.data ?? []) as StudyBlock[]);
      setResponses((respRes.data ?? []) as ResponseRow[]);
      setCards((cardsRes.data ?? []) as (CardRow & { block_id: string | null })[]);
      setNodes(nodesRes.data ?? []);
      setLoading(false);
    };

    load();

    const channel = supabase
      .channel(`results-${studyId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "responses", filter: `study_id=eq.${studyId}` },
        () => load(),
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [studyId]);

  // Legacy rows without a block keep the first block of their kind.
  const ownCards = (b: StudyBlock) =>
    cards.filter((c) => c.block_id === b.id || (!c.block_id && blocks.find((x) => x.kind === b.kind)?.id === b.id));
  const ownNodes = (b: StudyBlock) =>
    nodes.filter((n) => n.block_id === b.id || (!n.block_id && blocks.find((x) => x.kind === b.kind)?.id === b.id));

  const canExport = !!study && responses.length > 0;

  // Export reads the saved study each time, so the file always matches current data.
  const { setExportCsv } = useStudyToolbar();
  useEffect(() => {
    if (!canExport) {
      setExportCsv(null);
      return;
    }
    setExportCsv(() => () => void exportStudyCsv(studyId));
    return () => setExportCsv(null);
  }, [canExport, studyId, setExportCsv]);

  if (loading || !study) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-base text-muted-foreground">
          Loading…
        </p>
      </div>
    );
  }

  if (responses.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-base font-normal text-foreground">No responses yet</p>
        <p className="mt-1 text-base text-muted-foreground">
          Share your study link with participants to start collecting data.
        </p>
        {study.slug && <EmptyCopyLink slug={study.slug} />}
      </div>
    );
  }

  return (
    <BlockResults studyId={study.id} blocks={blocks} responses={responses} cardsFor={ownCards} nodesFor={ownNodes} />
  );
}
