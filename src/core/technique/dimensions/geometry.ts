/**
 * Geometry dimension (camera only): alignment — a single score combining the
 * joint faults the camera can see (knee valgus, hip shift, spine flexion). When
 * no pose is present the engine omits this dimension entirely (conf 0), and the
 * UI shows reduced confidence rather than inventing a number.
 */

import { clamp } from '../../math';
import type { DimScore } from '../../types';
import { extractFeatures } from '../features';
import type { RepInput, ScoreContext } from '../types';

// Fault magnitudes (deg) that each drive alignment to zero on their own.
export const VALGUS_FULL_DEG = 14;
export const HIP_SHIFT_FULL_DEG = 14;
export const SPINE_FULL_DEG = 18;

/** Returns null in pods-only tier (no geometry). */
export function scoreAlignment(rep: RepInput, _ctx: ScoreContext): DimScore | null {
  const f = extractFeatures(rep);
  if (!f.geom) return null;
  const g = f.geom;
  const valgus = Math.abs(g.kneeValgusDeg) / VALGUS_FULL_DEG;
  const shift = Math.abs(g.hipShiftDeg) / HIP_SHIFT_FULL_DEG;
  const spine = Math.abs(g.spineFlexionDeg) / SPINE_FULL_DEG;
  const worst = Math.max(valgus, shift, spine); // the worst fault sets the score
  return {
    dimension: 'alignment',
    score: clamp(100 * (1 - worst), 0, 100),
    conf: clamp(0.95 * g.conf, 0, 1),
  };
}
