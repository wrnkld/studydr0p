import { cn } from "@/lib/utils";

/**
 * THE shared shell for the participant experience.
 *
 * This renders the EXACT same layout used by:
 *   - the public participant link (/s/:slug)
 *   - the Preview tab in the study builder
 *
 * One UI. One title. One description. One width. Always.
 *
 * Do NOT render a separate title/description above this shell from a parent.
 * Do NOT wrap the participant components in their own <main>/<container>.
 */
export function ParticipantShell({
  title,
  description,
  className,
  branded = false,
  children,
}: {
  title: string;
  description?: string | null;
  className?: string;
  /** Participant-facing screens end with the "Made with studydrop" link; Responses does not. */
  branded?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("w-full space-y-8", className)}>
      <header className="space-y-3 border-b border-foreground pb-8">
        <h1 className="page-title leading-tight text-foreground">
          {title}
        </h1>
        {description ? (
          <p className="whitespace-pre-wrap text-body text-foreground leading-relaxed">
            {description}
          </p>
        ) : null}
      </header>
      {children}
      {branded ? (
        <footer className="pt-8 text-center">
          <a
            href="https://studydrop.app"
            target="_blank"
            rel="noopener noreferrer"
            className="text-small text-muted-foreground hover:underline"
          >
            Made with <span className="font-[900]">studydrop</span>
          </a>
        </footer>
      ) : null}
    </div>
  );
}
