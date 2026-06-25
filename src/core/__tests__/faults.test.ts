import { describe, expect, it } from 'vitest';

import { buildSetEval, detectFaults } from '../technique/faults';
import { BACK_SQUAT, OVERHEAD_PRESS } from '../library/exercises';
import { runScenario } from './helpers';
import type { RepInput, ScoreContext } from '../technique/types';

/** A minimal rep window with per-side EMG levels; everything else is neutral. */
function repWith(index: number, emgL: number, emgR: number): RepInput {
  const flat = (v: number) => [v, v, v, v, v];
  const motion = [0, 0.5, 1, 0.5, 0];
  return {
    index,
    startT: index * 3000,
    endT: index * 3000 + 2400,
    durationMs: 2400,
    tier: 'pods',
    emgL: flat(emgL),
    emgR: flat(emgR),
    motionL: motion,
    motionR: motion,
    lateralL: [0, 0, 0, 0, 0],
    lateralR: [0, 0, 0, 0, 0],
    concentricMs: 1200,
    eccentricMs: 1200,
    onsetLagMs: 0,
    geom: [],
  };
}

function ctxFor(exercise: typeof BACK_SQUAT): ScoreContext {
  return { exercise, tier: 'pods', contactQuality: { L: 1, R: 1 } };
}

function imbalanceCue(reps: RepInput[], exercise: typeof BACK_SQUAT): string {
  const ev = buildSetEval(
    reps,
    reps.map(() => []),
    ctxFor(exercise)
  );
  const faults = detectFaults(ev);
  const imbalance = faults.find(
    (f) => f.id.endsWith('_underactive') || f.id.endsWith('_dominant')
  );
  expect(imbalance).toBeDefined();
  return imbalance!.cueText.toLowerCase();
}

describe('imbalance cue names the ACTUAL weak side (wrong-side regression)', () => {
  it('squat, RIGHT under-active → cue names the right foot, never the left', () => {
    // Right side weak: L strong, R clearly lower → 'right_underactive'.
    const reps = [repWith(0, 0.8, 0.6), repWith(1, 0.8, 0.6), repWith(2, 0.8, 0.6)];
    const cue = imbalanceCue(reps, BACK_SQUAT);
    expect(cue).toContain('right');
    expect(cue).toContain('right foot');
    // The bug was hardcoding "left" — make sure the wrong side is never spoken.
    expect(cue).not.toContain('left foot');
    expect(cue).not.toContain('left side');
  });

  it('squat, LEFT under-active → flagship wording preserved (left foot)', () => {
    const reps = [repWith(0, 0.6, 0.8), repWith(1, 0.6, 0.8), repWith(2, 0.6, 0.8)];
    const cue = imbalanceCue(reps, BACK_SQUAT);
    expect(cue).toContain('drive hard through your left foot');
    expect(cue).not.toContain('right foot');
  });

  it('press (dominant framing), RIGHT dominant → coach the LEFT shoulder to help', () => {
    // OHP frames imbalance as the STRONG side dominating; the corrective phrase
    // names the WEAK side (the one that should do more).
    const reps = [repWith(0, 0.6, 0.85), repWith(1, 0.6, 0.85), repWith(2, 0.6, 0.85)];
    const cue = imbalanceCue(reps, OVERHEAD_PRESS);
    // Strong side (right) is "taking over"; weak side (left) gets the corrective.
    expect(cue).toContain('right side is taking over');
    expect(cue).toContain('let the left shoulder do its share');
  });

  it('press, LEFT dominant → coach the RIGHT shoulder (mirror of above)', () => {
    const reps = [repWith(0, 0.85, 0.6), repWith(1, 0.85, 0.6), repWith(2, 0.85, 0.6)];
    const cue = imbalanceCue(reps, OVERHEAD_PRESS);
    expect(cue).toContain('left side is taking over');
    expect(cue).toContain('let the right shoulder do its share');
    expect(cue).not.toContain('left shoulder');
  });

  it('end-to-end: a right-weak squat set produces a right-side cue', () => {
    // Mirror of the flagship: right side under-active, hips drift left.
    const { set } = runScenario({
      exerciseId: 'back_squat',
      config: { activationLevel: { L: 1, R: 0.7 }, hipShiftDeg: -12 },
      seed: 77,
    });
    expect(set).not.toBeNull();
    const ids = set!.faults.map((f) => f.id);
    expect(ids).toContain('right_underactive');
    const cue = set!.topCorrection.cueText.toLowerCase();
    expect(cue).toContain('right');
    expect(cue).not.toContain('left foot');
  });
});
