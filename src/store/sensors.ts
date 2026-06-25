/**
 * Sensor domain store. Owns the singleton SensorSource AND PoseSource.
 *
 * THE SEAM: to run against real hardware, change the two constructors below to
 * `new BleSensorSource()` / `new CameraPoseSource()`. Every screen, hook, and
 * store works against the SensorSource / PoseSource interfaces, so nothing else
 * changes. `sim` is null with real hardware; the Dev Panel and demo-only
 * "begin set" helper disable themselves.
 */

import { create } from 'zustand';

import type { PodStatus, SensorSource } from '@/core/sensors/SensorSource';
import type { SimController } from '@/core/sensors/SimController';
import { SimulatedSensorSource } from '@/core/sensors/SimulatedSensorSource';
import type { PoseSource } from '@/core/pose/PoseSource';
import { SimulatedPoseSource } from '@/core/pose/SimulatedPoseSource';

const simSource = new SimulatedSensorSource();
const source: SensorSource = simSource;
const pose: PoseSource = new SimulatedPoseSource(simSource);
const sim: SimController | null = source instanceof SimulatedSensorSource ? source : null;

interface SensorsState {
  source: SensorSource;
  pose: PoseSource;
  sim: SimController | null;
  pods: PodStatus[];
  running: boolean;
  /** Whether the camera (geometry) tier is enabled. */
  cameraOn: boolean;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  setCamera: (on: boolean) => Promise<void>;
  /** Demo helper: with simulated hardware the "lifter" must be told to lift. */
  beginDemoSet: () => void;
}

export const useSensorsStore = create<SensorsState>((set, get) => {
  source.onStatus((pods) => set({ pods }));
  return {
    source,
    pose,
    sim,
    pods: [],
    running: false,
    cameraOn: false,
    connect: async () => {
      if (get().running) return;
      await source.start();
      if (get().cameraOn) await pose.start();
      set({ running: true });
    },
    disconnect: async () => {
      await source.stop();
      await pose.stop();
      set({ running: false });
    },
    setCamera: async (on) => {
      set({ cameraOn: on });
      if (on && get().running) await pose.start();
      if (!on) await pose.stop();
    },
    beginDemoSet: () => {
      sim?.beginSet();
    },
  };
});

export function allPodsConnected(pods: PodStatus[]): boolean {
  return pods.length === 2 && pods.every((p) => p.connected);
}
