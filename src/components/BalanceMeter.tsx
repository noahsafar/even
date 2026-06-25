import React from 'react';
import { Text, View } from 'react-native';

import { colors } from '@/theme/colors';

/**
 * Live L/R symmetry meter. `balance` is −1 (all left) … +1 (all right); real
 * imbalances are small, so a display gain stretches them to be readable.
 */
const DISPLAY_GAIN = 6;

export function BalanceMeter({ balance }: { balance: number }) {
  const v = Math.max(-1, Math.min(1, balance * DISPLAY_GAIN));
  const pct = Math.abs(v) * 50; // each half of the bar is 50%

  return (
    <View>
      <View className="mb-1.5 flex-row justify-between">
        <Text className="text-xs font-bold" style={{ color: colors.left }}>
          L
        </Text>
        <Text className="text-xs text-muted">even</Text>
        <Text className="text-xs font-bold" style={{ color: colors.right }}>
          R
        </Text>
      </View>
      <View className="h-3.5 flex-row overflow-hidden rounded-full bg-panel2">
        <View className="h-full w-1/2 items-end justify-center">
          {v < 0 ? (
            <View
              className="h-full rounded-l-full"
              style={{ width: `${pct}%`, backgroundColor: colors.left }}
            />
          ) : null}
        </View>
        <View className="h-full w-1/2 justify-center">
          {v > 0 ? (
            <View
              className="h-full rounded-r-full"
              style={{ width: `${pct}%`, backgroundColor: colors.right }}
            />
          ) : null}
        </View>
      </View>
      {/* center notch */}
      <View
        className="absolute left-1/2 top-[26px] h-3.5 w-[2px] -translate-x-[1px]"
        style={{ backgroundColor: colors.line }}
      />
    </View>
  );
}
