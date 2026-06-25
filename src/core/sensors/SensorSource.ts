/**
 * THE KEY ABSTRACTION.
 * The UI must NEVER know whether data is simulated or real. Everything above
 * this interface (pipeline, stores, screens) works against SensorSource only,
 * so SimulatedSensorSource can be swapped for BleSensorSource without touching
 * a single screen or store.
 */

import type { Side } from '../types';

export interface SensorSample {
  t: number; // ms timestamp, monotonic
  side: Side;
  emgEnvelope: number; // 0..1 normalized muscle activation envelope
  emgRaw: number; // raw-ish signed value for the waveform display
  accel: { x: number; y: number; z: number }; // g (gravity-removed linear accel)
  gyro: { x: number; y: number; z: number }; // deg/s
}

export interface PodStatus {
  side: Side;
  connected: boolean;
  battery: number; // 0..100
  contactQuality: number; // 0..1 (electrode skin contact)
}

export interface SensorSource {
  start(): Promise<void>;
  stop(): Promise<void>;
  /** Subscribe to the sample stream. Returns an unsubscribe function. */
  onSample(cb: (s: SensorSample) => void): () => void;
  /** Subscribe to pod status updates. Returns an unsubscribe function. */
  onStatus(cb: (p: PodStatus[]) => void): () => void;
}
