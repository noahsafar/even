/**
 * Pose (geometry) stream types. A PoseFrame is one set of 2D body keypoints in
 * a normalized coordinate space (0..1, origin top-left, +x right, +y down — the
 * usual image convention). The geometry dimension scorers derive joint angles
 * (knee valgus, hip shift, spine flexion, bar path) from these keypoints, so the
 * pipeline is honest: the simulator places keypoints from fault parameters and
 * the engine measures them back out.
 */

export type JointName =
  | 'shoulderL'
  | 'shoulderR'
  | 'elbowL'
  | 'elbowR'
  | 'wristL'
  | 'wristR'
  | 'hipL'
  | 'hipR'
  | 'kneeL'
  | 'kneeR'
  | 'ankleL'
  | 'ankleR';

export interface Keypoint {
  x: number; // 0..1
  y: number; // 0..1
  conf: number; // 0..1 detection confidence
}

export interface PoseFrame {
  t: number; // ms, shares the sensor timeline
  joints: Record<JointName, Keypoint>;
}

export const JOINT_NAMES: JointName[] = [
  'shoulderL',
  'shoulderR',
  'elbowL',
  'elbowR',
  'wristL',
  'wristR',
  'hipL',
  'hipR',
  'kneeL',
  'kneeR',
  'ankleL',
  'ankleR',
];
