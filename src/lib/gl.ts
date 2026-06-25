/**
 * Runtime detection of whether the GPU/GL stack (expo-gl + expo-three + three)
 * is usable on this build.
 *
 * Expo Go does NOT bundle expo-gl's native module, so importing/using Body3D
 * there crashes. We detect Expo Go via expo-constants and only take the
 * three.js path in a custom dev/standalone build.
 *
 * Detection: Expo Go reports `Constants.executionEnvironment === 'storeClient'`
 * (SDK 50+). We also honour the legacy `Constants.appOwnership === 'expo'` flag
 * for older runtimes. Anything else (bare/standalone/dev-client) is treated as
 * GL-capable.
 */

import Constants, { ExecutionEnvironment } from 'expo-constants';

/** True when running inside Expo Go (no custom native modules → no real GL). */
export function isExpoGo(): boolean {
  if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) return true;
  // Legacy fallback for older Expo runtimes.
  if (Constants.appOwnership === 'expo') return true;
  return false;
}

/** True when the three.js / expo-gl 3D body can be rendered safely. */
export function isGlAvailable(): boolean {
  return !isExpoGo();
}
