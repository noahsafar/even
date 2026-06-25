import { describe, expect, it } from 'vitest';

import { BACK_SQUAT, OVERHEAD_PRESS, loadStep, snapLoad, startLoad } from '../library/exercises';

describe('load helpers', () => {
  it('uses plate-realistic increments per unit', () => {
    expect(loadStep('lb')).toBe(5);
    expect(loadStep('kg')).toBe(2.5);
  });

  it('snaps to the nearest valid increment and never goes negative', () => {
    expect(snapLoad(137, 'lb')).toBe(135);
    expect(snapLoad(138, 'lb')).toBe(140);
    expect(snapLoad(41, 'kg')).toBe(40);
    expect(snapLoad(-10, 'lb')).toBe(0);
  });

  it('expresses a starting load in the user unit, snapped', () => {
    expect(startLoad(BACK_SQUAT, 'lb')).toBe(135);
    // 135 lb ≈ 61.2 kg → snapped to 60
    expect(startLoad(BACK_SQUAT, 'kg')).toBe(60);
    expect(startLoad(OVERHEAD_PRESS, 'lb')).toBe(65);
    // a starting load is always a multiple of the unit step
    for (const units of ['lb', 'kg'] as const) {
      expect(startLoad(OVERHEAD_PRESS, units) % loadStep(units)).toBe(0);
    }
  });
});
