import React from 'react';
import { Pressable, Text } from 'react-native';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

const CONTAINER: Record<Variant, string> = {
  primary: 'bg-accent',
  secondary: 'bg-panel2 border border-line',
  danger: 'bg-panel2 border border-warn/60',
  ghost: '',
};

const LABEL: Record<Variant, string> = {
  primary: 'text-bg',
  secondary: 'text-text',
  danger: 'text-warn',
  ghost: 'text-muted',
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  big = false,
  className,
}: {
  title: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  big?: boolean;
  className?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      className={`items-center justify-center rounded-2xl ${big ? 'py-5' : 'py-3.5'} px-5 ${
        CONTAINER[variant]
      } ${disabled ? 'opacity-40' : 'active:opacity-80'} ${className ?? ''}`}
    >
      <Text
        className={`font-bold ${big ? 'text-lg' : 'text-base'} ${LABEL[variant]}`}
      >
        {title}
      </Text>
    </Pressable>
  );
}
