import React, { useEffect } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';

import { AutoregGauge } from '@/components/AutoregGauge';
import { BalanceMeter } from '@/components/BalanceMeter';
import { Button } from '@/components/Button';
import { Card, CardLabel } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { LoadStepper } from '@/components/LoadStepper';
import { MindMuscleMeter } from '@/components/MindMuscleMeter';
import { Screen } from '@/components/Screen';
import { SkeletonOverlay } from '@/components/SkeletonOverlay';
import { TierBadge } from '@/components/TierBadge';
import { WaveformView } from '@/components/WaveformView';
import { EXERCISES, getExercise } from '@/core/library/exercises';
import { usePipeline } from '@/hooks/usePipeline';
import { useSensorSource } from '@/hooks/useSensorSource';
import { useSensorsStore } from '@/store/sensors';
import { useSessionStore } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { colors } from '@/theme/colors';

export default function LiveSession() {
  const router = useRouter();
  const phase = useSessionStore((s) => s.phase);
  const exerciseId = useSessionStore((s) => s.exerciseId);
  const autoDetect = useSessionStore((s) => s.autoDetect);
  const detectedId = useSessionStore((s) => s.detectedId);
  const overrideExercise = useSessionStore((s) => s.overrideExercise);
  const load = useSessionStore((s) => s.load);
  const setLoad = useSessionStore((s) => s.setLoad);
  const units = useSettingsStore((s) => s.units);
  const abandon = useSessionStore((s) => s.abandon);

  const { pods, connect } = useSensorSource();
  const cameraOn = useSensorsStore((s) => s.cameraOn);
  const beginDemoSet = useSensorsStore((s) => s.beginDemoSet);
  const {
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
  } = usePipeline();

  useEffect(() => {
    let cancelled = false;
    void connect().then(() => {
      setTimeout(() => {
        if (!cancelled) beginDemoSet();
      }, 800);
    });
    return () => {
      cancelled = true;
    };
  }, [connect, beginDemoSet]);

  useEffect(() => {
    if (phase === 'summary') router.push('/session/summary');
  }, [phase, router]);

  if (phase === 'idle') return <Redirect href="/" />;

  const exercise = getExercise(exerciseId);
  const scoreColor =
    techniqueScore == null
      ? colors.muted
      : techniqueScore >= 75
        ? colors.accent
        : techniqueScore >= 55
          ? colors.accent2
          : colors.warn;

  const quit = () => {
    abandon();
    router.dismissAll();
  };

  return (
    <Screen>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 12 }}
        showsVerticalScrollIndicator={false}
      >
      {/* Header */}
      <View className="mb-3 mt-1 flex-row items-center justify-between">
        <View>
          <View className="mb-1">
            <TierBadge tier={tier} />
          </View>
          <Text className="text-xl font-extrabold text-text">
            {autoDetect && !detectedId ? 'Detecting…' : exercise.name}
          </Text>
        </View>
        <View className="items-end">
          <Pressable onPress={quit} className="mb-1.5 p-2">
            <Text className="text-lg text-muted">✕</Text>
          </Pressable>
          <LoadStepper value={load} units={units} onChange={setLoad} compact />
        </View>
      </View>

      <View className="mb-3 flex-row">
        {EXERCISES.map((ex) => (
          <Chip
            key={ex.id}
            label={ex.name}
            selected={!autoDetect && exerciseId === ex.id}
            onPress={() => {
              overrideExercise(ex.id);
              useSensorsStore.getState().sim?.setExercise(ex.id);
            }}
          />
        ))}
      </View>

      {/* Hero: technique score + rep count (+ skeleton when camera on) */}
      <View className="mb-3 flex-row items-center justify-around">
        <View className="items-center">
          <Text className="text-[64px] font-extrabold leading-[68px]" style={{ color: scoreColor }}>
            {techniqueScore == null ? '—' : Math.round(techniqueScore)}
          </Text>
          <Text className="text-[10px] font-semibold uppercase tracking-[2px] text-muted">
            technique
          </Text>
        </View>
        {cameraOn ? (
          <SkeletonOverlay size={130} />
        ) : (
          <View className="items-center">
            <Text className="text-[64px] font-extrabold leading-[68px] text-text">{repCount}</Text>
            <Text className="text-[10px] font-semibold uppercase tracking-[2px] text-muted">reps</Text>
          </View>
        )}
      </View>

      {cameraOn ? (
        <View className="mb-3 items-center">
          <Text className="text-sm text-muted">
            <Text className="font-bold text-text">{repCount}</Text> reps
          </Text>
        </View>
      ) : null}

      {/* Instant cue */}
      <View className="mb-3 h-12 items-center justify-center">
        {instantCue ? (
          <View
            className="rounded-full px-5 py-2.5"
            style={{ backgroundColor: instantCue.severity === 'warn' ? colors.warn : colors.accent2 }}
          >
            <Text className="text-base font-extrabold text-bg">{instantCue.text}</Text>
          </View>
        ) : null}
      </View>

      {/* Auto-regulation — the live spotter */}
      <View className="mb-3">
        <AutoregGauge rir={rir} call={autoregCall} />
      </View>

      {/* Live EMG waveforms — LEFT blue / RIGHT lime */}
      <Card className="mb-3">
        <CardLabel>Muscle activation</CardLabel>
        <View className="mb-1 flex-row items-center">
          <Text className="w-4 text-xs font-bold" style={{ color: colors.left }}>
            L
          </Text>
          <View className="flex-1">
            <WaveformView points={waves.L} revision={waveRev} color={colors.left} height={56} />
          </View>
        </View>
        <View className="flex-row items-center">
          <Text className="w-4 text-xs font-bold" style={{ color: colors.right }}>
            R
          </Text>
          <View className="flex-1">
            <WaveformView points={waves.R} revision={waveRev} color={colors.right} height={56} />
          </View>
        </View>
      </Card>

      <Card className="mb-3">
        <CardLabel>Left / right balance</CardLabel>
        <BalanceMeter balance={balance} />
      </Card>

      <Card className="mb-3">
        <CardLabel>Mind-muscle</CardLabel>
        <MindMuscleMeter recruitment={recruitment} muscle={targetMuscle || 'target muscle'} />
      </Card>

      <View className="mb-3 flex-row justify-center">
        {pods.map((p) => {
          const tint = p.side === 'L' ? colors.left : colors.right;
          const ok = p.contactQuality > 0.6;
          return (
            <View key={p.side} className="mx-3 flex-row items-center">
              <View
                className="mr-1.5 h-2 w-2 rounded-full"
                style={{ backgroundColor: ok ? tint : colors.warn }}
              />
              <Text className="text-xs text-muted">
                {p.side} {ok ? 'good' : 'weak'}
              </Text>
            </View>
          );
        })}
      </View>

      </ScrollView>

      {/* Sticky footer — always reachable regardless of how tall the cards stack */}
      <View className="pt-2">
        <Button title="End set" variant="secondary" onPress={() => endSet()} big />
      </View>
    </Screen>
  );
}
