import React from 'react';
import { Stack } from 'expo-router';

import { colors } from '@/theme/colors';

export default function SessionLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="live" options={{ headerShown: false }} />
      <Stack.Screen
        name="summary"
        options={{ headerShown: false, presentation: 'modal', gestureEnabled: false }}
      />
      <Stack.Screen name="review" options={{ title: 'Rep-by-rep', presentation: 'modal' }} />
      <Stack.Screen name="[id]" options={{ title: 'Workout summary' }} />
    </Stack>
  );
}
