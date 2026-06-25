/**
 * Summarize a set into the concrete quantities the UI draws: explicit per-side
 * activation (the left/right detail the user wants back) and the representative
 * geometry used to pose + annotate the animated body figure.
 */

import { mean } from '../math';
import type { Side, TechniqueVisual, Tier } from '../types';
import { EVEN_THRESHOLD_PCT } from './dimensions/muscle';
import { extractFeatures } from './features';
import type { RepInput } from './types';

const LATERAL_PER_DEG = 0.01; // matches faults.LATERAL_PER_DEG

export function summarizeVisual(reps: RepInput[], tier: Tier): TechniqueVisual {
  const features = reps.map(extractFeatures);
  const activationL = mean(features.map((f) => f.actL));
  const activationR = mean(features.map((f) => f.actR));

  // Set-level lead from mean per-side activations.
  const avg = (activationL + activationR) / 2;
  const leadDeltaPct = avg <= 0 ? 0 : (100 * Math.abs(activationL - activationR)) / avg;
  const leadingSide: Side | 'even' =
    leadDeltaPct < EVEN_THRESHOLD_PCT ? 'even' : activationL > activationR ? 'L' : 'R';

  const hasGeom = tier === 'pods_camera' && features.some((f) => f.geom);
  const geomMean = (pick: (g: NonNullable<ReturnType<typeof extractFeatures>['geom']>) => number) =>
    hasGeom ? mean(features.map((f) => (f.geom ? pick(f.geom) : 0))) : 0;

  // Hip shift: from the camera if present, else inferred from pod lateral drift.
  const podsShiftDeg = mean(features.map((f) => f.lateralBias)) / LATERAL_PER_DEG;
  const hipShiftDeg = hasGeom ? geomMean((g) => g.hipShiftDeg) : podsShiftDeg;

  const depthFrac = hasGeom
    ? geomMean((g) => g.depthFrac)
    : mean(features.map((f) => Math.min(1, f.motionRange / 1.0)));

  return {
    activationL,
    activationR,
    leadingSide,
    leadDeltaPct,
    hipShiftDeg,
    kneeValgusDeg: geomMean((g) => g.kneeValgusDeg),
    spineFlexionDeg: geomMean((g) => g.spineFlexionDeg),
    barTiltDeg: geomMean((g) => g.barTiltDeg),
    depthFrac,
  };
}
