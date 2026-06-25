/**
 * Exercise library. Each entry carries a TechniqueProfile the dimension scorers
 * and fault detectors read, a motionSignature the simulator + classifier use,
 * and a movement `pattern` that drives the 3D animation. The engine is generic
 * over the profile, so adding a lift here makes it work end-to-end.
 */

import type { Exercise } from '../types';

export const BENCH_PRESS: Exercise = {
  id: 'bench_press',
  name: 'Bench Press',
  primaryMuscle: 'Pectoralis major',
  muscleShort: 'pec',
  bilateral: true,
  motionSignature: { dominantAxis: 'z', accelAmplitude: 0.35, gyroAmplitude: 15, nominalTempoMs: 2000, typicalCycleMs: 2900 },
  cueLibraryId: 'bench',
  startLoadLb: 95,
  technique: {
    targetTempoMs: 2000,
    targetEccentricRatio: 1.3,
    expectedActivation: 0.7,
    dimensions: ['depth', 'rom', 'tempo', 'control', 'path', 'effort', 'balance', 'firing'],
    drivePhrase: 'drive evenly off both sides',
    pressPhrase: 'let the {side} side do its share on the press',
    alignmentJoint: 'elbow',
    imbalanceFraming: 'dominant',
    lowerBody: false,
    pattern: 'press',
  },
};

export const BACK_SQUAT: Exercise = {
  id: 'back_squat',
  name: 'Back Squat',
  primaryMuscle: 'Glutes & quads',
  muscleShort: 'glute',
  bilateral: true,
  motionSignature: { dominantAxis: 'y', accelAmplitude: 0.55, gyroAmplitude: 45, nominalTempoMs: 3000, typicalCycleMs: 3900 },
  cueLibraryId: 'squat',
  startLoadLb: 135,
  technique: {
    targetTempoMs: 3000,
    targetEccentricRatio: 1.4,
    expectedActivation: 0.72,
    dimensions: ['depth', 'rom', 'tempo', 'control', 'path', 'effort', 'balance', 'firing'],
    drivePhrase: 'drive hard through your {side} foot',
    pressPhrase: 'drive evenly through both feet',
    alignmentJoint: 'knee',
    imbalanceFraming: 'underactive',
    lowerBody: true,
    pattern: 'squat',
  },
};

export const DEADLIFT: Exercise = {
  id: 'deadlift',
  name: 'Deadlift',
  primaryMuscle: 'Posterior chain',
  muscleShort: 'glute',
  bilateral: true,
  motionSignature: { dominantAxis: 'y', accelAmplitude: 0.6, gyroAmplitude: 38, nominalTempoMs: 2600, typicalCycleMs: 3600 },
  cueLibraryId: 'squat',
  startLoadLb: 185,
  technique: {
    targetTempoMs: 2600,
    targetEccentricRatio: 1.2,
    expectedActivation: 0.75,
    dimensions: ['depth', 'rom', 'tempo', 'control', 'path', 'effort', 'balance', 'firing'],
    drivePhrase: 'drive hard through your {side} foot and lock out together',
    pressPhrase: 'pull evenly off the floor',
    alignmentJoint: 'spine',
    imbalanceFraming: 'underactive',
    lowerBody: true,
    pattern: 'hinge',
  },
};

export const OVERHEAD_PRESS: Exercise = {
  id: 'overhead_press',
  name: 'Overhead Press',
  primaryMuscle: 'Deltoids',
  muscleShort: 'delt',
  bilateral: true,
  motionSignature: { dominantAxis: 'y', accelAmplitude: 0.4, gyroAmplitude: 20, nominalTempoMs: 2200, typicalCycleMs: 3100 },
  cueLibraryId: 'bench',
  startLoadLb: 65,
  technique: {
    targetTempoMs: 2200,
    targetEccentricRatio: 1.3,
    expectedActivation: 0.68,
    dimensions: ['depth', 'rom', 'tempo', 'control', 'path', 'effort', 'balance', 'firing'],
    drivePhrase: 'press evenly with both shoulders',
    pressPhrase: 'let the {side} shoulder do its share overhead',
    alignmentJoint: 'elbow',
    imbalanceFraming: 'dominant',
    lowerBody: false,
    pattern: 'press',
  },
};

export const BARBELL_ROW: Exercise = {
  id: 'barbell_row',
  name: 'Barbell Row',
  primaryMuscle: 'Lats & upper back',
  muscleShort: 'lat',
  bilateral: true,
  motionSignature: { dominantAxis: 'z', accelAmplitude: 0.42, gyroAmplitude: 25, nominalTempoMs: 2200, typicalCycleMs: 3100 },
  cueLibraryId: 'bench',
  startLoadLb: 95,
  technique: {
    targetTempoMs: 2200,
    targetEccentricRatio: 1.2,
    expectedActivation: 0.7,
    dimensions: ['depth', 'rom', 'tempo', 'control', 'path', 'effort', 'balance', 'firing'],
    drivePhrase: 'row evenly to both sides of your waist',
    pressPhrase: 'let the {side} side pull its share',
    alignmentJoint: 'spine',
    imbalanceFraming: 'dominant',
    lowerBody: false,
    pattern: 'row',
  },
};

export const EXERCISES: Exercise[] = [
  BACK_SQUAT,
  BENCH_PRESS,
  DEADLIFT,
  OVERHEAD_PRESS,
  BARBELL_ROW,
];

export function getExercise(id: string): Exercise {
  return EXERCISES.find((e) => e.id === id) ?? BACK_SQUAT;
}

export type Units = 'lb' | 'kg';

/** Smallest plate-realistic increment for the +/- stepper, in the given unit. */
export function loadStep(units: Units): number {
  return units === 'kg' ? 2.5 : 5;
}

/** Round to the nearest valid increment for the unit (never below zero). */
export function snapLoad(load: number, units: Units): number {
  const step = loadStep(units);
  return Math.max(0, Math.round(load / step) * step);
}

const LB_PER_KG = 2.2046226218;

/** The exercise's first-time working load expressed in the user's unit. */
export function startLoad(exercise: Exercise, units: Units): number {
  const raw = units === 'kg' ? exercise.startLoadLb / LB_PER_KG : exercise.startLoadLb;
  return snapLoad(raw, units);
}
