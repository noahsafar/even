import React, { useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Button } from '@/components/Button';
import { Card, CardLabel } from '@/components/Card';
import { Screen } from '@/components/Screen';
import { DEFAULT_CALIBRATION, type Side } from '@/core/types';
import { useSensorSource } from '@/hooks/useSensorSource';
import { useSettingsStore } from '@/store/settings';
import { colors } from '@/theme/colors';

const CAPTURE_MS = 3000;

type Step = 'intro' | 'name' | 'L' | 'R';

export default function Onboarding() {
  const router = useRouter();
  const { recal } = useLocalSearchParams<{ recal?: string }>();
  const { source, sim, connect } = useSensorSource();
  const update = useSettingsStore((s) => s.update);

  const [step, setStep] = useState<Step>(recal ? 'L' : 'intro');
  const [name, setName] = useState('');
  const [capturing, setCapturing] = useState(false);
  const [progress, setProgress] = useState(0);
  const mvc = useRef<{ L: number; R: number }>({ L: 1, R: 1 });

  const finish = (calibrated: boolean) => {
    update({
      onboarded: true,
      calibration: calibrated
        ? { mvcL: mvc.current.L, mvcR: mvc.current.R, capturedAt: Date.now() }
        : useSettingsStore.getState().calibration ?? DEFAULT_CALIBRATION,
    });
    if (recal) router.back();
    else router.replace('/');
  };

  const capture = async (side: Side) => {
    setCapturing(true);
    setProgress(0);
    await connect();
    sim?.injectMvcBurst(side, CAPTURE_MS);
    let peak = 0;
    const unsub = source.onSample((s) => {
      if (s.side === side) peak = Math.max(peak, s.emgEnvelope);
    });
    const startedAt = Date.now();
    const tick = setInterval(() => {
      const p = Math.min(1, (Date.now() - startedAt) / CAPTURE_MS);
      setProgress(p);
      if (p >= 1) {
        clearInterval(tick);
        unsub();
        mvc.current[side] = Math.max(0.2, peak);
        setCapturing(false);
        setProgress(0);
        if (side === 'L') setStep('R');
        else finish(true);
      }
    }, 50);
  };

  if (step === 'intro') {
    return (
      <Screen>
        <View className="flex-1 justify-center">
          <Text className="text-5xl font-extrabold tracking-[6px] text-text">EVEN</Text>
          <Text className="mt-5 text-2xl font-bold leading-8 text-text">
            A coach that feels what a camera can’t.
          </Text>
          <Text className="mt-4 text-[15px] leading-6 text-muted">
            Two pods read the muscle and the motion on each side of your body. EVEN
            scores every set for technique — and when it spots a fault, it names the
            cause, not just the symptom.
          </Text>
          <View className="mt-7">
            {[
              'One live technique score, rep by rep',
              'One spoken root-cause cue after each set',
              'See your rep vs perfect form, in 3D',
            ].map((line) => (
              <View key={line} className="mb-2.5 flex-row items-center">
                <View className="mr-3 h-1.5 w-1.5 rounded-full" style={{ backgroundColor: colors.accent }} />
                <Text className="text-[15px] text-text">{line}</Text>
              </View>
            ))}
          </View>
        </View>
        <Button title="Get started" onPress={() => setStep('name')} big />
        <Button title="Skip for now" variant="ghost" onPress={() => finish(false)} className="mt-2" />
      </Screen>
    );
  }

  if (step === 'name') {
    return (
      <Screen>
        <View className="flex-1 justify-center">
          <Card>
            <CardLabel>Welcome</CardLabel>
            <Text className="text-2xl font-extrabold text-text">What’s your name?</Text>
            <Text className="mt-2 text-[14px] leading-5 text-muted">
              So your coach can talk to you, not at you.
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={colors.muted}
              autoFocus
              maxLength={24}
              returnKeyType="done"
              onSubmitEditing={() => {
                update({ name: name.trim() });
                setStep('L');
              }}
              className="mt-4 rounded-xl border border-line bg-panel2 px-4 py-3.5 text-[16px] text-text"
            />
          </Card>
        </View>
        <Button
          title="Continue"
          onPress={() => {
            update({ name: name.trim() });
            setStep('L');
          }}
          big
        />
      </Screen>
    );
  }

  const side = step as Side;
  const tint = side === 'L' ? colors.left : colors.right;

  return (
    <Screen>
      <View className="flex-1 justify-center">
        <Card>
          <CardLabel>Calibration · {side === 'L' ? 'step 1 of 2' : 'step 2 of 2'}</CardLabel>
          <Text className="text-2xl font-extrabold" style={{ color: tint }}>
            Flex {side === 'L' ? 'LEFT' : 'RIGHT'}
          </Text>
          <Text className="mt-2 text-[15px] leading-6 text-muted">
            Squeeze the {side === 'L' ? 'left' : 'right'} muscle as hard as you can for 3 seconds.
            This sets your 100% reference so activation means the same thing on both sides.
          </Text>
          <View className="mt-5 h-3 overflow-hidden rounded-full bg-panel2">
            <View className="h-full rounded-full" style={{ width: `${progress * 100}%`, backgroundColor: tint }} />
          </View>
          <View className="mt-5">
            <Button
              title={capturing ? 'Hold that flex…' : 'Start capture'}
              disabled={capturing}
              onPress={() => void capture(side)}
            />
          </View>
        </Card>
      </View>
      <Button title="Skip calibration" variant="ghost" onPress={() => finish(false)} />
    </Screen>
  );
}
