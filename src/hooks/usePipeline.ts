/**
 * React wrapper around core/pipeline.ts (the Technique Engine). Holds the
 * decimated waveform buffers and republishes live state to React at ~30 fps, so
 * 100 Hz sample traffic never causes 100 Hz re-renders. Speaks short instant
 * cues during the set (when enabled) and surfaces them for the live overlay.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';

import { SetPipeline, type LiveStats } from '@/core/pipeline';
import { EXERCISES, getExercise } from '@/core/library/exercises';
import type { AutoregCall, Cue, SetAnalysis, Side, Tier } from '@/core/types';
import { autoregCallText, isActionableCall } from '@/lib/coachVoice';
import { bestScore, useHistoryStore } from '@/store/history';
import { useSensorsStore } from '@/store/sensors';
import { useSessionStore } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import * as Speech from 'expo-speech';

const DECIMATE = 3;
const WAVE_POINTS = 220;
const INSTANT_CUE_MS = 2500;

/**
 * Minimum gap before a non-safety utterance may interrupt an in-flight one.
 * Keeps the instant-cue path and the auto-reg spotter from talking over each
 * other mid-sentence. Safety cues (severity 'warn') bypass this and win.
 */
const SPEAK_MIN_GAP_MS = 1200;

// Shared across both speak paths in this hook so they coordinate.
let lastSpokeAt = 0;

/**
 * Single entry point for spoken coaching. A safety cue always interrupts;
 * otherwise we won't cut off an utterance younger than SPEAK_MIN_GAP_MS.
 */
function speakCoach(text: string, opts: { safety?: boolean } = {}): void {
  const now = Date.now();
  if (!opts.safety && now - lastSpokeAt < SPEAK_MIN_GAP_MS) return;
  lastSpokeAt = now;
  Speech.stop();
  Speech.speak(text, { rate: 1.05 });
}

export function usePipeline() {
  const source = useSensorsStore((s) => s.source);
  const poseSource = useSensorsStore((s) => s.pose);
  const cameraOn = useSensorsStore((s) => s.cameraOn);
  const exerciseId = useSessionStore((s) => s.exerciseId);
  const autoDetect = useSessionStore((s) => s.autoDetect);

  const pipelineRef = useRef<SetPipeline | null>(null);
  const [waves] = useState<Record<Side, number[]>>(() => ({ L: [], R: [] }));
  const decim = useRef<Record<Side, number>>({ L: 0, R: 0 });
  const liveRef = useRef<LiveStats | null>(null);
  const cueTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [repCount, setRepCount] = useState(0);
  const [balance, setBalance] = useState(0);
  const [techniqueScore, setTechniqueScore] = useState<number | null>(null);
  const [tier, setTier] = useState<Tier>('pods');
  const [instantCue, setInstantCue] = useState<Cue | null>(null);
  const [waveRev, setWaveRev] = useState(0);
  const [rir, setRir] = useState<number | null>(null);
  const [autoregCall, setAutoregCall] = useState<AutoregCall | null>(null);
  const [recruitment, setRecruitment] = useState<number | null>(null);
  const [targetMuscle, setTargetMuscle] = useState('');
  const spokenCall = useRef<AutoregCall | null>(null);

  useEffect(() => {
    const session = useSessionStore.getState();
    const settings = useSettingsStore.getState();
    const history = useHistoryStore.getState();

    const pipeline = new SetPipeline({
      exercise: getExercise(session.exerciseId),
      calibration: settings.calibration ?? undefined,
      cameraActive: useSensorsStore.getState().cameraOn,
      prevBest: bestScore(history.sessions, session.exerciseId),
      onRep: (rep) => {
        setRepCount(rep.index + 1);
        if (useSettingsStore.getState().haptics) {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
      },
      onInstantCue: (cue) => {
        setInstantCue(cue);
        if (cueTimer.current) clearTimeout(cueTimer.current);
        cueTimer.current = setTimeout(() => setInstantCue(null), INSTANT_CUE_MS);
        const st = useSettingsStore.getState();
        if (st.coachDuringSets && st.voiceCues) {
          // A 'warn' instant cue is a safety call — it interrupts immediately.
          speakCoach(cue.text, { safety: cue.severity === 'warn' });
        }
        if (cue.severity === 'warn' && useSettingsStore.getState().haptics) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        }
      },
      onSetEnd: (summary: SetAnalysis) => {
        setRepCount(0);
        setInstantCue(null);
        setRir(null);
        setAutoregCall(null);
        setRecruitment(null);
        spokenCall.current = null;
        useSessionStore.getState().completeSet(summary);
      },
      onLive: (live) => {
        liveRef.current = live;
      },
    });
    pipelineRef.current = pipeline;

    const unSample = source.onSample((s) => {
      pipeline.pushSample(s);
      if (++decim.current[s.side] % DECIMATE === 0) {
        const buf = waves[s.side];
        buf.push(s.emgRaw);
        if (buf.length > WAVE_POINTS) buf.shift();
      }
    });
    const unStatus = source.onStatus((pods) => {
      for (const p of pods) pipeline.setContactQuality(p.side, p.contactQuality);
    });
    const unPose = poseSource.onFrame((f) => pipeline.pushPose(f));

    const uiTick = setInterval(() => {
      setWaveRev((r) => r + 1);
      const live = liveRef.current;
      if (live) {
        setBalance(live.balance);
        setTechniqueScore(live.techniqueScore);
        setTier(live.tier);
        setRir(live.rir);
        setAutoregCall(live.autoregCall);
        setRecruitment(live.recruitment);
        setTargetMuscle(live.targetMuscle);

        // Speak/buzz the spotter's actionable call once, when it first fires.
        if (isActionableCall(live.autoregCall) && spokenCall.current !== live.autoregCall) {
          spokenCall.current = live.autoregCall;
          const st = useSettingsStore.getState();
          const text = autoregCallText(live.autoregCall, live.rir);
          // Match the instant-cue path: also gate on coachDuringSets. Route
          // through speakCoach so the spotter won't talk over a fresh cue.
          if (text && st.coachDuringSets && st.voiceCues) {
            speakCoach(text);
          }
          if (st.haptics) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        } else if (!isActionableCall(live.autoregCall)) {
          spokenCall.current = null;
        }
      }
    }, 33);

    return () => {
      unSample();
      unStatus();
      unPose();
      clearInterval(uiTick);
      if (cueTimer.current) clearTimeout(cueTimer.current);
      pipelineRef.current = null;
    };
  }, [source, poseSource, waves]);

  useEffect(() => {
    pipelineRef.current?.setExercise(getExercise(exerciseId));
    pipelineRef.current?.setPrevBest(
      bestScore(useHistoryStore.getState().sessions, exerciseId)
    );
  }, [exerciseId]);

  useEffect(() => {
    pipelineRef.current?.setCameraActive(cameraOn);
    setTier(cameraOn ? 'pods_camera' : 'pods');
  }, [cameraOn]);

  useEffect(() => {
    if (!autoDetect) return;
    const iv = setInterval(() => {
      const result = pipelineRef.current?.classify(EXERCISES);
      if (result && result.exerciseId !== 'unknown' && result.confidence > 0.25) {
        useSessionStore.getState().setDetected(result.exerciseId);
      }
    }, 2000);
    return () => clearInterval(iv);
  }, [autoDetect]);

  const endSet = useCallback((): SetAnalysis | null => {
    return pipelineRef.current?.endSet() ?? null;
  }, []);

  return {
    repCount,
    balance,
    techniqueScore,
    tier,
    instantCue,
    waves,
    waveRev,
    endSet,
    rir,
    autoregCall,
    recruitment,
    targetMuscle,
  };
}
