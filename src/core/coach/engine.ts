/**
 * Coaching — ONE voice. The technique engine already chose the single
 * correction (SetAnalysis.topCorrection, root-cause-first). This layer turns
 * faults into spoken/shown cues for the two moments:
 *   - real time, DURING the set: a short, safety-first instant cue per rep
 *     (rate-limiting/debounce is done by the caller, one per rep);
 *   - BETWEEN sets: the full root-cause debrief from topCorrection.
 */

import type { Cue, Fault, RepAnalysis, SetAnalysis } from '../types';

const SEVERITY_RANK: Record<Fault['severity'], number> = { safety: 3, major: 2, minor: 1 };

function cueSeverity(f: Fault): Cue['severity'] {
  if (f.id === 'clean') return 'good';
  if (f.severity === 'minor') return 'info';
  return 'warn';
}

/** Short, glanceable real-time forms (kept under ~3 words where possible). */
const SHORT_CUE: Record<string, string> = {
  spine_flexion: 'Chest up!',
  knee_valgus: 'Knees out!',
  hip_shift_R: 'Stay centered',
  hip_shift_L: 'Stay centered',
  left_underactive: 'Even it out',
  right_underactive: 'Even it out',
  right_dominant: 'Press even',
  left_dominant: 'Press even',
  glute_underactive: 'Squeeze glutes',
  depth_high: 'Go deeper',
  control_breakdown: 'Control it',
  rom_collapse: 'Full range',
  tempo_runaway: 'Keep moving',
  fatigue: 'Last good rep',
};

/**
 * The instant cue for a just-finished rep, or null when nothing worth
 * interrupting for. Only safety + major faults fire mid-set (minor faults wait
 * for the debrief, so we don't nag).
 */
export function instantCue(rep: RepAnalysis): Cue | null {
  const candidates = rep.faults
    .filter((f) => f.severity === 'safety' || f.severity === 'major')
    .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] || b.confidence - a.confidence);
  const top = candidates[0];
  if (!top) return null;
  const text = SHORT_CUE[top.id] ?? top.cueText;
  return { id: top.id, priority: SEVERITY_RANK[top.severity], text, severity: cueSeverity(top) };
}

/** The between-set debrief cue (the one thing to fix), spoken + shown. */
export function debriefCue(set: SetAnalysis): Cue {
  const f = set.topCorrection;
  return {
    id: f.id,
    priority: SEVERITY_RANK[f.severity],
    text: f.cueText,
    severity: cueSeverity(f),
  };
}
