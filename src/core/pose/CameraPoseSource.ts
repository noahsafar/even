/**
 * STUB — real on-device pose estimation is out of scope for the Expo Go
 * prototype (it needs a camera + a native pose model via a custom dev build).
 * This proves the geometry seam: swapping it in requires NO changes to the
 * technique engine, pipeline, or screens — they consume PoseFrames only.
 *
 * ------------------------------------------------------------------------
 * INTENDED PIPELINE (v2, EAS dev build):
 *   - expo-camera frames → an on-device pose model (e.g. MediaPipe BlazePose
 *     or MoveNet via react-native-fast-tflite / VisionCamera frame processor);
 *   - map model landmarks to our JointName set, normalize to 0..1 image coords,
 *     carry per-keypoint confidence straight into Keypoint.conf;
 *   - emit PoseFrame at the camera frame rate, timestamped on the shared
 *     monotonic clock so align() can window pose against EMG/IMU.
 * geometry.ts already turns these keypoints into joint angles, unchanged.
 * ------------------------------------------------------------------------
 */

import type { PoseSource } from './PoseSource';
import type { PoseFrame } from './types';

export class CameraPoseSource implements PoseSource {
  async start(): Promise<void> {
    throw new Error(
      'CameraPoseSource is not implemented in v1 — on-device pose needs a custom ' +
        'Expo dev build (camera + pose model). Use SimulatedPoseSource.'
    );
  }

  async stop(): Promise<void> {
    throw new Error('CameraPoseSource is not implemented in v1.');
  }

  onFrame(_cb: (f: PoseFrame) => void): () => void {
    throw new Error('CameraPoseSource is not implemented in v1.');
  }

  isActive(): boolean {
    return false;
  }
}
