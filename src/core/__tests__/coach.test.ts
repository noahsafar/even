import { describe, expect, it } from 'vitest';

import { debriefCue, instantCue } from '../coach/engine';
import type { Fault, RepAnalysis, SetAnalysis } from '../types';

function fault(p: Partial<Fault> & { id: string }): Fault {
  return {
    severity: 'major',
    repIndices: [0],
    confidence: 0.8,
    supportedBy: ['muscle'],
    cueText: `full text for ${p.id}`,
    ...p,
  };
}

function rep(faults: Fault[]): RepAnalysis {
  return { index: 0, startT: 0, endT: 2000, durationMs: 2000, concentricMs: 900, effort: 0.6, dims: [], faults, techniqueScore: 70 };
}

describe('instant cue (real time)', () => {
  it('returns a short, safety-first cue', () => {
    const cue = instantCue(
      rep([fault({ id: 'left_underactive' }), fault({ id: 'spine_flexion', severity: 'safety' })])
    );
    expect(cue!.text).toBe('Chest up!');
    expect(cue!.severity).toBe('warn');
  });

  it('does not fire on minor faults mid-set', () => {
    expect(instantCue(rep([fault({ id: 'tempo_runaway', severity: 'minor' })]))).toBeNull();
  });

  it('returns null on a clean rep', () => {
    expect(instantCue(rep([]))).toBeNull();
  });
});

describe('between-set debrief cue', () => {
  it('uses the full root-cause text from topCorrection', () => {
    const set = {
      topCorrection: fault({ id: 'left_underactive', cueText: 'Your hips shift right because…' }),
    } as SetAnalysis;
    const cue = debriefCue(set);
    expect(cue.text).toBe('Your hips shift right because…');
    expect(cue.severity).toBe('warn');
  });

  it('a clean correction is a good-severity cue', () => {
    const set = { topCorrection: fault({ id: 'clean', severity: 'minor' }) } as SetAnalysis;
    expect(debriefCue(set).severity).toBe('good');
  });
});
