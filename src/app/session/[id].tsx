import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LineChart } from 'react-native-gifted-charts';

import { Button } from '@/components/Button';
import { Card, CardLabel } from '@/components/Card';
import { Ring } from '@/components/Ring';
import { faultLabel } from '@/components/FaultList';
import { Screen } from '@/components/Screen';
import { getExercise } from '@/core/library/exercises';
import { mean } from '@/core/math';
import type { Session } from '@/core/types';
import { findSession, useHistoryStore } from '@/store/history';
import { useSettingsStore } from '@/store/settings';
import { colors } from '@/theme/colors';

function takeaway(session: Session): string {
  const sets = session.sets;
  if (sets.length === 0) return 'No sets recorded.';
  const first = sets[0];
  const last = sets[sets.length - 1];
  if (sets.length >= 2 && last.techniqueScore >= first.techniqueScore + 5) {
    return `You dialed it in as you went — technique climbed from ${Math.round(
      first.techniqueScore
    )} to ${Math.round(last.techniqueScore)}.`;
  }
  // Most common correction across the workout.
  const counts = new Map<string, number>();
  for (const s of sets) {
    if (s.topCorrection.id === 'clean') continue;
    counts.set(s.topCorrection.id, (counts.get(s.topCorrection.id) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] >= 2) {
    return `Recurring theme: ${faultLabel(top[0]).toLowerCase()} on ${top[1]} sets. That's the one to chase next session.`;
  }
  return 'Balanced session across the board — keep that groove.';
}

export default function WorkoutSummary() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessions = useHistoryStore((s) => s.sessions);
  const units = useSettingsStore((s) => s.units);
  const session = findSession(sessions, id ?? '');

  if (!session) {
    return (
      <Screen>
        <Text className="mt-10 text-center text-muted">Workout not found.</Text>
        <Button title="Home" onPress={() => router.dismissAll()} className="mt-6" />
      </Screen>
    );
  }

  const exercise = getExercise(session.exerciseId);
  const trend = session.sets.map((s, i) => ({
    value: Math.round(s.techniqueScore),
    label: `S${i + 1}`,
  }));
  const avg = mean(session.sets.map((s) => s.techniqueScore));
  const bestSet = Math.max(...session.sets.map((s) => s.techniqueScore));
  // Is this session's best set a personal record for the lift (across history)?
  const priorBest = Math.max(
    0,
    ...sessions
      .filter((x) => x.exerciseId === session.exerciseId && x.id !== session.id)
      .flatMap((x) => x.sets.map((s) => s.techniqueScore))
  );
  const isPR = bestSet > priorBest;
  // Weight PR: heaviest load this session vs the heaviest ever logged before on the lift.
  const sessionMaxLoad = Math.max(0, ...session.sets.map((s) => s.load ?? 0));
  const priorMaxLoad = Math.max(
    0,
    ...sessions
      .filter((x) => x.exerciseId === session.exerciseId && x.id !== session.id)
      .flatMap((x) => x.sets.map((s) => s.load ?? 0))
  );
  const isWeightPR = sessionMaxLoad > 0 && sessionMaxLoad > priorMaxLoad;
  const ringColor = avg >= 75 ? colors.accent : avg >= 55 ? colors.accent2 : colors.warn;

  return (
    <Screen scroll header>
      <View className="mb-1 mt-1">
        <Text className="text-2xl font-extrabold text-text">{exercise.name}</Text>
        <Text className="mt-1 text-[13px] text-muted">
          {new Date(session.startedAt).toLocaleString()} · {session.sets.length} sets
        </Text>
      </View>

      {/* hero recap */}
      <View className="mb-4 mt-2 items-center">
        <Ring value={avg} label="avg technique" color={ringColor} />
        <View className="mt-2 flex-row gap-2">
          {isPR ? (
            <View className="rounded-full border px-3 py-1" style={{ borderColor: colors.accent }}>
              <Text className="text-[12px] font-bold" style={{ color: colors.accent }}>
                ★ Technique best — {Math.round(bestSet)}
              </Text>
            </View>
          ) : null}
          {isWeightPR ? (
            <View className="rounded-full border px-3 py-1" style={{ borderColor: colors.accent2 }}>
              <Text className="text-[12px] font-bold" style={{ color: colors.accent2 }}>
                ★ Weight PR — {sessionMaxLoad} {units}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {session.sets.length >= 2 ? (
        <Card className="mb-4">
          <CardLabel>Technique across sets</CardLabel>
          <LineChart
            data={trend}
            color={colors.accent}
            thickness={2.5}
            dataPointsColor={colors.accent}
            yAxisTextStyle={{ color: colors.muted, fontSize: 10 }}
            xAxisLabelTextStyle={{ color: colors.muted, fontSize: 10 }}
            yAxisColor={colors.line}
            xAxisColor={colors.line}
            rulesColor={colors.line}
            maxValue={100}
            height={140}
            spacing={Math.max(40, 260 / Math.max(1, trend.length - 1))}
            initialSpacing={16}
            isAnimated
          />
        </Card>
      ) : null}

      <Card className="mb-4">
        <CardLabel>Sets</CardLabel>
        {session.sets.map((set, i) => (
          <Pressable
            key={set.id}
            onPress={() => router.push(`/session/review?sessionId=${session.id}&setIdx=${i}`)}
          >
            <View
              className={`flex-row items-center py-2.5 ${i > 0 ? 'border-t border-line' : ''}`}
            >
              <Text className="w-9 text-[13px] font-bold text-muted">S{i + 1}</Text>
              <View className="flex-1">
                <Text className="text-sm text-text">
                  {set.load != null ? `${set.load} ${units} · ` : ''}
                  {set.repCount} reps · technique {Math.round(set.techniqueScore)}
                </Text>
                <Text className="mt-0.5 text-xs text-muted" numberOfLines={1}>
                  {set.topCorrection.cueText}
                </Text>
              </View>
              <Text className="ml-2 text-muted">›</Text>
            </View>
          </Pressable>
        ))}
      </Card>

      <Card className="mb-6">
        <CardLabel>Takeaway</CardLabel>
        <Text className="text-[15px] font-semibold leading-6 text-text">{takeaway(session)}</Text>
      </Card>

      <Button title="Done" onPress={() => router.dismissAll()} big />
    </Screen>
  );
}
