import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import type { Exercise, SetAnalysis } from '@/core/types';
import { colors } from '@/theme/colors';
import {
  BONES,
  computeSkeleton,
  type JointName,
  type Skeleton,
} from './body3d/pose';
import type { BodyMode } from './Body3D';

/**
 * SVG silhouette fallback for environments without the GL stack (Expo Go).
 *
 * Drives the SAME pose math the 3D body uses (`computeSkeleton`, fed by
 * `set.visual`) but renders a flat 2D front-view skeleton with react-native-svg
 * instead of three.js. Shows "your rep" vs the "ideal/fix" at the bottom of the
 * rep so the user still sees their faults (hip shift, knee valgus, bar tilt,
 * depth) and per-side activation.
 *
 * LEFT limbs render blue, RIGHT limbs render lime (the app-wide convention).
 */

const VIEW = 240;
const PAD = 18;

// Map the pose math's world axes to a front-view 2D projection:
//   screen x  ←  world x   (left/right; where x-axis faults live)
//   screen y  ←  world y   (up; inverted because SVG y grows downward)
// The skeleton spans roughly x∈[-0.5,0.5], y∈[0,1.95].
function projectX(x: number): number {
  return VIEW / 2 + x * (VIEW * 0.72);
}
function projectY(y: number): number {
  // y up in world → down in SVG; squeeze the ~2-unit height into the view.
  return VIEW - PAD - (y / 1.95) * (VIEW - PAD * 2);
}

const sideOf = (j: JointName): 'L' | 'R' | 'C' =>
  j.endsWith('L') ? 'L' : j.endsWith('R') ? 'R' : 'C';

const boneColor = (a: JointName, b: JointName): string => {
  const sa = sideOf(a);
  const sb = sideOf(b);
  if (sa === 'L' || sb === 'L') return colors.left;
  if (sa === 'R' || sb === 'R') return colors.right;
  return colors.muted;
};

function poseFor(set: SetAnalysis, exercise: Exercise, mode: BodyMode): Skeleton {
  const ideal = mode === 'ideal';
  // Pose the representative bottom of the rep (t ≈ 0.85) so faults are visible.
  return computeSkeleton({
    t: 0.85,
    pattern: exercise.technique.pattern,
    depthFrac: ideal ? 1 : set.visual.depthFrac || 1,
    hipShiftDeg: ideal ? 0 : set.visual.hipShiftDeg,
    kneeValgusDeg: ideal ? 0 : set.visual.kneeValgusDeg,
    spineFlexionDeg: ideal ? 0 : set.visual.spineFlexionDeg,
    barTiltDeg: ideal ? 0 : set.visual.barTiltDeg,
  });
}

function Silhouette({
  set,
  exercise,
  mode,
}: {
  set: SetAnalysis;
  exercise: Exercise;
  mode: BodyMode;
}) {
  const ideal = mode === 'ideal';
  const skel = poseFor(set, exercise, mode);
  const actL = ideal ? 0.85 : set.visual.activationL;
  const actR = ideal ? 0.85 : set.visual.activationR;

  const head = skel.head;

  return (
    <Svg width={VIEW} height={VIEW}>
      {/* Ground line */}
      <Line
        x1={PAD}
        y1={projectY(0.06)}
        x2={VIEW - PAD}
        y2={projectY(0.06)}
        stroke={colors.line}
        strokeWidth={1.5}
      />

      {/* Bones (LEFT blue / RIGHT lime / center muted) */}
      {BONES.map((bone, i) => {
        const A = skel[bone.a];
        const B = skel[bone.b];
        // Highlight the active muscle groups with per-side activation opacity.
        let stroke = boneColor(bone.a, bone.b);
        let width = bone.r * 60;
        if (bone.group === 'thighL' || (bone.group === 'pec' && bone.a === 'shoulderL')) {
          stroke = colors.left;
          width = 4 + 8 * actL;
        } else if (bone.group === 'thighR' || (bone.group === 'pec' && bone.a === 'shoulderR')) {
          stroke = colors.right;
          width = 4 + 8 * actR;
        }
        return (
          <Line
            key={i}
            x1={projectX(A.x)}
            y1={projectY(A.y)}
            x2={projectX(B.x)}
            y2={projectY(B.y)}
            stroke={stroke}
            strokeWidth={Math.max(3, width)}
            strokeLinecap="round"
          />
        );
      })}

      {/* The bar (carries tilt) */}
      <Line
        x1={projectX(skel.barA.x)}
        y1={projectY(skel.barA.y)}
        x2={projectX(skel.barB.x)}
        y2={projectY(skel.barB.y)}
        stroke={colors.text}
        strokeWidth={4}
        strokeLinecap="round"
      />

      {/* Head */}
      <Circle cx={projectX(head.x)} cy={projectY(head.y)} r={13} fill={colors.muted} />

      {/* Joint dots */}
      {(Object.keys(skel) as JointName[])
        .filter((j) => j !== 'barA' && j !== 'barB' && j !== 'head')
        .map((j) => {
          const p = skel[j];
          const s = sideOf(j);
          return (
            <Circle
              key={j}
              cx={projectX(p.x)}
              cy={projectY(p.y)}
              r={2.6}
              fill={s === 'L' ? colors.left : s === 'R' ? colors.right : colors.text}
            />
          );
        })}
    </Svg>
  );
}

/**
 * Side-by-side "your rep" vs "ideal/fix" silhouettes. Used as the Body3D
 * fallback when GL isn't available (Expo Go).
 */
export function SvgSilhouetteComparison({
  set,
  exercise,
  mode,
}: {
  set: SetAnalysis;
  exercise: Exercise;
  mode: BodyMode;
}) {
  // When the toggle is on a single mode, show that mode large alongside a
  // smaller reference of the other, so the user always sees the contrast.
  const otherMode: BodyMode = mode === 'actual' ? 'ideal' : 'actual';

  return (
    <View className="flex-row items-end justify-around rounded-xl bg-panel2 py-2">
      <View className="items-center">
        <Silhouette set={set} exercise={exercise} mode={mode} />
        <Text className="mt-1 text-[11px] font-bold" style={{ color: colors.text }}>
          {mode === 'actual' ? 'Your rep' : 'Ideal'}
        </Text>
      </View>
      <View className="items-center opacity-60">
        <View style={{ transform: [{ scale: 0.62 }] }}>
          <Silhouette set={set} exercise={exercise} mode={otherMode} />
        </View>
        <Text className="-mt-3 text-[10px] font-semibold text-muted">
          {otherMode === 'actual' ? 'Your rep' : 'Ideal'}
        </Text>
      </View>
    </View>
  );
}
