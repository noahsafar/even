import { describe, expect, it } from 'vitest';

import { getExercise } from '../library/exercises';
import { dayAt, defaultProgram } from '../library/programs';

describe('program helpers', () => {
  it('the default split only references real lifts', () => {
    const p = defaultProgram();
    expect(p.days.length).toBeGreaterThanOrEqual(2);
    for (const d of p.days) {
      expect(d.items.length).toBeGreaterThan(0);
      for (const it of d.items) {
        expect(getExercise(it.exerciseId).id).toBe(it.exerciseId); // resolves, not the fallback
        expect(it.targetSets).toBeGreaterThan(0);
      }
    }
  });

  it('dayAt wraps the cursor around the rotation in both directions', () => {
    const p = defaultProgram();
    const n = p.days.length;
    expect(dayAt(p, 0)).toBe(p.days[0]);
    expect(dayAt(p, n)).toBe(p.days[0]); // wrapped
    expect(dayAt(p, -1)).toBe(p.days[n - 1]); // negative wraps
  });

  it('dayAt is undefined for an empty program', () => {
    expect(dayAt({ id: 'x', name: 'x', days: [] }, 0)).toBeUndefined();
  });
});
