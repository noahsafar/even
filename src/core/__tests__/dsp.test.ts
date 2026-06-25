import { describe, expect, it } from 'vitest';

import { computeEnvelope, EnvelopeProcessor } from '../dsp/envelope';
import { RepDetector } from '../dsp/repDetect';
import { classifySamples } from '../dsp/classify';
import { EXERCISES } from '../library/exercises';
import { SimulatedSensorSource } from '../sensors/SimulatedSensorSource';
import { SCENARIOS } from '../sim/scenarios';
import { bySide } from './helpers';

describe('envelope', () => {
  it('rises during a burst and falls back to baseline', () => {
    const raw = [
      ...Array.from({ length: 100 }, () => 0.01),
      ...Array.from({ length: 100 }, (_, i) => (i % 2 === 0 ? 0.8 : -0.8)),
      ...Array.from({ length: 100 }, () => 0.01),
    ];
    const env = computeEnvelope(raw, { windowMs: 100, sampleRateHz: 100 });
    expect(env[180]).toBeGreaterThan(0.7);
    expect(env[90]).toBeLessThan(0.05);
    expect(env[299]).toBeLessThan(0.05);
  });

  it('normalizes by MVC and clamps to 0..1', () => {
    const proc = new EnvelopeProcessor({ windowMs: 50, sampleRateHz: 100, mvc: 0.5 });
    let v = 0;
    for (let i = 0; i < 50; i++) v = proc.push(0.5);
    expect(v).toBe(1);
  });
});

describe('rep detection', () => {
  it('detects exactly 10 reps in a 10-rep set across every scenario', () => {
    for (const scenario of SCENARIOS) {
      const sim = new SimulatedSensorSource({ seed: 100 });
      sim.loadScenario(scenario.id);
      sim.setExercise(scenario.exerciseId);
      sim.setReps(10);
      sim.beginSet();
      const cfg = sim.getConfig();
      const { samples } = sim.runOffline(2500 + 10 * (cfg.tempoMs * 2.2 + cfg.restBetweenRepsMs * 1.5) + 6000);
      const axis = cfg.exerciseId === 'back_squat' ? 'y' : 'z';
      const detector = new RepDetector();
      let count = 0;
      for (const s of bySide(samples, 'L')) {
        if (detector.push(s.t, s.accel[axis as 'y' | 'z'])) count++;
      }
      expect(count, `scenario ${scenario.id}`).toBe(10);
    }
  });

  it('detects nothing at rest', () => {
    const sim = new SimulatedSensorSource({ seed: 31 });
    const { samples } = sim.runOffline(5000); // never beginSet
    const detector = new RepDetector();
    let count = 0;
    for (const s of bySide(samples, 'L')) if (detector.push(s.t, s.accel.y)) count++;
    expect(count).toBe(0);
  });
});

describe('exercise classification', () => {
  it('classifies a simulated bench press', () => {
    const sim = new SimulatedSensorSource({ seed: 41 });
    sim.setExercise('bench_press');
    sim.beginSet();
    const { samples } = sim.runOffline(12000);
    expect(classifySamples(bySide(samples, 'L'), EXERCISES).exerciseId).toBe('bench_press');
  });

  it('classifies a simulated back squat', () => {
    const sim = new SimulatedSensorSource({ seed: 43 });
    sim.setExercise('back_squat');
    sim.beginSet();
    const { samples } = sim.runOffline(14000);
    expect(classifySamples(bySide(samples, 'L'), EXERCISES).exerciseId).toBe('back_squat');
  });

  it('returns unknown for motionless noise', () => {
    const sim = new SimulatedSensorSource({ seed: 44 });
    const { samples } = sim.runOffline(6000);
    expect(classifySamples(bySide(samples, 'L'), EXERCISES).exerciseId).toBe('unknown');
  });
});
