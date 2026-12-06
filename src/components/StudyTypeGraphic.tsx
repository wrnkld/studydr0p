import type { StudyType } from "@/lib/types";

/** Simple drawings of each research method, drawn with theme tokens. */
export default function StudyTypeGraphic({ type }: { type: StudyType }) {
  const line = "hsl(var(--foreground))";
  const soft = "hsl(var(--background))";
  const faint = "hsl(var(--muted-foreground) / 0.35)";
  return <svg viewBox="0 0 160 100" className="h-full w-full" aria-hidden fill="none" stroke={line} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
    {type === "card_sort" && <>
      <rect x="18" y="22" width="52" height="60" rx="6" fill={soft} />
      <rect x="90" y="22" width="52" height="60" rx="6" fill={soft} />
      {[32, 46, 60].map(y => <rect key={y} x="26" y={y} width="36" height="9" rx="3" fill={faint} stroke="none" />)}
      <rect x="98" y="32" width="36" height="9" rx="3" fill={faint} stroke="none" />
      <rect x="70" y="8" width="36" height="12" rx="3" fill={soft} transform="rotate(-8 88 14)" />
    </>}
    {type === "survey" && <>
      <rect x="30" y="12" width="100" height="78" rx="6" fill={soft} />
      {[30, 50, 70].map((y, i) => <g key={y}>
        <circle cx="46" cy={y} r="5" fill={i === 1 ? line : soft} />
        <rect x="58" y={y - 3} width={i === 1 ? 52 : 40} height="6" rx="3" fill={faint} stroke="none" />
      </g>)}
    </>}
    {type === "tree_test" && <>
      <path d="M80 26v14M80 40H40v14M80 40h40v14M120 54v14M120 68H100M120 68h20" />
      <rect x="62" y="12" width="36" height="14" rx="4" fill={soft} />
      <rect x="22" y="54" width="36" height="14" rx="4" fill={soft} />
      <rect x="102" y="54" width="36" height="14" rx="4" fill={line} />
      <circle cx="100" cy="76" r="4" fill={soft} /><circle cx="140" cy="76" r="4" fill={soft} />
    </>}
    {type === "first_click" && <>
      <rect x="20" y="14" width="120" height="74" rx="6" fill={soft} />
      <path d="M20 28h120" />
      <rect x="30" y="38" width="44" height="40" rx="4" fill={faint} stroke="none" />
      <rect x="84" y="38" width="46" height="8" rx="3" fill={faint} stroke="none" />
      <circle cx="104" cy="64" r="12" strokeDasharray="3 3" />
      <path d="M104 60l12 10-6 1 3 7-3 1-3-7-4 4z" fill={line} />
    </>}
  </svg>;
}
