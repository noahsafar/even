/** Spoken cues via expo-speech, gated behind the voiceCues setting. */

import { useCallback } from 'react';
import * as Speech from 'expo-speech';

import type { Cue } from '@/core/types';
import { useSettingsStore } from '@/store/settings';

export function useSpeech() {
  const voiceCues = useSettingsStore((s) => s.voiceCues);

  const speakCue = useCallback(
    (cue: Cue, opts: { interrupt?: boolean } = {}) => {
      if (!voiceCues) return;
      if (opts.interrupt) Speech.stop();
      Speech.speak(cue.text, { rate: 1.0, pitch: 1.0 });
    },
    [voiceCues]
  );

  return { speakCue, enabled: voiceCues };
}
