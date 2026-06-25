/**
 * Muscle dimensions (EMG): effort, balance, firing. These fold in the old
 * symmetry/activation logic — symmetry is now the `balance` dimension.
 */

import { clamp } from '../../math';
import type { DimScore } from '../../types';
import { extractFeatures } from '../features';
import type { RepInput, ScoreContext } from '../types';

const EPS = 1e-6;

/** Muscle-stream confidence is set by electrode contact quality. */
function muscleConf(ctx: ScoreContext): number {
  return clamp(Math.min(ctx.contactQuality.L, ctx.contactQuality.R), 0, 1);
}

/** effort: did you actually work? Mean/peak activation vs the lift's expected. */
export function scoreEffort(rep: RepInput, ctx: ScoreContext): DimScore {
  const f = extractFeatures(rep);
  const expected = ctx.exercise.technique.expectedActivation;
  const score = clamp((f.actMean / Math.max(expected, EPS)) * 100, 0, 100);
  return { dimension: 'effort', score, conf: muscleConf(ctx) };
}

/** balance: left/right effort symmetry, 100 = perfectly even. */
export function scoreBalance(rep: RepInput, ctx: ScoreContext): DimScore {
  const f = extractFeatures(rep);
  const symmetry = 100 * (1 - Math.abs(f.actL - f.actR) / Math.max(f.actL + f.actR, EPS));
  return { dimension: 'balance', score: clamp(symmetry, 0, 100), conf: muscleConf(ctx) };
}

/** Lag (ms) above which firing timing is fully penalized. */
export const FIRING_FULL_LAG_MS = 250;

/** firing: do both sides fire together? Penalize EMG onset lag between sides. */
export function scoreFiring(rep: RepInput, ctx: ScoreContext): DimScore {
  const lag = Math.abs(rep.onsetLagMs);
  const score = clamp(100 * (1 - lag / FIRING_FULL_LAG_MS), 0, 100);
  // Firing needs a clean onset on both sides; bad contact erodes confidence more.
  return { dimension: 'firing', score, conf: muscleConf(ctx) * 0.9 };
}

/** leadingSide + leadDeltaPct, used by the balance fault detector. */
export const EVEN_THRESHOLD_PCT = 4;

export function leadOf(rep: RepInput): {
  leadingSide: 'L' | 'R' | 'even';
  leadDeltaPct: number;
} {
  const f = extractFeatures(rep);
  const avg = (f.actL + f.actR) / 2;
  const leadDeltaPct = avg < EPS ? 0 : (100 * Math.abs(f.actL - f.actR)) / avg;
  if (leadDeltaPct < EVEN_THRESHOLD_PCT) return { leadingSide: 'even', leadDeltaPct };
  return { leadingSide: f.actL > f.actR ? 'L' : 'R', leadDeltaPct };
}
