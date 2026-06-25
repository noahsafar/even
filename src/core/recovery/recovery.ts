/**
 * Per-muscle recovery. Whole-body readiness (WHOOP) is old news; because EVEN
 * knows which muscles each set loaded AND how hard they were pushed (volume +
 * measured RIR), it can say "your pecs aren't recovered — don't bench today."
 *
 * Model: each session deposits a fatigue "cost" on the muscles it trained;
 * residual fatigue decays exponentially with a recovery time-constant. Readiness
 * is 100 minus the summed residual. Pure functions over Session history.
 */

import { clamp, mean } from '../math';
import { musclesFor, type MuscleGroup, MUSCLE_LABEL } from '../library/muscles';
import type { Session } from '../types';

const HOUR = 3_600_000;
/** Recovery time-constant (hours). ~36h → roughly back by 72h, like real DOMS. */
export const TAU_HOURS = 36;
/** Reps of direct work that count as a fully fatiguing session for a muscle. */
const FULL_VOLUME = 36;
/** Only sessions within this window still contribute residual fatigue. */
const LOOKBACK_HOURS = 120;

export type ReadinessStatus = 'ready' | 'caution' | 'fatigued';

export interface MuscleReadiness {
  muscle: MuscleGroup;
  label: string;
  readiness: number; // 0..100
  status: ReadinessStatus;
  hoursSince: number | null; // null = never trained
  lastTrainedAt: number | null;
}

/** Fatigue cost (0..1) a session deposited on a given muscle group. */
function sessionCost(s: Session, muscle: MuscleGroup): number {
  const sets = s.sets.filter((set) => musclesFor(set.exerciseId).trained.includes(muscle));
  if (sets.length === 0) return 0;
  const volume = sets.reduce((n, set) => n + set.repCount, 0);
  const volNorm = clamp(volume / FULL_VOLUME, 0, 1);
  // How hard those sets were pushed — lower measured RIR = more fatiguing.
  const avgRIR = mean(sets.map((set) => set.autoreg?.endRIR ?? 3));
  const hardness = clamp((4 - avgRIR) / 4, 0, 1);
  return clamp(volNorm * (0.5 + 0.5 * hardness), 0, 1);
}

function status(readiness: number): ReadinessStatus {
  if (readiness >= 75) return 'ready';
  if (readiness >= 50) return 'caution';
  return 'fatigued';
}

export function readinessFor(sessions: Session[], muscle: MuscleGroup, now: number): MuscleReadiness {
  let residual = 0;
  let lastTrainedAt: number | null = null;
  for (const s of sessions) {
    const hoursSince = (now - s.startedAt) / HOUR;
    if (hoursSince < 0 || hoursSince > LOOKBACK_HOURS) continue;
    const cost = sessionCost(s, muscle);
    if (cost <= 0) continue;
    if (lastTrainedAt == null || s.startedAt > lastTrainedAt) lastTrainedAt = s.startedAt;
    residual += cost * Math.exp(-hoursSince / TAU_HOURS);
  }
  const readiness = Math.round(100 * (1 - clamp(residual, 0, 1)));
  return {
    muscle,
    label: MUSCLE_LABEL[muscle],
    readiness,
    status: status(readiness),
    hoursSince: lastTrainedAt == null ? null : Math.round((now - lastTrainedAt) / HOUR),
    lastTrainedAt,
  };
}

const ALL_MUSCLES: MuscleGroup[] = ['quads', 'glutes', 'hamstrings', 'chest', 'delts', 'back', 'arms'];

/** Readiness for every muscle group, least-recovered first. */
export function muscleReadiness(sessions: Session[], now: number): MuscleReadiness[] {
  return ALL_MUSCLES.map((m) => readinessFor(sessions, m, now)).sort((a, b) => a.readiness - b.readiness);
}

/** The least-recovered muscle among those a lift would train (for "skip today?"). */
export function leastReadyForExercise(
  sessions: Session[],
  exerciseId: string,
  now: number
): MuscleReadiness {
  const trained = musclesFor(exerciseId).trained;
  return trained
    .map((m) => readinessFor(sessions, m, now))
    .sort((a, b) => a.readiness - b.readiness)[0];
}
