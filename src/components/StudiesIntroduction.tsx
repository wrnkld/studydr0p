import { useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { IconButton } from "@/components/ui/icon-button";
import { Button } from "@/components/ui/button";
import AuthDialog from "@/components/AuthDialog";

export function StudiesIntroduction() {
  const { user, loading } = useAuth();
  const [visitorDismissed, setVisitorDismissed] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);

  if (loading || user || visitorDismissed) return null;

  return <section aria-label="About StudyDrop" className="relative mb-8 border border-primary-foreground bg-background p-6 shadow-large sm:p-8 lg:p-10">
    <div className="relative min-w-0 space-y-3">
      <h1 className="text-large font-medium">A simpler way to do UX research.</h1>
      <p className="text-body">Build surveys, card sorts, tree tests and first-click tests. Share a link and collect responses. Completely free.</p>
      <div className="flex flex-wrap items-center gap-2 sm:gap-actions">
        <Button asChild><Link to="/examples/weeknight">Explore the example study</Link></Button>
        <Button type="button" variant="outline" onClick={() => setAuthOpen(true)}>Sign in</Button>
      </div>
    </div>
    <div className="absolute right-2 top-2">
      <IconButton label="Dismiss introduction" onClick={() => setVisitorDismissed(true)}><X /></IconButton>
    </div>
    <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
  </section>;
}