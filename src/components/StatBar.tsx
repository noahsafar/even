import React from 'react';
import { Text, View } from 'react-native';

/** Horizontal labeled stat bar (e.g. "Left pec — 47%"). */
export function StatBar({
  label,
  value, // 0..1 fill
  display,
  color,
}: {
  label: string;
  value: number;
  display: string;
  color: string;
}) {
  const pct = Math.min(1, Math.max(0, value)) * 100;
  return (
    <View className="mb-3">
      <View className="mb-1.5 flex-row items-baseline justify-between">
        <Text className="text-[13px] text-muted">{label}</Text>
        <Text className="text-base font-bold" style={{ color }}>
          {display}
        </Text>
      </View>
      <View className="h-2.5 overflow-hidden rounded-full bg-panel2">
        <View
          className="h-full rounded-full"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </View>
    </View>
  );
}
