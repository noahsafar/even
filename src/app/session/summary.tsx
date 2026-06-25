import React, { useEffect, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';

import { ActivationBreakdown } from '@/components/ActivationBreakdown';
import { Button } from '@/components/Button';
import { Card, CardLabel } from '@/components/Card';
import { CuePill } from '@/components/CuePill';
import { DimensionBars } from '@/components/DimensionBars';
import { LoadStepper } from '@/components/LoadStepper';
import { MindMuscleMeter } from '@/components/MindMuscleMeter';
import { Ring } from '@/components/Ring';
import { Screen } from '@/components/Screen';
import { TechniqueComparison } from '@/components/TechniqueComparison';
import { TierBadge } from '@/components/TierBadge';
import { debriefCue } from '@/core/coach/engine';
import { getExercise, loadStep } from '@/core/library/exercises';
import { adviceColor, loadAdviceText, mindMuscleText } from '@/lib/coachVoice';
import { useSpeech } from '@/hooks/useSpeech';
import { useSensorsStore } from '@/store/sensors';
import { useSessionStore } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { colors } from '@/theme/colors';

export default function SetSummaryScreen() {
  const router = useRouter();
  const set = useSessionStore((s) => s.currentSet);
  const sets = useSessionStore((s) => s.sets);
  const nextSet = useSessionStore((s) => s.nextSet);
  const endWorkout = useSessionStore((s) => s.endWorkout);
  const setLoad = useSessionStore((s) => s.setLoad);
  const units = useSettingsStore((s) => s.units);
  const beginDemoSet = useSensorsStore((s) => s.beginDemoSet);
  const { speakCue } = useSpeech();
  const spokenFor = useRef<string | null>(null);

  // Speak the between-set debrief exactly once per set.
  useEffect(() => {
    if (set && spokenFor.current !== set.id) {
      spokenFor.current = set.id;
      speakCue(debriefCue(set), { interrupt: true });
    }
  }, [set, speakCue]);

  if (!set) return <Redirect href="/" />;

  const exercise = getExercise(set.exerciseId);
  const cue = debriefCue(set);
  const deltaLabel = `${Math.abs(set.autoreg.steps) * loadStep(units)} ${units}`;
  const ringColor =
    set.techniqueScore >= 75 ? colors.accent : set.techniqueScore >= 55 ? colors.accent2 : colors.warn;

  const onNextSet = () => {
    nextSet();
    beginDemoSet();
    router.back();
  };

  const onEndWorkout = () => {
    const session = endWorkout();
    router.dismissAll();
    if (session) router.push(`/session/${session.id}`);
  };

  return (
    <Screen scroll>
      <View className="mb-3 mt-2 flex-row items-center justify-between">
        <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-muted">
          Set {sets.length} · {exercise.name} · {set.repCount} reps
        </Text>
        <TierBadge tier={set.tier} />
      </View>

      {/* The one unified technique score */}
      <View className="mb-2 items-center">
        <Ring value={set.techniqueScore} label="technique" color={ringColor} />
        {set.vsYourBest !== 0 ? (
          <Text className="mt-1 text-xs text-muted">
            {set.vsYourBest > 0 ? '+' : ''}
            {Math.round(set.vsYourBest)} vs your best
          </Text>
        ) : null}
      </View>

      {/* Auto-regulation — measured reps-in-reserve + next-session load advice */}
      <Card className="mb-4">
        <CardLabel>Auto-regulation</CardLabel>
        <View className="flex-row items-end justify-between">
          <View>
            <Text className="text-[13px] text-muted">Reps in reserve at the end</Text>
            <Text className="text-3xl font-extrabold" style={{ color: adviceColor(set.autoreg.advice) }}>
              {set.autoreg.endRIR}
              {set.autoreg.reachedFailure ? (
                <Text className="text-[13px] font-semibold text-muted"> · to failure</Text>
              ) : null}
            </Text>
          </View>
          <Text className="text-[12px] text-muted">{set.autoreg.velocityLossPct}% bar-speed loss</Text>
        </View>
        <Text
          className="mt-2 text-[14px] font-semibold leading-5"
          style={{ color: adviceColor(set.autoreg.advice) }}
        >
          {loadAdviceText(set.autoreg, deltaLabel)}
        </Text>
      </Card>

      {/* The ONE manual input: confirm the weight (smart-defaulted from last time) */}
      <Card className="mb-4">
        <CardLabel>Weight</CardLabel>
        <LoadStepper value={set.load ?? 0} units={units} onChange={setLoad} />
        <Text className="mt-2 text-center text-xs text-muted">
          Pulled from last time — tap to adjust.
        </Text>
      </Card>

      {/* The ONE correction, spoken + shown */}
      <View className="mb-4">
        <CuePill cue={cue} />
      </View>

      {/* Visual analysis — your rep vs corrected, in 3D */}
      <Card className="mb-4">
        <CardLabel>{exercise.name} · your rep vs fix</CardLabel>
        <TechniqueComparison set={set} exercise={exercise} />
      </Card>

      {/* Explicit left / right activation + symmetry */}
      <Card className="mb-4">
        <CardLabel>Left vs right</CardLabel>
        <ActivationBreakdown set={set} exercise={exercise} />
      </Card>

      {/* Mind-muscle — target-muscle recruitment */}
      <Card className="mb-4">
        <CardLabel>Mind-muscle</CardLabel>
        <MindMuscleMeter recruitment={set.mindMuscle.recruitment} muscle={set.mindMuscle.muscle} />
        <Text className="mt-2 text-[13px] text-muted">{mindMuscleText(set.mindMuscle)}</Text>
      </Card>

      {/* Why — dimension breakdown */}
      <Card className="mb-4">
        <CardLabel>Why</CardLabel>
        <DimensionBars dims={set.dims} />
      </Card>

      <Pressable onPress={() => router.push('/session/review')} className="mb-4 items-center py-1">
        <Text className="text-sm font-semibold text-accent2">See rep-by-rep →</Text>
      </Pressable>

      <Button title="Next set" onPress={onNextSet} big />
      <Button title="End workout" variant="secondary" onPress={onEndWorkout} className="mt-3" />
    </Screen>
  );
}
