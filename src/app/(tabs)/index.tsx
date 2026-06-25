import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';

import { Badge, Chip } from '@/components/Chip';
import { Button } from '@/components/Button';
import { Card, CardLabel } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { Sparkline } from '@/components/Sparkline';
import { StatTile } from '@/components/StatTile';
import { EXERCISES, getExercise } from '@/core/library/exercises';
import { dayAt } from '@/core/library/programs';
import { topCoachLine } from '@/core/coach/memory';
import { primaryWeakPoint, weakPointProgress } from '@/core/corrective/weakpoint';
import { earlyWarnings } from '@/core/recovery/earlywarning';
import { leastReadyForExercise } from '@/core/recovery/recovery';
import { computeInsights, sessionTechnique, setsTodayFor } from '@/lib/insights';
import { readinessColor } from '@/lib/coachVoice';
import { useHistoryStore } from '@/store/history';
import { useProgramStore } from '@/store/program';
import { useSensorsStore } from '@/store/sensors';
import { useSensorSource } from '@/hooks/useSensorSource';
import { useSessionStore } from '@/store/session';
import { useSettingsStore } from '@/store/settings';
import { colors } from '@/theme/colors';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Home() {
  const router = useRouter();
  const hydrated = useSettingsStore((s) => s.hydrated);
  const onboarded = useSettingsStore((s) => s.onboarded);
  const name = useSettingsStore((s) => s.name);
  const sessions = useHistoryStore((s) => s.sessions);
  const { pods, connected } = useSensorSource();
  const startSession = useSessionStore((s) => s.start);
  const program = useProgramStore((s) => s.program);
  const cursor = useProgramStore((s) => s.cursor);
  const advance = useProgramStore((s) => s.advance);
  const rewind = useProgramStore((s) => s.rewind);
  const [choice, setChoice] = useState<string>('auto');
  const [showFreestyle, setShowFreestyle] = useState(false);

  const now = Date.now();
  const day = dayAt(program, cursor);
  const dayIndex = program.days.length
    ? ((cursor % program.days.length) + program.days.length) % program.days.length
    : 0;
  const insights = useMemo(() => computeInsights(sessions, Date.now()), [sessions]);
  const coachLine = useMemo(() => topCoachLine(sessions, now), [sessions, now]);
  const warning = useMemo(() => earlyWarnings(sessions, now)[0] ?? null, [sessions, now]);
  const weak = useMemo(() => {
    const id = primaryWeakPoint(sessions);
    return id ? weakPointProgress(sessions, id) : null;
  }, [sessions]);
  const spark = useMemo(
    () =>
      [...sessions]
        .sort((a, b) => a.startedAt - b.startedAt)
        .slice(-10)
        .map(sessionTechnique),
    [sessions]
  );

  if (!hydrated) return <Screen />;
  if (!onboarded) return <Redirect href="/onboarding" />;

  const startLift = (id: string) => {
    if (!connected) {
      router.push('/connect');
      return;
    }
    if (id !== 'auto') useSensorsStore.getState().sim?.setExercise(id);
    startSession(id);
    router.push('/session/live');
  };

  // Start the day at its first un-finished lift (you can switch lifts in-set).
  const onStartDay = () => {
    const next = day?.items.find((it) => setsTodayFor(sessions, it.exerciseId, now) < it.targetSets);
    startLift(next?.exerciseId ?? day?.items[0]?.exerciseId ?? 'auto');
  };

  const trendUp = (insights.trend?.delta ?? 0) >= 0;

  return (
    <Screen scroll>
      {/* Greeting */}
      <View className="mb-4 mt-2 flex-row items-center justify-between">
        <View>
          <Text className="text-[15px] text-muted">{greeting()}</Text>
          <Text className="text-3xl font-extrabold tracking-tight text-text">
            {name ? name : 'Lifter'}
          </Text>
        </View>
        <Badge label="Demo" />
      </View>

      {/* Hero — progress headline + technique trend */}
      <LinearGradient
        colors={['#15321f', '#12161d']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 18, borderWidth: 1, borderColor: colors.line }}
      >
        <View className="p-5">
          <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-muted">
            Your technique
          </Text>
          <View className="mt-1 flex-row items-end justify-between">
            <View>
              <Text className="text-5xl font-extrabold text-text">
                {insights.trend ? Math.round(insights.trend.recent) : insights.lastSession ? Math.round(sessionTechnique(insights.lastSession)) : '—'}
              </Text>
              {insights.trend ? (
                <Text className="mt-0.5 text-[13px] font-semibold" style={{ color: trendUp ? colors.accent : colors.warn }}>
                  {trendUp ? '▲' : '▼'} {Math.abs(insights.trend.delta).toFixed(0)} vs prior
                </Text>
              ) : (
                <Text className="mt-0.5 text-[13px] text-muted">last set quality</Text>
              )}
            </View>
            {spark.length >= 2 ? <Sparkline values={spark} width={130} height={48} /> : null}
          </View>
          <Text className="mt-3 text-[14px] leading-5 text-text">{coachLine ?? insights.headline}</Text>
        </View>
      </LinearGradient>

      {/* Injury early-warning */}
      {warning ? (
        <Pressable onPress={() => router.push('/recovery')}>
          <Card className="mt-4" style={{ borderColor: warning.severity === 'high' ? colors.warn : colors.accent2 }}>
            <View className="flex-row items-center justify-between">
              <CardLabel>{warning.kind === 'compensation' ? 'Injury watch' : 'Safety watch'}</CardLabel>
              <Text className="text-xs font-semibold text-accent2">Recovery ›</Text>
            </View>
            <Text className="text-[14px] leading-5 text-text">{warning.message}</Text>
          </Card>
        </Pressable>
      ) : null}

      {/* Focus area */}
      {insights.focus ? (
        <Card className="mt-4">
          <CardLabel>This week’s focus</CardLabel>
          <View className="flex-row items-center">
            <View className="mr-3 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.accent2 }} />
            <Text className="flex-1 text-[16px] font-bold text-text">{insights.focus.focus}</Text>
          </View>
          <Text className="mt-1 text-xs text-muted">
            {insights.focus.label} showed up on {insights.focus.count} of your sets.
          </Text>
        </Card>
      ) : null}

      {/* Stats */}
      <View className="mt-4 flex-row gap-3">
        <StatTile value={`${insights.streak}`} label="day streak" tint={insights.streak > 0 ? colors.accent : colors.text} />
        <StatTile value={`${insights.totalSessions}`} label="workouts" />
        <StatTile value={insights.best != null ? `${Math.round(insights.best)}` : '—'} label="best" tint={colors.accent2} />
      </View>

      {/* Recovery + Fix quick access */}
      <View className="mt-3 flex-row gap-3">
        <Pressable className="flex-1" onPress={() => router.push('/recovery')}>
          <Card>
            <CardLabel>Recovery</CardLabel>
            <Text className="text-[14px] font-bold text-text">Per-muscle readiness</Text>
            <Text className="mt-0.5 text-xs text-muted">What’s ready to train today ›</Text>
          </Card>
        </Pressable>
        <Pressable className="flex-1" onPress={() => router.push('/fix')}>
          <Card>
            <CardLabel>Fix</CardLabel>
            <Text className="text-[14px] font-bold text-text">
              {weak ? `${weak.closing ? 'Closing' : 'Tracking'} your weak point` : 'Your weak point'}
            </Text>
            <Text className="mt-0.5 text-xs text-muted">
              {weak && weak.closing ? `Closed ${weak.closedPct}% ›` : 'Targeted accessory work ›'}
            </Text>
          </Card>
        </Pressable>
      </View>

      {/* Pods */}
      <Pressable onPress={() => router.push('/connect')}>
        <Card className="mt-4 flex-row items-center justify-between">
          <View className="flex-row items-center">
            {(['L', 'R'] as const).map((side) => {
              const pod = pods.find((p) => p.side === side);
              const tint = side === 'L' ? colors.left : colors.right;
              const ok = pod?.connected ?? false;
              return (
                <View key={side} className="mr-4 flex-row items-center">
                  <View className="mr-1.5 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ok ? tint : colors.line }} />
                  <Text className="text-[13px] text-text">
                    {side}
                    <Text className="text-muted">{ok ? ` ${pod?.battery}%` : ' off'}</Text>
                  </Text>
                </View>
              );
            })}
          </View>
          <Text className="text-[13px] font-semibold" style={{ color: connected ? colors.muted : colors.accent }}>
            {connected ? 'Paired ›' : 'Pair pods ›'}
          </Text>
        </Card>
      </Pressable>

      {/* Today's workout (the program) */}
      <View className="mb-3 mt-4 flex-row items-center justify-between">
        <CardLabel>Today’s workout</CardLabel>
        <Pressable onPress={() => router.push('/program')} hitSlop={8}>
          <Text className="text-xs font-semibold text-accent2">Edit plan ›</Text>
        </Pressable>
      </View>
      <Card>
        <View className="mb-1 flex-row items-center justify-between">
          <Pressable onPress={rewind} hitSlop={10} className="px-2 py-1">
            <Text className="text-xl text-muted">‹</Text>
          </Pressable>
          <View className="flex-1 items-center">
            <Text className="text-[17px] font-extrabold text-text">{day ? day.name : 'Rest day'}</Text>
            {program.days.length > 0 ? (
              <Text className="text-[11px] text-muted">
                Day {dayIndex + 1} of {program.days.length}
              </Text>
            ) : null}
          </View>
          <Pressable onPress={advance} hitSlop={10} className="px-2 py-1">
            <Text className="text-xl text-muted">›</Text>
          </Pressable>
        </View>

        {day && day.items.length > 0 ? (
          day.items.map((it, i) => {
            const ex = getExercise(it.exerciseId);
            const done = setsTodayFor(sessions, it.exerciseId, now);
            const complete = done >= it.targetSets;
            const ready = sessions.length > 0 ? leastReadyForExercise(sessions, it.exerciseId, now) : null;
            const notRecovered = ready && ready.status !== 'ready';
            return (
              <Pressable key={`${it.exerciseId}-${i}`} onPress={() => startLift(it.exerciseId)}>
                <View className={`flex-row items-center py-2.5 ${i > 0 ? 'border-t border-line' : ''}`}>
                  <View
                    className="mr-3 h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: complete ? colors.accent : colors.line }}
                  />
                  <View className="flex-1">
                    <Text className="text-[15px] font-semibold text-text">{ex.name}</Text>
                    {notRecovered ? (
                      <Text className="mt-0.5 text-[11px]" style={{ color: readinessColor(ready!.status) }}>
                        {ready!.label} {ready!.readiness}% — {ready!.status === 'fatigued' ? 'maybe skip today' : 'not fully recovered'}
                      </Text>
                    ) : null}
                  </View>
                  <Text className="mr-2 text-xs text-muted">
                    {done}/{it.targetSets} sets
                  </Text>
                  <Text className="text-muted">›</Text>
                </View>
              </Pressable>
            );
          })
        ) : (
          <Text className="py-2 text-sm text-muted">
            Nothing planned for this day — tap “Edit plan” to add lifts.
          </Text>
        )}
      </Card>

      <Button
        title={connected ? (day ? `Start ${day.name}` : 'Start workout') : 'Pair pods to start'}
        onPress={onStartDay}
        big
        className="mt-4"
      />

      {/* Freestyle escape hatch */}
      <Pressable onPress={() => setShowFreestyle((v) => !v)} className="mt-3 items-center py-1">
        <Text className="text-xs font-semibold text-muted">
          Or train freestyle {showFreestyle ? '▴' : '▾'}
        </Text>
      </Pressable>
      {showFreestyle ? (
        <View className="mt-1">
          <View className="flex-row flex-wrap gap-y-2">
            <Chip label="Auto-detect" selected={choice === 'auto'} onPress={() => setChoice('auto')} />
            {EXERCISES.map((ex) => (
              <Chip key={ex.id} label={ex.name} selected={choice === ex.id} onPress={() => setChoice(ex.id)} />
            ))}
          </View>
          <Button title="Start freestyle" variant="secondary" onPress={() => startLift(choice)} className="mt-2" />
        </View>
      ) : null}

      <Pressable onPress={() => router.push('/dev')} className="mt-3 items-center py-1">
        <Text className="text-xs font-semibold text-muted">Demo control room ›</Text>
      </Pressable>
      <View className="h-20" />
    </Screen>
  );
}
