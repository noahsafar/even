/**
 * techniqueScore: a single 0..100 number from the dimension scores —
 * confidence-weighted so dimensions the current tier can't measure (e.g.
 * alignment without a camera) drop out and the remaining weights renormalize.
 * A safety fault caps the score, because a dangerous rep is never a good rep.
 */

import { clamp } from '../math';
import type { Dimension, DimScore, Fault } from '../types';

/** Base weights; renormalized by which dimensions are present and their conf. */
export const DIM_WEIGHTS: Record<Dimension, number> = {
  balance: 0.18,
  depth: 0.15,
  effort: 0.12,
  alignment: 0.12,
  tempo: 0.1,
  control: 0.1,
  path: 0.09,
  rom: 0.09,
  firing: 0.05,
};

/** Any rep/set with a safety fault is capped here, regardless of dimensions. */
export const SAFETY_SCORE_CAP = 45;

export function blendTechnique(dims: DimScore[], faults: Fault[]): number {
  let num = 0;
  let den = 0;
  for (const d of dims) {
    const w = DIM_WEIGHTS[d.dimension] * d.conf;
    num += w * d.score;
    den += w;
  }
  const raw = den > 0 ? num / den : 0;
  const hasSafety = faults.some((f) => f.severity === 'safety');
  return clamp(hasSafety ? Math.min(raw, SAFETY_SCORE_CAP) : raw, 0, 100);
}

/** Average dimension scores across reps into one set-level breakdown. */
export function aggregateDims(perRep: DimScore[][]): DimScore[] {
  const byDim = new Map<Dimension, { scoreSum: number; confSum: number; n: number }>();
  for (const dims of perRep) {
    for (const d of dims) {
      const e = byDim.get(d.dimension) ?? { scoreSum: 0, confSum: 0, n: 0 };
      e.scoreSum += d.score;
      e.confSum += d.conf;
      e.n += 1;
      byDim.set(d.dimension, e);
    }
  }
  const out: DimScore[] = [];
  for (const [dimension, e] of byDim) {
    out.push({ dimension, score: e.scoreSum / e.n, conf: e.confSum / e.n });
  }
  return out;
}
