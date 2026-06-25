import React from 'react';
import { Text, View } from 'react-native';

import { RECRUIT_LOW, RECRUIT_STRONG } from '@/core/mindmuscle';
import type { MindMuscleRead } from '@/core/types';
import { recruitmentColor } from '@/lib/coachVoice';
import { colors } from '@/theme/colors';

function qualityOf(recruitment: number): MindMuscleRead['quality'] {
  return recruitment < RECRUIT_LOW ? 'low' : recruitment < RECRUIT_STRONG ? 'ok' : 'strong';
}

/**
 * Mind-muscle biofeedback bar: are you actually recruiting the target muscle?
 * Scaled so 100% = a strong rep's expected activation; the marker sits at the
 * "you're feeling it" line.
 */
export function MindMuscleMeter({
  recruitment,
  muscle,
  compact = false,
}: {
  recruitment: number | null;
  muscle: string;
  compact?: boolean;
}) {
  const r = recruitment ?? 0;
  const quality = qualityOf(r);
  const tint = recruitment == null ? colors.muted : recruitmentColor(quality);
  // Bar scale: 0..1.3 of expected maps across the track; clamp the fill.
  const pct = Math.max(0, Math.min(100, (r / 1.3) * 100));
  const targetPct = (1 / 1.3) * 100;

  return (
    <View>
      <View className="mb-1 flex-row items-center justify-between">
        <Text className="text-[13px] text-text">
          Recruiting your <Text className="font-bold capitalize" style={{ color: tint }}>{muscle}</Text>
        </Text>
        <Text className="text-[13px] font-bold" style={{ color: tint }}>
          {recruitment == null ? '—' : `${Math.round(r * 100)}%`}
        </Text>
      </View>
      <View className={`${compact ? 'h-2' : 'h-3'} overflow-hidden rounded-full bg-panel2`}>
        <View className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: tint }} />
      </View>
      {/* "feeling it" target marker */}
      <View className="mt-0.5 h-2" style={{ width: '100%' }}>
        <View
          className="h-2 w-[2px] rounded-full"
          style={{ marginLeft: `${targetPct}%`, backgroundColor: colors.muted }}
        />
      </View>
    </View>
  );
}
