import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { Dimension, DimScore } from '@/core/types';
import { colors } from '@/theme/colors';

export const DIMENSION_LABEL: Record<Dimension, string> = {
  depth: 'Depth',
  rom: 'Range',
  tempo: 'Tempo',
  control: 'Control',
  path: 'Bar path',
  effort: 'Effort',
  balance: 'Balance',
  firing: 'Firing',
  alignment: 'Alignment',
};

/**
 * The "why" rolls the (up to) nine micro-dimensions into three trainer-meaningful
 * groups — how you moved, how hard the muscles drove, and how even the two sides
 * were. Three bars read at a glance; tap one to see the dimensions underneath.
 */
const GROUPS: { key: string; label: string; members: Dimension[] }[] = [
  { key: 'motion', label: 'Motion (form)', members: ['depth', 'rom', 'tempo', 'control', 'path', 'alignment'] },
  { key: 'muscle', label: 'Muscle drive', members: ['effort', 'firing'] },
  { key: 'symmetry', label: 'Symmetry', members: ['balance'] },
];

function barColor(score: number): string {
  if (score >= 75) return colors.accent;
  if (score >= 55) return colors.accent2;
  return colors.warn;
}

/** Confidence-weighted mean of a group's present dimensions (+ mean confidence). */
function rollUp(dims: DimScore[]): { score: number; conf: number } | null {
  if (dims.length === 0) return null;
  const wsum = dims.reduce((a, d) => a + d.conf, 0);
  const score = wsum > 0 ? dims.reduce((a, d) => a + d.score * d.conf, 0) / wsum : 0;
  return { score, conf: wsum / dims.length };
}

/** Set-level dimension breakdown — the "why" behind the technique score. */
export function DimensionBars({ dims }: { dims: DimScore[] }) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const byDim = new Map(dims.map((d) => [d.dimension, d]));

  const groups = GROUPS.map((g) => {
    const members = g.members.map((m) => byDim.get(m)).filter((d): d is DimScore => d != null);
    return { ...g, members, roll: rollUp(members) };
  }).filter((g) => g.roll != null);

  return (
    <View>
      {groups.map((g, gi) => {
        const roll = g.roll!;
        const open = expanded[g.key];
        const lowConf = roll.conf < 0.6;
        return (
          <View key={g.key} className={gi > 0 ? 'mt-3' : ''}>
            <Pressable onPress={() => setExpanded((e) => ({ ...e, [g.key]: !e[g.key] }))}>
              <View className="mb-1 flex-row items-baseline justify-between">
                <Text className="text-[14px] font-semibold text-text">
                  {g.label}
                  {lowConf ? <Text className="text-[10px] text-muted"> · low conf</Text> : null}
                  <Text className="text-[11px] text-muted">{g.members.length > 1 ? (open ? '  ▴' : '  ▾') : ''}</Text>
                </Text>
                <Text className="text-[14px] font-extrabold text-text">{Math.round(roll.score)}</Text>
              </View>
              <View className="h-2.5 overflow-hidden rounded-full bg-panel2">
                <View
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(0, Math.min(100, roll.score))}%`,
                    backgroundColor: barColor(roll.score),
                    opacity: lowConf ? 0.5 : 1,
                  }}
                />
              </View>
            </Pressable>

            {open && g.members.length > 1 ? (
              <View className="ml-3 mt-2 border-l border-line pl-3">
                {g.members.map((d) => (
                  <DimBar key={d.dimension} dim={d} />
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** A single micro-dimension row (shown when its group is expanded). */
function DimBar({ dim: d }: { dim: DimScore }) {
  return (
    <View className="mb-2">
      <View className="mb-1 flex-row items-baseline justify-between">
        <Text className="text-[12px] text-muted">
          {DIMENSION_LABEL[d.dimension]}
          {d.conf < 0.6 ? <Text className="text-[10px]"> · low conf</Text> : null}
        </Text>
        <Text className="text-[12px] font-bold text-text">{Math.round(d.score)}</Text>
      </View>
      <View className="h-1.5 overflow-hidden rounded-full bg-panel2">
        <View
          className="h-full rounded-full"
          style={{
            width: `${Math.max(0, Math.min(100, d.score))}%`,
            backgroundColor: barColor(d.score),
            opacity: d.conf < 0.6 ? 0.5 : 1,
          }}
        />
      </View>
    </View>
  );
}
