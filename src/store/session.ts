/** The active workout: phase machine idle → live ⇄ summary → done. */

import { create } from 'zustand';

import { getExercise, loadStep, snapLoad, startLoad } from '@/core/library/exercises';
import type { Session, SetAnalysis } from '@/core/types';
import { latestLoadedSet, useHistoryStore } from './history';
import { useSettingsStore } from './settings';

/**
 * Smart-default working load — auto-regulated. Start from last time's load, then
 * apply the load advice the engine measured from that set (push up when reps were
 * left in the tank, hold when dialed in, back off when form broke). No history →
 * the lift's starting load.
 */
function defaultLoadFor(exerciseId: string): number {
  const units = useSettingsStore.getState().units;
  const last = latestLoadedSet(useHistoryStore.getState().sessions, exerciseId);
  if (last?.load == null) return startLoad(getExercise(exerciseId), units);
  const steps = last.autoreg?.steps ?? 0;
  return snapLoad(last.load + steps * loadStep(units), units);
}

export type SessionPhase = 'idle' | 'live' | 'summary';

interface SessionState {
  phase: SessionPhase;
  sessionId: string | null;
  startedAt: number | null;
  exerciseId: string;
  autoDetect: boolean;
  detectedId: string | null;
  /** Working load for the next/current set, in the user's unit. Smart-defaulted. */
  load: number;
  sets: SetAnalysis[];
  currentSet: SetAnalysis | null;

  start: (exerciseId: string | 'auto') => void;
  setDetected: (exerciseId: string) => void;
  overrideExercise: (exerciseId: string) => void;
  setLoad: (load: number) => void;
  completeSet: (set: SetAnalysis) => void;
  nextSet: () => void;
  endWorkout: () => Session | null;
  abandon: () => void;
}

export const useSessionStore = create<SessionState>((set, get) => ({
  phase: 'idle',
  sessionId: null,
  startedAt: null,
  exerciseId: 'back_squat',
  autoDetect: false,
  detectedId: null,
  load: 0,
  sets: [],
  currentSet: null,

  start: (exerciseId) => {
    const id = exerciseId === 'auto' ? 'back_squat' : exerciseId;
    set({
      phase: 'live',
      sessionId: `session-${Date.now()}`,
      startedAt: Date.now(),
      exerciseId: id,
      autoDetect: exerciseId === 'auto',
      detectedId: null,
      load: defaultLoadFor(id),
      sets: [],
      currentSet: null,
    });
  },

  setDetected: (exerciseId) =>
    set({ detectedId: exerciseId, exerciseId, autoDetect: false, load: defaultLoadFor(exerciseId) }),
  overrideExercise: (exerciseId) =>
    set({ exerciseId, autoDetect: false, detectedId: null, load: defaultLoadFor(exerciseId) }),

  setLoad: (load) => {
    const cur = get().currentSet;
    // While reviewing a just-finished set, an edit retro-applies to that set.
    if (cur) {
      const updated = { ...cur, load };
      set({
        load,
        currentSet: updated,
        sets: get().sets.map((s) => (s.id === cur.id ? updated : s)),
      });
    } else {
      set({ load });
    }
  },

  completeSet: (analysis) =>
    set({
      sets: [...get().sets, { ...analysis, load: get().load }],
      currentSet: { ...analysis, load: get().load },
      phase: 'summary',
    }),

  nextSet: () => set({ phase: 'live', currentSet: null }),

  endWorkout: () => {
    const s = get();
    if (!s.sessionId || s.sets.length === 0) {
      get().abandon();
      return null;
    }
    const session: Session = {
      id: s.sessionId,
      startedAt: s.startedAt ?? Date.now(),
      endedAt: Date.now(),
      exerciseId: s.exerciseId,
      sets: s.sets,
    };
    useHistoryStore.getState().add(session);
    get().abandon();
    return session;
  },

  abandon: () =>
    set({
      phase: 'idle',
      sessionId: null,
      startedAt: null,
      autoDetect: false,
      detectedId: null,
      sets: [],
      currentSet: null,
    }),
}));
