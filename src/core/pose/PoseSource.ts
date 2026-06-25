/**
 * PoseSource — the geometry stream's seam, mirroring SensorSource exactly.
 * The technique engine consumes PoseFrames without knowing whether they come
 * from the simulator or a real phone camera. Two implementations:
 *   - SimulatedPoseSource: synthetic keypoints kept consistent with the EMG/IMU
 *     simulator so injected faults produce coherent cross-stream signatures.
 *   - CameraPoseSource: stub documenting the intended on-device pose pipeline.
 */

import type { PoseFrame } from './types';

export interface PoseSource {
  start(): Promise<void>;
  stop(): Promise<void>;
  /** Subscribe to the frame stream. Returns an unsubscribe function. */
  onFrame(cb: (f: PoseFrame) => void): () => void;
  /** Whether the camera is currently providing geometry. */
  isActive(): boolean;
}
