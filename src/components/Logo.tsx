import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/constants/ThemeContext';
import { fonts } from '@/constants/theme';

type LogoProps = {
  size?: number;
  color?: string;
  variant?: 'mark' | 'lockup';
};

export function Logo({ size = 24, color, variant = 'mark' }: LogoProps) {
  const { colors } = useTheme();
  const strokeColor = color ?? colors.signal;

  const mark = (
    <Svg width={size} height={size} viewBox="0 0 56 56">
      <Path
        d="M 8 10 L 28 50 L 48 10"
        fill="none"
        stroke={strokeColor}
        strokeWidth={7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );

  if (variant === 'mark') return mark;

  return (
    <View style={styles.lockup}>
      {mark}
      <Text style={[styles.wordmark, { fontSize: size * 0.85, color: colors.textPrimary }]}>
        voice log
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmark: { fontFamily: fonts.sansSemibold, letterSpacing: -0.5 },
});
