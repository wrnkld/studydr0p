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
    return <Button variant="ghost" size="sm" className="h-10 px-0 text-xs text-muted-foreground"
      onClick={() => { setSortKey(key); setSortDir(sortKey === key && sortDir === "asc" ? "desc" : "asc"); }}>
      {label}<Icon className="h-3 w-3" />
    </Button>;
  };

  const rowStyle = "relative flex min-h-16 items-center gap-4 rounded-lg px-3 py-3 text-base transition-colors hover:bg-muted/50 focus-within:bg-muted/50";
  return <PageContainer width="wide" space="lg">
    <h1 className="font-serif text-2xl font-semibold">Studies</h1>
    <section aria-label="Studies list">
      <div className="flex items-center justify-between px-3">
        {sortHeader("title", "Study")}
        <span className="hidden sm:block">{sortHeader("responses", "Responses")}</span>
      </div>
      <ul className="divide-y divide-border border-y border-border">
        <li className={rowStyle}>
          <Link to="/examples/weeknight" className="min-w-0 flex-1 truncate after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
            {WEEKNIGHT_STUDY.title}
          </Link>
          <span className="text-xs text-muted-foreground">Example</span>
          <div className="relative z-10"><DuplicateExampleButton compact /></div>
        </li>
        {sorted.map(study => <li key={study.id}>
          <Link to={`/studies/${study.id}`} className={rowStyle}>
            <span className="min-w-0 flex-1 truncate">{study.title}</span>
            <span className="hidden font-mono text-xs tabular-nums text-muted-foreground sm:inline">{study.responseCount}</span>
          </Link>
        </li>)}
      </ul>
      {(authLoading || loading) && <p className="px-3 py-6 text-base text-muted-foreground">Loading…</p>}
      {!authLoading && !loading && !user && <p className="px-3 py-6 text-base text-muted-foreground">Sign in to see your studies.</p>}
    </section>
  </PageContainer>;
}
