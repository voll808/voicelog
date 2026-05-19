import React, { useMemo, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Audio } from 'expo-av';
import { useTheme } from '@/constants/ThemeContext';
import { fonts, typography, spacing, radius } from '@/constants/theme';
import { Logo } from '@/components/Logo';
import { useAppStore } from '@/store/useAppStore';
import { startChallenge, CHALLENGE_SUBTITLES } from '@/utils/challenge';
import type { TrainingFocus, ChallengeLength } from '@/types';
import { requestNotificationPermission, scheduleDailyReminder } from '@/utils/notifications';

const FOCUS_OPTIONS: { value: TrainingFocus; label: string; description: string }[] = [
  { value: 'interviews', label: 'Job Interviews', description: 'Answer questions with clarity and confidence' },
  { value: 'presentations', label: 'Presentations', description: 'Speak to rooms, cameras, and audiences' },
  { value: 'everyday', label: 'Everyday Articulation', description: 'Communicate more clearly in daily life' },
  { value: 'confidence', label: 'Confidence in General', description: 'Find your voice and own it' },
];
const CHALLENGE_OPTIONS: { value: ChallengeLength }[] = [
  { value: 7 }, { value: 14 }, { value: 30 },
];

function makeStyles(c: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    container: { flex: 1, padding: spacing.xl, justifyContent: 'space-between' },
    header: { paddingTop: spacing.lg },
    backBtn: { marginBottom: spacing.md },
    backText: { ...typography.body, color: c.textSecondary },
    heading: { ...typography.h1, color: c.textPrimary, lineHeight: 34, marginBottom: 10, marginTop: spacing.xl },
    subheading: { ...typography.body, color: c.textSecondary },
    options: { gap: 10, flex: 1, justifyContent: 'center' },
    option: {
      backgroundColor: c.surface, borderRadius: radius.lg,
      padding: 18, borderWidth: 0.5, borderColor: c.border,
    },
    optionSelected: { borderColor: c.signal, borderWidth: 2 },
    optionLabel: { ...typography.label, color: c.textPrimary, marginBottom: 3 },
    optionLabelSelected: { color: c.signal },
    optionDesc: { ...typography.caption, color: c.textSecondary },
    cta: {
      backgroundColor: c.signal, borderRadius: radius.lg,
      paddingVertical: 18, alignItems: 'center', marginBottom: spacing.sm,
    },
    ctaDisabled: { backgroundColor: c.slate100 },
    ctaText: { ...typography.button, fontSize: 16, color: c.ink },
    stepIndicator: { ...typography.caption, color: c.textTertiary, textAlign: 'center', marginBottom: spacing.xs },
  });
}

export default function Onboarding() {
  const router = useRouter();
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { setTrainingFocus, setOnboarded, refreshChallenge } = useAppStore();

  const [step, setStep] = useState<1 | 2>(1);
  const [selectedFocus, setSelectedFocus] = useState<TrainingFocus | null>(null);
  const [selectedLength, setSelectedLength] = useState<ChallengeLength | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleChallengeStart() {
    if (!selectedFocus || !selectedLength || loading) return;
    setLoading(true);
    const { status: micStatus } = await Audio.requestPermissionsAsync();
    if (micStatus !== 'granted') {
      Alert.alert('Microphone required', 'VoiceLog needs microphone access to record your sessions.', [{ text: 'OK' }]);
      setLoading(false);
      return;
    }
    const notifGranted = await requestNotificationPermission();
    if (notifGranted) await scheduleDailyReminder('09:00');
    await setTrainingFocus(selectedFocus);
    await startChallenge(selectedLength);
    await refreshChallenge();
    await setOnboarded();
    router.replace('/(tabs)');
  }

  if (step === 1) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Logo variant="lockup" size={22} />
            <Text style={styles.heading}>What are you training for?</Text>
            <Text style={styles.subheading}>
              This shapes the prompts you practice with — you can change it any time.
            </Text>
          </View>
          <View style={styles.options}>
            {FOCUS_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.option, selectedFocus === opt.value && styles.optionSelected]}
                onPress={() => setSelectedFocus(opt.value)}
                activeOpacity={0.75}
              >
                <Text style={[styles.optionLabel, selectedFocus === opt.value && styles.optionLabelSelected]}>
                  {opt.label}
                </Text>
                <Text style={styles.optionDesc}>{opt.description}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[styles.cta, !selectedFocus && styles.ctaDisabled]}
            onPress={() => selectedFocus && setStep(2)}
            disabled={!selectedFocus}
            activeOpacity={selectedFocus ? 0.85 : 1}
          >
            <Text style={styles.ctaText}>Next →</Text>
          </TouchableOpacity>
          <Text style={styles.stepIndicator}>1 of 2</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setStep(1)} style={styles.backBtn}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.heading}>Commit to a challenge.</Text>
          <Text style={styles.subheading}>
            Pick a length. Miss a day and the challenge resets — but your streak is separate and survives.
          </Text>
        </View>
        <View style={styles.options}>
          {CHALLENGE_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[styles.option, selectedLength === opt.value && styles.optionSelected]}
              onPress={() => setSelectedLength(opt.value)}
              activeOpacity={0.75}
            >
              <Text style={[styles.optionLabel, selectedLength === opt.value && styles.optionLabelSelected]}>
                {opt.value} days
              </Text>
              <Text style={styles.optionDesc}>{CHALLENGE_SUBTITLES[opt.value]}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          style={[styles.cta, !selectedLength && styles.ctaDisabled]}
          onPress={handleChallengeStart}
          disabled={!selectedLength || loading}
          activeOpacity={selectedLength ? 0.85 : 1}
        >
          <Text style={styles.ctaText}>{loading ? 'Setting up…' : 'Start practicing'}</Text>
        </TouchableOpacity>
        <Text style={styles.stepIndicator}>2 of 2</Text>
      </View>
    </SafeAreaView>
  );
}
