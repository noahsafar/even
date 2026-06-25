import React from 'react';
import { Text, View } from 'react-native';

import { colors } from '@/theme/colors';

/** Compact metric tile for the dashboard (streak, best, sessions). */
export function StatTile({
  value,
  label,
  tint = colors.text,
}: {
  value: string;
  label: string;
  tint?: string;
}) {
  return (
    <View className="flex-1 rounded-2xl border border-line bg-panel px-3 py-3">
      <Text className="text-2xl font-extrabold" style={{ color: tint }}>
        {value}
      </Text>
      <Text className="mt-0.5 text-[11px] uppercase tracking-wider text-muted">{label}</Text>
    </View>
  );
}
