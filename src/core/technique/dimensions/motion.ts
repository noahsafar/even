/**
 * Motion dimensions (IMU, geometry-refined where the camera is present):
 * depth, rom, tempo, control, path.
 *
 * depth/path use the IMU alone in pods-only tier, and tighten (higher score
 * fidelity + confidence) when pose geometry is available — the engine never
 * fires a geometry-only fault without the camera, it just gets more certain.
 */

import { clamp } from '../../math';
import type { DimScore } from '../../types';
import { extractFeatures } from '../features';
import type { RepInput, ScoreContext } from '../types';

const MOTION_CONF = 0.85;

/** Expected peak-to-trough of the dominant motion axis for a full-range rep. */
function expectedRange(ctx: ScoreContext): number {
  return 2 * ctx.exercise.motionSignature.accelAmplitude;
}

/** depth: how deep the bottom of the rep got vs target. */
export function scoreDepth(rep: RepInput, ctx: ScoreContext): DimScore {
  const f = extractFeatures(rep);
  if (f.geom) {
    // Camera: measured absolute depth (1.0 = full target depth).
    return {
      dimension: 'depth',
      score: clamp(f.geom.depthFrac * 100, 0, 100),
      conf: clamp(0.95 * f.geom.conf, 0, 1),
    };
  }
  // Pods: motion amplitude is a depth proxy (scales with how far you traveled).
  const proxy = f.motionRange / Math.max(expectedRange(ctx), 1e-6);
  return { dimension: 'depth', score: clamp(proxy * 100, 0, 100), conf: 0.7 };
}

/** rom: range of motion achieved this rep vs expected (collapse is set-level). */
export function scoreRom(rep: RepInput, ctx: ScoreContext): DimScore {
  const f = extractFeatures(rep);
  const proxy = f.motionRange / Math.max(expectedRange(ctx), 1e-6);
  return { dimension: 'rom', score: clamp(proxy * 100, 0, 100), conf: MOTION_CONF };
}

/**
 * tempo: how close the rep's pace is to the lift's target duration. Penalizes
 * both rushing and grinding. (The eccentric/concentric split is surfaced in the
 * debrief for the user, but pace-vs-target is the robust, demoable score.)
 */
export function scoreTempo(rep: RepInput, ctx: ScoreContext): DimScore {
  const target = ctx.exercise.technique.targetTempoMs;
  const tempoErr = Math.abs(rep.durationMs - target) / target; // 0 = on target
  return { dimension: 'tempo', score: clamp(100 * (1 - tempoErr), 0, 100), conf: MOTION_CONF };
}

/** Lateral jerk above which control scores zero (absolute units). */
export const CONTROL_FULL_WOBBLE = 0.15;

/** control: smoothness of the movement (lateral jerk + drift). */
export function scoreControl(rep: RepInput, _ctx: ScoreContext): DimScore {
  const f = extractFeatures(rep);
  const roughness = f.wobble / CONTROL_FULL_WOBBLE + 0.4 * f.lateralDrift;
  return { dimension: 'control', score: clamp(100 * (1 - roughness), 0, 100), conf: MOTION_CONF };
}

/** Lateral drift fraction above which path scores zero (pods proxy). */
export const PATH_FULL_DRIFT = 0.6;
/** Bar tilt (deg) above which path scores zero (geometry). */
export const PATH_FULL_TILT_DEG = 12;

/** path: straightness of the bar/limb path (lateral drift, geometry bar tilt). */
export function scorePath(rep: RepInput, _ctx: ScoreContext): DimScore {
  const f = extractFeatures(rep);
  if (f.geom) {
    const tilt = Math.abs(f.geom.barTiltDeg);
    return {
      dimension: 'path',
      score: clamp(100 * (1 - tilt / PATH_FULL_TILT_DEG), 0, 100),
      conf: clamp(0.9 * f.geom.conf, 0, 1),
    };
  }
  return {
    dimension: 'path',
    score: clamp(100 * (1 - f.lateralDrift / PATH_FULL_DRIFT), 0, 100),
    conf: 0.7,
  };
}
