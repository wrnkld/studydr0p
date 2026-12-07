/** "1 response", "2 responses" — one place for count wording. */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/**
 * Whole-number percentages of `total` (defaults to the sum of the counts).
 * When the counts are mutually exclusive outcomes that make up the whole total,
 * the shares are adjusted (largest remainder) so they add up to exactly 100.
 * Overlapping counts, such as multi-select answers, are each rounded on their own.
 */
export function percentShares(counts: number[], total?: number): number[] {
  const sum = counts.reduce((a, b) => a + b, 0);
  const whole = total ?? sum;
  if (whole <= 0) return counts.map(() => 0);
  const exact = counts.map((c) => (c / whole) * 100);
  if (sum !== whole) return exact.map((e) => Math.round(e));
  const shares = exact.map((e) => Math.floor(e));
  let left = 100 - shares.reduce((a, b) => a + b, 0);
  const order = exact
    .map((e, i) => ({ i, frac: e - Math.floor(e), count: counts[i] }))
    .sort((a, b) => b.frac - a.frac || b.count - a.count || a.i - b.i);
  for (const { i, frac } of order) {
    if (left <= 0 || frac === 0) break;
    shares[i] += 1;
    left -= 1;
  }
  return shares;
}
