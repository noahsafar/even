import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

/** Minimal stroke icons for the bottom tab bar (no font dependency). */
export function TabIcon({
  name,
  color,
  size = 24,
}: {
  name: 'home' | 'history' | 'settings';
  color: string;
  size?: number;
}) {
  const sw = 2;
  if (name === 'home') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path d="M3 11.5 12 4l9 7.5" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
        <Path d="M5 10v9h14v-9" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  if (name === 'history') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path d="M4 19V5" stroke={color} strokeWidth={sw} strokeLinecap="round" />
        <Path d="M4 19h16" stroke={color} strokeWidth={sw} strokeLinecap="round" />
        <Path d="M7 15l4-5 3 3 4-6" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={3.2} stroke={color} strokeWidth={sw} />
      <Path
        d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"
        stroke={color}
        strokeWidth={sw}
        strokeLinecap="round"
      />
      <Rect x={0} y={0} width={0} height={0} />
    </Svg>
  );
}
