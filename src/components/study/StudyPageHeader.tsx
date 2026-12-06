import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Download,
  Link as LinkIcon,
  Trash2,
  Share2,
  MoreHorizontal,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { StudyType } from "@/lib/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const TYPE_LABEL: Record<StudyType, string> = {
  card_sort: "Card sort",
  survey: "Survey",
  first_click: "First click",
  tree_test: "Tree test",
  
};

export interface StudyPageTab<T extends string = string> {
  value: T;
  label: string;
}

/**
 * Local page header that lives at the top of every study detail page.
 * Provides the page's "spine": back chip · type kicker · underline tabs ·
 * right-aligned icon actions (copy / export / delete).
 *
 * Title is intentionally NOT rendered here — it lives in ParticipantShell
 * beneath, so that Preview tab and /s/:slug stay byte-identical.
 */
export function StudyPageHeader<T extends string>({
  type,
  backTo = "/studies",
  backLabel = "Studies",
  tabs,
  activeTab,
  onTabChange,
  shareUrl,
  onExport,
  onDelete,
  onBeforeShare,
  className,
}: {
  type?: StudyType;
  backTo?: string;
  backLabel?: string;
  tabs: StudyPageTab<T>[];
  activeTab: T;
  onTabChange: (next: T) => void;
  shareUrl?: string | null;
  onExport?: (() => void) | null;
  onDelete?: (() => void) | null;
  onBeforeShare?: () => Promise<void>;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [preparingShare, setPreparingShare] = useState(false);
  const copy = async () => {
    if (!shareUrl) return;
    try { await navigator.clipboard.writeText(shareUrl); }
    catch { toast.error("Couldn't copy the link. Select and copy it below."); return; }
    setCopied(true);
    toast.success("Link copied");
    setTimeout(() => setCopied(false), 1500);
  };

  const iconBtn = "text-muted-foreground hover:text-foreground";

  return (
    <div
      className={cn(
        "sticky top-16 z-30 w-full border-b border-border bg-card",
        className,
      )}
    >
      <div className="container max-w-5xl flex min-h-16 flex-wrap items-center justify-between gap-x-3 px-5 sm:px-8">
        <div className="-ml-3 flex min-w-0 items-center gap-1">
          <Button asChild variant="ghost" className="mr-2 h-10 px-3 text-muted-foreground hover:text-foreground">
            <Link to={backTo}><ArrowLeft className="h-4 w-4" strokeWidth={1.5} />{backLabel}</Link>
          </Button>
          {tabs.map((t) => {
            const active = t.value === activeTab;
            return (
              <Button
                variant="ghost"
                key={t.value}
                type="button"
                onClick={() => onTabChange(t.value)}
                className={cn(
                  "relative h-16 rounded-none px-3 text-base font-medium transition-colors hover:bg-transparent",
                  active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-x-2 -bottom-px h-[2px] bg-foreground transition-opacity",
                    active ? "opacity-100" : "opacity-0",
                  )}
                />
              </Button>
            );
          })}
        </div>

        {/* Actions — right */}
        <div className="flex shrink-0 items-center gap-1 py-2">
          {shareUrl && (
            <Button disabled={preparingShare} onClick={async () => {
              setPreparingShare(true);
              try { await onBeforeShare?.(); setSharing(true); }
              catch { toast.error("Couldn't save your latest changes. Try sharing again."); }
              finally { setPreparingShare(false); }
            }}><Share2 className="h-4 w-4" />Share study</Button>
          )}
          {onExport && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Export CSV"
                  className={iconBtn}
                  onClick={() => onExport()}
                >
                  <Download className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">Export CSV</TooltipContent>
            </Tooltip>
          )}
          {onDelete && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Study actions" className={iconBtn}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end"><DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => onDelete()}><Trash2 className="mr-2 h-4 w-4" />Delete study</DropdownMenuItem></DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
      <Dialog open={sharing} onOpenChange={setSharing}>
        <DialogContent aria-describedby={undefined} className="w-[calc(100%-2rem)] rounded-lg">
          <DialogHeader><DialogTitle className="font-serif text-xl">Share study</DialogTitle></DialogHeader>
          <Input aria-label="Participant link" readOnly value={shareUrl ?? ""} onFocus={(e) => e.target.select()} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={copy}>{copied ? <Check className="h-4 w-4" /> : <LinkIcon className="h-4 w-4" />}{copied ? "Copied" : "Copy link"}</Button>
            <Button variant="outline" asChild><a href={shareUrl ?? ""} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Open study</a></Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

