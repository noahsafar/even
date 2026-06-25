import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Exercise, SetAnalysis } from '@/core/types';
import { colors } from '@/theme/colors';
import type { BodyMode } from './Body3D';
import { SvgSilhouetteComparison } from './SvgSilhouetteComparison';

type BodyVisualProps = { set: SetAnalysis; exercise: Exercise; mode: BodyMode };

/**
 * Renders the real three.js 3D body and only falls back to the SVG silhouette if
 * the GL stack actually fails to load/render on this device. We do NOT gate by
 * environment — expo-gl works in Expo Go, so we let it run there too and catch a
 * genuine failure rather than pre-emptively downgrading the visual.
 */
class GlErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Body3DLazy(props: BodyVisualProps) {
  // Lazy require keeps three.js out of the module graph until this actually
  // renders; if the native GL module is missing the throw is caught by the
  // boundary above and we show the SVG silhouette instead.
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- defer three.js load until render
  const { Body3D } = require('./Body3D') as typeof import('./Body3D');
  return <Body3D {...props} />;
}

function BodyVisual(props: BodyVisualProps) {
  return (
    <GlErrorBoundary fallback={<SvgSilhouetteComparison {...props} />}>
      <Body3DLazy {...props} />
    </GlErrorBoundary>
  );
}

/**
 * The 3D analysis with a toggle between HOW YOU DID IT ("Your rep", posed with
 * your actual faults) and WHAT TO FIX ("Corrected", the same lift with the
 * faults removed). A caption lists the specific corrections.
 */

/** Short fix labels derived from the set's faults / visual quantities. */
function fixesFor(set: SetAnalysis): string[] {
  const out: string[] = [];
  const has = (id: string) => set.faults.some((f) => f.id === id || f.id.startsWith(id));
  if (has('spine_flexion')) out.push('Flatten your back');
  if (has('knee_valgus')) out.push('Drive your knees out');
  if (has('hip_shift')) out.push('Center your hips over both feet');
  if (has('left_underactive') || has('right_underactive')) out.push('Even out both sides');
  if (has('right_dominant') || has('left_dominant')) out.push('Share the load evenly');
  if (has('glute_underactive')) out.push('Fire your glutes');
  if (has('depth_high')) out.push('Hit full depth');
  if (has('bar_tilt')) out.push('Keep the bar level');
  if (has('rom_collapse')) out.push('Hold full range as you fatigue');
  if (has('control_breakdown')) out.push('Control the bar');
  return out;
}

export function TechniqueComparison({ set, exercise }: { set: SetAnalysis; exercise: Exercise }) {
  const [mode, setMode] = useState<BodyMode>('actual');
  const fixes = fixesFor(set);
  const clean = fixes.length === 0;

  return (
    <View>
      {/* segmented toggle */}
      <View className="mb-2 flex-row rounded-xl border border-line bg-panel2 p-1">
        {(['actual', 'ideal'] as const).map((m) => {
          const selected = mode === m;
          return (
            <Pressable
              key={m}
              onPress={() => setMode(m)}
              className={`flex-1 items-center rounded-lg py-2 ${selected ? 'bg-panel' : ''}`}
            >
              <Text
                className="text-[13px] font-bold"
                style={{ color: selected ? colors.text : colors.muted }}
              >
                {m === 'actual' ? 'Your rep' : clean ? 'Ideal' : 'How to fix'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <BodyVisual set={set} exercise={exercise} mode={mode} />

      {/* caption */}
      <View className="mt-2 min-h-[44px]">
        {mode === 'actual' ? (
          <Text className="text-center text-xs text-muted">
            How you ran this set — {exercise.name.toLowerCase()}, replayed from your sensors.
          </Text>
        ) : clean ? (
          <Text className="text-center text-xs" style={{ color: colors.accent }}>
            Your rep already matches the model — clean work.
          </Text>
        ) : (
          <View className="items-center">
            <Text className="mb-1 text-center text-xs text-muted">Corrected form — the fixes:</Text>
            <View className="flex-row flex-wrap justify-center">
              {fixes.map((f) => (
                <View
                  key={f}
                  className="m-0.5 rounded-full border px-2.5 py-1"
                  style={{ borderColor: colors.accent2 }}
                >
                  <Text className="text-[11px] font-semibold" style={{ color: colors.accent2 }}>
                    {f}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
