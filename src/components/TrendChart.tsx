import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Svg, { Path, Circle as SvgCircle, Line } from 'react-native-svg';
import { useTheme } from '@/constants/ThemeContext';
import { fonts, typography, spacing, radius } from '@/constants/theme';
import type { Session } from '@/types';

type TimeRange = 7 | 30 | 90 | 'all';
const TIME_RANGES: { label: string; value: TimeRange }[] = [
  { label: '7d', value: 7 },
  { label: '30d', value: 30 },
  { label: '90d', value: 90 },
  { label: 'All', value: 'all' },
];

const CHART_H = 200;
const Y_AXIS_W = 32;
const INSET = 8;
const Y_MAX = 5;  // RatingSlider values are 1-5
const Y_LABELS = [5, 4, 3, 2, 1, 0];

const SERIES = [
  { key: 'clarity' as const, label: 'Clarity', colorKey: 'pulse' as const },
  { key: 'confidence' as const, label: 'Confidence', colorKey: 'coach' as const },
  { key: 'pace' as const, label: 'Pace', colorKey: 'signal' as const },
];

interface TrendChartProps {
  sessions: Session[];
}

function yCoord(val: number): number {
  return (1 - val / Y_MAX) * CHART_H;
}

function xCoord(i: number, total: number, w: number): number {
  if (total <= 1) return w / 2;
  return INSET + (i / (total - 1)) * (w - INSET * 2);
}

// Catmull-Rom to Cubic Bezier smooth path
function smoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  if (pts.length === 2) return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[Math.max(0, i - 2)];
    const p1 = pts[i - 1];
    const p2 = pts[i];
    const p3 = pts[Math.min(pts.length - 1, i + 1)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)} ${cp2x.toFixed(2)} ${cp2y.toFixed(2)} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export function TrendChart({ sessions }: TrendChartProps) {
  const { colors, mode } = useTheme();
  const [activeRange, setActiveRange] = useState<TimeRange>(30);
  const [plotW, setPlotW] = useState(0);

  const bw = mode === 'dark' ? 1 : 0.5;
  const gridColor = mode === 'dark' ? 'rgba(47,52,61,0.7)' : colors.border;

  const filtered = useMemo(() => {
    let list = [...sessions].sort(
      (a, b) => new Date(a.recordedAt).getTime() - new Date(b.recordedAt).getTime()
    );
    if (activeRange !== 'all') {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - activeRange);
      list = list.filter(s => new Date(s.recordedAt) >= cutoff);
    }
    return list.filter(s => s.clarity !== null && s.confidence !== null && s.pace !== null).slice(-30);
  }, [sessions, activeRange]);

  const isEmpty = filtered.length === 0;
  const hasData = (key: 'clarity' | 'confidence' | 'pace') =>
    filtered.some(s => s[key] != null && s[key]! > 0);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: bw }]}>
      {/* Row 1: Header + range pills */}
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Ratings over time</Text>
        <View style={[styles.pills, { borderColor: colors.border, borderWidth: bw }]}>
          {TIME_RANGES.map((r, i) => {
            const active = activeRange === r.value;
            return (
              <TouchableOpacity
                key={r.value}
                onPress={() => setActiveRange(r.value)}
                style={[
                  styles.pill,
                  active && [styles.pillActive, { backgroundColor: colors.surface }],
                  i > 0 && { borderLeftWidth: bw, borderLeftColor: colors.border },
                ]}
                activeOpacity={0.7}
              >
                <Text style={[
                  styles.pillLabel,
                  { color: active ? colors.textPrimary : colors.textTertiary },
                  active && styles.pillLabelActive,
                ]}>
                  {r.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Row 2: Legend */}
      <View style={styles.legendRow}>
        {SERIES.map((s) => (
          <View key={s.key} style={[styles.legendItem, !hasData(s.key) && { opacity: 0.4 }]}>
            <View style={[styles.legendDot, { backgroundColor: colors[s.colorKey] }]} />
            <Text style={[styles.legendLabel, { color: colors.textSecondary }]}>{s.label}</Text>
          </View>
        ))}
      </View>

      {/* Row 3: Chart plot */}
      <View style={styles.chartArea}>
        {/* Y-axis labels */}
        <View style={styles.yAxis}>
          {Y_LABELS.map((v) => (
            <Text
              key={v}
              style={[styles.yLabel, { color: colors.textTertiary, top: yCoord(v) - 9 }]}
            >
              {v}.0
            </Text>
          ))}
        </View>

        {/* Plot area */}
        <View
          style={styles.plot}
          onLayout={(e) => setPlotW(e.nativeEvent.layout.width)}
        >
          {plotW > 0 && (
            <Svg width={plotW} height={CHART_H}>
              {/* Horizontal grid lines */}
              {Y_LABELS.map((v) => (
                <Line
                  key={v}
                  x1={0} y1={yCoord(v)}
                  x2={plotW} y2={yCoord(v)}
                  stroke={gridColor}
                  strokeWidth={bw}
                  strokeDasharray={v === 0 ? undefined : '4 4'}
                />
              ))}

              {/* Data lines + dots */}
              {!isEmpty && SERIES.map((s) => {
                const pts = filtered.map((session, i) => ({
                  x: xCoord(i, filtered.length, plotW),
                  y: yCoord(session[s.key] ?? 0),
                }));
                const lineColor = colors[s.colorKey];
                return (
                  <React.Fragment key={s.key}>
                    {pts.length >= 2 && (
                      <Path
                        d={smoothPath(pts)}
                        fill="none"
                        stroke={lineColor}
                        strokeWidth={2.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                    {pts.map((p, i) => (
                      <SvgCircle
                        key={i}
                        cx={p.x}
                        cy={p.y}
                        r={3.5}
                        fill={lineColor}
                      />
                    ))}
                  </React.Fragment>
                );
              })}

              {isEmpty && (
                <></>
              )}
            </Svg>
          )}
          {isEmpty && (
            <View style={styles.emptyOverlay}>
              <Text style={[styles.emptyText, { color: colors.textTertiary }]}>
                Complete a rated session to see your trend.
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Row 4: X-axis labels */}
      {!isEmpty && plotW > 0 && (
        <View style={[styles.xAxis, { marginLeft: Y_AXIS_W }]}>
          {filtered.map((_, i) => {
            const showLabel = filtered.length <= 10 || i === 0 || i === filtered.length - 1 || i % Math.ceil(filtered.length / 8) === 0;
            return showLabel ? (
              <Text
                key={i}
                style={[
                  styles.xLabel,
                  { color: colors.textTertiary, left: xCoord(i, filtered.length, plotW) - 10 },
                ]}
              >
                {i + 1}
              </Text>
            ) : null;
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: 20,
    paddingBottom: 16,
    marginBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  title: {
    fontFamily: fonts.sansSemibold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
  },
  pills: {
    flexDirection: 'row',
    borderRadius: radius.sm,
    overflow: 'hidden',
    height: 28,
  },
  pill: {
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillActive: {
    // backgroundColor set inline from colors
  },
  pillLabel: {
    fontFamily: fonts.sansRegular,
    fontSize: 12,
    lineHeight: 14,
  },
  pillLabelActive: {
    fontFamily: fonts.sansSemibold,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 24,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    ...typography.caption,
  },
  chartArea: {
    flexDirection: 'row',
    height: CHART_H,
    alignItems: 'flex-start',
  },
  yAxis: {
    width: Y_AXIS_W,
    position: 'relative',
  },
  yLabel: {
    position: 'absolute',
    right: 4,
    fontFamily: fonts.sansRegular,
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'right',
  },
  plot: {
    flex: 1,
    height: CHART_H,
    overflow: 'hidden',
  },
  emptyOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  emptyText: {
    ...typography.caption,
    textAlign: 'center',
    lineHeight: 20,
  },
  xAxis: {
    height: 16,
    position: 'relative',
    marginTop: 16,
  },
  xLabel: {
    position: 'absolute',
    fontFamily: fonts.sansRegular,
    fontSize: 11,
    lineHeight: 14,
    width: 20,
    textAlign: 'center',
  },
});
