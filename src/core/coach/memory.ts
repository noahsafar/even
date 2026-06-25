/**
 * A coach that remembers YOU. Not generic tips — lines grounded in your own
 * history: a problem you've turned around, a months-long pattern, a PR worth
 * celebrating. This is what turns a gadget into a relationship. The notes are
 * structured + carry their own sentence (like fault cueText); the app shows the
 * top one on Home and after a workout. Pure over Session history.
 */

import { mean } from '../math';
import { getExercise } from '../library/exercises';
import { primaryWeakPoint, weakPointProgress } from '../corrective/weakpoint';
import type { Session, Side } from '../types';

const DAY = 86_400_000;

export type MemoryNoteKind =
  | 'first_time'
  | 'pr'
  | 'even_streak'
  | 'improving'
  | 'regress'
  | 'weakpoint_closing'
  | 'consistency';

export interface MemoryNote {
  kind: MemoryNoteKind;
  priority: number;
  message: string;
}

function meanLead(s: Session): number {
  return s.sets.length ? mean(s.sets.map((x) => x.visual.leadDeltaPct)) : 0;
}
function sessionTechnique(s: Session): number {
  return s.sets.length ? mean(s.sets.map((x) => x.techniqueScore)) : 0;
}
function bestTechnique(s: Session): number {
  return s.sets.length ? Math.max(...s.sets.map((x) => x.techniqueScore)) : 0;
}
function sideWord(s: Side): string {
  return s === 'L' ? 'left' : 'right';
}

function streakDays(sessions: Session[], now: number): number {
  const days = new Set(sessions.map((s) => new Date(s.startedAt).toDateString()));
  let streak = 0;
  let cursor = days.has(new Date(now).toDateString()) ? now : now - DAY;
  if (!days.has(new Date(cursor).toDateString())) return 0;
  while (days.has(new Date(cursor).toDateString())) {
    streak++;
    cursor -= DAY;
  }
  return streak;
}

/** Which side was historically the STRONG one in the early sessions (weak = other). */
function historicalStrongSide(early: Session[]): Side | null {
  let l = 0;
  let r = 0;
  for (const s of early)
    for (const set of s.sets) {
      if (set.visual.leadingSide === 'L') l++;
      else if (set.visual.leadingSide === 'R') r++;
    }
  if (l === 0 && r === 0) return null;
  return l >= r ? 'L' : 'R';
}

/** All memory notes that apply, highest-priority first. */
export function coachMemory(sessions: Session[], now: number): MemoryNote[] {
  const notes: MemoryNote[] = [];
  if (sessions.length === 0) return notes;

  const sorted = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  const last = sorted[sorted.length - 1];

  if (sorted.length === 1) {
    notes.push({
      kind: 'first_time',
      priority: 4,
      message: `First session in the books. A few more and I'll start spotting your patterns.`,
    });
    return notes;
  }

  // --- PR in the most recent session (technique) ---
  const prior = sorted.slice(0, -1);
  const priorBestTech = Math.max(0, ...prior.flatMap((s) => s.sets.map((x) => x.techniqueScore)));
  if (bestTechnique(last) > priorBestTech && priorBestTech > 0) {
    notes.push({
      kind: 'pr',
      priority: 9,
      message: `That ${getExercise(last.exerciseId).name} set was your cleanest yet — ${Math.round(bestTechnique(last))} technique. New best.`,
    });
  }

  // --- a problem you've turned around (even streak) ---
  let evenStreak = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (meanLead(sorted[i]) < 6) evenStreak++;
    else break;
  }
  const early = sorted.slice(0, Math.max(1, Math.floor(sorted.length / 2)));
  const usedToBeBad = mean(early.map(meanLead)) >= 10;
  const strong = historicalStrongSide(early);
  if (evenStreak >= 2 && usedToBeBad && strong) {
    const weak = strong === 'L' ? 'R' : 'L';
    notes.push({
      kind: 'even_streak',
      priority: 8,
      message: `${evenStreak} sessions running your ${sideWord(weak)} side held even — that used to be your weak point. It's not anymore.`,
    });
  }

  // --- weak point closing ---
  const wp = primaryWeakPoint(sessions);
  if (wp) {
    const prog = weakPointProgress(sessions, wp);
    if (prog && prog.closing && prog.closedPct >= 20) {
      const unit = prog.metricKind === 'imbalance' ? '%' : '% of sets';
      notes.push({
        kind: 'weakpoint_closing',
        priority: 7,
        message: `You're closing it: ${Math.round(prog.baseline)}${unit} → ${Math.round(prog.current)}${unit} over ${prog.weeks} week${prog.weeks > 1 ? 's' : ''}. Keep the accessory work in.`,
      });
    }
  }

  // --- multi-week technique trend ---
  if (sorted.length >= 4) {
    const half = Math.floor(sorted.length / 2);
    const olderAvg = mean(sorted.slice(0, half).map(sessionTechnique));
    const recentAvg = mean(sorted.slice(half).map(sessionTechnique));
    const delta = recentAvg - olderAvg;
    if (delta >= 3) {
      notes.push({
        kind: 'improving',
        priority: 6,
        message: `Your technique's trending up — about +${Math.round(delta)} over the last few weeks. The reps are paying off.`,
      });
    } else if (delta <= -3) {
      notes.push({
        kind: 'regress',
        priority: 6,
        message: `Technique's slipped a touch lately (−${Math.round(-delta)}). Let's tighten it back up this week.`,
      });
    }
  }

  // --- consistency ---
  const streak = streakDays(sessions, now);
  if (streak >= 3) {
    notes.push({
      kind: 'consistency',
      priority: 5,
      message: `${streak} days straight. This is exactly how it's supposed to look — show up, bank the work.`,
    });
  }

  return notes.sort((a, b) => b.priority - a.priority);
}

/** The single most resonant line for the home hero / post-workout recap. */
export function topCoachLine(sessions: Session[], now: number): string | null {
  return coachMemory(sessions, now)[0]?.message ?? null;
}
