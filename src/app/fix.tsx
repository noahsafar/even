import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';

import { Card, CardLabel } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { correctiveFor } from '@/core/corrective/protocols';
import { primaryWeakPoint, weakPointProgress } from '@/core/corrective/weakpoint';
import { FAULT_FOCUS, faultLabel } from '@/lib/faultLabels';
import { useHistoryStore } from '@/store/history';
import { colors } from '@/theme/colors';

export default function FixScreen() {
  const sessions = useHistoryStore((s) => s.sessions);
  const weakId = useMemo(() => primaryWeakPoint(sessions), [sessions]);
  const protocol = useMemo(() => (weakId ? correctiveFor(weakId) : null), [weakId]);
  const progress = useMemo(() => (weakId ? weakPointProgress(sessions, weakId) : null), [weakId, sessions]);

  if (!weakId) {
    return (
      <Screen scroll header>
        <Text className="mt-2 text-2xl font-extrabold text-text">Fix</Text>
        <Card className="mt-4">
          <Text className="py-6 text-center text-[15px] leading-6 text-muted">
            No clear weak point yet.{'\n'}Log a few more sessions and EVEN will pick the one thing to chase —
            then prove it’s closing.
          </Text>
        </Card>
      </Screen>
    );
  }

  const unit = progress?.metricKind === 'imbalance' ? '%' : '% of sets';
  const chart = (progress?.series ?? []).map((p) => ({
    value: Math.round(p.value),
    label: new Date(p.at).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' }),
  }));

  return (
    <Screen scroll header>
      <View className="mb-1 mt-1">
        <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-muted">Your weak point</Text>
        <Text className="text-2xl font-extrabold text-text">{faultLabel(weakId)}</Text>
      </View>

      {/* The proof it's closing */}
      {progress ? (
        <Card className="mt-3">
          <CardLabel>The proof</CardLabel>
          <View className="mb-2 flex-row items-end justify-between">
            <View>
              <Text className="text-[12px] text-muted">Started at</Text>
              <Text className="text-2xl font-extrabold text-muted">
                {Math.round(progress.baseline)}
                {unit}
              </Text>
            </View>
            <Text className="pb-1 text-lg text-muted">→</Text>
            <View className="items-end">
              <Text className="text-[12px] text-muted">Now</Text>
              <Text
                className="text-3xl font-extrabold"
                style={{ color: progress.closing ? colors.accent : colors.warn }}
              >
                {Math.round(progress.current)}
                {unit}
              </Text>
            </View>
          </View>
          <Text className="mb-3 text-[13px] font-semibold" style={{ color: progress.closing ? colors.accent : colors.muted }}>
            {progress.closing
              ? `Closed ${progress.closedPct}% of the gap over ${progress.weeks} week${progress.weeks > 1 ? 's' : ''}. Target: ${progress.target}${unit}.`
              : `Holding steady — keep the corrective work in. Target: ${progress.target}${unit}.`}
          </Text>
          {chart.length >= 2 ? (
            <LineChart
              data={chart}
              color={progress.closing ? colors.accent : colors.accent2}
              thickness={2.5}
              dataPointsColor={colors.accent}
              yAxisTextStyle={{ color: colors.muted, fontSize: 10 }}
              xAxisLabelTextStyle={{ color: colors.muted, fontSize: 9 }}
              yAxisColor={colors.line}
              xAxisColor={colors.line}
              rulesColor={colors.line}
              height={130}
              spacing={Math.max(40, 260 / Math.max(1, chart.length - 1))}
              initialSpacing={16}
              isAnimated
            />
          ) : null}
        </Card>
      ) : null}

      {/* The prescription */}
      {protocol ? (
        <Card className="mt-4">
          <CardLabel>{protocol.title}</CardLabel>
          <Text className="mb-3 text-[14px] leading-5 text-text">{protocol.rationale}</Text>
          {protocol.accessories.map((a, i) => (
            <View key={i} className={`py-2.5 ${i > 0 ? 'border-t border-line' : ''}`}>
              <View className="flex-row items-baseline justify-between">
                <Text className="flex-1 pr-2 text-[15px] font-semibold text-text">{a.name}</Text>
                <Text className="text-[13px] font-bold text-accent2">
                  {a.sets} × {a.reps}
                </Text>
              </View>
              {a.note ? <Text className="mt-0.5 text-[12px] text-muted">{a.note}</Text> : null}
            </View>
          ))}
        </Card>
      ) : (
        <Card className="mt-4">
          <CardLabel>What to work on</CardLabel>
          <Text className="text-[15px] font-semibold text-text">
            {FAULT_FOCUS[weakId] ?? faultLabel(weakId)}
          </Text>
          <Text className="mt-1 text-[13px] text-muted">
            Keep this front of mind next session — EVEN will track whether it’s improving.
          </Text>
        </Card>
      )}
      <View className="h-10" />
    </Screen>
  );
}
