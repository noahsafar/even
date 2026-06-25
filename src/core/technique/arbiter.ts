/**
 * topCorrection arbiter: from ALL faults, pick the ONE thing to fix next set.
 * Priority order:
 *   1. SAFETY faults always win (a dangerous rep trumps everything).
 *   2. A ROOT-CAUSE fault (one that explains a symptom) beats the symptom it
 *      explains — naming the cause is what makes EVEN smarter than a mirror.
 *   3. Severity (major > minor).
 *   4. Confidence.
 * When nothing fired, return the clean "textbook rep" cue.
 */

import type { Exercise, Fault } from '../types';

const SEVERITY_RANK: Record<Fault['severity'], number> = { safety: 3, major: 2, minor: 1 };

export function cleanFault(exercise: Exercise): Fault {
  const line = exercise.technique.lowerBody
    ? 'Textbook rep — full depth, even tempo, both sides driving together.'
    : 'Textbook set — full range, even tempo, and both sides pressing even.';
  return {
    id: 'clean',
    severity: 'minor',
    repIndices: [],
    confidence: 0.9,
    supportedBy: ['muscle', 'motion'],
    cueText: line,
  };
}

export function arbitrate(faults: Fault[], exercise: Exercise): Fault {
  if (faults.length === 0) return cleanFault(exercise);

  // Symptoms that are explained by a root cause: prefer the cause over them.
  const explained = new Set(
    faults.filter((f) => f.rootCauseOf).map((f) => f.rootCauseOf as string)
  );

  const ranked = [...faults].sort((a, b) => {
    if (SEVERITY_RANK[a.severity] !== SEVERITY_RANK[b.severity]) {
      return SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity];
    }
    const aIsCause = a.rootCauseOf !== undefined;
    const bIsCause = b.rootCauseOf !== undefined;
    if (aIsCause !== bIsCause) return aIsCause ? -1 : 1; // prefer the cause
    const aIsSymptom = explained.has(a.id);
    const bIsSymptom = explained.has(b.id);
    if (aIsSymptom !== bIsSymptom) return aIsSymptom ? 1 : -1; // deprioritize symptoms
    return b.confidence - a.confidence;
  });

  return ranked[0];
}
