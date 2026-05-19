import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { colors } from '@/constants/theme';

type Props = { size?: number; color?: string };

export function Flame({ size = 20, color = colors.coach }: Props) {
  return (
    <Svg width={size} height={size} viewBox="0 0 56 56">
      <Path
        d="M 28 6 C 20 18 14 24 14 34 C 14 43 20 50 28 50 C 36 50 42 43 42 34 C 42 28 38 24 34 22 C 36 18 34 12 28 6 Z"
        fill="none"
        stroke={color}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M 28 28 C 24 32 22 36 22 40 C 22 44 25 47 28 47 C 31 47 34 44 34 40 C 34 36 32 32 28 28 Z"
        fill="none"
        stroke={color}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
