import { describe, expect, it } from 'vitest';

import { align } from '../technique/align';
import { analyzeRep } from '../technique/engine';
import { BACK_SQUAT } from '../library/exercises';
import type { ScoreContext, StreamBuffers, TimedValue } from '../technique/types';

/** Build a series at a fixed sample interval from raw values. */
function series(startT: number, dt: number, values: number[]): TimedValue[] {
  return values.map((v, i) => ({ t: startT + i * dt, v }));
}

describe('align(): per-rep window fusion feeds timing features', () => {
  // A 1000 ms rep, 100 ms samples (11 points), motion peaks late so the
  // concentric (pre-peak) phase is long and the eccentric (post-peak) short.
  const startT = 0;
  const endT = 1000;
  const dt = 100;

  // Dominant-axis motion: peaks at t=700 (index 7) → concentric=700, eccentric=300.
  const motionVals = [0, 0.2, 0.4, 0.5, 0.6, 0.7, 0.85, 1.0, 0.6, 0.3, 0.1];

  function buffers(opts: {
    emgLOnsetIdx: number;
    emgROnsetIdx: number;
  }): StreamBuffers {
    // EMG profile with a peak of 1.0 (so the onset threshold is a clean 0.4).
    // Before `onsetIdx` the signal sits well below threshold (0.1); at/after it
    // it is above threshold, ending at the 1.0 peak. So onset = first sample ≥
    // 0.4*peak lands exactly on `onsetIdx`.
    const ramp = (onsetIdx: number) =>
      Array.from({ length: 11 }, (_, i) => {
        if (i < onsetIdx) return 0.1;
        if (i === 10) return 1.0; // anchor the windowed peak at 1.0
        return 0.6;
      });
    return {
      emg: {
        L: series(startT, dt, ramp(opts.emgLOnsetIdx)),
        R: series(startT, dt, ramp(opts.emgROnsetIdx)),
      },
      motion: {
        L: series(startT, dt, motionVals),
        R: series(startT, dt, motionVals),
      },
      lateral: {
        L: series(startT, dt, new Array(11).fill(0)),
        R: series(startT, dt, new Array(11).fill(0)),
      },
      pose: [],
    };
  }

  it('splits concentric (pre-peak) and eccentric (post-peak) from the motion peak', () => {
    const b = buffers({ emgLOnsetIdx: 3, emgROnsetIdx: 3 });
    const rep = align(b, { index: 0, startT, endT }, 'pods');
    // Peak at index 7 → t=700.
    expect(rep.concentricMs).toBe(700);
    expect(rep.eccentricMs).toBe(300);
    expect(rep.concentricMs + rep.eccentricMs).toBe(rep.durationMs);
    expect(rep.durationMs).toBe(1000);
  });

  it('onsetLagMs is positive when the RIGHT side fires late (R onset − L onset)', () => {
    // Left crosses 0.4 at idx 3 (t=300), right at idx 6 (t=600) → lag = +300.
    const b = buffers({ emgLOnsetIdx: 3, emgROnsetIdx: 6 });
    const rep = align(b, { index: 0, startT, endT }, 'pods');
    expect(rep.onsetLagMs).toBe(300);
  });

  it('onsetLagMs is negative when the LEFT side fires late', () => {
    const b = buffers({ emgLOnsetIdx: 6, emgROnsetIdx: 2 });
    const rep = align(b, { index: 0, startT, endT }, 'pods');
    expect(rep.onsetLagMs).toBe(-400);
  });

  it('onsetLagMs feeds the "firing" dimension: lag drags it below a synced rep', () => {
    const ctx: ScoreContext = {
      exercise: BACK_SQUAT,
      tier: 'pods',
      contactQuality: { L: 1, R: 1 },
    };
    const syncedInput = align(buffers({ emgLOnsetIdx: 3, emgROnsetIdx: 3 }), { index: 0, startT, endT }, 'pods');
    const laggyInput = align(buffers({ emgLOnsetIdx: 3, emgROnsetIdx: 8 }), { index: 0, startT, endT }, 'pods');

    // The aligned window carried a real lag through to the rep input.
    expect(syncedInput.onsetLagMs).toBe(0);
    expect(laggyInput.onsetLagMs).toBe(500);

    const synced = analyzeRep(syncedInput, ctx);
    const laggy = analyzeRep(laggyInput, ctx);
    const firingOf = (r: typeof synced) =>
      r.dims.find((d) => d.dimension === 'firing')?.score ?? 100;

    // A synced rep scores firing at 100; the laggy rep is fully penalized to 0.
    expect(firingOf(synced)).toBe(100);
    expect(firingOf(laggy)).toBe(0);
    expect(firingOf(synced)).toBeGreaterThan(firingOf(laggy));
  });
});
