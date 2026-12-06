import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { WEEKNIGHT_STUDY } from "@/lib/exampleStudies";
import { PageContainer } from "@/components/study/primitives";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { DuplicateExampleButton } from "@/components/DuplicateExampleButton";

type StudyRow = { id: string; title: string; responseCount: number };
type SortKey = "title" | "responses";

export default function Studies() {
  useDocumentTitle("Studies · StudyDrop");
  const { user, loading: authLoading } = useAuth();
  const [studies, setStudies] = useState<StudyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>("title");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    let cancelled = false;
    setStudies([]);
    if (!user) { setLoading(false); return; }
    setLoading(true);
    void supabase.from("studies")
      .select("id, title, responses(session_id)")
      .eq("researcher_id", user.id).order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) toast.error("Could not load studies");
        setStudies((data ?? []).map(study => ({
          id: study.id, title: study.title || "Untitled",
          // One participant can answer several blocks; count participants, not rows.
          responseCount: new Set((study.responses ?? []).map(r => r.session_id)).size,
        })));
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [user]);

  const sorted = [...studies].sort((a, b) => {
    const value = (row: StudyRow) => sortKey === "responses" ? row.responseCount :
      row.title.toLowerCase();
    const av = value(a), bv = value(b);
    return (av < bv ? -1 : av > bv ? 1 : 0) * (sortDir === "asc" ? 1 : -1);
  });
  const sortHeader = (key: SortKey, label: string) => {
    const Icon = sortKey !== key ? ArrowUpDown : sortDir === "asc" ? ArrowUp : ArrowDown;
    return <Button variant="ghost" size="sm" className="px-2 text-xs text-foreground"
      onClick={() => { setSortKey(key); setSortDir(sortKey === key && sortDir === "asc" ? "desc" : "asc"); }}>
      {label}<Icon className="h-4 w-4" />
    </Button>;
  };

  const rowStyle = "study-list-row relative flex min-h-24 items-center gap-4 px-3 py-5 sm:px-5";
  const exampleCount = new Set(WEEKNIGHT_STUDY.seedResponses.map(r => r.session_id)).size;
  const blockCounts = WEEKNIGHT_STUDY.blocks.map(b => WEEKNIGHT_STUDY.seedResponses.filter(r => r.block_id === b.id).length);
  return <PageContainer width="wide" space="lg">
    <header className="flex items-baseline justify-between pb-8 sm:pb-12">
      <h1 className="text-4xl font-medium">Studies</h1>
      {user && <span className="text-xs tabular-nums">{studies.length} {studies.length === 1 ? "study" : "studies"}</span>}
    </header>
    <section aria-label="Studies list">
      <div className="mb-2 flex items-center justify-between px-1 sm:px-3">
        {sortHeader("title", "Study")}
        <span className="hidden sm:block">{sortHeader("responses", "Responses")}</span>
      </div>
      <ul className="divide-y divide-border border-y border-foreground">
        <li className={rowStyle}>
          <div className="min-w-0 flex-1 space-y-1">
            <Link to="/examples/weeknight" className="block text-xl font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
              {WEEKNIGHT_STUDY.title}
            </Link>
            <span className="text-xs">Example</span>
          </div>
          <div className="row-data hidden h-12 w-20 items-end gap-1 sm:flex" role="img" aria-label="Sample responses by block">
            {blockCounts.map((count, i) => <span key={WEEKNIGHT_STUDY.blocks[i].id} className={i === 0 ? "w-3 bg-primary" : "w-3 bg-foreground"} style={{ height: `${count / Math.max(...blockCounts, 1) * 100}%` }} />)}
          </div>
          <span className="hidden w-20 text-right text-xl tabular-nums sm:block">{exampleCount}</span>
          <div className="relative z-10"><DuplicateExampleButton /></div>
        </li>
        {sorted.map(study => <li key={study.id}>
          <Link to={`/studies/${study.id}`} className={rowStyle}>
            <span className="min-w-0 flex-1 break-words text-xl font-medium">{study.title}</span>
            <span className="hidden w-20 shrink-0 text-right text-xl tabular-nums sm:block">{study.responseCount}</span>
            <span className="hidden w-8 sm:block" aria-hidden />
          </Link>
        </li>)}
      </ul>
      {(authLoading || loading) && <p className="px-3 py-6 text-base">Loading…</p>}
      {!authLoading && !loading && !user && <p className="px-3 py-6 text-base">Sign in to see your studies.</p>}
    </section>
  </PageContainer>;
}
