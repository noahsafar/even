/**
 * Forward/inverse kinematics for the 3D mannequin — pure math, no three.js, so
 * it can be unit-previewed and reused by the renderer. Produces WORLD joint
 * positions with constant bone lengths (two-link IK keeps the feet planted),
 * which the renderer turns into lit capsule "bones".
 *
 * Axes: +x right, +y up, +z toward the camera (the body's front). A squat hinges
 * in the y–z plane (hips back/down, knees forward); L/R faults live on x.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type JointName =
  | 'pelvis'
  | 'chest'
  | 'neck'
  | 'head'
  | 'shoulderL'
  | 'shoulderR'
  | 'elbowL'
  | 'elbowR'
  | 'handL'
  | 'handR'
  | 'hipL'
  | 'hipR'
  | 'kneeL'
  | 'kneeR'
  | 'ankleL'
  | 'ankleR'
  | 'barA'
  | 'barB';

export type Skeleton = Record<JointName, Vec3>;

export type Pattern = 'squat' | 'hinge' | 'press' | 'row';

export interface PoseParams {
  /** 0 = top/start, 1 = bottom/finish of the rep. */
  t: number;
  pattern: Pattern;
  depthFrac: number; // 0..1, scales how deep/full the bottom is
  hipShiftDeg: number; // + = right
  kneeValgusDeg: number; // + = caving in
  spineFlexionDeg: number; // + = rounding/forward lean
  barTiltDeg: number; // + = right side lower
}

// Segment lengths (rough human proportions, ~1.8 tall).
const THIGH = 0.46;
const SHIN = 0.48;
const TORSO = 0.52;
const HEAD = 0.2;
const HIP_HALF = 0.11;
const SHOULDER_HALF = 0.19;
const ANKLE_Y = 0.09;
const STANCE = 0.13;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Two-link IK in the y–z plane: knee at dist THIGH from hip, SHIN from ankle. */
function kneeIK(hip: Vec3, ankle: Vec3): Vec3 {
  const dz = ankle.z - hip.z;
  const dy = ankle.y - hip.y;
  let d = Math.hypot(dz, dy);
  d = clamp(d, Math.abs(THIGH - SHIN) + 1e-3, THIGH + SHIN - 1e-3);
  const cosA = (THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d);
  const angA = Math.acos(clamp(cosA, -1, 1));
  const base = Math.atan2(dy, dz);
  // Two solutions; pick the one with the knee further forward (+z).
  const a1 = base + angA;
  const a2 = base - angA;
  const k1 = { z: hip.z + THIGH * Math.cos(a1), y: hip.y + THIGH * Math.sin(a1) };
  const k2 = { z: hip.z + THIGH * Math.cos(a2), y: hip.y + THIGH * Math.sin(a2) };
  const knee = k1.z >= k2.z ? k1 : k2;
  return { x: 0, y: knee.y, z: knee.z };
}

export function computeSkeleton(p: PoseParams): Skeleton {
  switch (p.pattern) {
    case 'press':
      return pressSkeleton(p);
    case 'hinge':
      return hingeSkeleton(p);
    case 'row':
      return rowSkeleton(p);
    default:
      return squatSkeleton(p);
  }
}

function squatSkeleton(p: PoseParams): Skeleton {
  const depth = p.t * clamp(p.depthFrac, 0.2, 1.1);
  const shift = (p.hipShiftDeg / 100) * 0.6 * p.t; // world-x pelvis shift
  const valgus = (p.kneeValgusDeg / 100) * 0.9 * p.t; // knees toward midline
  const lean = lerp(0.06, 0.52, depth) + (p.spineFlexionDeg / 100) * 1.2 * p.t;

  // Pelvis hinges back and down.
  const pelvis: Vec3 = { x: shift, y: lerp(0.98, 0.6, depth), z: lerp(0, -0.12, depth) };

  const hipL: Vec3 = { x: pelvis.x - HIP_HALF, y: pelvis.y, z: pelvis.z };
  const hipR: Vec3 = { x: pelvis.x + HIP_HALF, y: pelvis.y, z: pelvis.z };
  const ankleL: Vec3 = { x: -STANCE, y: ANKLE_Y, z: 0 };
  const ankleR: Vec3 = { x: STANCE, y: ANKLE_Y, z: 0 };

  const kneeLyz = kneeIK(hipL, ankleL);
  const kneeRyz = kneeIK(hipR, ankleR);
  // Knee x sits between hip and ankle, pulled toward midline by valgus.
  const kneeL: Vec3 = { x: lerp(hipL.x, ankleL.x, 0.5) + valgus, y: kneeLyz.y, z: kneeLyz.z };
  const kneeR: Vec3 = { x: lerp(hipR.x, ankleR.x, 0.5) - valgus, y: kneeRyz.y, z: kneeRyz.z };

  // Torso leans forward (+z) from the pelvis.
  const tDir = { y: Math.cos(lean), z: Math.sin(lean) };
  const chest: Vec3 = { x: pelvis.x, y: pelvis.y + TORSO * tDir.y, z: pelvis.z + TORSO * tDir.z };
  const neck: Vec3 = {
    x: pelvis.x,
    y: pelvis.y + (TORSO + 0.06) * tDir.y,
    z: pelvis.z + (TORSO + 0.06) * tDir.z,
  };
  const head: Vec3 = {
    x: pelvis.x,
    y: pelvis.y + (TORSO + HEAD) * tDir.y,
    z: pelvis.z + (TORSO + HEAD) * tDir.z,
  };
  const shoulderL: Vec3 = { x: chest.x - SHOULDER_HALF, y: chest.y, z: chest.z };
  const shoulderR: Vec3 = { x: chest.x + SHOULDER_HALF, y: chest.y, z: chest.z };

  // Arms grip a bar racked on the upper back (behind the neck).
  const tilt = (p.barTiltDeg / 100) * 0.18;
  const barY = chest.y + 0.05;
  const barZ = chest.z - 0.08;
  const elbowL: Vec3 = { x: shoulderL.x - 0.04, y: shoulderL.y - 0.2, z: shoulderL.z - 0.04 };
  const elbowR: Vec3 = { x: shoulderR.x + 0.04, y: shoulderR.y - 0.2, z: shoulderR.z - 0.04 };
  const handL: Vec3 = { x: shoulderL.x + 0.02, y: barY - tilt, z: barZ };
  const handR: Vec3 = { x: shoulderR.x - 0.02, y: barY + tilt, z: barZ };
  const barA: Vec3 = { x: chest.x - SHOULDER_HALF - 0.1, y: barY - tilt, z: barZ };
  const barB: Vec3 = { x: chest.x + SHOULDER_HALF + 0.1, y: barY + tilt, z: barZ };

  return {
    pelvis, chest, neck, head,
    shoulderL, shoulderR, elbowL, elbowR, handL, handR,
    hipL, hipR, kneeL, kneeR, ankleL, ankleR, barA, barB,
  };
}

function pressSkeleton(p: PoseParams): Skeleton {
  const cx = 0;
  const pelvis: Vec3 = { x: cx, y: 0.98, z: 0 };
  const hipL: Vec3 = { x: -HIP_HALF, y: 0.98, z: 0 };
  const hipR: Vec3 = { x: HIP_HALF, y: 0.98, z: 0 };
  const ankleL: Vec3 = { x: -STANCE, y: ANKLE_Y, z: 0 };
  const ankleR: Vec3 = { x: STANCE, y: ANKLE_Y, z: 0 };
  const kL = kneeIK(hipL, ankleL);
  const kR = kneeIK(hipR, ankleR);
  const kneeL: Vec3 = { x: -HIP_HALF, y: kL.y, z: kL.z };
  const kneeR: Vec3 = { x: HIP_HALF, y: kR.y, z: kR.z };

  const chest: Vec3 = { x: cx, y: 1.5, z: 0 };
  const neck: Vec3 = { x: cx, y: 1.6, z: 0 };
  const head: Vec3 = { x: cx, y: 1.72, z: 0 };
  const shoulderL: Vec3 = { x: -SHOULDER_HALF, y: 1.5, z: 0 };
  const shoulderR: Vec3 = { x: SHOULDER_HALF, y: 1.5, z: 0 };

  // Bar travels overhead → chest as the rep cycles.
  const tilt = (p.barTiltDeg / 100) * 0.18;
  const barY = lerp(2.1, 1.55, p.t);
  const elbowY = lerp(1.85, 1.45, p.t);
  const elbowSpread = lerp(0.22, 0.32, p.t);
  const elbowL: Vec3 = { x: -elbowSpread, y: elbowY, z: 0.05 };
  const elbowR: Vec3 = { x: elbowSpread, y: elbowY, z: 0.05 };
  const handL: Vec3 = { x: -SHOULDER_HALF - 0.02, y: barY - tilt, z: 0 };
  const handR: Vec3 = { x: SHOULDER_HALF + 0.02, y: barY + tilt, z: 0 };
  const barA: Vec3 = { x: -SHOULDER_HALF - 0.12, y: barY - tilt, z: 0 };
  const barB: Vec3 = { x: SHOULDER_HALF + 0.12, y: barY + tilt, z: 0 };

  return {
    pelvis, chest, neck, head,
    shoulderL, shoulderR, elbowL, elbowR, handL, handR,
    hipL, hipR, kneeL, kneeR, ankleL, ankleR, barA, barB,
  };
}

/** Hip hinge (deadlift/RDL): torso folds forward, bar hangs from the arms. */
function hingeSkeleton(p: PoseParams): Skeleton {
  const depth = p.t * clamp(p.depthFrac, 0.3, 1.1);
  const shift = (p.hipShiftDeg / 100) * 0.5 * p.t;
  const valgus = (p.kneeValgusDeg / 100) * 0.6 * p.t;
  const lean = lerp(0.05, 1.05, depth) + (p.spineFlexionDeg / 100) * 1.3 * p.t; // strong fold

  const pelvis: Vec3 = { x: shift, y: lerp(0.98, 0.82, depth), z: lerp(0, -0.16, depth) };
  const hipL: Vec3 = { x: pelvis.x - HIP_HALF, y: pelvis.y, z: pelvis.z };
  const hipR: Vec3 = { x: pelvis.x + HIP_HALF, y: pelvis.y, z: pelvis.z };
  const ankleL: Vec3 = { x: -STANCE, y: ANKLE_Y, z: 0 };
  const ankleR: Vec3 = { x: STANCE, y: ANKLE_Y, z: 0 };
  const kl = kneeIK(hipL, ankleL);
  const kr = kneeIK(hipR, ankleR);
  const kneeL: Vec3 = { x: lerp(hipL.x, ankleL.x, 0.5) + valgus, y: kl.y, z: kl.z };
  const kneeR: Vec3 = { x: lerp(hipR.x, ankleR.x, 0.5) - valgus, y: kr.y, z: kr.z };

  const tDir = { y: Math.cos(lean), z: Math.sin(lean) };
  const chest: Vec3 = { x: pelvis.x, y: pelvis.y + TORSO * tDir.y, z: pelvis.z + TORSO * tDir.z };
  const neck: Vec3 = { x: pelvis.x, y: pelvis.y + (TORSO + 0.06) * tDir.y, z: pelvis.z + (TORSO + 0.06) * tDir.z };
  const head: Vec3 = { x: pelvis.x, y: pelvis.y + (TORSO + HEAD) * tDir.y, z: pelvis.z + (TORSO + HEAD) * tDir.z };
  const shoulderL: Vec3 = { x: chest.x - SHOULDER_HALF, y: chest.y, z: chest.z };
  const shoulderR: Vec3 = { x: chest.x + SHOULDER_HALF, y: chest.y, z: chest.z };

  // Arms hang straight down to the bar (gravity).
  const tilt = (p.barTiltDeg / 100) * 0.18;
  const armLen = 0.56;
  const barY = Math.min(shoulderL.y, shoulderR.y) - armLen;
  const elbowL: Vec3 = { x: shoulderL.x, y: shoulderL.y - 0.28, z: shoulderL.z + 0.02 };
  const elbowR: Vec3 = { x: shoulderR.x, y: shoulderR.y - 0.28, z: shoulderR.z + 0.02 };
  const handL: Vec3 = { x: shoulderL.x, y: barY - tilt, z: chest.z + 0.04 };
  const handR: Vec3 = { x: shoulderR.x, y: barY + tilt, z: chest.z + 0.04 };
  const barA: Vec3 = { x: -SHOULDER_HALF - 0.12, y: barY - tilt, z: chest.z + 0.04 };
  const barB: Vec3 = { x: SHOULDER_HALF + 0.12, y: barY + tilt, z: chest.z + 0.04 };

  return {
    pelvis, chest, neck, head,
    shoulderL, shoulderR, elbowL, elbowR, handL, handR,
    hipL, hipR, kneeL, kneeR, ankleL, ankleR, barA, barB,
  };
}

/** Bent-over row: torso held at a fixed hinge, bar pulled to the waist. */
function rowSkeleton(p: PoseParams): Skeleton {
  const shift = (p.hipShiftDeg / 100) * 0.5 * p.t;
  const lean = 0.95 + (p.spineFlexionDeg / 100) * 1.0 * p.t; // held ~55° over

  const pelvis: Vec3 = { x: shift, y: 0.92, z: -0.1 };
  const hipL: Vec3 = { x: pelvis.x - HIP_HALF, y: pelvis.y, z: pelvis.z };
  const hipR: Vec3 = { x: pelvis.x + HIP_HALF, y: pelvis.y, z: pelvis.z };
  const ankleL: Vec3 = { x: -STANCE, y: ANKLE_Y, z: 0 };
  const ankleR: Vec3 = { x: STANCE, y: ANKLE_Y, z: 0 };
  const kl = kneeIK(hipL, ankleL);
  const kr = kneeIK(hipR, ankleR);
  const kneeL: Vec3 = { x: hipL.x, y: kl.y, z: kl.z };
  const kneeR: Vec3 = { x: hipR.x, y: kr.y, z: kr.z };

  const tDir = { y: Math.cos(lean), z: Math.sin(lean) };
  const chest: Vec3 = { x: pelvis.x, y: pelvis.y + TORSO * tDir.y, z: pelvis.z + TORSO * tDir.z };
  const neck: Vec3 = { x: pelvis.x, y: pelvis.y + (TORSO + 0.06) * tDir.y, z: pelvis.z + (TORSO + 0.06) * tDir.z };
  const head: Vec3 = { x: pelvis.x, y: pelvis.y + (TORSO + HEAD) * tDir.y, z: pelvis.z + (TORSO + HEAD) * tDir.z };
  const shoulderL: Vec3 = { x: chest.x - SHOULDER_HALF, y: chest.y, z: chest.z };
  const shoulderR: Vec3 = { x: chest.x + SHOULDER_HALF, y: chest.y, z: chest.z };

  // Bar travels from hanging (t=0) up to the waist (t=1).
  const tilt = (p.barTiltDeg / 100) * 0.18;
  const hangY = chest.y - 0.55;
  const pullY = pelvis.y + 0.08;
  const barY = lerp(hangY, pullY, p.t);
  const barZ = chest.z + lerp(0.18, 0.0, p.t);
  const elbowL: Vec3 = { x: shoulderL.x - 0.02, y: lerp(shoulderL.y - 0.3, shoulderL.y + 0.02, p.t), z: shoulderL.z - 0.06 };
  const elbowR: Vec3 = { x: shoulderR.x + 0.02, y: lerp(shoulderR.y - 0.3, shoulderR.y + 0.02, p.t), z: shoulderR.z - 0.06 };
  const handL: Vec3 = { x: shoulderL.x, y: barY - tilt, z: barZ };
  const handR: Vec3 = { x: shoulderR.x, y: barY + tilt, z: barZ };
  const barA: Vec3 = { x: -SHOULDER_HALF - 0.12, y: barY - tilt, z: barZ };
  const barB: Vec3 = { x: SHOULDER_HALF + 0.12, y: barY + tilt, z: barZ };

  return {
    pelvis, chest, neck, head,
    shoulderL, shoulderR, elbowL, elbowR, handL, handR,
    hipL, hipR, kneeL, kneeR, ankleL, ankleR, barA, barB,
  };
}

/** Bones to render as capsules, with their radii (world units). */
export const BONES: { a: JointName; b: JointName; r: number; group?: 'thighL' | 'thighR' | 'pec' }[] = [
  { a: 'pelvis', b: 'chest', r: 0.15 },
  { a: 'chest', b: 'neck', r: 0.06 },
  { a: 'shoulderL', b: 'chest', r: 0.07, group: 'pec' },
  { a: 'shoulderR', b: 'chest', r: 0.07, group: 'pec' },
  { a: 'shoulderL', b: 'elbowL', r: 0.055 },
  { a: 'elbowL', b: 'handL', r: 0.045 },
  { a: 'shoulderR', b: 'elbowR', r: 0.055 },
  { a: 'elbowR', b: 'handR', r: 0.045 },
  { a: 'pelvis', b: 'hipL', r: 0.1 },
  { a: 'pelvis', b: 'hipR', r: 0.1 },
  { a: 'hipL', b: 'kneeL', r: 0.095, group: 'thighL' },
  { a: 'kneeL', b: 'ankleL', r: 0.065 },
  { a: 'hipR', b: 'kneeR', r: 0.095, group: 'thighR' },
  { a: 'kneeR', b: 'ankleR', r: 0.065 },
];

export { lerp };
