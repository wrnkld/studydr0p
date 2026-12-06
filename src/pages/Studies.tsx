import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { STUDY_TYPE_META, type StudyType } from "@/lib/types";
import { EXAMPLE_STUDIES } from "@/lib/exampleStudies";
import { PageContainer } from "@/components/study/primitives";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

type StudyRow = { id: string; title: string; type: StudyType; responseCount: number };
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
      .select("id, title, type, responses(session_id)")
      .eq("researcher_id", user.id).order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) toast.error("Could not load studies");
        setStudies((data ?? []).map(study => ({
          id: study.id, title: study.title || "Untitled", type: study.type as StudyType,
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

  return <PageContainer width="wide" space="lg">
    <section aria-labelledby="examples-heading">
      <h1 id="examples-heading" className="font-serif text-2xl font-semibold">Examples</h1>
      <p className="mt-2 text-base text-muted-foreground">Try one as a participant and see its results.</p>
      <ul className="mt-6 border-t border-border">
        {EXAMPLE_STUDIES.map(study => <li key={study.id} className="border-b border-border">
          <Link to={`/examples/${study.id}`} className="flex items-baseline gap-4 rounded-lg py-4 text-base hover:bg-muted/50">
            <span className="min-w-0 flex-1 truncate">{study.title}</span>
            <span className="font-mono text-xs text-muted-foreground">{STUDY_TYPE_META[study.type].label}</span>
          </Link>
        </li>)}
      </ul>
    </section>
    <h2 className="mb-4 mt-16 font-serif text-2xl font-semibold">Your studies</h2>
    {authLoading || loading ? <p className="py-10 text-base text-muted-foreground">Loading…</p> :
      studies.length === 0 ? <p className="py-6 text-base text-muted-foreground">{user ? "No studies yet. Use New study to make your first one." : "Sign in to see your studies."}</p> :
      <table className="w-full table-fixed text-left">
        <thead><tr className="border-b border-border">
          <th className="w-full font-medium sm:w-3/5">{sortHeader("title", "Study")}</th>
          <th className="hidden text-right font-medium sm:table-cell">{sortHeader("responses", "Responses")}</th>
        </tr></thead>
        <tbody>{sorted.map(study => <tr key={study.id} className="border-b border-border">
          <td><Link to={`/studies/${study.id}`} className="block truncate rounded-lg py-4 pr-4 text-base hover:bg-muted/50">{study.title}</Link></td>
          <td className="hidden text-right font-mono text-xs tabular-nums text-muted-foreground sm:table-cell">{study.responseCount}</td>
        </tr>)}</tbody>
      </table>}
  </PageContainer>;
}
