import React from 'react';
import { Pressable, Text, View } from 'react-native';

import { colors } from '@/theme/colors';

/** Selectable chip (exercise picker, history filters). */
export function Chip({
  label,
  selected = false,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`mr-2 rounded-full border px-4 py-2 ${
        selected ? 'border-accent bg-accent/15' : 'border-line bg-panel'
      } active:opacity-70`}
    >
      <Text
        className={`text-[13px] font-semibold ${selected ? 'text-accent' : 'text-muted'}`}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** "DEMO MODE" style badge. */
export function Badge({ label, tint = colors.accent2 }: { label: string; tint?: string }) {
  return (
    <View
      className="self-start rounded-md border px-2 py-0.5"
      style={{ borderColor: tint, backgroundColor: `${tint}14` }}
    >
      <Text className="text-[10px] font-bold uppercase tracking-[1.5px]" style={{ color: tint }}>
        {label}
      </Text>
    </View>
  );
}
