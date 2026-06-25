/**
 * Fault detection: turn the set's per-rep features, dimension scores, and
 * cross-rep trends into a list of Faults (no root-cause links yet — diagnose.ts
 * adds those). Each fault is tagged with the streams that supported it and a
 * confidence derived from those streams + the tier. Geometry-only faults
 * (knee_valgus, spine_flexion) never fire without the camera.
 */

import { clamp, mean, relativeTrend } from '../math';
import type { DimScore, Fault, Stream } from '../types';
import { extractFeatures, type RepFeatures } from './features';
import { aggregateDims } from './score';
import type { RepInput, ScoreContext } from './types';

// ---- thresholds (named, tunable) ----
export const CONTACT_BAD = 0.6;
export const BALANCE_MAJOR_PCT = 10;
export const BALANCE_MINOR_PCT = 5;
export const FATIGUE_HIGH = 0.6;
export const ROM_COLLAPSE_TREND = -0.15; // ≥15% range loss across the set
export const TEMPO_RUNAWAY_TREND = 0.25; // ≥25% rep lengthening
export const CONTROL_LOW = 55; // control dim below this
export const DEPTH_LOW = 62; // depth dim below this → not deep enough
export const PODS_LATERAL_DEG = 4; // pods-only hip-shift sensitivity (deg-equiv)
export const LATERAL_PER_DEG = 0.01; // sim lateral units per degree of shift
export const GEOM_HIP_SHIFT_DEG = 6;
export const GEOM_KNEE_VALGUS_DEG = 8;
export const GEOM_SPINE_FLEXION_DEG = 10;
export const GEOM_BAR_TILT_DEG = 6;
export const GLUTE_UNDERACTIVE_FRAC = 0.72; // mean activation below this × expected

export interface SetEval {
  reps: RepInput[];
  features: RepFeatures[];
  perRepDims: DimScore[][];
  setDims: DimScore[];
  ctx: ScoreContext;
}

export function buildSetEval(reps: RepInput[], perRepDims: DimScore[][], ctx: ScoreContext): SetEval {
  const features = reps.map(extractFeatures);
  return { reps, features, perRepDims, setDims: aggregateDims(perRepDims), ctx };
}

function dim(ev: SetEval, name: DimScore['dimension']): number {
  return ev.setDims.find((d) => d.dimension === name)?.score ?? 100;
}

function allIndices(ev: SetEval): number[] {
  return ev.reps.map((r) => r.index);
}

/** Fatigue 0..1 from activation decline + tempo lengthening across the set. */
export function setFatigue(ev: SetEval): number {
  if (ev.reps.length < 3) return 0;
  const acts = ev.features.map((f) => f.actMean);
  const durs = ev.reps.map((r) => r.durationMs);
  const decline = Math.max(0, -relativeTrend(acts));
  const lengthening = Math.max(0, relativeTrend(durs));
  return clamp((0.7 * decline + 0.3 * lengthening) / 0.4, 0, 1);
}

export function detectFaults(ev: SetEval): Fault[] {
  const faults: Fault[] = [];
  const { exercise, tier, contactQuality } = ev.ctx;
  const tech = exercise.technique;
  const hasGeom = tier === 'pods_camera' && ev.features.some((f) => f.geom);

  // --- contact (muscle) ---
  for (const side of ['L', 'R'] as const) {
    if (contactQuality[side] < CONTACT_BAD) {
      faults.push({
        id: side === 'L' ? 'low_contact_L' : 'low_contact_R',
        severity: 'minor',
        repIndices: allIndices(ev),
        confidence: 0.9,
        supportedBy: ['muscle'],
        cueText: `${side === 'L' ? 'Left' : 'Right'} sensor signal is weak — reseat it and we'll re-measure.`,
      });
    }
  }
  const contactOk = contactQuality.L >= CONTACT_BAD && contactQuality.R >= CONTACT_BAD;

  // --- imbalance (muscle) ---
  const meanActL = mean(ev.features.map((f) => f.actL));
  const meanActR = mean(ev.features.map((f) => f.actR));
  const avg = (meanActL + meanActR) / 2;
  const leadDeltaPct = avg <= 0 ? 0 : (100 * Math.abs(meanActL - meanActR)) / avg;
  const strong = meanActL > meanActR ? 'L' : 'R';
  const weak = strong === 'L' ? 'R' : 'L';
  if (contactOk && leadDeltaPct >= BALANCE_MINOR_PCT) {
    const major = leadDeltaPct >= BALANCE_MAJOR_PCT;
    const framing = tech.imbalanceFraming;
    const fullWord = (s: string) => (s === 'L' ? 'left' : 'right');
    const id =
      framing === 'underactive'
        ? `${fullWord(weak)}_underactive`
        : `${fullWord(strong)}_dominant`;
    const sideWord = (s: string) => (s === 'L' ? 'Left' : 'Right');
    // The corrective phrase always names the WEAK side; fill the {side} template
    // with the real weak side so a right-weak lifter is never told "left".
    const fill = (phrase: string) => phrase.replace('{side}', fullWord(weak));
    const cueText =
      framing === 'underactive'
        ? `${sideWord(weak)} side isn't pulling its share — ${fill(tech.drivePhrase)}.`
        : `${sideWord(strong)} side is taking over — ${fill(tech.pressPhrase)}.`;
    faults.push({
      id,
      severity: major ? 'major' : 'minor',
      repIndices: allIndices(ev),
      confidence: clamp(0.6 + leadDeltaPct / 50, 0, 0.95),
      supportedBy: ['muscle'],
      cueText,
    });
  }

  // --- glute underactive (muscle, lower body) — cause of knee valgus ---
  // Bilateral low activation (both sides), distinct from a one-sided imbalance.
  const gluteThresh = GLUTE_UNDERACTIVE_FRAC * tech.expectedActivation;
  if (contactOk && tech.lowerBody && meanActL < gluteThresh && meanActR < gluteThresh) {
    faults.push({
      id: 'glute_underactive',
      severity: 'major',
      repIndices: allIndices(ev),
      confidence: 0.75,
      supportedBy: ['muscle'],
      cueText: `Your glutes aren't switching on — squeeze them and push your knees out.`,
    });
  }

  // --- fatigue (muscle + motion) — cause of rom collapse / tempo runaway ---
  const fatigue = setFatigue(ev);
  if (fatigue >= FATIGUE_HIGH) {
    faults.push({
      id: 'fatigue',
      severity: 'major',
      repIndices: allIndices(ev),
      confidence: clamp(fatigue, 0, 0.95),
      supportedBy: ['muscle', 'motion'],
      cueText: `Power's dropping fast — that's a good place to end the set.`,
    });
  }

  // --- rom collapse (motion) ---
  const ranges = ev.features.map((f) => f.motionRange);
  if (relativeTrend(ranges) <= ROM_COLLAPSE_TREND) {
    faults.push({
      id: 'rom_collapse',
      severity: 'major',
      repIndices: allIndices(ev),
      confidence: 0.8,
      supportedBy: ['motion'],
      cueText: `Your range is shrinking rep to rep — hit full depth or rack it.`,
    });
  }

  // --- tempo runaway (motion) ---
  if (relativeTrend(ev.reps.map((r) => r.durationMs)) >= TEMPO_RUNAWAY_TREND) {
    faults.push({
      id: 'tempo_runaway',
      severity: 'minor',
      repIndices: allIndices(ev),
      confidence: 0.7,
      supportedBy: ['motion'],
      cueText: `Reps are grinding slower and slower — keep the bar moving.`,
    });
  }

  // --- control breakdown (motion) ---
  if (dim(ev, 'control') < CONTROL_LOW) {
    faults.push({
      id: 'control_breakdown',
      severity: 'minor',
      repIndices: allIndices(ev),
      confidence: 0.7,
      supportedBy: ['motion'],
      cueText: `The bar's wobbling — slow down and own each rep.`,
    });
  }

  // --- depth too high / not deep enough (motion + geometry) ---
  if (dim(ev, 'depth') < DEPTH_LOW) {
    const supportedBy: Stream[] = hasGeom ? ['motion', 'geometry'] : ['motion'];
    faults.push({
      id: 'depth_high',
      severity: 'minor',
      repIndices: allIndices(ev),
      confidence: hasGeom ? 0.85 : 0.6,
      supportedBy,
      cueText: `You're cutting the depth short — hit full range every rep.`,
    });
  }

  // --- hip shift (motion in pods-only, geometry confirms) ---
  const lateralBias = mean(ev.features.map((f) => f.lateralBias)); // + = right
  const geomHipShift = hasGeom ? mean(ev.features.map((f) => f.geom?.hipShiftDeg ?? 0)) : 0;
  const podsShiftDeg = lateralBias / LATERAL_PER_DEG;
  const shiftDeg = hasGeom ? geomHipShift : podsShiftDeg;
  if (Math.abs(shiftDeg) >= (hasGeom ? GEOM_HIP_SHIFT_DEG : PODS_LATERAL_DEG)) {
    const dir = shiftDeg > 0 ? 'R' : 'L';
    const supportedBy: Stream[] = hasGeom
      ? Math.abs(podsShiftDeg) >= PODS_LATERAL_DEG
        ? ['motion', 'geometry']
        : ['geometry']
      : ['motion'];
    faults.push({
      id: `hip_shift_${dir}`,
      severity: 'major',
      repIndices: allIndices(ev),
      confidence: hasGeom ? 0.85 : 0.65,
      supportedBy,
      cueText: `Your hips are shifting ${dir === 'R' ? 'right' : 'left'} — stay centered over both feet.`,
    });
  }

  // --- bar tilt (motion + geometry) ---
  const geomTilt = hasGeom ? mean(ev.features.map((f) => f.geom?.barTiltDeg ?? 0)) : 0;
  if (hasGeom && Math.abs(geomTilt) >= GEOM_BAR_TILT_DEG) {
    faults.push({
      id: 'bar_tilt',
      severity: 'minor',
      repIndices: allIndices(ev),
      confidence: 0.8,
      supportedBy: ['motion', 'geometry'],
      cueText: `The bar's tilting — keep it level across both sides.`,
    });
  }

  // --- knee valgus (geometry only) ---
  if (hasGeom) {
    const valgus = mean(ev.features.map((f) => f.geom?.kneeValgusDeg ?? 0));
    if (valgus >= GEOM_KNEE_VALGUS_DEG) {
      faults.push({
        id: 'knee_valgus',
        severity: 'major',
        repIndices: allIndices(ev),
        confidence: 0.85,
        supportedBy: ['geometry'],
        cueText: `Your knees are caving in — push them out over your toes.`,
      });
    }
    // --- spine flexion (geometry only, SAFETY) ---
    const spine = mean(ev.features.map((f) => f.geom?.spineFlexionDeg ?? 0));
    if (spine >= GEOM_SPINE_FLEXION_DEG) {
      faults.push({
        id: 'spine_flexion',
        severity: 'safety',
        repIndices: allIndices(ev),
        confidence: 0.85,
        supportedBy: ['geometry'],
        cueText: `Your back's starting to round — chest up, and rack it if it keeps going.`,
      });
    }
  }

  return faults;
}
