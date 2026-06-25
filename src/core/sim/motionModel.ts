/**
 * IMU motion model: quasi-sinusoidal motion synced to rep tempo — one up-down
 * cycle per rep on the exercise's dominant axis. Between reps the IMU is ~flat
 * with small noise. Accel is modeled as gravity-removed linear acceleration
 * (a real device would need a gravity-removal step first; that lives on the
 * hardware side of the SensorSource seam).
 */

import type { MotionTemplate } from '../types';
import type { Rng } from './rng';

export interface MotionSample {
  accel: { x: number; y: number; z: number };
  gyro: { x: number; y: number; z: number };
}

const AXES = ['x', 'y', 'z'] as const;

/**
 * @param phase 0..1 within the current rep, or null when resting.
 * @param noise 0..1 noise scale from SimConfig.
 * @param depthScale scales the rep's motion amplitude (range-of-motion decay).
 */
export function motionAt(
  template: MotionTemplate,
  phase: number | null,
  noise: number,
  rng: Rng,
  depthScale = 1
): MotionSample {
  const accelNoise = 0.01 + 0.02 * noise;
  const gyroNoise = 0.5 + 1.5 * noise;

  const accel = { x: 0, y: 0, z: 0 };
  const gyro = { x: 0, y: 0, z: 0 };
  for (const axis of AXES) {
    accel[axis] = rng.gauss() * accelNoise;
    gyro[axis] = rng.gauss() * gyroNoise;
  }

  if (phase !== null) {
    const cycle = Math.sin(2 * Math.PI * phase);
    accel[template.dominantAxis] += template.accelAmplitude * depthScale * cycle;
    // Angular velocity leads displacement by a quarter cycle; put it on a
    // perpendicular axis so the gyro carries independent information.
    const gyroAxis = template.dominantAxis === 'x' ? 'y' : 'x';
    gyro[gyroAxis] += template.gyroAmplitude * depthScale * Math.cos(2 * Math.PI * phase);
  }

  return { accel, gyro };
}
