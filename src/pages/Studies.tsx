import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, Link as LinkIcon, Trash2 } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { WEEKNIGHT_STUDY } from "@/lib/exampleStudies";
import { LayoutContainer } from "@/components/LayoutContainer";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { exportStudyCsv } from "@/lib/exportCsv";
import { DuplicateExampleButton } from "@/components/DuplicateExampleButton";

type StudyRow = { id: string; title: string; slug: string | null; responseCount: number };
type SortKey = "title" | "responses";

export default function Studies() {
  useDocumentTitle("Studies · StudyDrop");
  const { user, loading: authLoading } = useAuth();
  const [studies, setStudies] = useState<StudyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey>("title");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [toDelete, setToDelete] = useState<StudyRow | null>(null);
  const copyLink = async (study: StudyRow) => {
    if (!study.slug) { toast.error("Open the study once to create its link"); return; }
    try { await navigator.clipboard.writeText(`${window.location.origin}/s/${study.slug}`); toast.success("Link copied"); }
    catch { toast.error("Couldn't copy the link"); }
  };
  const deleteStudy = async (study: StudyRow) => {
    const { error } = await supabase.from("studies").delete().eq("id", study.id).eq("researcher_id", user?.id ?? "");
    setToDelete(null);
    if (error) { toast.error("Couldn't delete the study"); return; }
    setStudies(rows => rows.filter(r => r.id !== study.id));
    toast.success("Study deleted");
  };

  useEffect(() => {
    let cancelled = false;
    setStudies([]);
    if (!user) { setLoading(false); return; }
    setLoading(true);
    void supabase.from("studies")
      .select("id, title, slug, responses(session_id)")
      .eq("researcher_id", user.id).order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) toast.error("Could not load studies");
        setStudies((data ?? []).map(study => ({
          id: study.id, title: study.title || "Untitled", slug: study.slug,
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
    return <Button variant="ghost" className="px-2 text-base text-foreground"
      onClick={() => { setSortKey(key); setSortDir(sortKey === key && sortDir === "asc" ? "desc" : "asc"); }}>
      {label}<Icon className="h-4 w-4" />
    </Button>;
  };

  const rowStyle = "study-list-row relative flex items-center gap-4 px-3 py-4 sm:px-5";
  const exampleCount = new Set(WEEKNIGHT_STUDY.seedResponses.map(r => r.session_id)).size;
  return <LayoutContainer as="main" className="py-8">
    <section aria-label="Studies list">
      <div className="mb-2 flex items-center justify-between px-1 sm:px-3">
        {sortHeader("title", "Study")}
        <span className="hidden sm:flex sm:pr-[104px]">{sortHeader("responses", "Responses")}</span>
      </div>
      <ul className="divide-y divide-border border-y border-foreground">
        <li className={rowStyle}>
          <div className="min-w-0 flex-1 space-y-1">
            <Link to="/examples/weeknight" className="block text-[18px] font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
              {WEEKNIGHT_STUDY.title}
            </Link>
            <span className="text-base text-muted-foreground">Example</span>
          </div>
          <span className="hidden w-20 shrink-0 text-right text-[18px] tabular-nums sm:block">{exampleCount}</span>
          <div className="relative z-10 flex w-[104px] shrink-0 justify-end"><DuplicateExampleButton /></div>
        </li>
        {sorted.map(study => <li key={study.id} className={rowStyle}>
          <Link to={`/studies/${study.id}`} className="min-w-0 flex-1 break-words text-[18px] font-medium after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
            {study.title}
          </Link>
          <span className="hidden w-20 shrink-0 text-right text-[18px] tabular-nums sm:block">{study.responseCount}</span>
          <div className="relative z-10 flex w-[104px] shrink-0 justify-end gap-1">
            <IconButton label={`Copy link to ${study.title}`} onClick={() => void copyLink(study)}><LinkIcon /></IconButton>
            <IconButton label={study.responseCount ? `Export CSV for ${study.title}` : "No responses to export yet"} disabled={!study.responseCount} onClick={() => void exportStudyCsv(study.id)}><Download /></IconButton>
            <IconButton label={`Delete ${study.title}`} onClick={() => setToDelete(study)}><Trash2 /></IconButton>
          </div>
        </li>)}
      </ul>
      {(authLoading || loading) && <p className="px-3 py-6 text-base">Loading…</p>}
      {!authLoading && !loading && !user && <p className="px-3 py-6 text-base">Sign in to see your studies.</p>}
    </section>
    <AlertDialog open={!!toDelete} onOpenChange={open => !open && setToDelete(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete "{toDelete?.title}"?</AlertDialogTitle>
          <AlertDialogDescription>This removes the study and all its responses. This can't be undone.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter className="justify-start sm:justify-start">
          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => toDelete && void deleteStudy(toDelete)}>Delete</AlertDialogAction>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </LayoutContainer>;
}
