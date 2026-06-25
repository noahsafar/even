/**
 * Internal types for the technique engine. RepInput is the fused, per-rep-window
 * view of all three streams that the dimension scorers and fault detectors read.
 */

import type { GeometryMeasurement } from '../pose/geometry';
import type { Exercise, Side, Tier } from '../types';

export interface TimedValue {
  t: number;
  v: number;
}

/** Rolling buffers the pipeline keeps; align() slices a rep window out of them. */
export interface StreamBuffers {
  emg: Record<Side, TimedValue[]>; // calibrated 0..1 envelope per side
  motion: Record<Side, TimedValue[]>; // dominant-axis signal per side
  lateral: Record<Side, TimedValue[]>; // off-axis signal per side (drift/path)
  pose: { t: number; geom: GeometryMeasurement }[]; // measured geometry per frame
}

export interface RepInput {
  index: number;
  startT: number;
  endT: number;
  durationMs: number;
  tier: Tier;

  emgL: number[];
  emgR: number[];
  motionL: number[];
  motionR: number[];
  lateralL: number[];
  lateralR: number[];

  /** Concentric/eccentric split, ms (from the motion peak inside the window). */
  concentricMs: number;
  eccentricMs: number;
  /** EMG onset lag: R onset − L onset, ms (+ = right fires late). */
  onsetLagMs: number;

  /** Per-frame geometry inside the window; empty in pods-only tier. */
  geom: GeometryMeasurement[];
}

export interface ScoreContext {
  exercise: Exercise;
  tier: Tier;
  contactQuality: Record<Side, number>;
}
