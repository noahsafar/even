/**
 * STUB — real Bluetooth is deliberately out of scope for v1 (it requires
 * react-native-ble-plx, which needs a custom Expo dev build, not Expo Go).
 * This class exists to prove the SensorSource seam: swapping it in requires
 * NO changes to any screen, store, hook, or the pipeline.
 *
 * ------------------------------------------------------------------------
 * INTENDED GATT LAYOUT (one connection per pod; the app connects to both):
 *
 *   Service  EVEN Pod        UUID 0000EEE0-0000-1000-8000-00805F9B34FB
 *
 *   Characteristic SAMPLE    UUID 0000EEE1-...  (notify, ~100 Hz)
 *     Packet (little-endian, 20 bytes — fits a single BLE 4.2 PDU):
 *       u32 t_ms          monotonic ms since pod boot
 *       u16 emg_envelope  0..65535 → 0..1
 *       i16 emg_raw       signed, ADC counts
 *       i16 accel_x/y/z   milli-g
 *       i16 gyro_x/y/z    0.1 deg/s
 *
 *   Characteristic STATUS    UUID 0000EEE2-...  (notify, ~1 Hz)
 *       u8  battery_pct
 *       u8  contact_quality   0..255 → 0..1
 *       u8  side              0 = L, 1 = R
 *
 * Implementation plan (v2, EAS dev build):
 *   - scan for service EEE0, identify side from the STATUS characteristic,
 *     hold one BleDevice per side;
 *   - decode SAMPLE notifications into SensorSample (normalizing emg_envelope
 *     by the calibration MVC happens downstream, exactly as with the sim);
 *   - emgRaw flows through dsp/envelope.ts to derive the envelope on-device —
 *     already built and unit-tested;
 *   - map STATUS notifications to PodStatus[];
 *   - clock-sync: offset each pod's t_ms to a shared monotonic timeline.
 * ------------------------------------------------------------------------
 */

import type { PodStatus, SensorSample, SensorSource } from './SensorSource';

export class BleSensorSource implements SensorSource {
  async start(): Promise<void> {
    throw new Error(
      'BleSensorSource is not implemented in v1 — real BLE requires a custom ' +
        'Expo dev build (react-native-ble-plx). Use SimulatedSensorSource.'
    );
  }

  async stop(): Promise<void> {
    throw new Error('BleSensorSource is not implemented in v1.');
  }

  onSample(_cb: (s: SensorSample) => void): () => void {
    throw new Error('BleSensorSource is not implemented in v1.');
  }

  onStatus(_cb: (p: PodStatus[]) => void): () => void {
    throw new Error('BleSensorSource is not implemented in v1.');
  }
}
