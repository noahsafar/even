/** Test factories for building synthetic Sessions/Sets for the analytics modules. */

import type { AutoregResult, Fault, MindMuscleRead, Session, SetAnalysis, Side, TechniqueVisual } from '../types';

const CLEAN: Fault = {
  id: 'clean',
  severity: 'minor',
  repIndices: [],
  confidence: 1,
  supportedBy: [],
  cueText: 'Clean — keep it up.',
};

function visual(leadDeltaPct: number, leadingSide: Side | 'even'): TechniqueVisual {
  return {
    activationL: 0.6,
    activationR: 0.6,
    leadingSide,
    leadDeltaPct,
    hipShiftDeg: 0,
    kneeValgusDeg: 0,
    spineFlexionDeg: 0,
    barTiltDeg: 0,
    depthFrac: 1,
  };
}

const AUTOREG: AutoregResult = {
  endRIR: 3,
  velocityLossPct: 0,
  reachedFailure: false,
  advice: 'hold',
  steps: 0,
};

const MIND: MindMuscleRead = { muscle: 'quads', recruitment: 1, quality: 'ok' };

export interface SetOpts {
  exerciseId?: string;
  startedAt?: number;
  techniqueScore?: number;
  repCount?: number;
  leadDeltaPct?: number;
  leadingSide?: Side | 'even';
  topFaultId?: string;
  endRIR?: number;
  load?: number;
  faults?: Fault[];
}

export function makeSet(o: SetOpts = {}): SetAnalysis {
  const topId = o.topFaultId ?? 'clean';
  const top: Fault =
    topId === 'clean' ? CLEAN : { ...CLEAN, id: topId, severity: 'major', cueText: `fix ${topId}` };
  return {
    id: `set-${o.startedAt ?? 0}-${Math.random()}`,
    exerciseId: o.exerciseId ?? 'back_squat',
    startedAt: o.startedAt ?? 0,
    tier: 'pods',
    reps: [],
    repCount: o.repCount ?? 8,
    techniqueScore: o.techniqueScore ?? 80,
    dims: [],
    faults: o.faults ?? (topId === 'clean' ? [] : [top]),
    topCorrection: top,
    vsYourBest: 0,
    visual: visual(o.leadDeltaPct ?? 2, o.leadingSide ?? 'even'),
    autoreg: { ...AUTOREG, endRIR: o.endRIR ?? 3 },
    mindMuscle: MIND,
    load: o.load,
  };
}

export function makeSession(o: { startedAt: number; exerciseId?: string; sets: SetOpts[] }): Session {
  return {
    id: `session-${o.startedAt}`,
    startedAt: o.startedAt,
    endedAt: o.startedAt + 1_800_000,
    exerciseId: o.exerciseId ?? o.sets[0]?.exerciseId ?? 'back_squat',
    sets: o.sets.map((s) => makeSet({ exerciseId: o.exerciseId, startedAt: o.startedAt, ...s })),
  };
}
