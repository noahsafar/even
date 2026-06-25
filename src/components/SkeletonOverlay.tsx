import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import type { JointName, PoseFrame } from '@/core/pose/types';
import { useSensorsStore } from '@/store/sensors';
import { colors } from '@/theme/colors';

// Bone connections; each tagged with the side whose color it takes.
const BONES: [JointName, JointName, 'L' | 'R' | 'C'][] = [
  ['shoulderL', 'shoulderR', 'C'],
  ['hipL', 'hipR', 'C'],
  ['shoulderL', 'hipL', 'L'],
  ['shoulderR', 'hipR', 'R'],
  ['hipL', 'kneeL', 'L'],
  ['kneeL', 'ankleL', 'L'],
  ['hipR', 'kneeR', 'R'],
  ['kneeR', 'ankleR', 'R'],
  ['shoulderL', 'elbowL', 'L'],
  ['elbowL', 'wristL', 'L'],
  ['shoulderR', 'elbowR', 'R'],
  ['elbowR', 'wristR', 'R'],
];

const sideColor = (s: 'L' | 'R' | 'C') =>
  s === 'L' ? colors.left : s === 'R' ? colors.right : colors.muted;

/** Minimal live skeleton from the pose stream (LEFT blue / RIGHT lime). */
export function SkeletonOverlay({ size = 150 }: { size?: number }) {
  const poseSource = useSensorsStore((s) => s.pose);
  const [frame, setFrame] = useState<PoseFrame | null>(null);

  useEffect(() => {
    let last = 0;
    return poseSource.onFrame((f) => {
      if (f.t - last >= 66) {
        last = f.t;
        setFrame(f);
      }
    });
  }, [poseSource]);

  if (!frame) return <View style={{ width: size, height: size }} />;
  const px = (v: number) => v * size;

  return (
    <Svg width={size} height={size}>
      {BONES.map(([a, b, side], i) => (
        <Line
          key={i}
          x1={px(frame.joints[a].x)}
          y1={px(frame.joints[a].y)}
          x2={px(frame.joints[b].x)}
          y2={px(frame.joints[b].y)}
          stroke={sideColor(side)}
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      ))}
      {Object.entries(frame.joints).map(([name, kp]) => (
        <Circle
          key={name}
          cx={px(kp.x)}
          cy={px(kp.y)}
          r={2.5}
          fill={name.endsWith('L') ? colors.left : name.endsWith('R') ? colors.right : colors.text}
        />
      ))}
    </Svg>
  );
}
