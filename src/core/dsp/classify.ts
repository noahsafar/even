/**
 * Exercise auto-detection, v1 = TEMPLATE MATCHER.
 * Extracts simple motion features from the first 1–2 reps (dominant axis,
 * amplitude, cycle tempo, gyro level) and picks the nearest
 * Exercise.motionSignature. Returns 'unknown' when nothing is close — the UI
 * always allows manual override.
 *
 * Future (v2): an ML classifier (TF.js on-device) replaces this with the SAME
 * function signature.
 */

import type { Exercise } from '../types';
import type { SensorSample } from '../sensors/SensorSource';

export interface MotionFeatures {
  dominantAxis: 'x' | 'y' | 'z';
  /** Half peak-to-peak amplitude on the dominant axis, g. */
  amplitude: number;
  /** Median peak-to-peak interval (rep + pause), ms. */
  cycleMs: number;
  /** 95th-percentile gyro magnitude, deg/s. */
  gyroPeak: number;
}

export interface ClassifyResult {
  exerciseId: string; // exercise id or 'unknown'
  confidence: number; // 0..1
}

const AXES = ['x', 'y', 'z'] as const;
/** Best-match distance above which we say 'unknown'. */
const UNKNOWN_DISTANCE = 1.5;

/**
 * Extract features from a window of samples (one side is enough — both pods
 * ride the same movement). Returns null if there isn't a full cycle yet.
 */
export function extractFeatures(samples: SensorSample[]): MotionFeatures | null {
  if (samples.length < 100) return null;

  let dominantAxis: 'x' | 'y' | 'z' = 'x';
  let bestVar = -1;
  for (const axis of AXES) {
    const xs = samples.map((s) => s.accel[axis]);
    const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    const v = xs.reduce((a, b) => a + (b - m) * (b - m), 0) / xs.length;
    if (v > bestVar) {
      bestVar = v;
      dominantAxis = axis;
    }
  }

  const signal = samples.map((s) => s.accel[dominantAxis]);
  const sorted = [...signal].sort((a, b) => a - b);
  const p = (q: number) => sorted[Math.floor(q * (sorted.length - 1))];
  const amplitude = (p(0.98) - p(0.02)) / 2;
  if (amplitude < 0.08) return null; // no real motion yet

  // Peak-to-peak cycle length: local maxima above half amplitude, ≥600 ms apart.
  const peaks: number[] = [];
  for (let i = 1; i < signal.length - 1; i++) {
    if (
      signal[i] > amplitude * 0.5 &&
      signal[i] >= signal[i - 1] &&
      signal[i] >= signal[i + 1] &&
      (peaks.length === 0 || samples[i].t - peaks[peaks.length - 1] > 600)
    ) {
      peaks.push(samples[i].t);
    }
  }
  if (peaks.length < 2) return null;
  const intervals = peaks.slice(1).map((t, i) => t - peaks[i]);
  intervals.sort((a, b) => a - b);
  const cycleMs = intervals[Math.floor(intervals.length / 2)];

  const gyroMags = samples
    .map((s) => Math.sqrt(s.gyro.x ** 2 + s.gyro.y ** 2 + s.gyro.z ** 2))
    .sort((a, b) => a - b);
  const gyroPeak = gyroMags[Math.floor(0.95 * (gyroMags.length - 1))];

  return { dominantAxis, amplitude, cycleMs, gyroPeak };
}

export function classifyExercise(
  features: MotionFeatures,
  library: Exercise[]
): ClassifyResult {
  let best: { id: string; dist: number } = { id: 'unknown', dist: Infinity };

  for (const ex of library) {
    const t = ex.motionSignature;
    let dist = 0;
    if (t.dominantAxis !== features.dominantAxis) dist += 10; // hard mismatch
    dist += Math.abs(features.amplitude - t.accelAmplitude) / t.accelAmplitude;
    dist += Math.abs(features.cycleMs - t.typicalCycleMs) / t.typicalCycleMs;
    dist += (0.5 * Math.abs(features.gyroPeak - t.gyroAmplitude)) / t.gyroAmplitude;
    if (dist < best.dist) best = { id: ex.id, dist };
  }

  if (best.dist > UNKNOWN_DISTANCE) return { exerciseId: 'unknown', confidence: 0 };
  return {
    exerciseId: best.id,
    confidence: Math.max(0, Math.min(1, 1 - best.dist / UNKNOWN_DISTANCE)),
  };
}

/** Convenience: features + classification in one call. */
export function classifySamples(
  samples: SensorSample[],
  library: Exercise[]
): ClassifyResult {
  const f = extractFeatures(samples);
  if (!f) return { exerciseId: 'unknown', confidence: 0 };
  return classifyExercise(f, library);
}
