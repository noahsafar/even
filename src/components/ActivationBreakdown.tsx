import React from 'react';
import { Text, View } from 'react-native';

import type { Exercise, SetAnalysis } from '@/core/types';
import { colors } from '@/theme/colors';
import { StatBar } from './StatBar';

/**
 * The explicit left/right detail: each side's activation share, the symmetry
 * number, and which side led. This is the muscle insight surfaced directly
 * (balance is one dimension of technique, but the L/R split is shown in full).
 */
export function ActivationBreakdown({ set, exercise }: { set: SetAnalysis; exercise: Exercise }) {
  const { activationL, activationR, leadingSide, leadDeltaPct } = set.visual;
  const total = activationL + activationR;
  const shareL = total > 0 ? Math.round((100 * activationL) / total) : 50;
  const shareR = 100 - shareL;
  const symmetry = set.dims.find((d) => d.dimension === 'balance')?.score ?? 100;

  return (
    <View>
      <StatBar
        label={`Left ${exercise.muscleShort}`}
        value={activationL}
        display={`${shareL}%`}
        color={colors.left}
      />
      <StatBar
        label={`Right ${exercise.muscleShort}`}
        value={activationR}
        display={`${shareR}%`}
        color={colors.right}
      />
      <View className="mt-1 flex-row items-baseline justify-between">
        <Text className="text-[13px] text-muted">Symmetry</Text>
        <Text className="text-2xl font-extrabold" style={{ color: colors.accent2 }}>
          {Math.round(symmetry)}%
        </Text>
      </View>
      <Text className="mt-1 text-xs text-muted">
        {leadingSide === 'even'
          ? 'Even effort, both sides.'
          : `${leadingSide === 'L' ? 'Left' : 'Right'} side led by ${Math.round(leadDeltaPct)}%.`}
      </Text>
    </View>
  );
}
