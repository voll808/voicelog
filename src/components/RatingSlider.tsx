import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '@/constants/ThemeContext';
import { typography } from '@/constants/theme';

interface RatingSliderProps {
  label: string;
  sublabel: string;
  value: number;
  color: string;
  disabled: boolean;
  onChange: (v: number) => void;
}

export function RatingSlider({ label, sublabel, value, color, disabled, onChange }: RatingSliderProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text>
        <Text style={[styles.value, { color: colors.textSecondary }]}>{value > 0 ? `${value}/5` : '—'}</Text>
      </View>
      <Text style={[styles.sublabel, { color: colors.textTertiary }]}>{sublabel}</Text>
      <View style={styles.dots}>
        {[1, 2, 3, 4, 5].map((n) => (
          <TouchableOpacity
            key={n}
            onPress={() => !disabled && onChange(n)}
            activeOpacity={disabled ? 1 : 0.7}
            style={[
              styles.dot,
              {
                backgroundColor: value >= n ? color : colors.border,
                borderColor: value >= n ? color : colors.border,
              },
              disabled && styles.dotDisabled,
            ]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 20 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 2 },
  label: { ...typography.label },
  value: { ...typography.caption, fontVariant: ['tabular-nums'] as any },
  sublabel: { ...typography.caption, marginBottom: 10 },
  dots: { flexDirection: 'row', gap: 10 },
  dot: { width: 40, height: 40, borderRadius: 20, borderWidth: 2 },
  dotDisabled: { opacity: 0.35 },
});
