/**
 * EMG envelope extraction: rectify (abs) then moving RMS over a ~100 ms
 * window, normalized by the per-side MVC calibration to 0..1.
 *
 * The simulator already provides a clean envelope (so scoring is testable in
 * isolation), but this is the path real hardware will use: BleSensorSource
 * delivers emgRaw and this processor derives the envelope on-device.
 */

import { clamp } from '../types';

export class EnvelopeProcessor {
  private readonly windowSize: number;
  private readonly buf: number[];
  private idx = 0;
  private filled = 0;
  private sumSquares = 0;
  private mvc: number;

  constructor(opts: { windowMs?: number; sampleRateHz?: number; mvc?: number } = {}) {
    const windowMs = opts.windowMs ?? 100;
    const rate = opts.sampleRateHz ?? 100;
    this.windowSize = Math.max(1, Math.round((windowMs / 1000) * rate));
    this.buf = new Array(this.windowSize).fill(0);
    this.mvc = Math.max(opts.mvc ?? 1, 1e-6);
  }

  setMvc(mvc: number): void {
    this.mvc = Math.max(mvc, 1e-6);
  }

  /** Push one raw sample; returns the current normalized envelope value. */
  push(raw: number): number {
    const sq = raw * raw; // rectification is implicit in squaring
    this.sumSquares += sq - this.buf[this.idx];
    this.buf[this.idx] = sq;
    this.idx = (this.idx + 1) % this.windowSize;
    this.filled = Math.min(this.filled + 1, this.windowSize);
    const rms = Math.sqrt(Math.max(0, this.sumSquares) / this.filled);
    return clamp(rms / this.mvc, 0, 1);
  }

  reset(): void {
    this.buf.fill(0);
    this.idx = 0;
    this.filled = 0;
    this.sumSquares = 0;
  }
}

/** Batch helper for tests and offline analysis. */
export function computeEnvelope(
  raw: number[],
  opts: { windowMs?: number; sampleRateHz?: number; mvc?: number } = {}
): number[] {
  const proc = new EnvelopeProcessor(opts);
  return raw.map((r) => proc.push(r));
}
