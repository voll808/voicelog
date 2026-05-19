import React from 'react';
import { View, ScrollView, StyleSheet, Text } from 'react-native';
import { useTheme } from '@/constants/ThemeContext';
import { typography } from '@/constants/theme';

const CELL = 13;
const GAP = 2;
const WEEKS = 18;
const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

interface CalendarHeatmapProps {
  activeDates: Set<string>;
}

function toDateStr(d: Date): string {
  return d.toISOString().split('T')[0];
}

export function CalendarHeatmap({ activeDates }: CalendarHeatmapProps) {
  const { colors } = useTheme();
  const today = new Date();
  const columns: { dateStr: string; active: boolean; isFuture: boolean }[][] = [];
  const currentWeekSunday = new Date(today);
  currentWeekSunday.setDate(today.getDate() - today.getDay());

  for (let w = WEEKS - 1; w >= 0; w--) {
    const col: { dateStr: string; active: boolean; isFuture: boolean }[] = [];
    for (let d = 0; d < 7; d++) {
      const date = new Date(currentWeekSunday);
      date.setDate(currentWeekSunday.getDate() - w * 7 + d);
      const dateStr = toDateStr(date);
      col.push({ dateStr, active: activeDates.has(dateStr), isFuture: date > today });
    }
    columns.push(col);
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.dayLabels}>
        {DAY_LABELS.map((label, i) => (
          <Text key={i} style={[styles.dayLabel, { color: colors.textTertiary }]}>
            {i % 2 === 1 ? label : ''}
          </Text>
        ))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {columns.map((col, wi) => (
          <View key={wi} style={styles.column}>
            {col.map((cell) => (
              <View
                key={cell.dateStr}
                style={[
                  styles.cell,
                  cell.isFuture
                    ? { backgroundColor: 'transparent' }
                    : { backgroundColor: cell.active ? colors.signal : colors.slate100 },
                ]}
              />
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flexDirection: 'row' },
  dayLabels: { marginRight: GAP, paddingTop: 2 },
  dayLabel: { ...typography.caption, fontSize: 9, height: CELL + GAP, lineHeight: CELL, width: 10 },
  scroll: { flexDirection: 'row', gap: GAP },
  column: { flexDirection: 'column', gap: GAP },
  cell: { width: CELL, height: CELL, borderRadius: 3 },
});
