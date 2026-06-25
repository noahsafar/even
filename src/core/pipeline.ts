/**
 * The live pipeline: fuses the three streams and runs the Technique Engine.
 *
 *   SensorSamples (EMG+IMU) + PoseFrames (geometry)
 *        → rolling StreamBuffers
 *        → rep detection on the IMU dominant axis
 *        → on each rep: align window → analyzeRep → RepAnalysis (+ instant cue)
 *        → on set end (rest detected or user tap): analyzeSet → SetAnalysis
 *
 * Framework-agnostic: the app wraps this in usePipeline. Tier is pods-only
 * unless the camera is active, in which case geometry flows and the engine
 * produces trainer-grade analysis.
 */

import { clamp, DEFAULT_CALIBRATION, type AutoregCall, type Calibration, type Cue, type Exercise, type RepAnalysis, type SetAnalysis, type Side, type Tier } from './types';
import type { SensorSample } from './sensors/SensorSource';
import type { PoseFrame } from './pose/types';
import { measurePose } from './pose/geometry';
import { RepDetector } from './dsp/repDetect';
import { classifySamples, type ClassifyResult } from './dsp/classify';
import { align } from './technique/align';
import { analyzeRep, analyzeSet } from './technique/engine';
import type { RepInput, StreamBuffers, TimedValue } from './technique/types';
import { instantCue } from './coach/engine';
import { estimateRIR } from './autoreg/rir';
import { muscleWord, primaryMuscle } from './library/muscles';

export interface LiveStats {
  t: number;
  repCount: number;
  /** −1 = all left … +1 = all right, recent. */
  balance: number;
  /** Most recent rep's technique score, or null before the first rep. */
  techniqueScore: number | null;
  envL: number;
  envR: number;
  tier: Tier;
  inSet: boolean;
  /** Live auto-regulation: estimated reps-in-reserve (null until enough reps). */
  rir: number | null;
  autoregCall: AutoregCall | null;
  /** Live mind-muscle recruitment of the target muscle, 0..2 (null pre-reps). */
  recruitment: number | null;
  /** Short name of the muscle you should feel working. */
  targetMuscle: string;
}

export interface PipelineOptions {
  exercise: Exercise;
  calibration?: Calibration;
  restThresholdMs?: number;
  prevBest?: number;
  cameraActive?: boolean;
  onRep?: (rep: RepAnalysis) => void;
  onInstantCue?: (cue: Cue) => void;
  onSetEnd?: (summary: SetAnalysis) => void;
  onLive?: (live: LiveStats) => void;
}

const BUFFER_MS = 14_000; // long enough to align any single rep window
const BALANCE_WINDOW_MS = 1200;
const LIVE_EMIT_EVERY_MS = 100;
const CLASSIFY_BUFFER_MS = 12_000;

export class SetPipeline {
  private exercise: Exercise;
  private calibration: Calibration;
  private readonly restThresholdMs: number;
  private prevBest?: number;
  private cameraActive: boolean;
  private readonly onRep?: (rep: RepAnalysis) => void;
  private readonly onInstantCue?: (cue: Cue) => void;
  private readonly onSetEnd?: (summary: SetAnalysis) => void;
  private readonly onLive?: (live: LiveStats) => void;

  private detector: RepDetector;
  private buffers: StreamBuffers = emptyBuffers();
  private classifyBuf: SensorSample[] = [];
  private repInputs: RepInput[] = [];
  private repAnalyses: RepAnalysis[] = [];
  private contact: Record<Side, number> = { L: 1, R: 1 };
  private setStartT: number | null = null;
  private lastRepEndT = -Infinity;
  private lastLiveT = -Infinity;
  private lastScore: number | null = null;

  constructor(opts: PipelineOptions) {
    this.exercise = opts.exercise;
    this.calibration = opts.calibration ?? DEFAULT_CALIBRATION;
    this.restThresholdMs = opts.restThresholdMs ?? 4000;
    this.prevBest = opts.prevBest;
    this.cameraActive = opts.cameraActive ?? false;
    this.onRep = opts.onRep;
    this.onInstantCue = opts.onInstantCue;
    this.onSetEnd = opts.onSetEnd;
    this.onLive = opts.onLive;
    this.detector = new RepDetector();
  }

  setExercise(ex: Exercise): void {
    this.exercise = ex;
  }
  setCalibration(c: Calibration): void {
    this.calibration = c;
  }
  setContactQuality(side: Side, q: number): void {
    this.contact[side] = q;
  }
  setPrevBest(s: number | undefined): void {
    this.prevBest = s;
  }
  setCameraActive(active: boolean): void {
    this.cameraActive = active;
  }

  get repCount(): number {
    return this.repInputs.length;
  }
  get tier(): Tier {
    return this.cameraActive ? 'pods_camera' : 'pods';
  }

  pushPose(frame: PoseFrame): void {
    if (!this.cameraActive) return;
    this.buffers.pose.push({ t: frame.t, geom: measurePose(frame) });
    trim(this.buffers.pose, frame.t - BUFFER_MS);
  }

  pushSample(s: SensorSample): void {
    const mvc = s.side === 'L' ? this.calibration.mvcL : this.calibration.mvcR;
    const env = clamp(s.emgEnvelope / Math.max(mvc, 1e-6), 0, 1);
    push(this.buffers.emg[s.side], s.t, env);

    const dominant = s.accel[this.exercise.motionSignature.dominantAxis];
    push(this.buffers.motion[s.side], s.t, dominant);
    push(this.buffers.lateral[s.side], s.t, s.accel.x);
    trimAll(this.buffers, s.t - BUFFER_MS);

    if (s.side === 'L') {
      this.classifyBuf.push(s);
      while (this.classifyBuf.length > 0 && this.classifyBuf[0].t < s.t - CLASSIFY_BUFFER_MS) {
        this.classifyBuf.shift();
      }

      const event = this.detector.push(s.t, dominant);
      if (event) {
        if (this.setStartT === null) this.setStartT = event.startT;
        this.lastRepEndT = event.endT;
        const repInput = align(
          this.buffers,
          { index: this.repInputs.length, startT: event.startT, endT: event.endT },
          this.tier
        );
        this.repInputs.push(repInput);
        const analysis = analyzeRep(repInput, this.scoreContext());
        this.repAnalyses.push(analysis);
        this.lastScore = analysis.techniqueScore;
        this.onRep?.(analysis);
        const cue = instantCue(analysis);
        if (cue) this.onInstantCue?.(cue);
      }

      const lastActivity = Math.max(this.lastRepEndT, this.detector.lastActiveTime);
      if (this.repInputs.length > 0 && s.t - lastActivity > this.restThresholdMs) {
        this.finalize();
      }
    }

    if (s.t - this.lastLiveT >= LIVE_EMIT_EVERY_MS && this.onLive) {
      this.lastLiveT = s.t;
      const mL = this.recentMean('L', s.t);
      const mR = this.recentMean('R', s.t);

      // Live auto-regulation needs ≥2 reps to have a baseline to compare against.
      let rir: number | null = null;
      let autoregCall: AutoregCall | null = null;
      if (this.repAnalyses.length >= 2) {
        const est = estimateRIR(
          this.repAnalyses.map((r) => ({
            effort: r.effort,
            concentricMs: r.concentricMs,
            techniqueScore: r.techniqueScore,
          }))
        );
        rir = est.rir;
        autoregCall = est.call;
      }
      // Live recruitment: the last rep's effort vs what a strong rep should show.
      const expected = this.exercise.technique.expectedActivation;
      const recruitment =
        this.repAnalyses.length > 0 && expected > 0
          ? clamp(this.repAnalyses[this.repAnalyses.length - 1].effort / expected, 0, 2)
          : null;

      this.onLive({
        t: s.t,
        repCount: this.repInputs.length,
        balance: (mR - mL) / Math.max(mR + mL, 1e-6),
        techniqueScore: this.lastScore,
        envL: mL,
        envR: mR,
        tier: this.tier,
        inSet: this.repInputs.length > 0 || this.setStartT !== null,
        rir,
        autoregCall,
        recruitment,
        targetMuscle: muscleWord(primaryMuscle(this.exercise.id)),
      });
    }
  }

  /** Manual "End set". Returns the analysis, or null if no reps were detected. */
  endSet(): SetAnalysis | null {
    return this.finalize();
  }

  classify(library: Exercise[]): ClassifyResult {
    return classifySamples(this.classifyBuf, library);
  }

  // ---------------------------------------------------------------- internals

  private scoreContext() {
    return { exercise: this.exercise, tier: this.tier, contactQuality: { ...this.contact } };
  }

  private finalize(): SetAnalysis | null {
    if (this.repInputs.length === 0) return null;
    const startedAt = this.setStartT ?? this.repInputs[0].startT;
    const summary = analyzeSet(this.repInputs, this.scoreContext(), {
      startedAt,
      prevBest: this.prevBest,
    });
    this.resetForNextSet();
    this.onSetEnd?.(summary);
    return summary;
  }

  private resetForNextSet(): void {
    this.repInputs = [];
    this.repAnalyses = [];
    this.setStartT = null;
    this.lastRepEndT = -Infinity;
    this.lastScore = null;
    this.detector.reset();
  }

  private recentMean(side: Side, now: number): number {
    const pts = this.buffers.emg[side];
    let sum = 0;
    let n = 0;
    for (let i = pts.length - 1; i >= 0 && pts[i].t >= now - BALANCE_WINDOW_MS; i--) {
      sum += pts[i].v;
      n++;
    }
    return n === 0 ? 0 : sum / n;
  }
}

function emptyBuffers(): StreamBuffers {
  return {
    emg: { L: [], R: [] },
    motion: { L: [], R: [] },
    lateral: { L: [], R: [] },
    pose: [],
  };
}

function push(series: TimedValue[], t: number, v: number): void {
  series.push({ t, v });
}

function trim(series: { t: number }[], minT: number): void {
  while (series.length > 0 && series[0].t < minT) series.shift();
}

function trimAll(b: StreamBuffers, minT: number): void {
  for (const side of ['L', 'R'] as const) {
    trim(b.emg[side], minT);
    trim(b.motion[side], minT);
    trim(b.lateral[side], minT);
  }
}
