import React from 'react';
import { Text, View } from 'react-native';

import type { Tier } from '@/core/types';
import { colors } from '@/theme/colors';

/** "Pods" vs "Pods + Camera" tier indicator. */
export function TierBadge({ tier }: { tier: Tier }) {
  const camera = tier === 'pods_camera';
  const tint = camera ? colors.accent : colors.muted;
  return (
    <View
      className="flex-row items-center self-start rounded-md border px-2 py-0.5"
      style={{ borderColor: tint, backgroundColor: `${tint}14` }}
    >
      <View className="mr-1.5 h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tint }} />
      <Text className="text-[10px] font-bold uppercase tracking-[1px]" style={{ color: tint }}>
        {camera ? 'Pods + Camera' : 'Pods'}
      </Text>
    </View>
  );
}
