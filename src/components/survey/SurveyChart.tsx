// Shared survey question visualization used by SurveyResults
// (which renders both real studies and canned examples).
//
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Stat } from "@/components/study/primitives";
import { percentShares } from "@/lib/format";



const AXIS_COLOR = "hsl(var(--chart-axis))";
const GRID_COLOR = "hsl(var(--chart-grid))";
const CHART_HEIGHT = 240;
// Tight margins so the plotted area uses the full container width.
const CHART_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 };

const barConfig = {
  value: { label: "Responses", color: "hsl(var(--chart-1))" },
} satisfies ChartConfig;

export type CountMap = Record<string, number>;

// ---------- public components ----------

export function ChoiceChart({
  options,
  counts,
  total,
}: {
  options: string[];
  counts: CountMap;
  total: number;
}) {
  // Always show all configured options, including zero-count ones, in given order.
  const data = options.map((label) => ({ label, value: counts[label] ?? 0 }));
  // Append any extras (answers that aren't in `options`).
  Object.keys(counts).forEach((k) => {
    if (!options.includes(k)) data.push({ label: k, value: counts[k] });
  });

  if (data.length === 0) {
    return <p className="text-base text-foreground">No answers.</p>;
  }

  const max = Math.max(...data.map((d) => d.value), 1);
  const domainMax = Math.max(total, max, 1);
  const shares = percentShares(data.map((d) => d.value), total);

  return (
    <ul className="w-full space-y-3">
      {data.map((d, i) => {
        const widthPct = (d.value / domainMax) * 100;
        const pct = shares[i];
        return (
          <li key={d.label} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-base">
              <span className="truncate font-normal">{d.label}</span>
              <span className="shrink-0 tabular-nums text-foreground">
                {d.value} · {pct}%
              </span>
            </div>
            <div className="h-6 w-full overflow-hidden bg-chart-grid">
              <div
                className="h-full border-r border-foreground bg-chart-1"
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ScaleChart({
  min,
  max,
  counts,
}: {
  min: number;
  max: number;
  counts: CountMap;
}) {
  const data = [];
  for (let n = min; n <= max; n++) {
    const key = String(n);
    data.push({ score: key, value: counts[key] ?? 0 });
  }
  const maxCount = Math.max(...data.map((d) => d.value), 1);
  const total = data.reduce((s, d) => s + d.value, 0);
  const avg =
    total > 0
      ? data.reduce((s, d) => s + Number(d.score) * d.value, 0) / total
      : 0;

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="shrink-0 sm:w-32">
        <Stat
          label="Average"
          value={
            <>
              {avg.toFixed(1)}
              <span className="ml-1 text-base font-normal text-foreground">
                / {max}
              </span>
            </>
          }
          className="py-0"
        />
      </div>
      <ChartContainer
        config={barConfig}
        className="aspect-auto w-full flex-1"
        style={{ height: CHART_HEIGHT }}
      >
        <BarChart data={data} margin={CHART_MARGIN}>
          <CartesianGrid vertical={false} stroke={GRID_COLOR} />
          <XAxis
            dataKey="score"
            stroke={AXIS_COLOR}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            stroke={AXIS_COLOR}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            width={32}
          />
          <ChartTooltip
            content={
              <ChartTooltipContent
                formatter={(value) => (
                   <div className="flex w-full justify-between gap-4">
                     <span>Responses</span>
                     <span className="font-normal tabular-nums">{value}</span>
                  </div>
                )}
              />
            }
          />
          <Bar
            dataKey="value"
            fill="var(--color-value)"
            isAnimationActive={false}
          />
        </BarChart>
      </ChartContainer>
    </div>
  );
}

export function TextResponses({ responses }: { responses: string[] }) {
  if (responses.length === 0) {
    return <p className="text-base text-foreground">No answers.</p>;
  }
  return (
    <ul className="w-full space-y-3">
      {responses.map((r, i) => (
        <li key={i} className="border-l-2 pl-4 text-base leading-relaxed">
          {r}
        </li>
      ))}
    </ul>
  );
}
