/** Test helpers: run simulated scenarios through the full pipeline. */

import { SimulatedSensorSource } from '../sensors/SimulatedSensorSource';
import type { SimConfig } from '../sensors/SimController';
import { getExercise } from '../library/exercises';
import { getScenario } from '../sim/scenarios';
import { SetPipeline } from '../pipeline';
import type { Cue, RepAnalysis, SetAnalysis } from '../types';

export interface RunResult {
  sim: SimulatedSensorSource;
  set: SetAnalysis | null;
  reps: RepAnalysis[];
  instantCues: Cue[];
}

export interface RunOpts {
  scenarioId?: string;
  exerciseId?: string;
  config?: Partial<SimConfig>;
  camera?: boolean;
  seed?: number;
  reps?: number;
  prevBest?: number;
}

function setUpSim(opts: RunOpts): SimulatedSensorSource {
  const sim = new SimulatedSensorSource({ seed: opts.seed ?? 42, config: opts.config });
  let exerciseId = opts.exerciseId;
  if (opts.scenarioId) {
    sim.loadScenario(opts.scenarioId);
    exerciseId = exerciseId ?? getScenario(opts.scenarioId)?.exerciseId;
  }
  if (exerciseId) sim.setExercise(exerciseId);
  if (opts.reps !== undefined) sim.setReps(opts.reps);
  return sim;
}

function makePipeline(sim: SimulatedSensorSource, opts: RunOpts, result: RunResult): SetPipeline {
  const cfg = sim.getConfig();
  const pipeline = new SetPipeline({
    exercise: getExercise(cfg.exerciseId),
    cameraActive: opts.camera ?? false,
    prevBest: opts.prevBest,
    onRep: (r) => result.reps.push(r),
    onInstantCue: (c) => result.instantCues.push(c),
    onSetEnd: (s) => (result.set = s),
  });
  pipeline.setContactQuality('L', cfg.contactQuality.L);
  pipeline.setContactQuality('R', cfg.contactQuality.R);
  return pipeline;
}

/** Feed samples + (optionally) pose frames through the pipeline in time order. */
function drive(
  pipeline: SetPipeline,
  samples: { t: number; side: string }[],
  poses: { t: number }[],
  camera: boolean,
  push: (s: any) => void,
  pushPose: (p: any) => void
): void {
  let pi = 0;
  for (const s of samples) {
    if (camera) {
      while (pi < poses.length && poses[pi].t <= s.t) pushPose(poses[pi++]);
    }
    push(s);
  }
}

export function runScenario(opts: RunOpts): RunResult {
  const sim = setUpSim(opts);
  const result: RunResult = { sim, set: null, reps: [], instantCues: [] };
  const pipeline = makePipeline(sim, opts, result);

  sim.beginSet();
  const cfg = sim.getConfig();
  const setMs = 2500 + cfg.reps * (cfg.tempoMs * 2.2 + cfg.restBetweenRepsMs * 1.5);
  const { samples, poses } = sim.runOffline(setMs + 8000);

  drive(
    pipeline,
    samples,
    poses,
    opts.camera ?? false,
    (s) => pipeline.pushSample(s),
    (p) => pipeline.pushPose(p)
  );
  return result;
}

export function bySide<T extends { side: string }>(xs: T[], side: 'L' | 'R'): T[] {
  return xs.filter((x) => x.side === side);
}
