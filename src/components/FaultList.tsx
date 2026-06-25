import React from 'react';
import { Text, View } from 'react-native';

import type { Fault, Stream } from '@/core/types';
import { faultLabel } from '@/lib/faultLabels';
import { colors } from '@/theme/colors';

export { faultLabel };

const STREAM_LABEL: Record<Stream, string> = {
  muscle: 'EMG',
  motion: 'motion',
  geometry: 'camera',
};

function sevColor(sev: Fault['severity']): string {
  if (sev === 'safety') return colors.warn;
  if (sev === 'major') return colors.warn;
  return colors.accent2;
}

function StreamChips({ streams }: { streams: Stream[] }) {
  return (
    <View className="flex-row">
      {streams.map((s) => (
        <View key={s} className="ml-1 rounded border border-line px-1.5 py-0.5">
          <Text className="text-[9px] uppercase tracking-wide text-muted">{STREAM_LABEL[s]}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * The trainer debrief: faults with the cause→symptom links drawn explicitly.
 * A root-cause fault renders with the symptom it explains nested beneath it.
 */
export function FaultList({ faults }: { faults: Fault[] }) {
  const explained = new Set(faults.filter((f) => f.rootCauseOf).map((f) => f.rootCauseOf as string));
  const top = faults.filter((f) => !explained.has(f.id) || f.rootCauseOf);
  // Render order: causes & standalone faults; explained symptoms appear nested.
  const rendered = top.filter((f) => !explained.has(f.id));

  if (rendered.length === 0) {
    return <Text className="text-[15px] text-muted">No faults — clean work.</Text>;
  }

  return (
    <View>
      {rendered.map((f) => {
        const symptom = f.rootCauseOf ? faults.find((x) => x.id === f.rootCauseOf) : undefined;
        return (
          <View key={f.id} className="mb-3 border-l-2 pl-3" style={{ borderColor: sevColor(f.severity) }}>
            <View className="flex-row items-center justify-between">
              <Text className="text-[15px] font-bold text-text">{faultLabel(f.id)}</Text>
              <StreamChips streams={f.supportedBy} />
            </View>
            {symptom ? (
              <Text className="mt-0.5 text-[12px] text-muted">
                ↳ explains <Text style={{ color: colors.accent2 }}>{faultLabel(symptom.id)}</Text>
              </Text>
            ) : null}
            <Text className="mt-1 text-[13px] leading-5 text-muted">{f.cueText}</Text>
            <Text className="mt-0.5 text-[11px] text-muted">
              {f.repIndices.length > 0 ? `reps ${f.repIndices.map((i) => i + 1).join(', ')} · ` : ''}
              {Math.round(f.confidence * 100)}% confidence
            </Text>
          </View>
        );
      })}
    </View>
  );
}
