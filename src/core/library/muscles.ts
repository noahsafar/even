/**
 * Muscle-group registry: which muscles each lift trains, and the single target
 * muscle the mind-muscle readout speaks about. Pure data over the exercise
 * library — recovery (per-muscle readiness) and mind-muscle both read it.
 */

export type MuscleGroup = 'quads' | 'glutes' | 'hamstrings' | 'chest' | 'delts' | 'back' | 'arms';

export const MUSCLE_LABEL: Record<MuscleGroup, string> = {
  quads: 'Quads',
  glutes: 'Glutes',
  hamstrings: 'Hamstrings',
  chest: 'Chest',
  delts: 'Shoulders',
  back: 'Back',
  arms: 'Arms',
};

/** Lowercase form for inline coaching copy ("feel your glutes"). */
export function muscleWord(m: MuscleGroup): string {
  return MUSCLE_LABEL[m].toLowerCase();
}

interface ExerciseMuscles {
  /** The muscle the mind-muscle cue names — the one you should feel working. */
  primary: MuscleGroup;
  /** All groups the lift loads (drives per-muscle recovery). */
  trained: MuscleGroup[];
}

const EXERCISE_MUSCLES: Record<string, ExerciseMuscles> = {
  // Glutes are the primary so the mind-muscle readout agrees with the squat's
  // glute-centric coaching (muscleShort 'glute', glute_underactive fault, and the
  // flagship glute-underactive → hip-shift symmetry story). Quads stay a trained
  // synergist for recovery.
  back_squat: { primary: 'glutes', trained: ['glutes', 'quads'] },
  bench_press: { primary: 'chest', trained: ['chest', 'delts', 'arms'] },
  deadlift: { primary: 'glutes', trained: ['glutes', 'hamstrings', 'back'] },
  overhead_press: { primary: 'delts', trained: ['delts', 'arms'] },
  barbell_row: { primary: 'back', trained: ['back', 'arms'] },
};

const FALLBACK: ExerciseMuscles = { primary: 'quads', trained: ['quads', 'glutes'] };

export function musclesFor(exerciseId: string): ExerciseMuscles {
  return EXERCISE_MUSCLES[exerciseId] ?? FALLBACK;
}

export function primaryMuscle(exerciseId: string): MuscleGroup {
  return musclesFor(exerciseId).primary;
}
