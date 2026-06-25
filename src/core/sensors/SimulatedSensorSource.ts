/**
 * Fully working simulated implementation of SensorSource AND SimController.
 * Emits EMG (envelope + raw) and IMU (dominant-axis motion + lateral axis) at
 * ~100 Hz per side, and caches per-tick GEOMETRY kinematics that
 * SimulatedPoseSource reads — so all three streams come from one ground-truth
 * model and injected faults produce coherent cross-stream signatures.
 *
 * Deterministic with a seed (tests); wall-clock paced otherwise.
 */

import { clamp, type Side } from '../types';
import { getExercise } from '../library/exercises';
import { createRng, type Rng } from '../sim/rng';
import { activationAtPhase, buildRepSchedule, repAtTime, type RepSpec } from '../sim/repModel';
import { motionAt } from '../sim/motionModel';
import { getScenario } from '../sim/scenarios';
import { LINKED_FAULTS } from '../sim/linkedFaults';
import type { PoseFrame } from '../pose/types';
import { poseFromKinematics } from '../pose/bodyModel';
import type { PodStatus, SensorSample, SensorSource } from './SensorSource';
import { DEFAULT_SIM_CONFIG, type SimConfig, type SimController } from './SimController';

const SIDES: Side[] = ['L', 'R'];
const STATUS_INTERVAL_MS = 1000;
const SET_LEAD_IN_MS = 1500;
const CONNECT_DELAY_MS: Record<Side, number> = { L: 800, R: 1400 };
/** Lateral accel units per degree of hip shift (matches faults.LATERAL_PER_DEG). */
const LATERAL_PER_DEG = 0.01;

/** Geometry snapshot the pose source consumes. */
export interface SimGeometry {
  t: number;
  depthFrac: number;
  hipShiftDeg: number;
  kneeValgusDeg: number;
  spineFlexionDeg: number;
  barTiltDeg: number;
  conf: number;
}

export class SimulatedSensorSource implements SensorSource, SimController {
  private cfg: SimConfig;
  private rng: Rng;

  private t = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastWall = 0;

  private sampleCbs = new Set<(s: SensorSample) => void>();
  private statusCbs = new Set<(p: PodStatus[]) => void>();
  private configCbs = new Set<(c: SimConfig) => void>();

  private schedule: RepSpec[] = [];
  private scenarioId: string | null = null;
  private scenarioSetIndex = 0;

  private connectAt: Record<Side, number> = { L: Infinity, R: Infinity };
  private batteryStart: Record<Side, number> = { L: 87, R: 93 };
  private lastStatusT = -Infinity;
  private mvcBurst: { side: Side; untilT: number } | null = null;
  private dropoutUntil: Record<Side, number> = { L: -1, R: -1 };
  private lastGeom: SimGeometry = neutralGeom(0);

  constructor(opts: { seed?: number; config?: Partial<SimConfig> } = {}) {
    this.cfg = mergeConfig(DEFAULT_SIM_CONFIG, opts.config);
    this.rng = createRng(opts.seed ?? (Date.now() & 0xffffffff));
  }

  // ---------------------------------------------------------------- SensorSource

  async start(): Promise<void> {
    if (this.timer) return;
    for (const side of SIDES) {
      if (this.connectAt[side] === Infinity) this.connectAt[side] = this.t + CONNECT_DELAY_MS[side];
    }
    const dt = 1000 / this.cfg.sampleRateHz;
    this.lastWall = Date.now();
    this.timer = setInterval(() => {
      const now = Date.now();
      let frames = Math.min(8, Math.floor((now - this.lastWall) / dt));
      this.lastWall += frames * dt;
      while (frames-- > 0) this.tick(dt);
    }, dt);
  }

  async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  onSample(cb: (s: SensorSample) => void): () => void {
    this.sampleCbs.add(cb);
    return () => this.sampleCbs.delete(cb);
  }

  onStatus(cb: (p: PodStatus[]) => void): () => void {
    this.statusCbs.add(cb);
    cb(this.statuses());
    return () => this.statusCbs.delete(cb);
  }

  // ---------------------------------------------------------------- pose bridge

  /** Latest geometry, for SimulatedPoseSource to turn into a PoseFrame. */
  poseFrameNow(): PoseFrame {
    const g = this.lastGeom;
    return poseFromKinematics(g.t, {
      depthFrac: g.depthFrac,
      hipShiftDeg: g.hipShiftDeg,
      kneeValgusDeg: g.kneeValgusDeg,
      spineFlexionDeg: g.spineFlexionDeg,
      barTiltDeg: g.barTiltDeg,
      conf: g.conf,
    });
  }

  now(): number {
    return this.t;
  }

  // ---------------------------------------------------------------- SimController

  setAsymmetry(pct: number): void {
    this.update({ asymmetryPct: pct });
  }
  setFatigueRate(x: number): void {
    this.update({ fatigueRate: x });
  }
  setNoise(x: number): void {
    this.update({ noise: clamp(x, 0, 1) });
  }
  setContactQuality(side: Side, x: number): void {
    this.update({ contactQuality: { ...this.cfg.contactQuality, [side]: clamp(x, 0, 1) } });
  }
  setExercise(id: string): void {
    const ex = getExercise(id);
    this.update({ exerciseId: ex.id, tempoMs: ex.motionSignature.nominalTempoMs });
  }
  setReps(n: number): void {
    this.update({ reps: Math.max(1, Math.round(n)) });
  }
  setTempo(ms: number): void {
    this.update({ tempoMs: ms });
  }
  setDepth(target: number): void {
    this.update({ depthTarget: clamp(target, 0.2, 1.2) });
  }
  setRomDecay(x: number): void {
    this.update({ romDecay: clamp(x, 0, 0.3) });
  }
  setEccentricSpeed(x: number): void {
    this.update({ eccentricSpeed: clamp(x, 0.5, 3) });
  }
  setDrift(x: number): void {
    this.update({ drift: clamp(x, 0, 1) });
  }
  setTremor(x: number): void {
    this.update({ tremor: clamp(x, 0, 1) });
  }
  setMotionLag(side: Side, ms: number): void {
    this.update({ motionLag: { ...this.cfg.motionLag, [side]: ms } });
  }
  setActivation(side: Side, level: number): void {
    this.update({ activationLevel: { ...this.cfg.activationLevel, [side]: clamp(level, 0, 1.5) } });
  }
  setMuscleTiming(side: Side, ms: number): void {
    this.update({ muscleTiming: { ...this.cfg.muscleTiming, [side]: ms } });
  }
  setKneeValgus(deg: number): void {
    this.update({ kneeValgusDeg: deg });
  }
  setHipShift(deg: number): void {
    this.update({ hipShiftDeg: deg });
  }
  setSpineFlexion(deg: number): void {
    this.update({ spineFlexionDeg: deg });
  }
  setElbowFlare(x: number): void {
    this.update({ elbowFlare: x });
  }
  setBarPath(dev: number): void {
    this.update({ barPathDev: dev });
  }

  injectLinkedFault(causeId: string): void {
    const patch = LINKED_FAULTS[causeId];
    if (patch) this.update(mergeConfig(this.cfg, patch));
  }

  loadScenario(id: string): void {
    const sc = getScenario(id);
    if (!sc) return;
    this.scenarioId = id;
    this.scenarioSetIndex = 0;
    // Reset technique knobs to neutral, then apply the scenario's overrides.
    this.update(mergeConfig(neutralKnobs(this.cfg), sc.config));
  }

  beginSet(): void {
    const sc = this.scenarioId ? getScenario(this.scenarioId) : undefined;
    let asym = this.cfg.asymmetryPct;
    let activation = this.cfg.activationLevel;
    if (sc?.bySet) {
      const i = Math.min(this.scenarioSetIndex, sc.bySet.length - 1);
      const step = sc.bySet[i];
      if (step.asymmetryPct !== undefined) asym = step.asymmetryPct;
      if (step.activationLevel) {
        activation = { ...activation, ...step.activationLevel };
        this.update({ activationLevel: activation });
      }
      if (step.hipShiftDeg !== undefined) this.update({ hipShiftDeg: step.hipShiftDeg });
    }
    this.scenarioSetIndex++;
    this.schedule = buildRepSchedule(this.cfg, asym, this.t + SET_LEAD_IN_MS, this.rng);
  }

  injectMvcBurst(side: Side, durationMs: number): void {
    this.mvcBurst = { side, untilT: this.t + durationMs };
  }

  getConfig(): SimConfig {
    return cloneConfig(this.cfg);
  }
  getScenarioId(): string | null {
    return this.scenarioId;
  }
  onConfigChange(cb: (cfg: SimConfig) => void): () => void {
    this.configCbs.add(cb);
    return () => this.configCbs.delete(cb);
  }

  // ---------------------------------------------------------------- test helpers

  runOffline(durationMs: number): { samples: SensorSample[]; poses: PoseFrame[] } {
    for (const side of SIDES) this.connectAt[side] = Math.min(this.connectAt[side], this.t);
    const samples: SensorSample[] = [];
    const poses: PoseFrame[] = [];
    const un = this.onSample((s) => {
      if (s.side === 'L') poses.push(this.poseFrameNow());
      samples.push(s);
    });
    const dt = 1000 / this.cfg.sampleRateHz;
    const end = this.t + durationMs;
    while (this.t < end) this.tick(dt);
    un();
    return { samples, poses };
  }

  // ---------------------------------------------------------------- internals

  private update(patch: Partial<SimConfig>): void {
    this.cfg = mergeConfig(this.cfg, patch);
    for (const cb of this.configCbs) cb(this.getConfig());
  }

  private tick(dt: number): void {
    const rep = repAtTime(this.schedule, this.t);
    const phase = rep ? (this.t - rep.startT) / rep.durationMs : null;
    const template = getExercise(this.cfg.exerciseId).motionSignature;
    const depthProfile = phase !== null ? Math.sin(Math.PI * phase) : 0;
    const depthScale = rep?.depthScale ?? 1;

    // Geometry kinematics (cached for the pose source).
    this.lastGeom =
      phase !== null
        ? {
            t: this.t,
            depthFrac: depthScale * depthProfile,
            hipShiftDeg: this.cfg.hipShiftDeg * depthProfile,
            kneeValgusDeg: this.cfg.kneeValgusDeg * depthProfile,
            spineFlexionDeg: this.cfg.spineFlexionDeg * depthProfile,
            barTiltDeg: (this.cfg.barPathDev * 8 + this.cfg.elbowFlare) * depthProfile,
            conf: 0.92,
          }
        : neutralGeom(this.t);

    for (const side of SIDES) {
      if (this.t < this.connectAt[side]) continue;

      // EMG envelope, with per-side onset timing offset.
      let env: number;
      if (this.mvcBurst && this.mvcBurst.side === side && this.t < this.mvcBurst.untilT) {
        env = 0.94 + Math.abs(this.rng.gauss()) * 0.04;
      } else if (rep && phase !== null) {
        const peak = side === 'L' ? rep.peakL : rep.peakR;
        const onset = side === 'L' ? rep.onsetL : rep.onsetR;
        const shifted = (this.t - rep.startT - onset) / rep.durationMs;
        env = activationAtPhase(shifted, peak);
      } else {
        env = 0.02 + Math.abs(this.rng.gauss()) * 0.012;
      }
      env += this.rng.gauss() * (0.005 + 0.025 * this.cfg.noise);
      env = clamp(env, 0, 1);

      // Electrode contact: dropouts + spikes on a poorly-seated side.
      const cq = this.cfg.contactQuality[side];
      let spike = 0;
      if (cq < 0.98) {
        if (this.t > this.dropoutUntil[side] && this.rng.next() < ((1 - cq) * 2.5 * dt) / 1000) {
          this.dropoutUntil[side] = this.t + this.rng.range(80, 300);
        }
        if (this.t <= this.dropoutUntil[side]) {
          env *= 0.12;
          if (this.rng.next() < 0.25) spike = this.rng.gauss() * 0.8;
        }
      }

      const raw =
        env * this.rng.gauss() * 0.85 +
        this.rng.gauss() * (0.015 + 0.03 * this.cfg.noise) +
        spike;

      // Motion: dominant axis carries the rep cycle (scaled by range); the x
      // axis carries lateral content (hip-shift bias + drift + tremor) so pods
      // can sense lateral faults without a camera.
      const lag = (side === 'L' ? this.cfg.motionLag.L : this.cfg.motionLag.R) / (rep?.durationMs || 1);
      const sidePhase = phase !== null ? phase - lag : null;
      const motion = motionAt(template, sidePhase, this.cfg.noise, this.rng, depthScale);

      const lateralBias = this.cfg.hipShiftDeg * LATERAL_PER_DEG * depthProfile;
      const drift = this.cfg.drift * 0.05 * Math.sin((2 * Math.PI * this.t) / 1500);
      const tremor = this.cfg.tremor * this.rng.gauss() * 0.05;
      motion.accel.x += lateralBias + drift + tremor;

      const sample: SensorSample = {
        t: this.t,
        side,
        emgEnvelope: env,
        emgRaw: raw,
        accel: motion.accel,
        gyro: motion.gyro,
      };
      for (const cb of this.sampleCbs) cb(sample);
    }

    if (this.t - this.lastStatusT >= STATUS_INTERVAL_MS) {
      this.lastStatusT = this.t;
      const snapshot = this.statuses();
      for (const cb of this.statusCbs) cb(snapshot);
    }

    this.t += dt;
  }

  private statuses(): PodStatus[] {
    return SIDES.map((side) => ({
      side,
      connected: this.t >= this.connectAt[side],
      battery: Math.max(5, Math.round(this.batteryStart[side] - this.t / 180_000)),
      contactQuality: clamp(this.cfg.contactQuality[side] + this.rng.gauss() * 0.015, 0, 1),
    }));
  }
}

function neutralGeom(t: number): SimGeometry {
  return { t, depthFrac: 0, hipShiftDeg: 0, kneeValgusDeg: 0, spineFlexionDeg: 0, barTiltDeg: 0, conf: 0.92 };
}

/** Reset just the technique fault knobs to neutral (keeps reps/tempo/exercise). */
function neutralKnobs(cfg: SimConfig): SimConfig {
  return {
    ...cfg,
    asymmetryPct: DEFAULT_SIM_CONFIG.asymmetryPct,
    fatigueRate: DEFAULT_SIM_CONFIG.fatigueRate,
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
    contactQuality: { L: 1, R: 1 },
  };
}

function mergeConfig(base: SimConfig, patch?: Partial<SimConfig>): SimConfig {
  const out = cloneConfig(base);
  if (!patch) return out;
  Object.assign(out, patch);
  if (patch.contactQuality) out.contactQuality = { ...base.contactQuality, ...patch.contactQuality };
  if (patch.motionLag) out.motionLag = { ...base.motionLag, ...patch.motionLag };
  if (patch.activationLevel) out.activationLevel = { ...base.activationLevel, ...patch.activationLevel };
  if (patch.muscleTiming) out.muscleTiming = { ...base.muscleTiming, ...patch.muscleTiming };
  return out;
}

function cloneConfig(c: SimConfig): SimConfig {
  return {
    ...c,
    contactQuality: { ...c.contactQuality },
    motionLag: { ...c.motionLag },
    activationLevel: { ...c.activationLevel },
    muscleTiming: { ...c.muscleTiming },
  };
}
