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
  workspace = false,
  className,
  children,
}: {
  title: string;
  description?: string | null;
  workspace?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("w-full space-y-8", !workspace && "max-w-4xl", className)}>
      <header className="space-y-3 border-b border-foreground pb-8">
        <h1 className="text-4xl font-semibold leading-tight font-sans text-foreground">
          {title}
        </h1>
        {description ? (
          <p className="whitespace-pre-wrap max-w-2xl text-base text-foreground leading-relaxed">
            {description}
          </p>
        ) : null}
      </header>
      {children}
    </div>
  );
}
