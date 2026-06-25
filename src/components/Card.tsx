import React from 'react';
import { Text, View, type ViewProps } from 'react-native';

export function Card({ children, className, ...rest }: ViewProps & { className?: string }) {
  return (
    <View
      className={`rounded-card border border-line bg-panel p-4 ${className ?? ''}`}
      {...rest}
    >
      {children}
    </View>
  );
}

/** Small uppercase section label used at the top of cards. */
export function CardLabel({ children }: { children: React.ReactNode }) {
  return (
    <Text className="mb-2 text-[11px] font-semibold uppercase tracking-[2px] text-muted">
      {children}
    </Text>
  );
}
