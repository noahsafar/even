import React from 'react';
import { Text, View } from 'react-native';

import type { AutoregCall } from '@/core/types';
import { autoregCallColor, autoregCallText } from '@/lib/coachVoice';
import { colors } from '@/theme/colors';

/**
 * The live "spotter" — measured reps-in-reserve, the thing a camera or watch
 * can't know. Big number + the call ("~2 left, push" / "last good rep").
 */
export function AutoregGauge({ rir, call }: { rir: number | null; call: AutoregCall | null }) {
  const tint = autoregCallColor(call);
  const text = autoregCallText(call, rir);
  return (
    <View
      className="rounded-2xl border px-4 py-3"
      style={{ borderColor: rir == null ? colors.line : tint, backgroundColor: `${tint}12` }}
    >
      <View className="flex-row items-center justify-between">
        <View>
          <Text className="text-[10px] font-semibold uppercase tracking-[2px] text-muted">
            Reps in reserve
          </Text>
          <Text className="text-[13px] font-semibold" style={{ color: rir == null ? colors.muted : tint }}>
            {text ?? 'Measuring effort…'}
          </Text>
        </View>
        <Text className="text-4xl font-extrabold" style={{ color: rir == null ? colors.muted : tint }}>
          {rir == null ? '—' : rir}
        </Text>
      </View>
    </View>
  );
}
