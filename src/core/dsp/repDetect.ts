/**
 * Rep detection on the IMU dominant-axis signal.
 *
 * One rep = one full motion cycle: the signal rises above +hi (concentric),
 * swings below −hi (eccentric), then returns toward baseline. A three-state
 * hysteresis machine tracks that cycle; thresholds adapt to a decaying
 * amplitude estimate so the same detector works for bench (±0.35 g) and squat
 * (±0.55 g). A refractory period (minRepMs) rejects double-counts, and a small
 * moving average rejects sample noise.
 */

export interface RepEvent {
  index: number;
  startT: number;
  endT: number;
  durationMs: number;
  peak: number; // max signal during the cycle
  trough: number; // min signal during the cycle
  rangeProxy: number; // peak - trough, the motion-range consistency input
}

export interface RepDetectorOptions {
  /** No two rep completions closer than this. */
  minRepMs?: number;
  /** Abandon a cycle that drags past this (stuck state guard). */
  maxRepMs?: number;
  /** Rise threshold as a fraction of the amplitude estimate. */
  hiFrac?: number;
  /** Return-to-baseline threshold as a fraction of the amplitude estimate. */
  loFrac?: number;
  /** Amplitude floor (g) below which nothing triggers — rest-noise immunity. */
  minAmplitude?: number;
  /** Moving-average smoothing length, samples. */
  smoothN?: number;
}

type State = 'idle' | 'up' | 'down';

export class RepDetector {
  private readonly minRepMs: number;
  private readonly maxRepMs: number;
  private readonly hiFrac: number;
  private readonly loFrac: number;
  private readonly minAmplitude: number;
  private readonly smoothN: number;

  private smoothBuf: number[] = [];
  private state: State = 'idle';
  private ampEst = 0;
  private startT = 0;
  private peak = 0;
  private trough = 0;
  private lastEndT = -Infinity;
  private count = 0;
  private lastActiveT = -Infinity;

  constructor(opts: RepDetectorOptions = {}) {
    this.minRepMs = opts.minRepMs ?? 800;
    this.maxRepMs = opts.maxRepMs ?? 10_000;
    this.hiFrac = opts.hiFrac ?? 0.4;
    this.loFrac = opts.loFrac ?? 0.12;
    this.minAmplitude = opts.minAmplitude ?? 0.12;
    this.smoothN = opts.smoothN ?? 5;
  }

  get repCount(): number {
    return this.count;
  }

  /** Last time the signal was inside an active rep cycle (for rest detection). */
  get lastActiveTime(): number {
    return this.lastActiveT;
  }

  /** Feed one dominant-axis motion sample. Returns a RepEvent on completion. */
  push(t: number, value: number): RepEvent | null {
    this.smoothBuf.push(value);
    if (this.smoothBuf.length > this.smoothN) this.smoothBuf.shift();
    const v = this.smoothBuf.reduce((a, b) => a + b, 0) / this.smoothBuf.length;

    // Slowly decaying amplitude estimate (~10 s time constant at 100 Hz).
    this.ampEst = Math.max(this.ampEst * 0.999, Math.abs(v));
    const amp = Math.max(this.ampEst, this.minAmplitude);
    const hi = this.hiFrac * amp;
    const lo = this.loFrac * amp;

    if (this.state !== 'idle') {
      this.lastActiveT = t;
      if (t - this.startT > this.maxRepMs) {
        this.state = 'idle'; // stuck — abandon this cycle
        return null;
      }
    }

    switch (this.state) {
      case 'idle':
        if (this.ampEst >= this.minAmplitude && v >= hi) {
          this.state = 'up';
          this.startT = t;
          this.peak = v;
          this.trough = v;
          this.lastActiveT = t;
        }
        break;

      case 'up':
        this.peak = Math.max(this.peak, v);
        if (v <= -hi) {
          this.state = 'down';
          this.trough = v;
        }
        break;

      case 'down':
        this.trough = Math.min(this.trough, v);
        if (v >= -lo) {
          this.state = 'idle';
          if (t - this.lastEndT < this.minRepMs) return null; // refractory
          this.lastEndT = t;
          const event: RepEvent = {
            index: this.count,
            startT: this.startT,
            endT: t,
            durationMs: t - this.startT,
            peak: this.peak,
            trough: this.trough,
            rangeProxy: this.peak - this.trough,
          };
          this.count++;
          return event;
        }
        break;
    }
    return null;
  }

  reset(): void {
    this.smoothBuf = [];
    this.state = 'idle';
    this.ampEst = 0;
    this.lastEndT = -Infinity;
    this.count = 0;
    this.lastActiveT = -Infinity;
  }
}
