/**
 * Tiny typed JSON wrapper over AsyncStorage. All persistence (sessions,
 * settings, calibration) goes through here, so a future backend sync only has
 * to replace this file.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

export const storage = {
  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await AsyncStorage.getItem(key);
      return raw != null ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },

  async set(key: string, value: unknown): Promise<void> {
    try {
      await AsyncStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Persistence is best-effort in the prototype.
    }
  },

  async remove(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};

export const KEYS = {
  settings: 'even.settings.v2',
  sessions: 'even.sessions.v2', // v2: unified SetAnalysis model
  program: 'even.program.v1', // active rotating split + rotation cursor
} as const;
