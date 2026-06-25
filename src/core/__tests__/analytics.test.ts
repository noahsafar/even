import { describe, expect, it } from 'vitest';

import { correctiveFor, weakSideOf } from '../corrective/protocols';
import { primaryWeakPoint, weakPointProgress } from '../corrective/weakpoint';
import { leastReadyForExercise, muscleReadiness, readinessFor } from '../recovery/recovery';
import { earlyWarnings } from '../recovery/earlywarning';
import { coachMemory, topCoachLine } from '../coach/memory';
import { makeSession } from './factories';

const DAY = 86_400_000;
const NOW = 100 * DAY;

describe('corrective protocols', () => {
  it('maps a fault to the weak side to bring up', () => {
    expect(weakSideOf('left_underactive')).toBe('L');
    expect(weakSideOf('right_dominant')).toBe('L'); // right dominates → left is weak
    expect(weakSideOf('hip_shift_R')).toBe('L');
  });

  it('prescribes side-aware corrective work', () => {
    const p = correctiveFor('left_underactive')!;
    expect(p.metric).toBe('imbalance');
    expect(p.title.toLowerCase()).toContain('left');
    expect(p.accessories.length).toBeGreaterThanOrEqual(2);
    expect(correctiveFor('glute_underactive')!.metric).toBe('recruitment');
    expect(correctiveFor('clean')).toBeNull();
  });
});

describe('weak-point progress (closed-loop proof)', () => {
  // Imbalance shrinking from ~14% to ~4% across a month of left_underactive.
  const sessions = [14, 12, 9, 6, 4].map((lead, i) =>
    makeSession({
      startedAt: NOW - (5 - i) * 6 * DAY,
      sets: [{ leadDeltaPct: lead, leadingSide: 'R', topFaultId: 'left_underactive' }],
    })
  );

  it('identifies the most frequent weak point', () => {
    expect(primaryWeakPoint(sessions)).toBe('left_underactive');
  });

  it('proves the gap is closing with a baseline→current trend', () => {
    const prog = weakPointProgress(sessions, 'left_underactive')!;
    expect(prog.metricKind).toBe('imbalance');
    expect(prog.baseline).toBeGreaterThan(prog.current);
    expect(prog.closing).toBe(true);
    expect(prog.closedPct).toBeGreaterThan(50);
    expect(prog.series.length).toBe(5);
  });
});

describe('per-muscle recovery', () => {
  it('is fully recovered for a muscle never trained', () => {
    const r = readinessFor([], 'chest', NOW);
    expect(r.readiness).toBe(100);
    expect(r.hoursSince).toBeNull();
  });

  it('drops readiness right after a hard session and recovers with time', () => {
    const hard = [
      makeSession({
        startedAt: NOW - 6 * 3_600_000, // 6h ago
        exerciseId: 'bench_press',
        sets: [
          { exerciseId: 'bench_press', repCount: 12, endRIR: 0 },
          { exerciseId: 'bench_press', repCount: 12, endRIR: 0 },
          { exerciseId: 'bench_press', repCount: 12, endRIR: 1 },
        ],
      }),
    ];
    const fresh = readinessFor(hard, 'chest', NOW);
    expect(fresh.readiness).toBeLessThan(75);
    // Five days later the same session barely counts.
    const later = readinessFor(hard, 'chest', NOW + 5 * DAY);
    expect(later.readiness).toBeGreaterThan(fresh.readiness);
  });

  it('flags the least-ready muscle a lift would hit', () => {
    const hard = [
      makeSession({
        startedAt: NOW - 8 * 3_600_000,
        exerciseId: 'bench_press',
        sets: [{ exerciseId: 'bench_press', repCount: 15, endRIR: 0 }],
      }),
    ];
    const least = leastReadyForExercise(hard, 'bench_press', NOW);
    expect(['chest', 'delts', 'arms']).toContain(least.muscle);
    expect(muscleReadiness(hard, NOW)[0].readiness).toBeLessThanOrEqual(100);
  });
});

describe('injury early-warning', () => {
  it('flags a persistent one-sided compensation', () => {
    // Right side stronger every session, ~12% behind, over three weeks.
    const sessions = [0, 7, 14].map((d) =>
      makeSession({
        startedAt: NOW - (14 - d) * DAY,
        sets: [{ leadDeltaPct: 12, leadingSide: 'R', topFaultId: 'left_underactive' }],
      })
    );
    const warnings = earlyWarnings(sessions, NOW);
    const comp = warnings.find((w) => w.kind === 'compensation');
    expect(comp).toBeDefined();
    expect(comp!.side).toBe('L'); // weak side
    expect(comp!.message.toLowerCase()).toContain('left');
  });

  it('stays quiet when the sides are even', () => {
    const sessions = [0, 7, 14].map((d) =>
      makeSession({ startedAt: NOW - (14 - d) * DAY, sets: [{ leadDeltaPct: 2, leadingSide: 'even' }] })
    );
    expect(earlyWarnings(sessions, NOW).some((w) => w.kind === 'compensation')).toBe(false);
  });
});

describe('coach memory', () => {
  it('greets a first-timer', () => {
    const notes = coachMemory([makeSession({ startedAt: NOW, sets: [{}] })], NOW);
    expect(notes[0].kind).toBe('first_time');
  });

  it('celebrates a technique PR in the latest session', () => {
    const sessions = [
      makeSession({ startedAt: NOW - 3 * DAY, sets: [{ techniqueScore: 70 }] }),
      makeSession({ startedAt: NOW, sets: [{ techniqueScore: 88 }] }),
    ];
    const line = topCoachLine(sessions, NOW)!;
    expect(line.toLowerCase()).toContain('best');
  });

  it('remembers a weak point you turned around', () => {
    // Early sessions: left weak (right leads, ~12%). Recent two: even.
    const sessions = [
      makeSession({ startedAt: NOW - 20 * DAY, sets: [{ leadDeltaPct: 13, leadingSide: 'R', techniqueScore: 70 }] }),
      makeSession({ startedAt: NOW - 14 * DAY, sets: [{ leadDeltaPct: 12, leadingSide: 'R', techniqueScore: 71 }] }),
      makeSession({ startedAt: NOW - 5 * DAY, sets: [{ leadDeltaPct: 3, leadingSide: 'even', techniqueScore: 72 }] }),
      makeSession({ startedAt: NOW, sets: [{ leadDeltaPct: 2, leadingSide: 'even', techniqueScore: 72 }] }),
    ];
    const kinds = coachMemory(sessions, NOW).map((n) => n.kind);
    expect(kinds).toContain('even_streak');
  });
});
