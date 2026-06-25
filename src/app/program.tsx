import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';

import { Button } from '@/components/Button';
import { Card, CardLabel } from '@/components/Card';
import { Chip } from '@/components/Chip';
import { Screen } from '@/components/Screen';
import { EXERCISES, getExercise } from '@/core/library/exercises';
import { useProgramStore } from '@/store/program';
import { colors } from '@/theme/colors';

export default function ProgramEditor() {
  const router = useRouter();
  const program = useProgramStore((s) => s.program);
  const renameProgram = useProgramStore((s) => s.renameProgram);
  const addDay = useProgramStore((s) => s.addDay);
  const renameDay = useProgramStore((s) => s.renameDay);
  const removeDay = useProgramStore((s) => s.removeDay);
  const addItem = useProgramStore((s) => s.addItem);
  const removeItem = useProgramStore((s) => s.removeItem);
  const setItemSets = useProgramStore((s) => s.setItemSets);
  const [addingTo, setAddingTo] = useState<string | null>(null);

  return (
    <Screen scroll header>
      <View className="mb-1 mt-1">
        <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-muted">Program</Text>
        <TextInput
          value={program.name}
          onChangeText={renameProgram}
          placeholder="Program name"
          placeholderTextColor={colors.muted}
          className="text-2xl font-extrabold text-text"
          style={{ color: colors.text }}
        />
        <Text className="mt-1 text-[13px] text-muted">
          A rotating split — the order you’ll cycle through. Coaching runs on every lift.
        </Text>
      </View>

      {program.days.map((d, di) => (
        <Card key={d.id} className="mt-4">
          <View className="mb-1 flex-row items-center justify-between">
            <Text className="text-[11px] font-semibold uppercase tracking-[2px] text-muted">
              Day {di + 1}
            </Text>
            <Pressable onPress={() => removeDay(d.id)} hitSlop={8}>
              <Text className="text-xs font-semibold text-warn">Remove day</Text>
            </Pressable>
          </View>
          <TextInput
            value={d.name}
            onChangeText={(t) => renameDay(d.id, t)}
            placeholder="Day name"
            placeholderTextColor={colors.muted}
            className="mb-1 text-[17px] font-extrabold text-text"
            style={{ color: colors.text }}
          />

          {d.items.map((it, ii) => {
            const ex = getExercise(it.exerciseId);
            return (
              <View
                key={`${it.exerciseId}-${ii}`}
                className={`flex-row items-center py-2 ${ii > 0 ? 'border-t border-line' : ''}`}
              >
                <Text className="flex-1 text-[15px] font-semibold text-text">{ex.name}</Text>
                <View className="mr-3 flex-row items-center">
                  <Stepper label="–" onPress={() => setItemSets(d.id, ii, it.targetSets - 1)} />
                  <Text className="w-16 text-center text-[13px] text-muted">
                    {it.targetSets} sets
                  </Text>
                  <Stepper label="+" onPress={() => setItemSets(d.id, ii, it.targetSets + 1)} />
                </View>
                <Pressable onPress={() => removeItem(d.id, ii)} hitSlop={8}>
                  <Text className="text-base text-muted">✕</Text>
                </Pressable>
              </View>
            );
          })}
          {d.items.length === 0 ? (
            <Text className="py-1 text-xs text-muted">No lifts yet.</Text>
          ) : null}

          {addingTo === d.id ? (
            <View className="mt-2 border-t border-line pt-2">
              <CardLabel>Add a lift</CardLabel>
              <View className="flex-row flex-wrap gap-y-2">
                {EXERCISES.map((ex) => (
                  <Chip
                    key={ex.id}
                    label={ex.name}
                    onPress={() => {
                      addItem(d.id, ex.id);
                      setAddingTo(null);
                    }}
                  />
                ))}
              </View>
            </View>
          ) : (
            <Pressable onPress={() => setAddingTo(d.id)} className="mt-2 py-1">
              <Text className="text-[13px] font-semibold text-accent2">+ Add lift</Text>
            </Pressable>
          )}
        </Card>
      ))}

      <Button title="+ Add day" variant="secondary" onPress={addDay} className="mt-4" />
      <Button title="Done" onPress={() => router.back()} big className="mt-3" />
      <View className="h-6" />
    </Screen>
  );
}

function Stepper({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      className="h-8 w-8 items-center justify-center rounded-full border border-line bg-panel2 active:opacity-70"
    >
      <Text className="text-lg font-extrabold text-text">{label}</Text>
    </Pressable>
  );
}
