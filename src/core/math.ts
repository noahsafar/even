/** Small pure numeric helpers shared across DSP, scoring, and the technique engine. */

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

export function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function stddev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) * (x - m))));
}

/** Least-squares slope of ys over index 0..n-1. */
export function slope(ys: number[]): number {
  const n = ys.length;
  if (n < 2) return 0;
  const mx = (n - 1) / 2;
  const my = mean(ys);
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - mx) * (ys[i] - my);
    den += (i - mx) * (i - mx);
  }
  return den === 0 ? 0 : num / den;
}

/** Fitted total relative change first→last sample; positive = increase. */
export function relativeTrend(ys: number[]): number {
  const n = ys.length;
  if (n < 3) return 0;
  const b = slope(ys);
  const my = mean(ys);
  const first = my - b * ((n - 1) / 2);
  if (first <= 0) return 0;
  return (b * (n - 1)) / first;
}

/** Coefficient of variation (stddev / mean), 0 when mean ≤ 0. */
export function coeffVar(xs: number[]): number {
  const m = mean(xs);
  if (m <= 0) return 0;
  return stddev(xs) / m;
}
