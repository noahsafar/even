import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { loadStep, snapLoad, type Units } from '@/core/library/exercises';
import { colors } from '@/theme/colors';

/**
 * The ONE manual input in EVEN: confirm the working load. Smart-defaulted by the
 * caller (last time's load, else the lift's starting load); a tap nudges it by a
 * plate-realistic increment. `compact` is the inline header pill on the live
 * screen; the default size is the between-set "confirm the weight" control.
 */
export function LoadStepper({
  value,
  units,
  onChange,
  compact = false,
}: {
  value: number;
  units: Units;
  onChange: (v: number) => void;
  compact?: boolean;
}) {
  const step = loadStep(units);
  const nudge = (dir: number) => onChange(snapLoad(value + dir * step, units));

  if (compact) {
    return (
      <View className="flex-row items-center rounded-full border border-line bg-panel2 px-1 py-1">
        <Btn label="–" onPress={() => nudge(-1)} small />
        <Text className="min-w-[58px] text-center text-[14px] font-bold text-text">
          {value} {units}
        </Text>
        <Btn label="+" onPress={() => nudge(1)} small />
      </View>
    );
  }

  return (
    <View className="flex-row items-center justify-center">
      <Btn label="–" onPress={() => nudge(-1)} />
      <View className="mx-5 items-center" style={{ minWidth: 110 }}>
        <Text className="text-[40px] font-extrabold leading-[44px] text-text">{value}</Text>
        <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-muted">{units}</Text>
      </View>
      <Btn label="+" onPress={() => nudge(1)} />
    </View>
  );
}

function Btn({ label, onPress, small = false }: { label: string; onPress: () => void; small?: boolean }) {
  const dim = small ? 30 : 48;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      className="items-center justify-center rounded-full border border-line bg-panel2 active:opacity-70"
      style={{ width: dim, height: dim }}
    >
      <Text
        className="font-extrabold text-text"
        style={{ fontSize: small ? 18 : 26, lineHeight: small ? 20 : 28, color: colors.text }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
