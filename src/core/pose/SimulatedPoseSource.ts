/**
 * Synthetic pose stream. Reads the live geometry kinematics from the
 * SimulatedSensorSource (the same ground-truth model that drives EMG + IMU) and
 * emits PoseFrames at ~30 fps, so an injected fault shows up coherently in all
 * three streams. Toggling this source off is exactly the "camera off" demo: the
 * engine drops to the pods-only tier.
 */

import type { SimulatedSensorSource } from '../sensors/SimulatedSensorSource';
import type { PoseSource } from './PoseSource';
import type { PoseFrame } from './types';

const FRAME_INTERVAL_MS = 33; // ~30 fps

export class SimulatedPoseSource implements PoseSource {
  private timer: ReturnType<typeof setInterval> | null = null;
  private cbs = new Set<(f: PoseFrame) => void>();

  constructor(private readonly sim: SimulatedSensorSource) {}

  async start(): Promise<void> {
    if (this.timer) return;
    this.timer = setInterval(() => {
      const frame = this.sim.poseFrameNow();
      for (const cb of this.cbs) cb(frame);
    }, FRAME_INTERVAL_MS);
  }

  async stop(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  onFrame(cb: (f: PoseFrame) => void): () => void {
    this.cbs.add(cb);
    return () => this.cbs.delete(cb);
  }

  isActive(): boolean {
    return this.timer !== null;
  }
}
