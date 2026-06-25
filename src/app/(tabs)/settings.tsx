import React from 'react';
import { Alert, Switch, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/Button';
import { Card, CardLabel } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { useHistoryStore } from '@/store/history';
import { useSensorsStore } from '@/store/sensors';
import { useSettingsStore } from '@/store/settings';
import { colors } from '@/theme/colors';

function SwitchRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View className="flex-row items-center justify-between py-2.5">
      <View className="mr-4 flex-1">
        <Text className="text-[15px] font-semibold text-text">{label}</Text>
        {hint ? <Text className="mt-0.5 text-xs text-muted">{hint}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: colors.line, true: colors.accent }}
        thumbColor={colors.text}
      />
    </View>
  );
}

export default function Settings() {
  const router = useRouter();
  const settings = useSettingsStore();
  const clearHistory = useHistoryStore((s) => s.clear);
  const cameraOn = useSensorsStore((s) => s.cameraOn);
  const setCamera = useSensorsStore((s) => s.setCamera);

  const onClearHistory = () => {
    Alert.alert('Clear history', 'Delete all saved workouts? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => clearHistory() },
    ]);
  };

  return (
    <Screen scroll header>
      <Card className="mb-4 mt-1">
        <CardLabel>Profile</CardLabel>
        <Text className="mb-1.5 text-[13px] text-muted">What should we call you?</Text>
        <TextInput
          value={settings.name}
          onChangeText={(t) => settings.update({ name: t })}
          placeholder="Your name"
          placeholderTextColor={colors.muted}
          className="rounded-xl border border-line bg-panel2 px-3.5 py-3 text-[15px] text-text"
          maxLength={24}
          returnKeyType="done"
        />
      </Card>

      <Card className="mb-4">
        <CardLabel>Coaching</CardLabel>
        <SwitchRow
          label="Voice cues"
          hint="Speak the one coaching cue after every set"
          value={settings.voiceCues}
          onChange={(v) => settings.update({ voiceCues: v })}
        />
        <SwitchRow
          label="Coach during sets"
          hint="Short spoken cues mid-set, vs only the between-set debrief"
          value={settings.coachDuringSets}
          onChange={(v) => settings.update({ coachDuringSets: v })}
        />
        <SwitchRow
          label="Haptics"
          hint="Light buzz on every detected rep"
          value={settings.haptics}
          onChange={(v) => settings.update({ haptics: v })}
        />
      </Card>

      <Card className="mb-4">
        <CardLabel>Camera (geometry)</CardLabel>
        <SwitchRow
          label="Use camera"
          hint="Adds joint geometry for trainer-grade analysis (Pods + Camera tier)"
          value={cameraOn}
          onChange={(v) => void setCamera(v)}
        />
      </Card>

      <Card className="mb-4">
        <CardLabel>Units</CardLabel>
        <View className="flex-row">
          <Chip
            label="lb"
            selected={settings.units === 'lb'}
            onPress={() => settings.update({ units: 'lb' })}
          />
          <Chip
            label="kg"
            selected={settings.units === 'kg'}
            onPress={() => settings.update({ units: 'kg' })}
          />
        </View>
      </Card>

      <Card className="mb-4">
        <CardLabel>Calibration</CardLabel>
        <Text className="mb-3 text-[13px] leading-5 text-muted">
          {settings.calibration && settings.calibration.capturedAt > 0
            ? `Last captured ${new Date(settings.calibration.capturedAt).toLocaleString()}.`
            : 'Using default calibration.'}
        </Text>
        <Button
          title="Re-run calibration"
          variant="secondary"
          onPress={() => router.push('/onboarding?recal=1')}
        />
      </Card>

      <Card className="mb-4">
        <CardLabel>Data</CardLabel>
        <Button title="Clear workout history" variant="danger" onPress={onClearHistory} />
      </Card>

      <Text className="mt-2 text-center text-xs text-muted">
        EVEN prototype · simulated hardware · all data stays on this phone
      </Text>
      <View className="h-20" />
    </Screen>
  );
}
