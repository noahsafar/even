import '../global.css';

import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useHistoryStore } from '@/store/history';
import { useProgramStore } from '@/store/program';
import { useSettingsStore } from '@/store/settings';
import { colors } from '@/theme/colors';

export default function RootLayout() {
  const hydrateSettings = useSettingsStore((s) => s.hydrate);
  const hydrateHistory = useHistoryStore((s) => s.hydrate);
  const hydrateProgram = useProgramStore((s) => s.hydrate);

  useEffect(() => {
    void hydrateSettings();
    void hydrateHistory();
    void hydrateProgram();
  }, [hydrateSettings, hydrateHistory, hydrateProgram]);

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="connect" options={{ title: 'Pair pods' }} />
        <Stack.Screen name="program" options={{ title: 'Edit plan', presentation: 'modal' }} />
        <Stack.Screen name="recovery" options={{ title: 'Recovery' }} />
        <Stack.Screen name="fix" options={{ title: 'Fix' }} />
        <Stack.Screen
          name="dev"
          options={{ title: 'Dev Panel', presentation: 'modal' }}
        />
        <Stack.Screen name="session" options={{ headerShown: false }} />
      </Stack>
    </>
  );
}
