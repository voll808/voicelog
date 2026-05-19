import React from 'react';
import Svg, { Rect } from 'react-native-svg';
import { colors } from '@/constants/theme';

type Props = { size?: number; color?: string };

export function Pause({ size = 20, color = colors.ink }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56">
      <Rect x="14" y="12" width="8" height="32" rx="3" fill={color} />
      <Rect x="34" y="12" width="8" height="32" rx="3" fill={color} />
    </Svg>
  );
}
