/**
 * Measure joint geometry from a PoseFrame. These invert the deformations in
 * bodyModel.ts (shared constants), and each measurement is constructed to be
 * invariant to the others: depth doesn't leak into spine flexion, hip shift
 * doesn't leak into knee valgus, etc. With real camera keypoints the same
 * formulas apply (the constants would come from camera calibration).
 */

import {
  HIP_SHIFT_PER_DEG,
  NEUTRAL_HIP_MID_X,
  NEUTRAL_HIP_MID_Y,
  NEUTRAL_KNEE_DX,
  NEUTRAL_TORSO,
  SPINE_PER_DEG,
  TILT_PER_DEG,
  VALGUS_PER_DEG,
  DEPTH_TRAVEL_Y,
} from './bodyModel';
import type { PoseFrame } from './types';

export interface GeometryMeasurement {
  depthFrac: number; // 0..1 (1 = full target depth reached)
  hipShiftDeg: number; // + = shifted right
  kneeValgusDeg: number; // + = caving in
  spineFlexionDeg: number; // + = rounding
  barTiltDeg: number; // + = right side lower
  conf: number; // 0..1 mean keypoint confidence
}

export function measurePose(f: PoseFrame): GeometryMeasurement {
  const j = f.joints;
  const hipMidX = (j.hipL.x + j.hipR.x) / 2;
  const hipMidY = (j.hipL.y + j.hipR.y) / 2;
  const shoulderMidY = (j.shoulderL.y + j.shoulderR.y) / 2;

  const depthFrac = (hipMidY - NEUTRAL_HIP_MID_Y) / DEPTH_TRAVEL_Y;
  const hipShiftDeg = (hipMidX - NEUTRAL_HIP_MID_X) / HIP_SHIFT_PER_DEG;
  const kneeValgusDeg = (j.kneeL.x - j.kneeR.x - NEUTRAL_KNEE_DX) / (2 * VALGUS_PER_DEG);
  const torso = hipMidY - shoulderMidY;
  const spineFlexionDeg = (NEUTRAL_TORSO - torso) / SPINE_PER_DEG;
  const barTiltDeg = (j.shoulderR.y - j.shoulderL.y) / (2 * TILT_PER_DEG);

  const conf =
    (j.hipL.conf + j.hipR.conf + j.kneeL.conf + j.kneeR.conf + j.shoulderL.conf + j.shoulderR.conf) /
    6;

  return {
    depthFrac: Math.max(0, depthFrac),
    hipShiftDeg,
    kneeValgusDeg,
    spineFlexionDeg,
    barTiltDeg,
    conf,
  };
}
