import React, { useMemo } from 'react';
import { Text, View } from 'react-native';

import { Card, CardLabel } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { earlyWarnings } from '@/core/recovery/earlywarning';
import { muscleReadiness, type MuscleReadiness } from '@/core/recovery/recovery';
import { readinessColor, readinessVerb } from '@/lib/coachVoice';
import { useHistoryStore } from '@/store/history';
import { colors } from '@/theme/colors';

function lastTrained(m: MuscleReadiness): string {
  if (m.hoursSince == null) return 'not trained recently';
  if (m.hoursSince < 1) return 'just now';
  if (m.hoursSince < 24) return `${m.hoursSince}h ago`;
  return `${Math.round(m.hoursSince / 24)}d ago`;
}

export default function RecoveryScreen() {
  const sessions = useHistoryStore((s) => s.sessions);
  const now = Date.now();
  const readiness = useMemo(() => muscleReadiness(sessions, now), [sessions, now]);
  const warnings = useMemo(() => earlyWarnings(sessions, now), [sessions, now]);

  return (
    <Screen scroll header>
      <View className="mb-1 mt-1">
        <Text className="text-2xl font-extrabold text-text">Recovery</Text>
        <Text className="mt-1 text-[13px] text-muted">
          Per-muscle readiness from your training load — not a whole-body guess.
        </Text>
      </View>

      {warnings.length > 0 ? (
        <View className="mt-3">
          {warnings.map((w, i) => (
            <Card
              key={`${w.kind}-${i}`}
              className="mb-3"
              style={{ borderColor: w.severity === 'high' ? colors.warn : colors.accent2 }}
            >
              <CardLabel>{w.kind === 'compensation' ? 'Injury watch' : 'Safety watch'}</CardLabel>
              <Text className="text-[14px] leading-5 text-text">{w.message}</Text>
            </Card>
          ))}
        </View>
      ) : null}

      <Card className="mt-3">
        <CardLabel>Muscle readiness</CardLabel>
        {readiness.map((m, i) => (
          <View key={m.muscle} className={`py-2.5 ${i > 0 ? 'border-t border-line' : ''}`}>
            <View className="mb-1 flex-row items-baseline justify-between">
              <Text className="text-[15px] font-semibold text-text">{m.label}</Text>
              <Text className="text-[13px] font-bold" style={{ color: readinessColor(m.status) }}>
                {m.readiness}% · {readinessVerb(m.status)}
              </Text>
            </View>
            <View className="h-2 overflow-hidden rounded-full bg-panel2">
              <View
                className="h-full rounded-full"
                style={{ width: `${m.readiness}%`, backgroundColor: readinessColor(m.status) }}
              />
            </View>
            <Text className="mt-1 text-[11px] text-muted">Last trained {lastTrained(m)}</Text>
          </View>
        ))}
      </Card>

      {sessions.length === 0 ? (
        <Text className="mt-4 text-center text-[13px] text-muted">
          Log a few workouts and your per-muscle recovery fills in here.
        </Text>
      ) : null}
      <View className="h-10" />
    </Screen>
  );
}
