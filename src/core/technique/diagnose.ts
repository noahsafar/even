/**
 * THE DIFFERENTIATOR — cross-stream root-cause linking.
 *
 * A trainer SEES the symptom (hips shift, bar tilts, depth collapses). EVEN also
 * FEELS the muscle (EMG), so it can name the invisible CAUSE. This pass scans
 * the fault list for cause→symptom relationships that span streams, sets
 * `rootCauseOf` on the CAUSE fault, rewrites its cue to name both cause and
 * symptom, and boosts its confidence (two streams corroborating > one).
 */

import { clamp } from '../math';
import type { Exercise, Fault } from '../types';

interface LinkRule {
  /** Pick the cause fault from the list (the one we'll annotate). */
  cause: (f: Fault) => boolean;
  /** Pick the symptom fault it explains. */
  symptom: (f: Fault) => boolean;
  /** Build the enriched root-cause cue. */
  cue: (cause: Fault, symptom: Fault, ex: Exercise) => string;
}

/**
 * Derive the side a fault refers to from an explicit `left_`/`right_` prefix
 * (the convention for side-tagged ids like 'left_underactive', 'right_dominant').
 * Deriving from the full prefix — not a bare first letter — keeps non-l/r ids
 * from silently defaulting to "right".
 */
const sideWord = (id: string): 'left' | 'right' => {
  if (id.startsWith('left_')) return 'left';
  if (id.startsWith('right_')) return 'right';
  // Fallback: keep behaviour explicit and obvious for unexpected ids.
  return id.startsWith('l') ? 'left' : 'right';
};

const LINK_RULES: LinkRule[] = [
  // left/right underactive (muscle) -> hip shift to the OTHER side (motion/geometry)
  {
    cause: (f) => f.id === 'left_underactive' || f.id === 'right_underactive',
    symptom: (f) => f.id === 'hip_shift_R' || f.id === 'hip_shift_L',
    cue: (cause, symptom, ex) => {
      const weak = sideWord(cause.id); // 'left'
      const shiftDir = symptom.id === 'hip_shift_R' ? 'right' : 'left';
      const drive = ex.technique.lowerBody
        ? `drive hard through your ${weak} foot`
        : `push evenly from your ${weak} side`;
      return `Your hips shift ${shiftDir} because your ${weak} side quits at the bottom — ${drive}.`;
    },
  },
  // right/left dominant (muscle) -> bar tilt (motion/geometry)
  {
    cause: (f) => f.id === 'right_dominant' || f.id === 'left_dominant',
    symptom: (f) => f.id === 'bar_tilt',
    cue: (cause) => {
      const strong = sideWord(cause.id);
      const weak = strong === 'right' ? 'left' : 'right';
      return `Your ${strong} arm's taking over and tilting the bar — let the ${weak} side do its share.`;
    },
  },
  // glute underactive (muscle) -> knee valgus (geometry)
  {
    cause: (f) => f.id === 'glute_underactive',
    symptom: (f) => f.id === 'knee_valgus',
    cue: () =>
      `Your knees cave because your glutes aren't firing — squeeze your glutes and drive your knees out.`,
  },
  // fatigue (muscle) -> rom collapse / tempo runaway (motion)
  {
    cause: (f) => f.id === 'fatigue',
    symptom: (f) => f.id === 'rom_collapse' || f.id === 'tempo_runaway',
    cue: () => `Depth's dropping and your muscles are fading — that was your last good rep.`,
  },
];

/**
 * Resolve root-cause links in place-ish (returns a new array with annotated
 * causes). A cause may explain at most one symptom (the first match).
 */
export function diagnose(faults: Fault[], exercise: Exercise): Fault[] {
  const out = faults.map((f) => ({ ...f }));
  for (const rule of LINK_RULES) {
    const cause = out.find((f) => rule.cause(f) && f.rootCauseOf === undefined);
    const symptom = out.find((f) => rule.symptom(f));
    if (cause && symptom && cause.id !== symptom.id) {
      cause.rootCauseOf = symptom.id;
      cause.cueText = rule.cue(cause, symptom, exercise);
      // Two streams corroborate: bump the cause's confidence.
      const streams = new Set([...cause.supportedBy, ...symptom.supportedBy]);
      cause.supportedBy = [...streams];
      cause.confidence = clamp(Math.max(cause.confidence, symptom.confidence) + 0.1, 0, 0.98);
    }
  }
  return out;
}
