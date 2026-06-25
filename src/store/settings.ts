/** User settings + calibration, persisted via lib/storage. */

import { create } from 'zustand';

import type { Calibration } from '@/core/types';
import { KEYS, storage } from '@/lib/storage';

interface PersistedSettings {
  name: string;
  voiceCues: boolean;
  haptics: boolean;
  /** Speak short instant cues DURING the set, vs only the between-set debrief. */
  coachDuringSets: boolean;
  units: 'lb' | 'kg';
  onboarded: boolean;
  calibration: Calibration | null;
}

interface SettingsState extends PersistedSettings {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  update: (patch: Partial<PersistedSettings>) => void;
}

const DEFAULTS: PersistedSettings = {
  name: '',
  voiceCues: true,
  haptics: true,
  coachDuringSets: true,
  units: 'lb',
  onboarded: false,
  calibration: null,
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...DEFAULTS,
  hydrated: false,

  hydrate: async () => {
    const saved = await storage.get<PersistedSettings>(KEYS.settings);
    set({ ...DEFAULTS, ...saved, hydrated: true });
  },

  update: (patch) => {
    set(patch);
    const s = get();
    const persisted: PersistedSettings = {
      name: s.name,
      voiceCues: s.voiceCues,
      haptics: s.haptics,
      coachDuringSets: s.coachDuringSets,
      units: s.units,
      onboarded: s.onboarded,
      calibration: s.calibration,
    };
    void storage.set(KEYS.settings, persisted);
  },
}));
