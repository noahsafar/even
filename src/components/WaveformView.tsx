import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

/**
 * Scrolling live EMG waveform: an SVG polyline over a decimated buffer
 * (usePipeline keeps ~33 points/s, last ~6.5 s). `revision` ticks at ~30 fps
 * to trigger redraws without re-allocating the buffer.
 */
export function WaveformView({
  points,
  revision,
  color,
  height = 72,
  maxAmplitude = 0.9,
}: {
  points: number[];
  revision: number;
  color: string;
  height?: number;
  maxAmplitude?: number;
}) {
  const [width, setWidth] = useState(0);

  const path = useMemo(() => {
    if (width === 0 || points.length < 2) return '';
    const n = points.length;
    const mid = height / 2;
    const scale = (height / 2 - 2) / maxAmplitude;
    const parts: string[] = [];
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * width;
      const v = Math.max(-maxAmplitude, Math.min(maxAmplitude, points[i]));
      parts.push(`${x.toFixed(1)},${(mid - v * scale).toFixed(1)}`);
    }
    return parts.join(' ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height, maxAmplitude, revision]);

  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && path ? (
        <Svg width={width} height={height}>
          <Polyline
            points={path}
            fill="none"
            stroke={color}
            strokeWidth={1.5}
            strokeLinejoin="round"
          />
        </Svg>
      ) : null}
    </View>
  );
}
