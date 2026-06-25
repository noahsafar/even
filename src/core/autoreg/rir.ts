/**
 * Auto-regulation — the highest-skill thing a great coach does, and the thing a
 * camera or wristband physically cannot: measure TRUE reps-in-reserve from how
 * the muscle is actually responding, instead of asking you to guess.
 *
 * The signal is velocity-based-training, made honest by the pods: as a set nears
 * failure the concentric (lifting) phase slows and activation can't be sustained.
 * We read the loss from the set's fastest rep to the most recent and map it to
 * reps left — then make the in-set call ("two left, push" / "last good rep").
 *
 * Pure + deterministic; the live pipeline calls this after every rep.
 */

import { clamp } from '../math';
import type { AutoregCall, AutoregResult } from '../types';

/** The per-rep signals auto-regulation reads (a subset of RepAnalysis). */
export interface RIRInput {
  effort: number; // 0..1 mean activation this rep
  concentricMs: number; // lifting-phase duration (bar speed ∝ 1/this)
  techniqueScore: number; // 0..100, to catch form breaking before failure
}

export interface RIREstimate {
  rir: number; // integer reps-in-reserve, 0..5
  velocityLossPct: number; // concentric-speed loss, fastest rep → recent, %
  call: AutoregCall;
  confidence: number; // 0..1, grows with reps + signal magnitude
}

/** Velocity loss (fraction) at which the lift is ~at failure — VBT consensus. */
export const LOSS_AT_FAILURE = 0.25;
/** Below this last-rep technique score, form is breaking → stop regardless of RIR. */
export const FORM_FAILURE_SCORE = 50;
const MIN_REPS = 2;

function speedOf(r: RIRInput): number {
  return r.concentricMs > 0 ? 1000 / r.concentricMs : 0;
}

/** Estimate reps-in-reserve from the reps completed so far in the set. */
export function estimateRIR(reps: RIRInput[]): RIREstimate {
  if (reps.length < MIN_REPS) {
    return { rir: 5, velocityLossPct: 0, call: 'build', confidence: 0.2 };
  }

  const speeds = reps.map(speedOf);
  // Baseline = the fastest of the first few (freshest) reps.
  const baseline = Math.max(...speeds.slice(0, Math.min(3, speeds.length)));
  // Current = smoothed over the last couple of reps (rejects single-rep noise).
  const tail = speeds.slice(-2);
  const current = tail.reduce((a, b) => a + b, 0) / tail.length;
  const velLoss = baseline > 0 ? clamp((baseline - current) / baseline, 0, 1) : 0;

  // Activation fade is a secondary, corroborating signal.
  const efforts = reps.map((r) => r.effort);
  const peakEffort = Math.max(...efforts);
  const lastEffort = efforts[efforts.length - 1];
  const effortFade = peakEffort > 0 ? clamp((peakEffort - lastEffort) / peakEffort, 0, 1) : 0;

  const lossCombined = clamp(0.8 * velLoss + 0.2 * effortFade, 0, 1);
  const rir = Math.round(clamp(5 * (1 - lossCombined / LOSS_AT_FAILURE), 0, 5));

  const lastTech = reps[reps.length - 1].techniqueScore;
  let call: AutoregCall;
  if (lastTech < FORM_FAILURE_SCORE) call = 'stop';
  else if (rir <= 0) call = 'last_good';
  else if (rir <= 2) call = 'push';
  else call = 'build';

  const confidence = clamp(0.3 + 0.08 * reps.length + 0.4 * lossCombined, 0, 0.95);
  return { rir, velocityLossPct: Math.round(velLoss * 100), call, confidence };
}

/** Did the last rep hold acceptable form (vs grinding into breakdown)? */
function techniqueHeld(reps: RIRInput[]): boolean {
  if (reps.length === 0) return true;
  return reps[reps.length - 1].techniqueScore >= 55;
}

/**
 * The full set-level auto-regulation result: where the set ended (RIR, velocity
 * loss, failure) and what to do with the load next time. The load advice is the
 * coach's call — push when you left reps in the tank, hold when dialed in, back
 * off when form broke before failure.
 */
export function analyzeAutoreg(reps: RIRInput[]): AutoregResult {
  const est = estimateRIR(reps);
  const held = techniqueHeld(reps);
  const reachedFailure = est.rir <= 0;

  let advice: AutoregResult['advice'] = 'hold';
  let steps = 0;
  if (!held) {
    advice = 'reduce';
    steps = -1;
  } else if (est.rir >= 3) {
    advice = 'increase';
    steps = 1;
  }

  return {
    endRIR: est.rir,
    velocityLossPct: est.velocityLossPct,
    reachedFailure,
    advice,
    steps,
  };
}
