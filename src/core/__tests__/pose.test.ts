import { describe, expect, it } from 'vitest';

import { poseFromKinematics, type PoseKinematics } from '../pose/bodyModel';
import { measurePose } from '../pose/geometry';

const base: PoseKinematics = {
  depthFrac: 0,
  hipShiftDeg: 0,
  kneeValgusDeg: 0,
  spineFlexionDeg: 0,
  barTiltDeg: 0,
  conf: 0.9,
};

/** The body model and the geometry measurement must be exact inverses. */
describe('pose geometry round-trip', () => {
  it('measures back the exact kinematics it was built from', () => {
    const k: PoseKinematics = {
      depthFrac: 0.8,
      hipShiftDeg: 9,
      kneeValgusDeg: 11,
      spineFlexionDeg: 6,
      barTiltDeg: 4,
      conf: 0.9,
    };
    const m = measurePose(poseFromKinematics(1000, k));
    expect(m.depthFrac).toBeCloseTo(0.8, 5);
    expect(m.hipShiftDeg).toBeCloseTo(9, 5);
    expect(m.kneeValgusDeg).toBeCloseTo(11, 5);
    expect(m.spineFlexionDeg).toBeCloseTo(6, 5);
    expect(m.barTiltDeg).toBeCloseTo(4, 5);
  });

  it('measurements are independent (depth does not leak into other angles)', () => {
    const m = measurePose(poseFromKinematics(0, { ...base, depthFrac: 1 }));
    expect(m.hipShiftDeg).toBeCloseTo(0, 5);
    expect(m.kneeValgusDeg).toBeCloseTo(0, 5);
    expect(m.spineFlexionDeg).toBeCloseTo(0, 5);
    expect(m.barTiltDeg).toBeCloseTo(0, 5);
  });

  it('hip shift does not leak into knee valgus', () => {
    const m = measurePose(poseFromKinematics(0, { ...base, hipShiftDeg: 10, depthFrac: 0.5 }));
    expect(m.kneeValgusDeg).toBeCloseTo(0, 5);
    expect(m.hipShiftDeg).toBeCloseTo(10, 5);
  });

  it('neutral pose measures all-zero', () => {
    const m = measurePose(poseFromKinematics(0, base));
    expect(m.depthFrac).toBeCloseTo(0, 5);
    expect(m.hipShiftDeg).toBeCloseTo(0, 5);
  });
});
