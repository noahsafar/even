/**
 * Tiny JS-driven animation hooks (no reanimated worklets — robust in Expo Go).
 * A ~30 fps interval drives React state; fine for the handful of SVG nodes in
 * the technique figure and the ring/bar reveals.
 */

import { useEffect, useRef, useState } from 'react';

const FRAME_MS = 33;

/** One-shot ease-out ramp 0 → 1 over `durationMs` (re-runs when `key` changes). */
export function useRamp(durationMs = 600, key: unknown = 0): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    setV(0);
    let elapsed = 0;
    const id = setInterval(() => {
      elapsed += FRAME_MS;
      const t = Math.min(1, elapsed / durationMs);
      setV(1 - Math.pow(1 - t, 3)); // ease-out cubic
      if (t >= 1) clearInterval(id);
    }, FRAME_MS);
    return () => clearInterval(id);
  }, [durationMs, key]);
  return v;
}

/** Repeating phase 0 → 1 with the given period; pauses when `active` is false. */
export function useCycle(periodMs: number, active = true): number {
  const [phase, setPhase] = useState(0);
  const elapsed = useRef(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => {
      elapsed.current = (elapsed.current + FRAME_MS) % periodMs;
      setPhase(elapsed.current / periodMs);
    }, FRAME_MS);
    return () => clearInterval(id);
  }, [periodMs, active]);
  return phase;
}

/** A 0 → 1 → 0 pulse (sine), for drawing attention to a fault marker. */
export function usePulse(periodMs = 1200, active = true): number {
  const phase = useCycle(periodMs, active);
  return 0.5 - 0.5 * Math.cos(2 * Math.PI * phase);
}
