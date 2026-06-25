/**
 * The verification half of the closed loop — the flywheel. Pick the user's
 * primary weak point from their history, then measure its trend over weeks so we
 * can PROVE it's closing: "left side was 14% behind; three weeks later it's 4%."
 * Pure functions over Session history.
 */

import { mean } from '../math';
import type { Session } from '../types';

const WEEK = 7 * 86_400_000;

/** Faults whose closing is measured as left/right imbalance percent. */
export function isImbalanceFault(faultId: string): boolean {
  return faultId.endsWith('_underactive') && faultId !== 'glute_underactive'
    ? true
    : faultId.endsWith('_dominant');
}

/** The most frequent real correction across history — the thing to fix first. */
export function primaryWeakPoint(sessions: Session[]): string | null {
  const counts = new Map<string, number>();
  for (const s of sessions) {
    for (const set of s.sets) {
      const id = set.topCorrection?.id;
      if (!id || id === 'clean') continue;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return top ? top[0] : null;
}

export interface WeakPointPoint {
  at: number;
  value: number;
}

export interface WeakPointProgress {
  faultId: string;
  metricKind: 'imbalance' | 'fault_rate';
  baseline: number; // earliest-window value (worse)
  current: number; // recent-window value (hopefully better)
  target: number; // the "fixed" threshold
  closing: boolean;
  /** % of the gap to target that has been closed, 0..100. */
  closedPct: number;
  series: WeakPointPoint[];
  weeks: number;
  occurrences: number;
}

/** Per-session value of the weak-point metric (lower = better for both kinds). */
function sessionValue(s: Session, faultId: string, kind: 'imbalance' | 'fault_rate'): number | null {
  if (s.sets.length === 0) return null;
  if (kind === 'imbalance') {
    return mean(s.sets.map((set) => set.visual.leadDeltaPct));
  }
  const hits = s.sets.filter((set) => set.topCorrection?.id === faultId).length;
  return (100 * hits) / s.sets.length;
}

/**
 * Track a weak point's metric over time. Imbalance faults use measured L/R
 * delta; everything else uses how often the fault still shows up per set.
 */
export function weakPointProgress(sessions: Session[], faultId: string): WeakPointProgress | null {
  const kind: 'imbalance' | 'fault_rate' = isImbalanceFault(faultId) ? 'imbalance' : 'fault_rate';
  const target = kind === 'imbalance' ? 5 : 10;

  const sorted = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  const series: WeakPointPoint[] = [];
  let occurrences = 0;
  for (const s of sorted) {
    const v = sessionValue(s, faultId, kind);
    if (v == null) continue;
    series.push({ at: s.startedAt, value: v });
    occurrences += s.sets.filter((set) => set.topCorrection?.id === faultId).length;
  }
  if (series.length < 2) return null;

  // Compare an early window to a recent one (thirds, min one each).
  const third = Math.max(1, Math.floor(series.length / 3));
  const baseline = mean(series.slice(0, third).map((p) => p.value));
  const current = mean(series.slice(-third).map((p) => p.value));

  const gap = Math.max(0, baseline - target);
  const closed = Math.max(0, baseline - current);
  const closedPct = gap > 0 ? Math.min(100, Math.round((closed / gap) * 100)) : current <= target ? 100 : 0;
  const weeks = Math.max(1, Math.round((series[series.length - 1].at - series[0].at) / WEEK));

  return {
    faultId,
    metricKind: kind,
    baseline,
    current,
    target,
    closing: current < baseline - 0.5,
    closedPct,
    series,
    weeks,
    occurrences,
  };
}
