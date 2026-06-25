/**
 * The default rotating split, and small pure helpers for editing programs.
 * A program is just a plan over the exercise library; the engine never reads it.
 */

import type { Program, ProgramDay } from '../types';

/** Classic 3-day rotation over the five lifts. Seeded on first run; editable. */
export function defaultProgram(): Program {
  return {
    id: 'prog-default',
    name: 'Strength 3-day',
    days: [
      {
        id: 'day-squat',
        name: 'Squat day',
        items: [
          { exerciseId: 'back_squat', targetSets: 4 },
          { exerciseId: 'overhead_press', targetSets: 3 },
          { exerciseId: 'barbell_row', targetSets: 3 },
        ],
      },
      {
        id: 'day-bench',
        name: 'Bench day',
        items: [
          { exerciseId: 'bench_press', targetSets: 4 },
          { exerciseId: 'barbell_row', targetSets: 3 },
        ],
      },
      {
        id: 'day-deadlift',
        name: 'Deadlift day',
        items: [
          { exerciseId: 'deadlift', targetSets: 3 },
          { exerciseId: 'bench_press', targetSets: 3 },
        ],
      },
    ],
  };
}

/** The day the rotation is currently pointing at (cursor is wrapped/clamped). */
export function dayAt(program: Program, cursor: number): ProgramDay | undefined {
  if (program.days.length === 0) return undefined;
  const i = ((cursor % program.days.length) + program.days.length) % program.days.length;
  return program.days[i];
}

/** Deterministic-ish id from a seed string + an index (no Date/random in core). */
export function makeId(prefix: string, seed: number): string {
  return `${prefix}-${seed.toString(36)}`;
}
