/**
 * Injury early-warning. The danger isn't one bad rep — it's a pattern that
 * quietly persists: one side compensating week after week, or a safety fault
 * (rounding back) that keeps recurring. Flag it BEFORE it's an injury. This is
 * the prehab/rehab value: spotting the slow drift a single session can't show.
 * Pure functions over Session history.
 */

import { mean } from '../math';
import type { Session, Side } from '../types';

const DAY = 86_400_000;
const WEEK = 7 * DAY;

export interface EarlyWarning {
  kind: 'compensation' | 'safety_recurring';
  severity: 'watch' | 'high';
  weeks: number;
  side?: Side;
  faultId?: string;
  leadPct?: number;
  count?: number;
  message: string;
}

const COMP_LEAD_PCT = 8; // sustained imbalance above this is a compensation flag
const COMP_MIN_SESSIONS = 3;
const SAFETY_FAULTS = new Set(['spine_flexion']);

function sideWord(s: Side): string {
  return s === 'L' ? 'left' : 'right';
}

/**
 * All active warnings, most severe first. Looks back ~3–4 weeks of sessions.
 */
export function earlyWarnings(sessions: Session[], now: number): EarlyWarning[] {
  const warnings: EarlyWarning[] = [];
  const recent = sessions
    .filter((s) => s.startedAt >= now - 28 * DAY && s.sets.length > 0)
    .sort((a, b) => a.startedAt - b.startedAt);

  // --- persistent one-sided compensation ---
  if (recent.length >= COMP_MIN_SESSIONS) {
    const perSession = recent.map((s) => ({
      at: s.startedAt,
      lead: mean(s.sets.map((set) => set.visual.leadDeltaPct)),
      // weak side = the side NOT leading (leadingSide is the stronger side)
      strong: majoritySide(s),
    }));
    const meanLead = mean(perSession.map((p) => p.lead));
    const strongCounts = { L: 0, R: 0 };
    for (const p of perSession) if (p.strong) strongCounts[p.strong]++;
    const dominantStrong: Side = strongCounts.L >= strongCounts.R ? 'L' : 'R';
    const consistency = Math.max(strongCounts.L, strongCounts.R) / perSession.length;

    if (meanLead >= COMP_LEAD_PCT && consistency >= 0.7) {
      const weak: Side = dominantStrong === 'L' ? 'R' : 'L';
      const weeks = Math.max(1, Math.round((perSession[perSession.length - 1].at - perSession[0].at) / WEEK));
      warnings.push({
        kind: 'compensation',
        severity: meanLead >= 14 ? 'high' : 'watch',
        weeks,
        side: weak,
        leadPct: Math.round(meanLead),
        message: `Your ${sideWord(weak)} side has been quietly compensating for about ${weeks} week${weeks > 1 ? 's' : ''} — ~${Math.round(meanLead)}% behind. Worth some single-side work before it becomes a problem.`,
      });
    }
  }

  // --- recurring safety fault ---
  const safetyByFault = new Map<string, number>();
  for (const s of recent) {
    const ids = new Set<string>();
    for (const set of s.sets) {
      const id = set.topCorrection?.id;
      if (id && SAFETY_FAULTS.has(id)) ids.add(id);
      for (const f of set.faults) if (f.severity === 'safety') ids.add(f.id);
    }
    for (const id of ids) safetyByFault.set(id, (safetyByFault.get(id) ?? 0) + 1);
  }
  for (const [faultId, count] of safetyByFault) {
    if (count >= 2) {
      warnings.push({
        kind: 'safety_recurring',
        severity: 'high',
        weeks: Math.max(1, Math.round((recent[recent.length - 1].startedAt - recent[0].startedAt) / WEEK)),
        faultId,
        count,
        message: `A safety-level fault (${faultId.replace(/_/g, ' ')}) has shown up in ${count} recent sessions — ease the load and clean it up before pushing again.`,
      });
    }
  }

  const rank = { high: 0, watch: 1 } as const;
  return warnings.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

/** The side that led (was stronger) in the majority of a session's sets. */
function majoritySide(s: Session): Side | null {
  let l = 0;
  let r = 0;
  for (const set of s.sets) {
    if (set.visual.leadingSide === 'L') l++;
    else if (set.visual.leadingSide === 'R') r++;
  }
  if (l === 0 && r === 0) return null;
  return l >= r ? 'L' : 'R';
}
