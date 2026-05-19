import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { colors } from '@/constants/theme';

const BAR_COUNT = 40;
const BAR_WIDTH = 3;
const BAR_GAP = 2;
const MAX_HEIGHT = 56;
const MIN_HEIGHT = 4;

interface WaveformProps {
  metering: number[]; // dB values, typically -160 to 0
  isRecording: boolean;
}

function dbToHeight(db: number): number {
  // Map -60..0 dB to MIN_HEIGHT..MAX_HEIGHT
  const clamped = Math.max(-60, Math.min(0, db));
  const ratio = (clamped + 60) / 60;
  return MIN_HEIGHT + ratio * (MAX_HEIGHT - MIN_HEIGHT);
}

export function Waveform({ metering, isRecording }: WaveformProps) {
  const animValues = useRef<Animated.Value[]>(
    Array.from({ length: BAR_COUNT }, () => new Animated.Value(MIN_HEIGHT))
  ).current;

  const idleAnim = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (!isRecording) {
      // Idle breathing animation when not actively recording
      idleAnim.current = Animated.loop(
        Animated.sequence([
          Animated.stagger(
            40,
            animValues.map((v) =>
              Animated.timing(v, {
                toValue: MIN_HEIGHT + 6,
                duration: 600,
                useNativeDriver: false,
              })
            )
          ),
          Animated.stagger(
            40,
            animValues.map((v) =>
              Animated.timing(v, {
                toValue: MIN_HEIGHT,
                duration: 600,
                useNativeDriver: false,
              })
            )
          ),
        ])
      );
      idleAnim.current.start();
      return () => {
        idleAnim.current?.stop();
      };
    }
    idleAnim.current?.stop();
  }, [isRecording]);

  useEffect(() => {
    if (!isRecording || metering.length === 0) return;
    // Update the rightmost bars with the latest metering values
    const recent = metering.slice(-BAR_COUNT);
    recent.forEach((db, i) => {
      Animated.timing(animValues[BAR_COUNT - recent.length + i], {
        toValue: dbToHeight(db),
        duration: 80,
        useNativeDriver: false,
      }).start();
    });
  }, [metering, isRecording]);

  return (
    <View style={styles.container}>
      {animValues.map((height, i) => (
        <Animated.View
          key={i}
          style={[
            styles.bar,
            {
              height,
              opacity: isRecording ? 1 : 0.4,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    height: MAX_HEIGHT + 8,
    gap: BAR_GAP,
  },
  bar: {
    width: BAR_WIDTH,
    borderRadius: BAR_WIDTH / 2,
    backgroundColor: colors.signal,
  },
});
