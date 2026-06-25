/**
 * Demo scenario presets (Dev Panel). Each is crafted to exercise the engine and,
 * where relevant, the cross-stream root-cause LINKING. `config` is a partial set
 * of ground-truth knobs applied over neutral; `bySet` optionally scripts a knob
 * progression across successive sets (e.g. recovering asymmetry).
 *
 * Some scenarios depend on the camera (geometry) — they're noted; with the
 * camera off the engine degrades gracefully (lower confidence, no geometry cue).
 */

import type { SimConfig } from '../sensors/SimController';

export interface ScenarioSetStep {
  asymmetryPct?: number;
  activationLevel?: Partial<Record<'L' | 'R', number>>;
  hipShiftDeg?: number;
}

export interface Scenario {
  id: string;
  name: string;
  description: string;
  exerciseId: string;
  needsCamera?: boolean;
  config: Partial<SimConfig>;
  bySet?: ScenarioSetStep[];
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'balanced',
    name: 'Balanced / clean',
    description: 'Even, controlled, full range. Textbook rep.',
    exerciseId: 'back_squat',
    config: { asymmetryPct: 2, fatigueRate: 0.006, noise: 0.3 },
  },
  {
    id: 'right_dominant_bench',
    name: 'Right arm dominates (bench)',
    description: 'Right side takes over the press → the bar tilts (right_dominant).',
    exerciseId: 'bench_press',
    config: {
      activationLevel: { L: 1, R: 1.2 },
      barPathDev: 1.2,
      elbowFlare: 5,
    },
  },
  {
    id: 'left_glute_underactive',
    name: 'Left glute under-active (squat)',
    description: 'FLAGSHIP LINK: left side quits → hips shift right (left_underactive → hip_shift_R).',
    exerciseId: 'back_squat',
    config: {
      activationLevel: { L: 0.7, R: 1 },
      hipShiftDeg: 12,
    },
  },
  {
    id: 'fatigue',
    name: 'Fatigue',
    description: 'fatigue → rom collapse + tempo runaway across the set.',
    exerciseId: 'back_squat',
    config: { fatigueRate: 0.06, romDecay: 0.045, reps: 10 },
  },
  {
    id: 'near_failure',
    name: 'Set taken to failure',
    description: 'AUTO-REG: bar speed + activation fade hard → RIR falls to 0, "last good rep, rack it".',
    exerciseId: 'back_squat',
    config: { fatigueRate: 0.08, romDecay: 0.035, reps: 8 },
  },
  {
    id: 'knees_caving',
    name: 'Knees caving + low glutes',
    description: 'CAMERA: glutes off → knees cave (glute_underactive → knee_valgus).',
    exerciseId: 'back_squat',
    needsCamera: true,
    config: {
      activationLevel: { L: 0.6, R: 0.6 },
      kneeValgusDeg: 12,
    },
  },
  {
    id: 'rounding_back',
    name: 'Rounding back',
    description: 'CAMERA SAFETY: spine flexion under load.',
    exerciseId: 'back_squat',
    needsCamera: true,
    config: { spineFlexionDeg: 14 },
  },
  {
    id: 'half_depth',
    name: 'Half depth',
    description: 'CAMERA: not reaching depth (depth_high).',
    exerciseId: 'back_squat',
    needsCamera: true,
    config: { depthTarget: 0.5 },
  },
  {
    id: 'wobbly',
    name: 'Wobbly / loss of control',
    description: 'Drift + tremor: control breakdown.',
    exerciseId: 'back_squat',
    config: { drift: 0.8, tremor: 0.7, noise: 0.4 },
  },
  {
    id: 'bad_electrode',
    name: 'Bad electrode',
    description: 'Left contact 0.4 → "reseat sensor", muscle confidence drops.',
    exerciseId: 'back_squat',
    config: { contactQuality: { L: 0.4, R: 1 }, noise: 0.4 },
  },
  {
    id: 'return_from_injury',
    name: 'Return from injury',
    description: 'Left side recovers set over set (asymmetry shrinks).',
    exerciseId: 'back_squat',
    config: { activationLevel: { L: 0.66, R: 1 }, hipShiftDeg: 16 },
    bySet: [
      { activationLevel: { L: 0.66 }, hipShiftDeg: 16 },
      { activationLevel: { L: 0.76 }, hipShiftDeg: 11 },
      { activationLevel: { L: 0.85 }, hipShiftDeg: 7 },
      { activationLevel: { L: 0.93 }, hipShiftDeg: 4 },
    ],
  },
];

export function getScenario(id: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}
