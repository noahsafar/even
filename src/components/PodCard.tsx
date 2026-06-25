import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import type { PodStatus } from '@/core/sensors/SensorSource';
import { colors } from '@/theme/colors';
import { Card } from './Card';

/** One sensor pod in the pairing screen: side, connection, battery, contact. */
export function PodCard({ pod }: { pod: PodStatus }) {
  const sideColor = pod.side === 'L' ? colors.left : colors.right;
  const contactDots = Math.round(pod.contactQuality * 3); // 0..3 dots

  return (
    <Card className="mb-3 flex-row items-center">
      <View
        className="mr-4 h-12 w-12 items-center justify-center rounded-2xl"
        style={{ backgroundColor: `${sideColor}22`, borderWidth: 1, borderColor: sideColor }}
      >
        <Text className="text-xl font-extrabold" style={{ color: sideColor }}>
          {pod.side}
        </Text>
      </View>

      <View className="flex-1">
        <Text className="text-base font-bold text-text">
          EVEN Pod · {pod.side === 'L' ? 'Left' : 'Right'}
        </Text>
        {pod.connected ? (
          <Text className="mt-0.5 text-[13px] text-muted">
            Connected · battery {pod.battery}%
          </Text>
        ) : (
          <Text className="mt-0.5 text-[13px] text-muted">Scanning…</Text>
        )}
      </View>

      {pod.connected ? (
        <View className="items-end">
          <Text className="mb-1 text-[10px] uppercase tracking-wider text-muted">
            contact
          </Text>
          <View className="flex-row">
            {[0, 1, 2].map((i) => (
              <View
                key={i}
                className="ml-1 h-2 w-2 rounded-full"
                style={{
                  backgroundColor:
                    i < contactDots
                      ? pod.contactQuality > 0.6
                        ? colors.accent
                        : colors.warn
                      : colors.line,
                }}
              />
            ))}
          </View>
        </View>
      ) : (
        <ActivityIndicator color={sideColor} />
      )}
    </Card>
  );
}
