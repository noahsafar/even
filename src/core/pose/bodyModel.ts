/**
 * Synthetic frontal-plane body model. A neutral standing pose plus deformations
 * driven by geometry kinematics (depth, hip shift, knee valgus, spine flexion,
 * bar tilt). SimulatedPoseSource uses this to place keypoints; geometry.ts
 * measures the same quantities back out using the SAME constants, so the
 * round-trip is exact and the geometry pipeline is honestly exercised.
 *
 * Coordinate convention: normalized 0..1, origin top-left, +x right, +y DOWN
 * (image convention). LEFT side keypoints sit at smaller x (screen-left) for a
 * consistent skeleton; symmetry of the model matters more than anatomical mirror.
 */

import type { JointName, Keypoint, PoseFrame } from './types';

export const NEUTRAL: Record<JointName, { x: number; y: number }> = {
  shoulderL: { x: 0.4, y: 0.3 },
  shoulderR: { x: 0.6, y: 0.3 },
  elbowL: { x: 0.36, y: 0.44 },
  elbowR: { x: 0.64, y: 0.44 },
  wristL: { x: 0.35, y: 0.56 },
  wristR: { x: 0.65, y: 0.56 },
  hipL: { x: 0.43, y: 0.52 },
  hipR: { x: 0.57, y: 0.52 },
  kneeL: { x: 0.43, y: 0.72 },
  kneeR: { x: 0.57, y: 0.72 },
  ankleL: { x: 0.44, y: 0.92 },
  ankleR: { x: 0.56, y: 0.92 },
};

// Deformation gains (normalized units per physical unit).
export const DEPTH_TRAVEL_Y = 0.22; // hip vertical travel at full depth
export const KNEE_TRAVEL_FRAC = 0.5; // knees travel less than hips
export const HIP_SHIFT_PER_DEG = 0.004;
export const VALGUS_PER_DEG = 0.004;
export const SPINE_PER_DEG = 0.003;
export const TILT_PER_DEG = 0.0035;

export const NEUTRAL_HIP_MID_X = (NEUTRAL.hipL.x + NEUTRAL.hipR.x) / 2;
export const NEUTRAL_HIP_MID_Y = (NEUTRAL.hipL.y + NEUTRAL.hipR.y) / 2;
export const NEUTRAL_SHOULDER_MID_Y = (NEUTRAL.shoulderL.y + NEUTRAL.shoulderR.y) / 2;
export const NEUTRAL_TORSO = NEUTRAL_HIP_MID_Y - NEUTRAL_SHOULDER_MID_Y;
export const NEUTRAL_KNEE_DX = NEUTRAL.kneeL.x - NEUTRAL.kneeR.x; // negative

export interface PoseKinematics {
  depthFrac: number; // 0..1 current depth (1 = full target depth)
  hipShiftDeg: number; // + = shifted right
  kneeValgusDeg: number; // + = caving in
  spineFlexionDeg: number; // + = rounding
  barTiltDeg: number; // + = right side lower
  conf: number; // 0..1 keypoint confidence (camera quality)
}

/** Build a PoseFrame from geometry kinematics. */
export function poseFromKinematics(t: number, k: PoseKinematics): PoseFrame {
  const dyHip = k.depthFrac * DEPTH_TRAVEL_Y;
  const dyKnee = dyHip * KNEE_TRAVEL_FRAC;
  const dxShift = k.hipShiftDeg * HIP_SHIFT_PER_DEG;
  const dxValgus = k.kneeValgusDeg * VALGUS_PER_DEG;
  const dyFlex = k.spineFlexionDeg * SPINE_PER_DEG;
  const dyTilt = k.barTiltDeg * TILT_PER_DEG;

  const j = (name: JointName, dx: number, dy: number): Keypoint => ({
    x: NEUTRAL[name].x + dx,
    y: NEUTRAL[name].y + dy,
    conf: k.conf,
  });

  return {
    t,
    joints: {
      // Shoulders: travel with hips (depth), shift, tilt, and flexion pulls them down.
      shoulderL: j('shoulderL', dxShift, dyHip + dyFlex - dyTilt),
      shoulderR: j('shoulderR', dxShift, dyHip + dyFlex + dyTilt),
      elbowL: j('elbowL', dxShift, dyHip - dyTilt),
      elbowR: j('elbowR', dxShift, dyHip + dyTilt),
      wristL: j('wristL', dxShift, dyHip - dyTilt),
      wristR: j('wristR', dxShift, dyHip + dyTilt),
      hipL: j('hipL', dxShift, dyHip),
      hipR: j('hipR', dxShift, dyHip),
      // Knees: follow hip shift, plus valgus pulls each toward the midline.
      kneeL: j('kneeL', dxShift + dxValgus, dyKnee),
      kneeR: j('kneeR', dxShift - dxValgus, dyKnee),
      // Feet planted.
      ankleL: j('ankleL', 0, 0),
      ankleR: j('ankleR', 0, 0),
    },
  };
}
