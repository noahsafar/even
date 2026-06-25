import { describe, expect, it } from 'vitest';

import { analyzeAutoreg, estimateRIR, type RIRInput } from '../autoreg/rir';
import { readMindMuscle } from '../mindmuscle';

const flat = (n: number, o: Partial<RIRInput> = {}): RIRInput[] =>
  Array.from({ length: n }, () => ({ effort: 0.65, concentricMs: 850, techniqueScore: 80, ...o }));

// A set fading toward failure: concentric slows, activation drops, form erodes.
const FADING: RIRInput[] = [
  { effort: 0.7, concentricMs: 820, techniqueScore: 80 },
  { effort: 0.68, concentricMs: 840, techniqueScore: 78 },
  { effort: 0.62, concentricMs: 900, techniqueScore: 72 },
  { effort: 0.55, concentricMs: 1000, techniqueScore: 66 },
  { effort: 0.48, concentricMs: 1150, techniqueScore: 60 },
  { effort: 0.42, concentricMs: 1300, techniqueScore: 56 },
];

describe('estimateRIR', () => {
  it('reports plenty in reserve early in a fresh set', () => {
    const est = estimateRIR(flat(5));
    expect(est.rir).toBeGreaterThanOrEqual(4);
    expect(est.call).toBe('build');
    expect(est.velocityLossPct).toBe(0);
  });

  it('drives RIR toward zero as velocity and activation fade', () => {
    const est = estimateRIR(FADING);
    expect(est.rir).toBeLessThanOrEqual(1);
    expect(est.velocityLossPct).toBeGreaterThan(20);
    expect(['push', 'last_good']).toContain(est.call);
    expect(est.confidence).toBeGreaterThan(0.5);
  });

  it('calls a stop when form breaks down before failure', () => {
    const est = estimateRIR([...flat(3), { effort: 0.6, concentricMs: 860, techniqueScore: 40 }]);
    expect(est.call).toBe('stop');
  });

  it('is cautious (no false failure) before a baseline exists', () => {
    expect(estimateRIR([]).rir).toBe(5);
    expect(estimateRIR(flat(1)).call).toBe('build');
  });
});

describe('analyzeAutoreg (next-session prescription)', () => {
  it('recommends going up when reps were left in the tank', () => {
    const r = analyzeAutoreg(flat(5));
    expect(r.advice).toBe('increase');
    expect(r.steps).toBe(1);
    expect(r.reachedFailure).toBe(false);
  });

  it('holds when the set ended near failure with good form', () => {
    const r = analyzeAutoreg(FADING);
    expect(r.advice).toBe('hold');
    expect(r.steps).toBe(0);
    expect(r.reachedFailure).toBe(true);
  });

  it('backs off when form broke before failure', () => {
    const r = analyzeAutoreg([...flat(3), { effort: 0.6, concentricMs: 860, techniqueScore: 40 }]);
    expect(r.advice).toBe('reduce');
    expect(r.steps).toBe(-1);
  });
});

describe('readMindMuscle', () => {
  it('grades recruitment of the target muscle vs expected', () => {
    expect(readMindMuscle(0.5, 0.7, 'back_squat').quality).toBe('low');
    expect(readMindMuscle(0.62, 0.7, 'back_squat').quality).toBe('ok');
    expect(readMindMuscle(0.78, 0.7, 'back_squat').quality).toBe('strong');
  });

  it('names the lift’s primary muscle', () => {
    expect(readMindMuscle(0.7, 0.7, 'bench_press').muscle).toBe('chest');
    expect(readMindMuscle(0.7, 0.7, 'barbell_row').muscle).toBe('back');
  });
});
