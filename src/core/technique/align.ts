/**
 * align(): slice one rep window [startT, endT] out of the rolling stream
 * buffers and fuse it into a RepInput — windowed samples per stream plus the
 * derived timing features (concentric/eccentric split, EMG onset lag) the
 * dimension scorers need.
 */

import type { Side, Tier } from '../types';
import type { RepInput, StreamBuffers, TimedValue } from './types';

function windowValues(series: TimedValue[], startT: number, endT: number): number[] {
  return series.filter((p) => p.t >= startT && p.t <= endT).map((p) => p.v);
}

function windowSeries(series: TimedValue[], startT: number, endT: number): TimedValue[] {
  return series.filter((p) => p.t >= startT && p.t <= endT);
}

/** Time at which |signal| first rises above `frac` of its windowed peak. */
function onsetTime(series: TimedValue[], frac: number): number | null {
  if (series.length === 0) return null;
  const peak = Math.max(...series.map((p) => Math.abs(p.v)));
  if (peak <= 0) return null;
  const thresh = peak * frac;
  for (const p of series) if (Math.abs(p.v) >= thresh) return p.t;
  return null;
}

export function align(
  buffers: StreamBuffers,
  rep: { index: number; startT: number; endT: number },
  tier: Tier
): RepInput {
  const { startT, endT } = rep;
  const emgL = windowValues(buffers.emg.L, startT, endT);
  const emgR = windowValues(buffers.emg.R, startT, endT);
  const motionL = windowValues(buffers.motion.L, startT, endT);
  const motionR = windowValues(buffers.motion.R, startT, endT);
  const lateralL = windowValues(buffers.lateral.L, startT, endT);
  const lateralR = windowValues(buffers.lateral.R, startT, endT);

  // Concentric/eccentric split from the motion peak (top of the rep). The
  // dominant-axis signal peaks at mid-rep; time before the peak is the first
  // phase, after it the second.
  const motionSeries = windowSeries(buffers.motion.L, startT, endT);
  let peakT = (startT + endT) / 2;
  if (motionSeries.length > 0) {
    let best = -Infinity;
    for (const p of motionSeries) {
      if (Math.abs(p.v) > best) {
        best = Math.abs(p.v);
        peakT = p.t;
      }
    }
  }
  const firstMs = peakT - startT;
  const secondMs = endT - peakT;

  const onsetL = onsetTime(windowSeries(buffers.emg.L, startT, endT), 0.4);
  const onsetR = onsetTime(windowSeries(buffers.emg.R, startT, endT), 0.4);
  const onsetLagMs = onsetL !== null && onsetR !== null ? onsetR - onsetL : 0;

  const geom = buffers.pose.filter((p) => p.t >= startT && p.t <= endT).map((p) => p.geom);

  return {
    index: rep.index,
    startT,
    endT,
    durationMs: endT - startT,
    tier,
    emgL,
    emgR,
    motionL,
    motionR,
    lateralL,
    lateralR,
    concentricMs: firstMs,
    eccentricMs: secondMs,
    onsetLagMs,
    geom,
  };
}

/** Mean over both sides of a windowed signal. */
export function bothSides(a: number[], b: number[]): number[] {
  return [...a, ...b];
}

export const SIDES: Side[] = ['L', 'R'];
