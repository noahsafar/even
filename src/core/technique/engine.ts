/**
 * The Technique Engine. Fuses the aligned per-rep streams into one analysis:
 *   score every dimension → detect faults → LINK root causes → blend one
 *   techniqueScore → arbitrate the single topCorrection.
 *
 * Per-rep faults reuse the same detector on a one-rep window (set-level trend
 * faults like fatigue/rom_collapse simply don't fire there), which keeps the
 * live instant-cue path consistent with the between-set debrief.
 *
 * Pure, deterministic, UI-free.
 */

import { mean } from '../math';
import { analyzeAutoreg } from '../autoreg/rir';
import { readMindMuscle } from '../mindmuscle';
import type { RepAnalysis, SetAnalysis } from '../types';
import { arbitrate } from './arbiter';
import { diagnose } from './diagnose';
import { scoreDimensions } from './dimensions';
import { buildSetEval, detectFaults } from './faults';
import { aggregateDims, blendTechnique } from './score';
import { summarizeVisual } from './visual';
import type { RepInput, ScoreContext } from './types';

export function analyzeRep(rep: RepInput, ctx: ScoreContext): RepAnalysis {
  const dims = scoreDimensions(rep, ctx);
  const ev = buildSetEval([rep], [dims], ctx);
  const faults = diagnose(detectFaults(ev), ctx.exercise);
  const techniqueScore = blendTechnique(dims, faults);
  return {
    index: rep.index,
    startT: rep.startT,
    endT: rep.endT,
    durationMs: rep.durationMs,
    concentricMs: rep.concentricMs,
    effort: ev.features[0].actMean,
    dims,
    faults,
    techniqueScore,
  };
}

export interface AnalyzeSetOptions {
  startedAt: number;
  /** The user's best previous technique score on this lift, for vsYourBest. */
  prevBest?: number;
}

export function analyzeSet(
  reps: RepInput[],
  ctx: ScoreContext,
  opts: AnalyzeSetOptions
): SetAnalysis {
  const repAnalyses = reps.map((r) => analyzeRep(r, ctx));
  const perRepDims = repAnalyses.map((r) => r.dims);
  const setDims = aggregateDims(perRepDims);

  const ev = buildSetEval(reps, perRepDims, ctx);
  const faults = diagnose(detectFaults(ev), ctx.exercise);
  const techniqueScore = blendTechnique(setDims, faults);
  const topCorrection = arbitrate(faults, ctx.exercise);

  const autoreg = analyzeAutoreg(
    repAnalyses.map((r) => ({
      effort: r.effort,
      concentricMs: r.concentricMs,
      techniqueScore: r.techniqueScore,
    }))
  );
  const mindMuscle = readMindMuscle(
    mean(ev.features.map((f) => f.actMean)),
    ctx.exercise.technique.expectedActivation,
    ctx.exercise.id
  );

  return {
    id: `set-${Math.round(opts.startedAt)}`,
    exerciseId: ctx.exercise.id,
    startedAt: opts.startedAt,
    tier: ctx.tier,
    reps: repAnalyses,
    repCount: repAnalyses.length,
    techniqueScore,
    dims: setDims,
    faults,
    topCorrection,
    vsYourBest: opts.prevBest != null ? techniqueScore - opts.prevBest : 0,
    visual: summarizeVisual(reps, ctx.tier),
    autoreg,
    mindMuscle,
  };
}

export type { ScoreContext };
