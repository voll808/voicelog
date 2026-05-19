import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, Animated, TouchableWithoutFeedback, StyleSheet,
} from 'react-native';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import type { CountdownSound } from '@/types';
import { colors, fonts } from '@/constants/theme';

const BEEPS = [
  require('../../assets/sounds/beep_440.wav'),
  require('../../assets/sounds/beep_523.wav'),
  require('../../assets/sounds/beep_659.wav'),
  require('../../assets/sounds/beep_880.wav'),
];

interface CountdownOverlayProps {
  soundMode: CountdownSound;
  onComplete: () => void;
}

export function CountdownOverlay({ soundMode, onComplete }: CountdownOverlayProps) {
  const [step, setStep] = useState(0); // 0=3, 1=2, 2=1, 3=go
  const scale = useRef(new Animated.Value(0.6)).current;
  const opacity = useRef(new Animated.Value(1)).current;
  const skipped = useRef(false);

  const labels = ['3', '2', '1', '●'];

  useEffect(() => {
    runStep(0);
  }, []);

  async function playBeep(index: number) {
    if (soundMode === 'silent') return;
    if (soundMode === 'haptic') {
      const impact = index < 3
        ? Haptics.ImpactFeedbackStyle.Light
        : Haptics.ImpactFeedbackStyle.Medium;
      await Haptics.impactAsync(impact).catch(() => {});
      return;
    }
    try {
      await Audio.setAudioModeAsync({ playsInSilentModeIOS: false, allowsRecordingIOS: false });
      const { sound } = await Audio.Sound.createAsync(BEEPS[index], { shouldPlay: true, volume: 0.7 });
      sound.setOnPlaybackStatusUpdate((s) => {
        if (s.isLoaded && s.didJustFinish) sound.unloadAsync().catch(() => {});
      });
    } catch {}
  }

  function runStep(i: number) {
    if (skipped.current) return;
    setStep(i);
    scale.setValue(0.6);
    opacity.setValue(1);

    playBeep(i);

    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 4, tension: 80, useNativeDriver: true }),
      Animated.sequence([
        Animated.delay(700),
        Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver: true }),
      ]),
    ]).start(() => {
      if (skipped.current) return;
      if (i >= 3) { onComplete(); return; }
      runStep(i + 1);
    });
  }

  function skip() {
    skipped.current = true;
    onComplete();
  }

  return (
    <TouchableWithoutFeedback onPress={skip}>
      <View style={styles.overlay}>
        <Animated.Text style={[styles.number, { transform: [{ scale }], opacity }]}>
          {labels[step]}
        </Animated.Text>
        <Text style={styles.hint}>Tap to skip</Text>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.recordingBg,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  number: {
    fontFamily: fonts.sansRegular,
    fontSize: 140,
    color: colors.signal,
    letterSpacing: -4,
  },
  hint: {
    position: 'absolute',
    bottom: 60,
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    color: 'rgba(255,255,255,0.3)',
    letterSpacing: 0.5,
  },
});
