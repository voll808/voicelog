import React from 'react';
import Svg, { Rect } from 'react-native-svg';
import { colors } from '@/constants/theme';

type Props = { size?: number; color?: string };

export function Stop({ size = 20, color = colors.ink }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56">
      <Rect x="14" y="14" width="28" height="28" rx="4" fill={color} />
    </Svg>
  );
}
