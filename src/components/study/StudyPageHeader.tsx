import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Check,
  Download,
  Link as LinkIcon,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LayoutContainer } from "@/components/LayoutContainer";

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
  backTo = "/studies",
  backLabel = "Studies",
  tabs,
  activeTab,
  onTabChange,
  shareUrl,
  blockCount = 0,
  onExport,
  onDelete,
  onBeforeShare,
  onBackToEditing,
  actions,
  className,
}: {
  backTo?: string;
  backLabel?: string;
  tabs: StudyPageTab<T>[];
  activeTab: T;
  onTabChange: (next: T) => void;
  shareUrl?: string | null;
  blockCount?: number;
  onExport?: (() => void) | null;
  onDelete?: (() => void) | null;
  /** Saves pending edits and returns anything that must be fixed before the link can be shared. */
  onBeforeShare?: () => Promise<string[] | void>;
  onBackToEditing?: () => void;
  actions?: ReactNode;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [preparingShare, setPreparingShare] = useState(false);
  const [issues, setIssues] = useState<string[]>([]);
  const returnToEditing = useRef(false);
  const copy = async () => {
    if (!shareUrl) return;
    try { await navigator.clipboard.writeText(shareUrl); }
    catch { toast.error("Couldn't copy the link. Select and copy it below."); return; }
    setCopied(true);
    toast.success("Link copied");
    setTimeout(() => setCopied(false), 1500);
  };

  const iconBtn = "text-foreground";

  return (
    <div
      className={cn(
        "sticky top-16 z-30 w-full border-b border-border bg-card",
        className,
      )}
    >
      <LayoutContainer className="flex min-h-14 flex-wrap items-center justify-between gap-x-3">
        <div className="flex min-w-fit flex-1 items-center gap-1">
          <Button asChild variant="ghost" className="-ml-3 mr-2 px-3 text-foreground">
            <Link to={backTo}><ArrowLeft className="h-4 w-4" strokeWidth={1.5} />{backLabel}</Link>
          </Button>
          <Tabs className="min-w-fit flex-1 self-stretch" value={activeTab} onValueChange={value => {
            const tab = tabs.find(tab => tab.value === value);
            if (tab) onTabChange(tab.value);
          }}>
            <TabsList aria-label="Study views" baseline={false}>
              {tabs.map(tab => <TabsTrigger key={tab.value} value={tab.value}>{tab.label}</TabsTrigger>)}
            </TabsList>
          </Tabs>
        </div>

        {/* Actions — right */}
        <div className="flex shrink-0 items-center gap-actions py-2">
          {actions}
          {shareUrl && (
            <Tooltip disableHoverableContent>
              <TooltipTrigger asChild>
                <span className="inline-flex shrink-0" tabIndex={blockCount === 0 ? 0 : undefined}>
            <Button className="disabled:border-input disabled:bg-transparent disabled:text-muted-foreground disabled:shadow-none disabled:opacity-100" disabled={blockCount === 0 || preparingShare} onClick={async () => {
              setPreparingShare(true);
              try { setIssues((await onBeforeShare?.()) || []); setSharing(true); }
              catch { toast.error("Couldn't save your latest changes. Try sharing again."); }
              finally { setPreparingShare(false); }
            }}>Share</Button>
                </span>
              </TooltipTrigger>
              {blockCount === 0 && <TooltipContent side="bottom">Add a block to share this study</TooltipContent>}
            </Tooltip>
          )}
          {onExport && (
            <IconButton label="Export CSV" className={iconBtn} onClick={onExport}><Download /></IconButton>
          )}
          {onDelete && (
            <IconButton label="Delete study" className={iconBtn} onClick={onDelete}><Trash2 /></IconButton>
          )}
        </div>
      </LayoutContainer>
      <Dialog open={sharing} onOpenChange={setSharing}>
        <DialogContent aria-describedby={undefined} className="w-[calc(100%-2rem)] rounded-lg" onCloseAutoFocus={event => {
          if (returnToEditing.current) {
            returnToEditing.current = false;
            if (onBackToEditing) { event.preventDefault(); onBackToEditing(); }
          }
        }}>
          <DialogHeader><DialogTitle>{issues.length ? "Not ready to share" : "Share"}</DialogTitle></DialogHeader>
          {issues.length ? <>
            <p className="text-body text-foreground">Participants would hit an unfinished step. Fix these first:</p>
            <ul className="list-disc space-y-1 pl-5 text-body text-foreground">{issues.map((i) => <li key={i}>{i}</li>)}</ul>
            <div><Button variant="outline" onClick={() => { returnToEditing.current = true; setSharing(false); }}>Back to editing</Button></div>
          </> : <>
          <Input aria-label="Participant link" readOnly value={shareUrl ?? ""} onFocus={(e) => e.target.select()} />
          <div className="flex flex-wrap gap-2">
            <Button onClick={copy}>{copied ? <Check className="h-4 w-4" /> : <LinkIcon className="h-4 w-4" />}{copied ? "Copied" : "Copy link"}</Button>
            <Button variant="outline" asChild><a href={shareUrl ?? ""} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" />Open study</a></Button>
          </div>
          </>}
        </DialogContent>
      </Dialog>
    </div>
  );
}

