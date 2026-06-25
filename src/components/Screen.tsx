import React from 'react';
import { ScrollView, View, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Dark, safe-area-aware screen container. Set `header` when a navigation header
 * is present (it already consumes the top inset, so we don't double-pad).
 */
export function Screen({
  children,
  scroll = false,
  header = false,
  style,
  ...rest
}: ViewProps & { scroll?: boolean; header?: boolean }) {
  const insets = useSafeAreaInsets();
  const padding = {
    paddingTop: header ? 8 : insets.top + 8,
    paddingBottom: insets.bottom + 16,
  };
  if (scroll) {
    return (
      <ScrollView
        className="flex-1 bg-bg"
        contentContainerStyle={[padding, { paddingHorizontal: 20 }]}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    );
  }
  return (
    <View className="flex-1 bg-bg px-5" style={[padding, style]} {...rest}>
      {children}
    </View>
  );
}
