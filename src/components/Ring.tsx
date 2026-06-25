import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors } from '@/theme/colors';
import { useRamp } from './useAnimations';

/** SVG progress ring — the unified technique number. Animates fill + count-up. */
export function Ring({
  value,
  max = 100,
  size = 150,
  strokeWidth = 12,
  color = colors.accent,
  label,
  animate = true,
}: {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  animate?: boolean;
}) {
  const ramp = useRamp(700, animate ? value : -1);
  const shown = animate ? value * ramp : value;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, Math.max(0, shown / max));

  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.line}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c}`}
          strokeDashoffset={c * (1 - frac)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text className="text-5xl font-extrabold text-text">{Math.round(shown)}</Text>
      {label ? (
        <Text className="mt-1 text-[10px] font-semibold uppercase tracking-[2px] text-muted">
          {label}
        </Text>
      ) : null}
    </View>
  );
}
