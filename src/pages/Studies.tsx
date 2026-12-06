import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { STUDY_TYPE_META, type StudyType } from "@/lib/types";
import { EXAMPLE_STUDIES } from "@/lib/exampleStudies";
import { PageContainer } from "@/components/study/primitives";
import NewStudyMenu from "@/components/NewStudyMenu";
import AuthDialog from "@/components/AuthDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";

type StudyRow = { id: string; title: string; type: StudyType; responseCount: number };
type SortKey = "title" | "type" | "responses";

export default function Studies() {
  useDocumentTitle("Studies · StudyDrop");
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [studies, setStudies] = useState<StudyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showExamples, setShowExamples] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [destination, setDestination] = useState("/studies");
  const [sortKey, setSortKey] = useState<SortKey>("title");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    let cancelled = false;
    setStudies([]);
    if (!user) { setLoading(false); return; }
    setLoading(true);
    void supabase.from("studies")
      .select("id, title, type, responses(count)")
      .eq("researcher_id", user.id).order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) toast.error("Could not load studies");
        setStudies((data ?? []).map(study => ({
          id: study.id, title: study.title || "Untitled", type: study.type as StudyType,
          responseCount: study.responses?.[0]?.count ?? 0,
        })));
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [user]);

  const sorted = [...studies].sort((a, b) => {
    const value = (row: StudyRow) => sortKey === "responses" ? row.responseCount :
      sortKey === "type" ? STUDY_TYPE_META[row.type].label.toLowerCase() : row.title.toLowerCase();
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
    <div className="mb-8 flex items-center justify-between gap-4">
      <h1 className="font-serif text-4xl font-semibold">Studies</h1>
      <NewStudyMenu onSelect={type => {
        const next = `/studies/new?type=${type}`;
        if (user) navigate(next);
        else { setDestination(next); setAuthOpen(true); }
      }} />
    </div>
    {authLoading || loading ? <p className="py-10 text-base text-muted-foreground">Loading…</p> :
      studies.length === 0 ? <p className="py-10 text-base text-muted-foreground">No studies yet.</p> :
      <table className="w-full table-fixed text-left">
        <thead><tr className="border-b border-border">
          <th className="w-full font-medium sm:w-3/5">{sortHeader("title", "Study")}</th>
          <th className="hidden font-medium sm:table-cell">{sortHeader("type", "Type")}</th>
          <th className="hidden text-right font-medium sm:table-cell">{sortHeader("responses", "Responses")}</th>
        </tr></thead>
        <tbody>{sorted.map(study => <tr key={study.id} className="border-b border-border">
          <td><Link to={`/studies/${study.id}`} className="block truncate rounded-lg py-4 pr-4 text-base hover:bg-muted/50">{study.title}</Link></td>
          <td className="hidden font-mono text-xs text-muted-foreground sm:table-cell">{STUDY_TYPE_META[study.type].label}</td>
          <td className="hidden text-right font-mono text-xs tabular-nums text-muted-foreground sm:table-cell">{study.responseCount}</td>
        </tr>)}</tbody>
      </table>}
    <section className="mt-12">
      <label className="inline-flex cursor-pointer items-center gap-2 text-base text-muted-foreground">
        <Checkbox checked={showExamples} onCheckedChange={checked => setShowExamples(checked === true)} />Examples
      </label>
      {showExamples && <ul className="mt-4 space-y-1">
        {EXAMPLE_STUDIES.map(study => <li key={study.id}>
          <Button asChild variant="ghost" className="h-auto w-full justify-start whitespace-normal px-2 py-3 text-left">
            <Link to={`/examples/${study.id}`}>{study.title}</Link>
          </Button>
        </li>)}
      </ul>}
    </section>
    <AuthDialog open={authOpen} onOpenChange={setAuthOpen} onAuthed={() => navigate(destination)} />
  </PageContainer>;
}
