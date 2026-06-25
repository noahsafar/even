/**
 * Mind-muscle biofeedback. EMG is the only way to show whether you're actually
 * recruiting the muscle you mean to — the thing bodybuilders pay to learn to
 * feel. We score recruitment of the TARGET muscle as its activation relative to
 * what a strong rep should show.
 *
 * NOTE: telling the target muscle apart from a synergist STEALING the work
 * (lats vs biceps on a row) needs a second puck on the synergist — that's the
 * modular "dot system", not the bilateral pair. This read is the part the two
 * pods can honestly deliver today.
 */

import { clamp } from './math';
import { muscleWord, primaryMuscle } from './library/muscles';
import type { MindMuscleRead } from './types';

export const RECRUIT_LOW = 0.8;
export const RECRUIT_STRONG = 1.05;

/** Build the set-level mind-muscle read from mean activation vs expected. */
export function readMindMuscle(
  meanActivation: number,
  expectedActivation: number,
  exerciseId: string
): MindMuscleRead {
  const recruitment = expectedActivation > 0 ? clamp(meanActivation / expectedActivation, 0, 2) : 0;
  const quality: MindMuscleRead['quality'] =
    recruitment < RECRUIT_LOW ? 'low' : recruitment < RECRUIT_STRONG ? 'ok' : 'strong';
  return { muscle: muscleWord(primaryMuscle(exerciseId)), recruitment, quality };
}
