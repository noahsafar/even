/**
 * Runtime knobs for the simulator, exposed to the Dev Panel and implemented by
 * SimulatedSensorSource only. A real BLE source has no controller, so the UI
 * obtains it separately and tolerates its absence (`sim?.…`).
 *
 * The knobs are GROUND-TRUTH fault parameters. The simulator turns them into
 * mutually consistent EMG + IMU + pose streams, so an injected cause (e.g. a
 * weak left side) produces the coherent cross-stream signature (low left EMG +
 * rightward hip drift in motion and pose) that lets the engine link it.
 */

import type { Side } from '../types';

export interface SimConfig {
  sampleRateHz: number;
  exerciseId: string;
  reps: number;
  tempoMs: number;
  restBetweenRepsMs: number;
  baseActivation: number; // nominal peak EMG envelope at neutral, 0..1
  noise: number; // 0..1 EMG + motion noise scale

  // signed asymmetry, + favors RIGHT; kept as a convenience on top of activationLevel
  asymmetryPct: number;
  fatigueRate: number; // fractional activation decline per rep
  contactQuality: Record<Side, number>; // 0..1 electrode contact per side

  // --- technique fault knobs (ground truth) ---
  depthTarget: number; // 1 = full depth; <1 = shallow (depth_high)
  romDecay: number; // fractional range loss per rep (rom_collapse)
  eccentricSpeed: number; // 1 normal; >1 = dropping too fast
  drift: number; // 0..1 lateral drift (control/path)
  tremor: number; // 0..1 high-freq wobble (control)
  motionLag: Record<Side, number>; // ms motion timing offset per side
  activationLevel: Record<Side, number>; // per-side EMG multiplier (under/over-active)
  muscleTiming: Record<Side, number>; // ms EMG onset offset per side (firing)
  kneeValgusDeg: number; // geometry: knees caving
  hipShiftDeg: number; // geometry/motion: + = hips shift right
  spineFlexionDeg: number; // geometry: back rounding (safety)
  elbowFlare: number; // geometry: contributes to bar tilt
  barPathDev: number; // normalized bar-path lateral deviation
}

export const DEFAULT_SIM_CONFIG: SimConfig = {
  sampleRateHz: 100,
  exerciseId: 'back_squat',
  reps: 8,
  tempoMs: 3000,
  restBetweenRepsMs: 1000,
  baseActivation: 0.72,
  noise: 0.3,
  asymmetryPct: 2,
  fatigueRate: 0.008,
  contactQuality: { L: 1, R: 1 },
  depthTarget: 1,
  romDecay: 0,
  eccentricSpeed: 1,
  drift: 0,
  tremor: 0,
  motionLag: { L: 0, R: 0 },
  activationLevel: { L: 1, R: 1 },
  muscleTiming: { L: 0, R: 0 },
  kneeValgusDeg: 0,
  hipShiftDeg: 0,
  spineFlexionDeg: 0,
  elbowFlare: 0,
  barPathDev: 0,
};

export interface SimController {
  // simple knobs
  setAsymmetry(pct: number): void;
  setFatigueRate(x: number): void;
  setNoise(x: number): void;
  setContactQuality(side: Side, x: number): void;
  setExercise(id: string): void;
  setReps(n: number): void;
  setTempo(ms: number): void;

  // technique knobs
  setDepth(target: number): void;
  setRomDecay(x: number): void;
  setEccentricSpeed(x: number): void;
  setDrift(x: number): void;
  setTremor(x: number): void;
  setMotionLag(side: Side, ms: number): void;
  setActivation(side: Side, level: number): void;
  setMuscleTiming(side: Side, ms: number): void;
  setKneeValgus(deg: number): void;
  setHipShift(deg: number): void;
  setSpineFlexion(deg: number): void;
  setElbowFlare(x: number): void;
  setBarPath(dev: number): void;

  /** Set the knobs to produce a cause + its visible consequence in one go. */
  injectLinkedFault(causeId: string): void;
  loadScenario(id: string): void;

  beginSet(): void;
  injectMvcBurst(side: Side, durationMs: number): void;

  getConfig(): SimConfig;
  getScenarioId(): string | null;
  onConfigChange(cb: (cfg: SimConfig) => void): () => void;
}
