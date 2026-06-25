/**
 * injectLinkedFault() presets: a cause + its visible consequence in one patch,
 * so the Dev Panel can drop in a coherent cross-stream fault with one tap and
 * watch the engine link it. These set the GROUND-TRUTH knobs only; the engine
 * re-derives and links the faults from the resulting streams.
 */

import type { SimConfig } from '../sensors/SimController';

export const LINKED_FAULTS: Record<string, Partial<SimConfig>> = {
  // Left side under-active → body drifts toward the strong (right) side.
  left_underactive: {
    activationLevel: { L: 0.72, R: 1 },
    hipShiftDeg: 11,
  },
  // Right side dominates a press → bar tilts.
  right_dominant: {
    activationLevel: { L: 1, R: 1.18 },
    barPathDev: 1.1,
    elbowFlare: 4,
  },
  // Fatigue → range collapses and tempo runs away across the set.
  fatigue: {
    fatigueRate: 0.06,
    romDecay: 0.04,
  },
  // Glutes don't fire → knees cave.
  glute_underactive: {
    activationLevel: { L: 0.62, R: 0.62 },
    kneeValgusDeg: 11,
  },
};
