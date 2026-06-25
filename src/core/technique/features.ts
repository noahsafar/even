/**
 * Per-rep feature extraction shared by the dimension scorers and fault
 * detectors, so both read the streams the same way.
 */

import { clamp, mean } from '../math';
import type { GeometryMeasurement } from '../pose/geometry';
import type { RepInput } from './types';

/** Activation = blend of mean and peak of a windowed envelope, 0..1. */
export const ACT_MEAN_WEIGHT = 0.5;
export const ACT_PEAK_WEIGHT = 0.5;

export function activationOf(env: number[]): number {
  if (env.length === 0) return 0;
  return clamp(ACT_MEAN_WEIGHT * mean(env) + ACT_PEAK_WEIGHT * Math.max(...env), 0, 1);
}

export interface RepFeatures {
  actL: number;
  actR: number;
  actMean: number;
  /** Peak-to-trough of the dominant motion axis (range of motion proxy). */
  motionRange: number;
  /** Normalized jerk of the motion signal (control smoothness; higher = rougher). */
  wobble: number;
  /** Lateral drift magnitude relative to the primary motion (path straightness). */
  lateralDrift: number;
  /** Signed mean lateral offset (+ = body drifted right); pods hip-shift sense. */
  lateralBias: number;
  /** Geometry summary at the rep's deepest point, if pose is present. */
  geom: GeometryMeasurement | null;
}

function range(xs: number[]): number {
  if (xs.length === 0) return 0;
  return Math.max(...xs) - Math.min(...xs);
}

/** Mean absolute second difference (absolute jerk) of a signal. */
function jerk(xs: number[]): number {
  if (xs.length < 3) return 0;
  let acc = 0;
  for (let i = 2; i < xs.length; i++) acc += Math.abs(xs[i] - 2 * xs[i - 1] + xs[i - 2]);
  return acc / (xs.length - 2);
}

export function extractFeatures(rep: RepInput): RepFeatures {
  const actL = activationOf(rep.emgL);
  const actR = activationOf(rep.emgR);

  const motion = rep.motionL.length >= rep.motionR.length ? rep.motionL : rep.motionR;
  const motionRange = range(motion);

  // Control reads shakiness off the LATERAL axis (drift/tremor live there); the
  // dominant axis is kept clean for rep detection.
  const wobble = (jerk(rep.lateralL) + jerk(rep.lateralR)) / 2;

  const lat = range(rep.lateralL) + range(rep.lateralR);
  const lateralDrift = motionRange > 0 ? lat / (2 * motionRange) : 0;
  const lateralBias = (mean(rep.lateralL) + mean(rep.lateralR)) / 2;

  // Deepest-point geometry: frame with max measured depth (or max |hip shift|
  // for upper-body lifts where depth is flat).
  let geom: GeometryMeasurement | null = null;
  if (rep.geom.length > 0) {
    geom = rep.geom.reduce((a, b) => (b.depthFrac > a.depthFrac ? b : a));
  }

  return {
    actL,
    actR,
    actMean: (actL + actR) / 2,
    motionRange,
    wobble,
    lateralDrift,
    lateralBias,
    geom,
  };
}
