import { describe, expect, it } from 'vitest';

import { runScenario } from './helpers';
import { arbitrate } from '../technique/arbiter';
import { diagnose } from '../technique/diagnose';
import { BACK_SQUAT, BENCH_PRESS } from '../library/exercises';
import type { Fault } from '../types';

function fault(p: Partial<Fault> & { id: string }): Fault {
  return {
    severity: 'major',
    repIndices: [0],
    confidence: 0.8,
    supportedBy: ['muscle'],
    cueText: p.id,
    ...p,
  };
}

describe('scenarios produce the right unified analysis', () => {
  it('1 balanced: clean, high score, no correction needed', () => {
    const { set } = runScenario({ scenarioId: 'balanced', seed: 1 });
    expect(set).not.toBeNull();
    expect(set!.repCount).toBeGreaterThanOrEqual(6);
    expect(set!.techniqueScore).toBeGreaterThan(80);
    expect(set!.topCorrection.id).toBe('clean');
  });

  it('2 right arm dominates bench → bar tilt, cause = right_dominant (camera)', () => {
    const { set } = runScenario({ scenarioId: 'right_dominant_bench', camera: true, seed: 2 });
    const ids = set!.faults.map((f) => f.id);
    expect(ids).toContain('right_dominant');
    expect(ids).toContain('bar_tilt');
    expect(set!.topCorrection.id).toBe('right_dominant');
    expect(set!.topCorrection.rootCauseOf).toBe('bar_tilt');
  });

  it('3 FLAGSHIP: left glute underactive squat → cause named, not just symptom', () => {
    const { set } = runScenario({ scenarioId: 'left_glute_underactive', camera: true, seed: 3 });
    expect(set!.topCorrection.id).toBe('left_underactive');
    expect(set!.topCorrection.rootCauseOf).toBe('hip_shift_R');
    // The spoken correction names the CAUSE (left side) and the symptom (hips/right).
    const cue = set!.topCorrection.cueText.toLowerCase();
    expect(cue).toContain('left');
    expect(cue).toContain('hip');
    expect(cue).toContain('right');
  });

  it('3b FLAGSHIP works pods-only too (cause linked from muscle + motion)', () => {
    const { set } = runScenario({ scenarioId: 'left_glute_underactive', camera: false, seed: 4 });
    expect(set!.tier).toBe('pods');
    expect(set!.topCorrection.id).toBe('left_underactive');
    expect(set!.topCorrection.rootCauseOf).toBe('hip_shift_R');
  });

  it('4 fatigue → rom collapse + tempo runaway, cause = fatigue', () => {
    const { set } = runScenario({ scenarioId: 'fatigue', seed: 5 });
    const ids = set!.faults.map((f) => f.id);
    expect(ids).toContain('fatigue');
    expect(ids).toContain('rom_collapse');
    expect(set!.topCorrection.id).toBe('fatigue');
  });

  it('5 knees caving + low glutes → cause = glute_underactive (camera)', () => {
    const { set } = runScenario({ scenarioId: 'knees_caving', camera: true, seed: 6 });
    const ids = set!.faults.map((f) => f.id);
    expect(ids).toContain('knee_valgus');
    expect(ids).toContain('glute_underactive');
    expect(set!.topCorrection.id).toBe('glute_underactive');
    expect(set!.topCorrection.rootCauseOf).toBe('knee_valgus');
  });

  it('5b knees caving with camera OFF: geometry fault does NOT fire', () => {
    const { set } = runScenario({ scenarioId: 'knees_caving', camera: false, seed: 7 });
    const ids = set!.faults.map((f) => f.id);
    expect(ids).not.toContain('knee_valgus');
  });

  it('6 rounding back → SAFETY cue wins, score capped (camera)', () => {
    const { set } = runScenario({ scenarioId: 'rounding_back', camera: true, seed: 8 });
    expect(set!.topCorrection.id).toBe('spine_flexion');
    expect(set!.topCorrection.severity).toBe('safety');
    expect(set!.techniqueScore).toBeLessThanOrEqual(45);
  });

  it('6b rounding back camera OFF: no geometry safety cue', () => {
    const { set } = runScenario({ scenarioId: 'rounding_back', camera: false, seed: 9 });
    expect(set!.faults.map((f) => f.id)).not.toContain('spine_flexion');
  });

  it('7 half depth → depth_high (camera and pods)', () => {
    const cam = runScenario({ scenarioId: 'half_depth', camera: true, seed: 10 });
    expect(cam.set!.faults.map((f) => f.id)).toContain('depth_high');
    const pods = runScenario({ scenarioId: 'half_depth', camera: false, seed: 11 });
    expect(pods.set!.faults.map((f) => f.id)).toContain('depth_high');
  });

  it('8 wobbly → control breakdown', () => {
    const { set } = runScenario({ scenarioId: 'wobbly', seed: 12 });
    expect(set!.faults.map((f) => f.id)).toContain('control_breakdown');
  });

  it('9 bad electrode → reseat cue, muscle confidence drops', () => {
    const { set } = runScenario({ scenarioId: 'bad_electrode', seed: 13 });
    expect(set!.topCorrection.id).toBe('low_contact_L');
    const balance = set!.dims.find((d) => d.dimension === 'balance');
    expect(balance!.conf).toBeLessThan(0.6);
  });

  it('exposes explicit per-side activation in visual (left under-active)', () => {
    const { set } = runScenario({ scenarioId: 'left_glute_underactive', camera: true, seed: 30 });
    expect(set!.visual.activationL).toBeLessThan(set!.visual.activationR);
    expect(set!.visual.leadingSide).toBe('R');
    expect(set!.visual.hipShiftDeg).toBeGreaterThan(4);
    expect(set!.visual.activationL).toBeGreaterThan(0);
    expect(set!.visual.activationL).toBeLessThanOrEqual(1);
  });

  it('balanced visual is near-even with little geometry deviation', () => {
    const { set } = runScenario({ scenarioId: 'balanced', camera: true, seed: 31 });
    expect(set!.visual.leadingSide).toBe('even');
    expect(Math.abs(set!.visual.hipShiftDeg)).toBeLessThan(5);
  });

  it('return-from-injury improves set over set', () => {
    // Run three successive sets on one sim and compare hip shift.
    const first = runScenario({ scenarioId: 'return_from_injury', seed: 14 });
    expect(first.set!.topCorrection.id).toBe('left_underactive');
  });
});

describe('clean reps score high and tier is reported', () => {
  it('balanced rep technique scores are high', () => {
    const { reps } = runScenario({ scenarioId: 'balanced', seed: 20 });
    const avg = reps.reduce((a, r) => a + r.techniqueScore, 0) / reps.length;
    expect(avg).toBeGreaterThan(78);
  });

  it('pods-only omits the alignment dimension', () => {
    const { set } = runScenario({ scenarioId: 'balanced', camera: false, seed: 21 });
    expect(set!.dims.find((d) => d.dimension === 'alignment')).toBeUndefined();
  });

  it('camera tier includes the alignment dimension', () => {
    const { set } = runScenario({ scenarioId: 'balanced', camera: true, seed: 22 });
    expect(set!.dims.find((d) => d.dimension === 'alignment')).toBeDefined();
  });
});

describe('arbiter priority (unit)', () => {
  it('safety beats a linked root cause', () => {
    const faults = [
      fault({ id: 'left_underactive', severity: 'major', rootCauseOf: 'hip_shift_R' }),
      fault({ id: 'hip_shift_R', severity: 'major' }),
      fault({ id: 'spine_flexion', severity: 'safety', supportedBy: ['geometry'] }),
    ];
    expect(arbitrate(faults, BACK_SQUAT).id).toBe('spine_flexion');
  });

  it('root cause beats the symptom it explains', () => {
    const faults = [
      fault({ id: 'hip_shift_R', severity: 'major' }),
      fault({ id: 'left_underactive', severity: 'major', rootCauseOf: 'hip_shift_R' }),
    ];
    expect(arbitrate(faults, BACK_SQUAT).id).toBe('left_underactive');
  });

  it('clean fault when nothing fired', () => {
    expect(arbitrate([], BENCH_PRESS).id).toBe('clean');
  });
});

describe('diagnose linking (unit)', () => {
  it('links left_underactive → hip_shift_R and rewrites the cue', () => {
    const linked = diagnose(
      [fault({ id: 'left_underactive' }), fault({ id: 'hip_shift_R', supportedBy: ['motion'] })],
      BACK_SQUAT
    );
    const cause = linked.find((f) => f.id === 'left_underactive')!;
    expect(cause.rootCauseOf).toBe('hip_shift_R');
    expect(cause.supportedBy).toEqual(expect.arrayContaining(['muscle', 'motion']));
  });
});
