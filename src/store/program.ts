/** The active rotating split + where the rotation currently points. Persisted. */

import { create } from 'zustand';

import { defaultProgram } from '@/core/library/programs';
import type { Program } from '@/core/types';
import { KEYS, storage } from '@/lib/storage';

interface Persisted {
  program: Program;
  cursor: number;
}

interface ProgramState extends Persisted {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  advance: () => void;
  rewind: () => void;
  renameProgram: (name: string) => void;
  addDay: () => void;
  renameDay: (dayId: string, name: string) => void;
  removeDay: (dayId: string) => void;
  addItem: (dayId: string, exerciseId: string) => void;
  removeItem: (dayId: string, index: number) => void;
  setItemSets: (dayId: string, index: number, targetSets: number) => void;
}

let counter = 0;
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${counter++}`;

export const useProgramStore = create<ProgramState>((set, get) => {
  const persist = (patch: Partial<Persisted>) => {
    set(patch);
    const s = get();
    void storage.set(KEYS.program, { program: s.program, cursor: s.cursor });
  };

  const mutateDays = (
    fn: (days: Program['days']) => Program['days']
  ): void => {
    const p = get().program;
    persist({ program: { ...p, days: fn(p.days) } });
  };

  const mutateDay = (
    dayId: string,
    fn: (day: Program['days'][number]) => Program['days'][number]
  ): void => {
    mutateDays((days) => days.map((d) => (d.id === dayId ? fn(d) : d)));
  };

  return {
    program: defaultProgram(),
    cursor: 0,
    hydrated: false,

    hydrate: async () => {
      const saved = await storage.get<Persisted>(KEYS.program);
      if (saved?.program?.days?.length) set({ ...saved, hydrated: true });
      else set({ hydrated: true });
    },

    advance: () => {
      const len = get().program.days.length || 1;
      persist({ cursor: (get().cursor + 1) % len });
    },
    rewind: () => {
      const len = get().program.days.length || 1;
      persist({ cursor: (get().cursor - 1 + len) % len });
    },

    renameProgram: (name) => persist({ program: { ...get().program, name } }),

    addDay: () =>
      mutateDays((days) => [
        ...days,
        { id: uid('day'), name: `Day ${days.length + 1}`, items: [] },
      ]),

    renameDay: (dayId, name) => mutateDay(dayId, (d) => ({ ...d, name })),

    removeDay: (dayId) => {
      mutateDays((days) => days.filter((d) => d.id !== dayId));
      // Keep the cursor in range after a removal.
      const len = get().program.days.length || 1;
      if (get().cursor >= len) persist({ cursor: 0 });
    },

    addItem: (dayId, exerciseId) =>
      mutateDay(dayId, (d) => ({ ...d, items: [...d.items, { exerciseId, targetSets: 3 }] })),

    removeItem: (dayId, index) =>
      mutateDay(dayId, (d) => ({ ...d, items: d.items.filter((_, i) => i !== index) })),

    setItemSets: (dayId, index, targetSets) =>
      mutateDay(dayId, (d) => ({
        ...d,
        items: d.items.map((it, i) =>
          i === index ? { ...it, targetSets: Math.max(1, Math.min(10, targetSets)) } : it
        ),
      })),
  };
});
