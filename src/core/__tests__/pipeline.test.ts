import { describe, expect, it } from 'vitest';

import { SimulatedSensorSource } from '../sensors/SimulatedSensorSource';
import { getExercise } from '../library/exercises';
import { getScenario } from '../sim/scenarios';
import { SetPipeline } from '../pipeline';
import type { LiveStats } from '../pipeline';
import type { Cue, SetAnalysis } from '../types';

interface Captured {
  cues: Cue[];
  sets: SetAnalysis[];
  live: LiveStats[];
}

/** Drive every sample the sim produces over `durationMs` into the pipeline. */
function feed(sim: SimulatedSensorSource, pipeline: SetPipeline, durationMs: number): void {
  const { samples } = sim.runOffline(durationMs);
  for (const s of samples) pipeline.pushSample(s);
}

function buildPipeline(sim: SimulatedSensorSource, cap: Captured, restThresholdMs = 4000): SetPipeline {
  const cfg = sim.getConfig();
  const pipeline = new SetPipeline({
    exercise: getExercise(cfg.exerciseId),
    restThresholdMs,
    onInstantCue: (c) => cap.cues.push(c),
    onSetEnd: (s) => cap.sets.push(s),
    onLive: (l) => cap.live.push(l),
  });
  pipeline.setContactQuality('L', cfg.contactQuality.L);
  pipeline.setContactQuality('R', cfg.contactQuality.R);
  return pipeline;
}

describe('SetPipeline integration', () => {
  it('fires instant cues, finalizes on a rest gap, and resets for a second set', () => {
    const sim = new SimulatedSensorSource({ seed: 101 });
    sim.loadScenario('left_glute_underactive');
    const cap: Captured = { cues: [], sets: [], live: [] };
    const pipeline = buildPipeline(sim, cap);

    const cfg = sim.getConfig();
    // Long enough to run every rep AND leave a trailing rest that exceeds the
    // 4 s rest threshold (so finalize() auto-fires).
    const setMs = 2500 + cfg.reps * (cfg.tempoMs * 2.2 + cfg.restBetweenRepsMs * 1.5);

    // --- Set 1: run reps, then a rest gap auto-finalizes the set ---
    sim.beginSet();
    feed(sim, pipeline, setMs);

    // (a) onInstantCue fired during the set on a safety/major rep.
    expect(cap.cues.length).toBeGreaterThan(0);
    // The flagship fault is major → the cue is the under-active correction.
    expect(cap.cues.some((c) => c.id === 'left_underactive')).toBe(true);

    // (b) the rest gap (no reps for > restThresholdMs) triggered finalize().
    expect(cap.sets.length).toBe(1);
    const set1 = cap.sets[0];
    expect(set1.repCount).toBeGreaterThanOrEqual(6);
    expect(set1.exerciseId).toBe('back_squat');
    expect(set1.topCorrection.id).toBe('left_underactive');

    // After finalize the pipeline reset itself for the next set.
    expect(pipeline.repCount).toBe(0);

    // (c) a second set works after resetForNextSet.
    sim.beginSet();
    feed(sim, pipeline, setMs);
    expect(cap.sets.length).toBe(2);
    const set2 = cap.sets[1];
    expect(set2.repCount).toBeGreaterThanOrEqual(6);
    expect(set2.id).not.toBe(set1.id); // a distinct set object
    expect(pipeline.repCount).toBe(0);

    // (d) LiveStats balance sign matches the weak side. Left is under-active →
    // right carries more EMG → balance = (R − L)/(R + L) trends positive.
    const midSetLive = cap.live.filter((l) => l.repCount >= 2 && l.envL + l.envR > 0.05);
    expect(midSetLive.length).toBeGreaterThan(0);
    const meanBalance =
      midSetLive.reduce((a, l) => a + l.balance, 0) / midSetLive.length;
    expect(meanBalance).toBeGreaterThan(0);
  });

  it('return_from_injury: imbalance and hip shift shrink set over set (bySet)', () => {
    const sim = new SimulatedSensorSource({ seed: 200 });
    sim.loadScenario('return_from_injury');
    const cap: Captured = { cues: [], sets: [], live: [] };
    const pipeline = buildPipeline(sim, cap);

    const cfg = sim.getConfig();
    const setMs = 2500 + cfg.reps * (cfg.tempoMs * 2.2 + cfg.restBetweenRepsMs * 1.5);

    // Run three successive sets on ONE sim + pipeline. Each beginSet() advances
    // the scenario's bySet step (left side recovering, hip shift shrinking).
    for (let i = 0; i < 3; i++) {
      sim.beginSet();
      feed(sim, pipeline, setMs);
    }
    expect(cap.sets.length).toBe(3);

    const leadDelta = cap.sets.map((s) => s.visual.leadDeltaPct);
    const hipShift = cap.sets.map((s) => s.visual.hipShiftDeg);

    // First set is the most asymmetric, with hips clearly shifted right (left-weak).
    expect(cap.sets[0].topCorrection.id).toBe('left_underactive');
    expect(hipShift[0]).toBeGreaterThan(4);

    // Strictly improving (allowing a touch of sim noise) across the three sets.
    expect(leadDelta[1]).toBeLessThan(leadDelta[0]);
    expect(leadDelta[2]).toBeLessThan(leadDelta[1]);
    expect(hipShift[1]).toBeLessThan(hipShift[0]);
    expect(hipShift[2]).toBeLessThan(hipShift[1]);

    // By the last set the imbalance is much smaller than where it started.
    expect(leadDelta[2]).toBeLessThan(leadDelta[0] * 0.7);
    expect(hipShift[2]).toBeLessThan(hipShift[0] * 0.7);
  });

  it('endSet() finalizes manually and returns null when no reps were detected', () => {
    const sim = new SimulatedSensorSource({ seed: 102 });
    sim.loadScenario('balanced');
    const cap: Captured = { cues: [], sets: [], live: [] };
    const pipeline = buildPipeline(sim, cap, 60_000); // long rest → no auto-finalize

    const scenario = getScenario('balanced')!;
    expect(scenario.exerciseId).toBe('back_squat');

    // No reps fed yet → manual end returns null.
    expect(pipeline.endSet()).toBeNull();

    sim.beginSet();
    const cfg = sim.getConfig();
    feed(sim, pipeline, 2500 + cfg.reps * (cfg.tempoMs * 2.2 + cfg.restBetweenRepsMs * 1.5));
    expect(pipeline.repCount).toBeGreaterThanOrEqual(6);

    const summary = pipeline.endSet();
    expect(summary).not.toBeNull();
    expect(summary!.repCount).toBeGreaterThanOrEqual(6);
    expect(pipeline.repCount).toBe(0); // reset after manual end
  });
});
