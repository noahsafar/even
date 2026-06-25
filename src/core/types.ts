/**
 * EVEN core data model — UNIFIED TECHNIQUE ENGINE.
 *
 * There is NO separate "symmetry score" and "form score". Muscle activation and
 * left/right balance are DIMENSIONS of technique, fused with motion and body
 * geometry into a SINGLE read of each rep and set. See core/technique/.
 *
 * Pure TypeScript — no React, no React Native, no Expo, no DOM.
 */

export type Side = 'L' | 'R';

export { clamp, mean, stddev } from './math';

/** The three fused input streams; faults are tagged with which supported them. */
export type Stream = 'muscle' | 'motion' | 'geometry';

/** Available analysis tier, by which streams are present. */
export type Tier = 'pods' | 'pods_camera';

/**
 * One scored facet of technique. Motion/geometry: depth, rom, tempo, control,
 * path. Muscle: effort, balance, firing. Geometry-only: alignment.
 */
export type Dimension =
  | 'depth'
  | 'rom'
  | 'tempo'
  | 'control'
  | 'path'
  | 'effort'
  | 'balance'
  | 'firing'
  | 'alignment';

export interface DimScore {
  dimension: Dimension;
  score: number; // 0..100
  conf: number; // 0..1 confidence given the streams available
}

export type FaultSeverity = 'safety' | 'major' | 'minor';

export interface Fault {
  id: string; // 'hip_shift_R', 'knee_valgus', 'left_underactive', …
  severity: FaultSeverity;
  repIndices: number[];
  confidence: number; // 0..1, from supporting streams + tier
  supportedBy: Stream[];
  /** When set, the id of the (symptom) fault this fault is the root cause OF. */
  rootCauseOf?: string;
  cueText: string; // the specific correction (spoken + shown)
}

export interface RepAnalysis {
  index: number;
  startT: number;
  endT: number;
  durationMs: number;
  /** Concentric (lifting) duration, ms — the bar-speed signal auto-regulation reads. */
  concentricMs: number;
  /** Mean calibrated activation this rep, 0..1 — effort/fatigue signal. */
  effort: number;
  dims: DimScore[];
  faults: Fault[];
  techniqueScore: number; // 0..100, unified per-rep score
}

/** Auto-regulation: the in-set "how many reps left" read + next-session advice. */
export type AutoregCall = 'build' | 'push' | 'last_good' | 'stop';

export interface AutoregResult {
  /** Estimated reps-in-reserve at the last rep (0..5+); measured, not guessed. */
  endRIR: number;
  /** Concentric-velocity loss from the set's fastest rep to the last, percent. */
  velocityLossPct: number;
  reachedFailure: boolean;
  /** What to do with the load next time this lift comes up. */
  advice: 'increase' | 'hold' | 'reduce';
  /** Suggested load change in plate increments (+1/0/−1…); app converts to lb/kg. */
  steps: number;
}

/**
 * Mind-muscle biofeedback: how strongly the TARGET muscle was recruited this set,
 * relative to what a strong rep should show. (Synergist-steal detection — e.g.
 * lats vs biceps on a row — needs an extra puck on the synergist; see modularity.)
 */
export interface MindMuscleRead {
  muscle: string; // short display name, e.g. 'glutes', 'chest'
  recruitment: number; // 0..1+ mean activation ÷ expected activation
  quality: 'low' | 'ok' | 'strong';
}

/**
 * Concrete quantities the UI visualizes: explicit per-side activation (the
 * left/right detail), and the representative geometry of the set used to pose
 * and annotate the animated body figure. Geometry angles are 0 in the pods-only
 * tier (no camera) except hip shift, which the pods can sense from drift.
 */
export interface TechniqueVisual {
  activationL: number; // 0..1 mean calibrated activation, left
  activationR: number; // 0..1 mean calibrated activation, right
  leadingSide: Side | 'even';
  leadDeltaPct: number;
  hipShiftDeg: number; // + = right
  kneeValgusDeg: number;
  spineFlexionDeg: number;
  barTiltDeg: number; // + = right side lower
  depthFrac: number; // 0..1 mean depth reached
}

export interface SetAnalysis {
  id: string;
  exerciseId: string;
  startedAt: number;
  tier: Tier;
  reps: RepAnalysis[];
  repCount: number;
  techniqueScore: number; // 0..100, unified for the set
  dims: DimScore[]; // set-level dimension breakdown (the "why")
  faults: Fault[]; // de-duped, ranked, root-cause links resolved
  topCorrection: Fault; // the ONE thing to fix next set (spoken)
  vsYourBest: number; // delta of this set's score vs the user's best on this lift
  visual: TechniqueVisual; // concrete per-side + geometry quantities for the UI
  autoreg: AutoregResult; // measured reps-in-reserve + next-session load advice
  mindMuscle: MindMuscleRead; // target-muscle recruitment for this set
  /**
   * Working load for the set, in the user's unit (lb/kg). NOT a technique
   * quantity — the engine never reads it. Smart-defaulted from last time and
   * confirmed/edited by the user (the one manual input). Undefined = not logged.
   */
  load?: number;
}

export interface Session {
  id: string;
  startedAt: number;
  endedAt?: number;
  exerciseId: string;
  sets: SetAnalysis[];
}

/** A short coaching line (real-time instant cue, or the between-set debrief). */
export interface Cue {
  id: string;
  priority: number;
  text: string;
  severity: 'good' | 'info' | 'warn';
}

/** Motion fingerprint for the classifier and the simulator's motion model. */
export interface MotionTemplate {
  dominantAxis: 'x' | 'y' | 'z';
  accelAmplitude: number; // g
  gyroAmplitude: number; // deg/s
  nominalTempoMs: number;
  typicalCycleMs: number; // rep + inter-rep pause
}

/** Per-exercise expectations the dimension scorers + fault detectors read. */
export interface TechniqueProfile {
  /** Target rep duration (concentric + eccentric), ms. */
  targetTempoMs: number;
  /** Healthy eccentric:concentric duration ratio (lowering should be controlled). */
  targetEccentricRatio: number;
  /** Expected calibrated peak activation of a strong rep, 0..1. */
  expectedActivation: number;
  /** Which dimensions are meaningful for this lift. */
  dimensions: Dimension[];
  /**
   * Side-neutral coaching templates. Each contains a `{side}` placeholder that
   * faults.ts fills with the ACTUAL weak side ('left'/'right') so the cue never
   * hardcodes a side. `drivePhrase` is spoken on UNDERACTIVE-framed lifts (drive
   * through the weak side); `pressPhrase` on DOMINANT-framed lifts (let the weak
   * side do its share). Both name the weak side.
   */
  drivePhrase: string; // e.g. 'drive hard through your {side} foot'
  pressPhrase: string; // e.g. 'let the {side} side do its share on the press'
  /** Joint whose alignment matters most (for geometry cue phrasing). */
  alignmentJoint: 'knee' | 'spine' | 'elbow';
  /**
   * How a left/right imbalance is named for this lift: lower-body lifts frame
   * it as the weak side being UNDERACTIVE (it's the root cause of a hip shift);
   * pressing lifts frame it as the strong side being DOMINANT (it tilts the bar).
   */
  imbalanceFraming: 'underactive' | 'dominant';
  /** Lower-body lift → glutes/quads; drives the glute-underactive fault path. */
  lowerBody: boolean;
  /** Movement pattern — drives the 3D animation and which muscle glows. */
  pattern: 'squat' | 'hinge' | 'press' | 'row';
}

export interface Exercise {
  id: string;
  name: string;
  primaryMuscle: string;
  muscleShort: string; // 'pec', 'quad', 'glute'
  bilateral: boolean;
  motionSignature: MotionTemplate;
  cueLibraryId: string;
  technique: TechniqueProfile;
  /** Sensible first-time working load (lb); smart-defaulted when no history. */
  startLoadLb: number;
}

/**
 * A program is a rotating split: an ordered list of days, each a short list of
 * lifts with a target set count. It's a PLAN that gives the user a reason to
 * open the app — the coaching is still the headline. Fully user-editable.
 */
export interface ProgramItem {
  exerciseId: string;
  targetSets: number;
}

export interface ProgramDay {
  id: string;
  name: string; // "Squat day", "Push", …
  items: ProgramItem[];
}

export interface Program {
  id: string;
  name: string;
  days: ProgramDay[];
}

/** Per user, per side max-voluntary-contraction baselines. */
export interface Calibration {
  mvcL: number;
  mvcR: number;
  capturedAt: number;
}

export const DEFAULT_CALIBRATION: Calibration = {
  mvcL: 1,
  mvcR: 1,
  capturedAt: 0,
};
