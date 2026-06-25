/**
 * Per-rep activation + kinematic schedule for one set. Each rep is a
 * raised-cosine activation burst whose peak encodes asymmetry, per-side
 * activation level, and fatigue; the schedule also carries the per-rep depth
 * scale (range-of-motion decay) and per-side EMG onset offsets (firing timing).
 * Geometry magnitudes are applied per-tick by the sensor source from the rep
 * phase, so EMG, IMU, and pose stay mutually consistent.
 */

import type { Rng } from './rng';
import type { SimConfig } from '../sensors/SimController';

export interface RepSpec {
  index: number;
  startT: number;
  durationMs: number;
  peakL: number;
  peakR: number;
  /** 1 = full target range; shrinks across reps when romDecay > 0. */
  depthScale: number;
  /** EMG burst onset offset per side, ms (firing timing). */
  onsetL: number;
  onsetR: number;
}

export const TEMPO_FATIGUE_SCALE = 0.8;

function clamp01(x: number): number {
  return Math.min(1, Math.max(0, x));
}

export function buildRepSchedule(
  cfg: SimConfig,
  asymmetryPct: number,
  startT: number,
  rng: Rng
): RepSpec[] {
  const reps: RepSpec[] = [];
  let t = startT;
  const eccentric = Math.max(0.3, cfg.eccentricSpeed);

  for (let i = 0; i < cfg.reps; i++) {
    const fatigueFactor = Math.pow(1 - cfg.fatigueRate, i);
    let tempo = (cfg.tempoMs * (1 + cfg.fatigueRate * TEMPO_FATIGUE_SCALE * i)) / Math.sqrt(eccentric);
    tempo *= 1 + rng.gauss() * 0.03;

    const depthScale = Math.max(0.2, cfg.depthTarget * (1 - cfg.romDecay * i));

    const sideL = 1 - asymmetryPct / 200;
    const sideR = 1 + asymmetryPct / 200;
    const base = cfg.baseActivation * (1 + rng.gauss() * 0.02);

    reps.push({
      index: i,
      startT: t,
      durationMs: tempo,
      peakL: clamp01(base * sideL * cfg.activationLevel.L * fatigueFactor),
      peakR: clamp01(base * sideR * cfg.activationLevel.R * fatigueFactor),
      depthScale,
      onsetL: cfg.muscleTiming.L,
      onsetR: cfg.muscleTiming.R,
    });
    t += tempo + cfg.restBetweenRepsMs * (1 + rng.gauss() * 0.08);
  }
  return reps;
}

/** Raised-cosine activation window: 0 at phase 0/1, peak at phase 0.5. */
export function activationAtPhase(phase: number, peak: number): number {
  if (phase <= 0 || phase >= 1) return 0;
  return peak * 0.5 * (1 - Math.cos(2 * Math.PI * phase));
}

export function repAtTime(schedule: RepSpec[], t: number): RepSpec | null {
  for (const rep of schedule) {
    if (t >= rep.startT && t < rep.startT + rep.durationMs) return rep;
    if (t < rep.startT) break;
  }
  return null;
}

export function scheduleEnd(schedule: RepSpec[]): number {
  if (schedule.length === 0) return 0;
  const last = schedule[schedule.length - 1];
  return last.startT + last.durationMs;
}
