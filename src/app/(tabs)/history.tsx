import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LineChart } from 'react-native-gifted-charts';

import { Card, CardLabel } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { faultLabel } from '@/components/FaultList';
import { Screen } from '@/components/Screen';
import { StatTile } from '@/components/StatTile';
import { EXERCISES, getExercise } from '@/core/library/exercises';
import { mean } from '@/core/math';
import { coachMemory } from '@/core/coach/memory';
import { primaryWeakPoint, weakPointProgress } from '@/core/corrective/weakpoint';
import { computeInsights, weightPRs } from '@/lib/insights';
import { recurringFaults, useHistoryStore } from '@/store/history';
import { useSettingsStore } from '@/store/settings';
import { colors } from '@/theme/colors';

export default function History() {
  const router = useRouter();
  const sessions = useHistoryStore((s) => s.sessions);
  const units = useSettingsStore((s) => s.units);
  const [filter, setFilter] = useState<string>('all');

  const now = Date.now();
  const insights = useMemo(() => computeInsights(sessions, now), [sessions, now]);
  const notes = useMemo(() => coachMemory(sessions, now).slice(0, 3), [sessions, now]);
  const weak = useMemo(() => {
    const id = primaryWeakPoint(sessions);
    return id ? weakPointProgress(sessions, id) : null;
  }, [sessions]);
  const prs = useMemo(
    () => weightPRs(sessions).filter((p) => filter === 'all' || p.exerciseId === filter),
    [sessions, filter]
  );
  const filtered = useMemo(
    () =>
      [...sessions]
        .filter((s) => filter === 'all' || s.exerciseId === filter)
        .sort((a, b) => a.startedAt - b.startedAt),
    [sessions, filter]
  );

  const trend = filtered
    .filter((s) => s.sets.length > 0)
    .map((s) => ({
      value: Math.round(mean(s.sets.map((x) => x.techniqueScore))),
      label: new Date(s.startedAt).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }),
    }));

  const recurring = useMemo(
    () => recurringFaults(sessions, filter === 'all' ? undefined : filter).slice(0, 4),
    [sessions, filter]
  );

  if (sessions.length === 0) {
    return (
      <Screen scroll header>
        <Card className="mt-6">
          <Text className="py-8 text-center text-[15px] leading-6 text-muted">
            No workouts yet.{'\n'}Finish a session and your progress shows up here.
          </Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen scroll header>
      <Card className="mb-4 mt-1">
        <CardLabel>Progress</CardLabel>
        <Text className="text-[16px] font-semibold leading-6 text-text">{insights.headline}</Text>
        {insights.evenness ? (
          <Text className="mt-2 text-[13px] text-muted">
            Average side imbalance right now: {insights.evenness.recentLeadPct.toFixed(0)}%
            {insights.evenness.improving ? ' — and shrinking. Your weak side is catching up.' : '.'}
          </Text>
        ) : null}
      </Card>

      {notes.length > 0 ? (
        <Card className="mb-4">
          <CardLabel>From your coach</CardLabel>
          {notes.map((n, i) => (
            <View key={n.kind} className={`flex-row py-1.5 ${i > 0 ? 'border-t border-line' : ''}`}>
              <Text className="mr-2 text-accent2">•</Text>
              <Text className="flex-1 text-[14px] leading-5 text-text">{n.message}</Text>
            </View>
          ))}
        </Card>
      ) : null}

      <View className="mb-4 flex-row gap-3">
        <StatTile value={`${insights.streak}`} label="day streak" tint={insights.streak > 0 ? colors.accent : colors.text} />
        <StatTile value={`${insights.totalSets}`} label="total sets" />
        <StatTile value={insights.best != null ? `${Math.round(insights.best)}` : '—'} label="best" tint={colors.accent2} />
      </View>

      <View className="mb-4 flex-row">
        <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
        {EXERCISES.map((ex) => (
          <Chip key={ex.id} label={ex.name} selected={filter === ex.id} onPress={() => setFilter(ex.id)} />
        ))}
      </View>

      {trend.length >= 2 ? (
        <Card className="mb-4">
          <CardLabel>Technique over time</CardLabel>
          <LineChart
            data={trend}
            color={colors.accent}
            thickness={2.5}
            dataPointsColor={colors.accent}
            yAxisTextStyle={{ color: colors.muted, fontSize: 10 }}
            xAxisLabelTextStyle={{ color: colors.muted, fontSize: 9 }}
            yAxisColor={colors.line}
            xAxisColor={colors.line}
            rulesColor={colors.line}
            maxValue={100}
            height={150}
            spacing={Math.max(44, 264 / Math.max(1, trend.length - 1))}
            initialSpacing={16}
            isAnimated
          />
        </Card>
      ) : null}

      {weak ? (
        <Pressable onPress={() => router.push('/fix')}>
          <Card className="mb-4">
            <View className="flex-row items-center justify-between">
              <CardLabel>Weak-point fix</CardLabel>
              <Text className="text-xs font-semibold text-accent2">See plan ›</Text>
            </View>
            <View className="flex-row items-end justify-between">
              <Text className="flex-1 pr-2 text-[15px] font-semibold text-text">
                {faultLabel(weak.faultId)}
              </Text>
              <Text className="text-[13px] text-muted">
                {Math.round(weak.baseline)}
                {weak.metricKind === 'imbalance' ? '%' : '%'} →{' '}
                <Text className="font-extrabold" style={{ color: weak.closing ? colors.accent : colors.warn }}>
                  {Math.round(weak.current)}
                  {weak.metricKind === 'imbalance' ? '%' : '%'}
                </Text>
              </Text>
            </View>
            <Text className="mt-1 text-[12px]" style={{ color: weak.closing ? colors.accent : colors.muted }}>
              {weak.closing
                ? `Closed ${weak.closedPct}% of the gap over ${weak.weeks} week${weak.weeks > 1 ? 's' : ''}.`
                : `Keep the corrective work in — target ${weak.target}%.`}
            </Text>
          </Card>
        </Pressable>
      ) : null}

      {prs.length > 0 ? (
        <Card className="mb-4">
          <CardLabel>Personal records</CardLabel>
          {prs.map((pr, i) => (
            <View
              key={pr.exerciseId}
              className={`flex-row items-center py-2 ${i > 0 ? 'border-t border-line' : ''}`}
            >
              <View className="flex-1">
                <Text className="text-[15px] font-bold text-text">{getExercise(pr.exerciseId).name}</Text>
                <Text className="mt-0.5 text-[12px] text-muted">
                  est. 1RM {pr.est1RM} {units}
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-lg font-extrabold" style={{ color: colors.accent2 }}>
                  {pr.heaviestLoad} {units}
                </Text>
                <Text className="text-[11px] text-muted">× {pr.heaviestReps} reps</Text>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      {recurring.length > 0 ? (
        <Card className="mb-4">
          <CardLabel>Your recurring issues</CardLabel>
          {recurring.map((r) => (
            <View key={r.id} className="flex-row items-center justify-between py-1.5">
              <Text className="text-[15px] text-text">{faultLabel(r.id)}</Text>
              <Text className="text-[13px] text-muted">{r.count}×</Text>
            </View>
          ))}
        </Card>
      ) : null}

      {[...filtered].reverse().map((session) => {
        const ex = getExercise(session.exerciseId);
        const tech = Math.round(mean(session.sets.map((s) => s.techniqueScore)));
        return (
          <Pressable key={session.id} onPress={() => router.push(`/session/${session.id}`)}>
            <Card className="mb-3 flex-row items-center">
              <View className="flex-1">
                <Text className="text-base font-bold text-text">{ex.name}</Text>
                <Text className="mt-0.5 text-[13px] text-muted">
                  {new Date(session.startedAt).toLocaleDateString()} · {session.sets.length} sets
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-lg font-extrabold" style={{ color: colors.accent }}>
                  {tech}
                </Text>
                <Text className="text-[11px] text-muted">technique</Text>
              </View>
            </Card>
          </Pressable>
        );
      })}
      <View className="h-20" />
    </Screen>
  );
}
