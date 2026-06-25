import React from 'react';
import { Text, View } from 'react-native';

import type { Cue } from '@/core/types';
import { colors } from '@/theme/colors';

const SEVERITY_COLOR: Record<Cue['severity'], string> = {
  good: colors.accent,
  info: colors.accent2,
  warn: colors.warn,
};

/** The single coaching cue, shown in a highlighted pill (and spoken aloud). */
export function CuePill({ cue }: { cue: Cue }) {
  const tint = SEVERITY_COLOR[cue.severity];
  return (
    <View
      className="flex-row items-center rounded-2xl border px-4 py-3.5"
      style={{ borderColor: tint, backgroundColor: `${tint}1a` }}
    >
      <View className="mr-3 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: tint }} />
      <Text className="flex-1 text-[15px] font-semibold leading-5 text-text">
        {cue.text}
      </Text>
    </View>
  );
}
