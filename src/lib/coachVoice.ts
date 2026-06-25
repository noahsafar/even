/**
 * Presentation layer for the new coaching signals — turns the engine's
 * structured auto-regulation / recovery reads into the words and colors the UI
 * shows. (The memory + early-warning modules already carry their own sentences.)
 */

import type { AutoregCall, AutoregResult, MindMuscleRead } from '@/core/types';
import type { ReadinessStatus } from '@/core/recovery/recovery';
import { colors } from '@/theme/colors';

/** The live spotter line shown while the set is running. */
export function autoregCallText(call: AutoregCall | null, rir: number | null): string | null {
  if (!call || rir == null) return null;
  switch (call) {
    case 'build':
      return `${rir} in reserve — keep building`;
    case 'push':
      return rir <= 1 ? `~1 rep left — push` : `~${rir} reps left — push`;
    case 'last_good':
      return `Last good rep — rack it`;
    case 'stop':
      return `Form's going — rack it now`;
  }
}

export function autoregCallColor(call: AutoregCall | null): string {
  if (call === 'last_good' || call === 'stop') return colors.warn;
  if (call === 'push') return colors.accent2;
  return colors.accent;
}

/** Should this call be spoken / buzzed (vs the quiet "keep building")? */
export function isActionableCall(call: AutoregCall | null): boolean {
  return call === 'last_good' || call === 'stop';
}

/** The between-set load prescription, e.g. "Go up — you left 3 in the tank". */
export function loadAdviceText(autoreg: AutoregResult, deltaLabel: string): string {
  switch (autoreg.advice) {
    case 'increase':
      return `Go up ${deltaLabel} next time — you left ${autoreg.endRIR} in the tank.`;
    case 'reduce':
      return `Drop ${deltaLabel} next time — form broke before failure.`;
    case 'hold':
      return autoreg.reachedFailure
        ? `Hold here — you took it right to failure with good form.`
        : `Hold here — this load is dialed in.`;
  }
}

export function adviceColor(advice: AutoregResult['advice']): string {
  if (advice === 'increase') return colors.accent;
  if (advice === 'reduce') return colors.warn;
  return colors.accent2;
}

export function mindMuscleText(mm: MindMuscleRead): string {
  switch (mm.quality) {
    case 'strong':
      return `Strong ${mm.muscle} recruitment — you're driving from the right place.`;
    case 'ok':
      return `Decent ${mm.muscle} recruitment. Squeeze a little harder to own it.`;
    case 'low':
      return `Not much ${mm.muscle} firing — slow down and feel it work.`;
  }
}

export function recruitmentColor(quality: MindMuscleRead['quality']): string {
  if (quality === 'strong') return colors.accent;
  if (quality === 'ok') return colors.accent2;
  return colors.warn;
}

export function readinessColor(status: ReadinessStatus): string {
  if (status === 'ready') return colors.accent;
  if (status === 'caution') return colors.accent2;
  return colors.warn;
}

export function readinessVerb(status: ReadinessStatus): string {
  if (status === 'ready') return 'Ready';
  if (status === 'caution') return 'Caution';
  return 'Not recovered';
}
