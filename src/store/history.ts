/** Past sessions, persisted via lib/storage. */

import { create } from 'zustand';

import type { Fault, Session, SetAnalysis } from '@/core/types';
import { KEYS, storage } from '@/lib/storage';

interface HistoryState {
  sessions: Session[];
  hydrated: boolean;
  hydrate: () => Promise<void>;
  add: (session: Session) => void;
  clear: () => void;
}

export const useHistoryStore = create<HistoryState>((set, get) => ({
  sessions: [],
  hydrated: false,

  hydrate: async () => {
    const saved = await storage.get<Session[]>(KEYS.sessions);
    set({ sessions: saved ?? [], hydrated: true });
  },

  add: (session) => {
    const sessions = [...get().sessions, session];
    set({ sessions });
    void storage.set(KEYS.sessions, sessions);
  },

  clear: () => {
    set({ sessions: [] });
    void storage.remove(KEYS.sessions);
  },
}));

export function findSession(sessions: Session[], id: string): Session | undefined {
  return sessions.find((s) => s.id === id);
}

/** Best (max) technique score the user has logged on a lift — for vsYourBest. */
export function bestScore(sessions: Session[], exerciseId: string): number | undefined {
  let best: number | undefined;
  for (const session of sessions) {
    if (session.exerciseId !== exerciseId) continue;
    for (const s of session.sets) {
      if (best === undefined || s.techniqueScore > best) best = s.techniqueScore;
    }
  }
  return best;
}

/** The most recently logged working load on a lift — the smart default. */
export function lastLoad(sessions: Session[], exerciseId: string): number | undefined {
  return latestLoadedSet(sessions, exerciseId)?.load ?? undefined;
}

/** The most recent set of a lift that carried a logged load (for load advice). */
export function latestLoadedSet(sessions: Session[], exerciseId: string): SetAnalysis | undefined {
  let latest: SetAnalysis | undefined;
  for (const session of sessions) {
    for (const s of session.sets) {
      if (s.exerciseId !== exerciseId || s.load == null) continue;
      if (!latest || s.startedAt > latest.startedAt) latest = s;
    }
  }
  return latest;
}

export interface RecurringFault {
  id: string;
  count: number;
  severity: Fault['severity'];
  cueText: string;
}

/**
 * Faults that recur across a user's sets (the "your recurring issues" tracker),
 * most frequent first. Skips the clean marker.
 */
export function recurringFaults(sessions: Session[], exerciseId?: string): RecurringFault[] {
  const byId = new Map<string, RecurringFault>();
  for (const session of sessions) {
    if (exerciseId && session.exerciseId !== exerciseId) continue;
    for (const s of session.sets) {
      const f = s.topCorrection;
      if (!f || f.id === 'clean') continue;
      const e = byId.get(f.id);
      if (e) e.count += 1;
      else byId.set(f.id, { id: f.id, count: 1, severity: f.severity, cueText: f.cueText });
    }
  }
  return [...byId.values()].sort((a, b) => b.count - a.count);
}
