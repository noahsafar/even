import { describe, expect, it } from 'vitest';

import { SimulatedSensorSource } from '../sensors/SimulatedSensorSource';
import { bySide } from './helpers';

describe('SimulatedSensorSource', () => {
  it('emits ~100 Hz per side', () => {
    const sim = new SimulatedSensorSource({ seed: 1 });
    const { samples } = sim.runOffline(1000);
    expect(bySide(samples, 'L').length).toBeGreaterThanOrEqual(98);
    expect(bySide(samples, 'L').length).toBeLessThanOrEqual(102);
  });

  it('is deterministic with the same seed', () => {
    const run = () => {
      const sim = new SimulatedSensorSource({ seed: 1234 });
      sim.beginSet();
      return sim.runOffline(5000).samples;
    };
    const a = run();
    const b = run();
    expect(a.length).toBe(b.length);
    for (let i = 0; i < a.length; i += 97) {
      expect(a[i].emgEnvelope).toBe(b[i].emgEnvelope);
      expect(a[i].accel.x).toBe(b[i].accel.x);
    }
  });

  it('emits one pose frame per left sample, sharing the timeline', () => {
    const sim = new SimulatedSensorSource({ seed: 2 });
    sim.beginSet();
    const { samples, poses } = sim.runOffline(3000);
    expect(poses.length).toBe(bySide(samples, 'L').length);
  });

  it('weak-left scenario suppresses left EMG and drifts hips right', () => {
    const sim = new SimulatedSensorSource({ seed: 5 });
    sim.loadScenario('left_glute_underactive');
    sim.beginSet();
    const { samples } = sim.runOffline(20000);
    const peak = (side: 'L' | 'R') =>
      Math.max(...bySide(samples, side).map((s) => s.emgEnvelope));
    expect(peak('L')).toBeLessThan(peak('R') * 0.9);
    // Lateral (x) bias is positive (rightward) during the set.
    const meanLat =
      samples.reduce((a, s) => a + s.accel.x, 0) / samples.length;
    expect(meanLat).toBeGreaterThan(0);
  });

  it('rest after the set returns to baseline', () => {
    const sim = new SimulatedSensorSource({ seed: 3 });
    sim.beginSet();
    const { samples } = sim.runOffline(40000);
    const tail = samples.slice(-400);
    expect(Math.max(...tail.map((s) => s.emgEnvelope))).toBeLessThan(0.25);
  });

  it('reports pod statuses; bad contact lowers contact quality on that side', () => {
    const sim = new SimulatedSensorSource({ seed: 11 });
    sim.setContactQuality('L', 0.4);
    const statuses: number[][] = [];
    sim.onStatus((p) => statuses.push(p.map((x) => x.contactQuality)));
    sim.runOffline(3000);
    const last = statuses[statuses.length - 1];
    expect(last[0]).toBeLessThan(0.55);
    expect(last[1]).toBeGreaterThan(0.9);
  });

  it('injectLinkedFault sets a coherent cause + consequence', () => {
    const sim = new SimulatedSensorSource({ seed: 12 });
    sim.injectLinkedFault('left_underactive');
    const cfg = sim.getConfig();
    expect(cfg.activationLevel.L).toBeLessThan(cfg.activationLevel.R);
    expect(cfg.hipShiftDeg).toBeGreaterThan(0);
  });

  it('loadScenario resets prior knobs to neutral first', () => {
    const sim = new SimulatedSensorSource({ seed: 13 });
    sim.loadScenario('rounding_back');
    expect(sim.getConfig().spineFlexionDeg).toBeGreaterThan(0);
    sim.loadScenario('balanced');
    expect(sim.getConfig().spineFlexionDeg).toBe(0);
  });
});
