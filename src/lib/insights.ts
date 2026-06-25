/**
 * Product insights derived from a user's session history — the motivational
 * layer (streaks, personal bests, "are you evening out?", your focus area).
 * Pure functions over core types; no React/RN.
 */

import { mean } from '@/core/math';
import type { Session } from '@/core/types';
import { FAULT_FOCUS, faultLabel } from './faultLabels';

const DAY = 86_400_000;

function dayKey(ts: number): string {
  return new Date(ts).toDateString();
}

/** Consecutive calendar days (ending today or yesterday) with a workout. */
export function currentStreak(sessions: Session[], now: number): number {
  if (sessions.length === 0) return 0;
  const days = new Set(sessions.map((s) => dayKey(s.startedAt)));
  let streak = 0;
  // Allow the streak to be "alive" if they trained today OR yesterday.
  let cursor = days.has(dayKey(now)) ? now : now - DAY;
  if (!days.has(dayKey(cursor))) return 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor -= DAY;
  }
  return streak;
}

export function sessionTechnique(s: Session): number {
  return s.sets.length ? mean(s.sets.map((x) => x.techniqueScore)) : 0;
}

/** How many sets of a given lift the user has logged today (for the day plan). */
export function setsTodayFor(sessions: Session[], exerciseId: string, now: number): number {
  const today = dayKey(now);
  let n = 0;
  for (const s of sessions) {
    if (dayKey(s.startedAt) !== today) continue;
    for (const set of s.sets) if (set.exerciseId === exerciseId) n += 1;
  }
  return n;
}

/** Best single-set technique score on a lift (a personal record). */
export function personalBest(sessions: Session[], exerciseId?: string): number | null {
  let best: number | null = null;
  for (const s of sessions) {
    if (exerciseId && s.exerciseId !== exerciseId) continue;
    for (const set of s.sets) if (best === null || set.techniqueScore > best) best = set.techniqueScore;
  }
  return best;
}

export interface WeightPR {
  exerciseId: string;
  heaviestLoad: number; // max load logged on the lift
  heaviestReps: number; // reps on that heaviest set
  est1RM: number; // best Epley estimate across all sets (load × (1 + reps/30))
  achievedAt: number; // when the heaviest set happened
}

/**
 * Per-lift weight personal records from logged load. Heaviest set, plus a best
 * estimated 1-rep-max (Epley) across all sets. Lifts with no logged load are
 * skipped. Returns one PR per lift, heaviest first.
 */
export function weightPRs(sessions: Session[]): WeightPR[] {
  const byLift = new Map<string, WeightPR>();
  for (const s of sessions) {
    for (const set of s.sets) {
      if (set.load == null || set.load <= 0) continue;
      const reps = Math.max(1, set.repCount);
      const e1rm = Math.round(set.load * (1 + reps / 30));
      const cur = byLift.get(set.exerciseId);
      if (!cur) {
        byLift.set(set.exerciseId, {
          exerciseId: set.exerciseId,
          heaviestLoad: set.load,
          heaviestReps: reps,
          est1RM: e1rm,
          achievedAt: set.startedAt,
        });
        continue;
      }
      if (set.load > cur.heaviestLoad) {
        cur.heaviestLoad = set.load;
        cur.heaviestReps = reps;
        cur.achievedAt = set.startedAt;
      }
      if (e1rm > cur.est1RM) cur.est1RM = e1rm;
    }
  }
  return [...byLift.values()].sort((a, b) => b.heaviestLoad - a.heaviestLoad);
}

export interface TechniqueTrend {
  delta: number; // recent avg − previous-window avg
  recent: number;
}

/** Compare the recent window of workouts to the previous one. */
export function techniqueTrend(sessions: Session[], now: number, windowDays = 14): TechniqueTrend | null {
  if (sessions.length < 2) return null;
  const recent = sessions.filter((s) => s.startedAt >= now - windowDays * DAY);
  const prev = sessions.filter(
    (s) => s.startedAt < now - windowDays * DAY && s.startedAt >= now - 2 * windowDays * DAY
  );
  if (recent.length === 0 || prev.length === 0) return null;
  const r = mean(recent.map(sessionTechnique));
  const p = mean(prev.map(sessionTechnique));
  return { delta: r - p, recent: r };
}

/** Are the sides evening out? Compares recent imbalance to older. */
export function evennessTrend(
  sessions: Session[]
): { recentLeadPct: number; improving: boolean; delta: number } | null {
  if (sessions.length < 3) return null;
  const lead = (s: Session) => mean(s.sets.map((x) => x.visual.leadDeltaPct));
  const sorted = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  const half = Math.floor(sorted.length / 2);
  const older = mean(sorted.slice(0, half).map(lead));
  const recent = mean(sorted.slice(half).map(lead));
  return { recentLeadPct: recent, improving: recent < older - 0.5, delta: older - recent };
}

export interface FocusArea {
  faultId: string;
  label: string;
  focus: string;
  count: number;
}

/** The most frequent root-cause correction across history → the thing to work on. */
export function focusArea(sessions: Session[]): FocusArea | null {
  const counts = new Map<string, number>();
  for (const s of sessions) {
    for (const set of s.sets) {
      const id = set.topCorrection.id;
      if (id === 'clean') continue;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (!top) return null;
  return {
    faultId: top[0],
    label: faultLabel(top[0]),
    focus: FAULT_FOCUS[top[0]] ?? faultLabel(top[0]),
    count: top[1],
  };
}

export interface Insights {
  totalSessions: number;
  totalSets: number;
  streak: number;
  best: number | null;
  trend: TechniqueTrend | null;
  evenness: ReturnType<typeof evennessTrend>;
  focus: FocusArea | null;
  lastSession: Session | null;
  /** A single friendly headline summarizing recent progress. */
  headline: string;
}

export function computeInsights(sessions: Session[], now: number): Insights {
  const sorted = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  const last = sorted[sorted.length - 1] ?? null;
  const trend = techniqueTrend(sessions, now);
  const evenness = evennessTrend(sessions);
  const focus = focusArea(sessions);

  let headline = 'Strap on the pods and bank your first set.';
  if (sessions.length === 1) {
    headline = 'First session logged — a few more and we’ll start spotting trends.';
  } else if (evenness?.improving) {
    headline = `You’re evening out — ${evenness.delta.toFixed(0)}% less imbalance than when you started.`;
  } else if (trend && trend.delta >= 2) {
    headline = `Technique is trending up — +${trend.delta.toFixed(0)} over your last couple of weeks.`;
  } else if (trend && trend.delta <= -2) {
    headline = `Technique dipped a little lately — let’s tighten it back up.`;
  } else if (focus) {
    headline = `This week’s focus: ${focus.focus.toLowerCase()}.`;
  } else if (last) {
    headline = 'Consistent work. Keep the groove.';
  }

  return {
    totalSessions: sessions.length,
    totalSets: sessions.reduce((n, s) => n + s.sets.length, 0),
    streak: currentStreak(sessions, now),
    best: personalBest(sessions),
    trend,
    evenness,
    focus,
    lastSession: last,
    headline,
  };
}
