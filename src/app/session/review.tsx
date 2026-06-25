import React from 'react';
import { Text, View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';

import { ActivationBreakdown } from '@/components/ActivationBreakdown';
import { Button } from '@/components/Button';
import { Card, CardLabel } from '@/components/Card';
import { DIMENSION_LABEL } from '@/components/DimensionBars';
import { FaultList, faultLabel } from '@/components/FaultList';
import { Screen } from '@/components/Screen';
import { TechniqueComparison } from '@/components/TechniqueComparison';
import { getExercise } from '@/core/library/exercises';
import type { RepAnalysis, SetAnalysis } from '@/core/types';
import { findSession, useHistoryStore } from '@/store/history';
import { useSessionStore } from '@/store/session';
import { colors } from '@/theme/colors';

function scoreColor(s: number): string {
  return s >= 75 ? colors.accent : s >= 55 ? colors.accent2 : colors.warn;
}

/** The two or three dimensions that most dragged a rep down (score < 70). */
function weakDims(rep: RepAnalysis): string {
  const weak = [...rep.dims]
    .filter((d) => d.score < 70)
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((d) => DIMENSION_LABEL[d.dimension]);
  return weak.length ? weak.join(', ') : 'all dimensions solid';
}

export default function RepReview() {
  const router = useRouter();
  const { sessionId, setIdx } = useLocalSearchParams<{ sessionId?: string; setIdx?: string }>();
  const sessions = useHistoryStore((s) => s.sessions);
  const currentSet = useSessionStore((s) => s.currentSet);

  let set: SetAnalysis | null = currentSet;
  if (sessionId) {
    const session = findSession(sessions, sessionId);
    const i = Number(setIdx ?? 0);
    set = session?.sets[i] ?? null;
  }
  if (!set) return <Redirect href="/" />;

  const exercise = getExercise(set.exerciseId);

  return (
    <Screen scroll>
      <View className="mb-3 mt-1">
        <Text className="text-2xl font-extrabold text-text">Rep-by-rep</Text>
        <Text className="mt-0.5 text-[13px] text-muted">
          {exercise.name} · technique {Math.round(set.techniqueScore)}
          {set.vsYourBest !== 0
            ? ` · ${set.vsYourBest > 0 ? '+' : ''}${Math.round(set.vsYourBest)} vs best`
            : ''}
        </Text>
      </View>

      {/* Visual analysis + explicit L/R */}
      <Card className="mb-4">
        <CardLabel>How it looked</CardLabel>
        <TechniqueComparison set={set} exercise={exercise} />
        <View className="mt-3 border-t border-line pt-3">
          <ActivationBreakdown set={set} exercise={exercise} />
        </View>
      </Card>

      {/* The cause→symptom links for the whole set */}
      <Card className="mb-4">
        <CardLabel>What happened</CardLabel>
        <FaultList faults={set.faults} />
      </Card>

      {/* Each rep */}
      <Card className="mb-4">
        <CardLabel>Reps</CardLabel>
        {set.reps.map((rep, i) => (
          <View
            key={rep.index}
            className={`flex-row items-center py-2.5 ${i > 0 ? 'border-t border-line' : ''}`}
          >
            <View
              className="mr-3 h-9 w-9 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${scoreColor(rep.techniqueScore)}22` }}
            >
              <Text className="text-sm font-extrabold" style={{ color: scoreColor(rep.techniqueScore) }}>
                {Math.round(rep.techniqueScore)}
              </Text>
            </View>
            <View className="flex-1">
              <Text className="text-[13px] text-text">Rep {i + 1}</Text>
              <Text className="mt-0.5 text-xs text-muted" numberOfLines={1}>
                {rep.faults.length
                  ? rep.faults.map((f) => faultLabel(f.id)).join(', ')
                  : weakDims(rep)}
              </Text>
            </View>
          </View>
        ))}
      </Card>

      <Button title="Back" variant="secondary" onPress={() => router.back()} />
    </Screen>
  );
}
