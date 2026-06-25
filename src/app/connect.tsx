import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Badge } from '@/components/Chip';
import { Button } from '@/components/Button';
import { PodCard } from '@/components/PodCard';
import { Screen } from '@/components/Screen';
import { useSensorSource } from '@/hooks/useSensorSource';

export default function Connect() {
  const router = useRouter();
  const { pods, connected, connect } = useSensorSource();

  // "Scanning" — starting the source makes the simulated pods appear and
  // animate to connected one after the other.
  useEffect(() => {
    void connect();
  }, [connect]);

  return (
    <Screen header>
      <View className="mb-5 mt-2">
        <Badge label="Demo mode — simulated hardware" />
        <Text className="mt-3 text-[15px] leading-6 text-muted">
          Strap one pod on each side of the working muscle. They pair
          automatically when powered on.
        </Text>
      </View>

      {(['L', 'R'] as const).map((side) => {
        const pod = pods.find((p) => p.side === side) ?? {
          side,
          connected: false,
          battery: 0,
          contactQuality: 0,
        };
        return <PodCard key={side} pod={pod} />;
      })}

      <View className="flex-1" />

      <Button
        title={connected ? 'Continue' : 'Waiting for pods…'}
        disabled={!connected}
        onPress={() => router.back()}
        big
      />
    </Screen>
  );
}
