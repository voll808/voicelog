import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, TextInput, StyleSheet,
  ScrollView, Alert, ActivityIndicator, Animated, Easing,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Audio, AVPlaybackStatus } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/constants/ThemeContext';
import { type ThemeMode, typography, spacing, radius, makeCard } from '@/constants/theme';
import { Play, Pause } from '@/components/icons';
import { RatingSlider } from '@/components/RatingSlider';
import { MilestoneModal } from '@/components/MilestoneModal';
import { useAppStore } from '@/store/useAppStore';
import { insertSession } from '@/db/database';
import { recordSessionAndUpdateStreak, todayStr } from '@/utils/streak';
import { checkChallengeProgress } from '@/utils/challenge';
import type { Session, MilestoneResult } from '@/types';

function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toString().padStart(2, '0')}`;
}

function makeStyles(c: ReturnType<typeof useTheme>['colors'], mode: ThemeMode) {
  const cardBase = makeCard(c, mode);
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    scroll: { flex: 1 },
    content: { padding: spacing.xl, paddingBottom: spacing.sm },
    header: { marginBottom: spacing.md },
    title: { ...typography.h1, color: c.textPrimary, marginBottom: 2 },
    subtitle: { ...typography.caption, color: c.coach },
    promptText: {
      ...typography.body, color: c.textSecondary,
      marginBottom: spacing.xl, fontStyle: 'italic',
    },
    player: { flexDirection: 'row', alignItems: 'center', ...cardBase, gap: 14, marginBottom: spacing.lg },
    playPause: {
      width: 44, height: 44, borderRadius: 22,
      backgroundColor: c.signal, justifyContent: 'center', alignItems: 'center',
    },
    playPauseDisabled: { backgroundColor: c.slate100 },
    progressArea: { flex: 1 },
    progressTrackTouchable: { marginBottom: 6 },
    progressTrackBg: {
      height: 4, backgroundColor: c.slate100, borderRadius: 2, overflow: 'hidden',
    },
    progressFill: { height: 4, backgroundColor: c.signal, borderRadius: 2 },
    timeRow: { flexDirection: 'row', justifyContent: 'space-between' },
    timeText: { ...typography.caption, color: c.textTertiary, fontVariant: ['tabular-nums'] as any },
    skipBtn: {
      flexDirection: 'row', alignSelf: 'center' as any,
      backgroundColor: c.surface, borderRadius: radius.pill,
      paddingVertical: 10, paddingHorizontal: spacing.lg,
      borderWidth: 0.5, borderColor: c.border, marginBottom: spacing.lg,
    },
    skipBtnText: { ...typography.label, color: c.textPrimary },
    lockBanner: {
      backgroundColor: c.surfaceAlt, borderRadius: radius.md,
      borderWidth: 0.5, borderColor: c.border,
      paddingVertical: 10, paddingHorizontal: 14,
      marginBottom: spacing.xl, alignItems: 'center',
    },
    lockText: { ...typography.caption, color: c.textSecondary },
    ratingsSection: { ...cardBase, marginBottom: spacing.lg },
    reflectionSection: { marginBottom: spacing.xl },
    reflectionLabel: { ...typography.label, color: c.textPrimary, marginBottom: spacing.sm },
    reflectionInput: {
      ...typography.body, color: c.textPrimary,
      backgroundColor: c.surface, borderRadius: radius.md,
      padding: 14, borderWidth: 0.5, borderColor: c.border,
    },
    inputDisabled: { opacity: 0.4 },
    saveButton: {
      backgroundColor: c.signal, borderRadius: radius.lg,
      paddingVertical: 18, alignItems: 'center',
    },
    saveButtonDisabled: { backgroundColor: c.slate100 },
    saveButtonText: { ...typography.button, fontSize: 16, color: c.ink },
  });
}

export default function PlaybackScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();
  const styles = useMemo(() => makeStyles(colors, mode), [colors, mode]);
  const { pendingSession, setPendingSession, refreshStreak, settings } = useAppStore();

  const soundRef = useRef<Audio.Sound | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionMs, setPositionMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [hasListenedBack, setHasListenedBack] = useState(false);

  const [clarity, setClarity] = useState(0);
  const [confidence, setConfidence] = useState(0);
  const [pace, setPace] = useState(0);
  const [reflection, setReflection] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [milestone, setMilestone] = useState<MilestoneResult | null>(null);

  // Smooth progress animation
  const progressAnim = useRef(new Animated.Value(0)).current;
  const progressAnimRef = useRef<Animated.CompositeAnimation | null>(null);

  // Track whether auto-skip was already applied so a settings-load
  // after mount doesn't trigger it a second time.
  const autoSkipApplied = useRef(false);

  useEffect(() => {
    if (!pendingSession?.audioFilePath) {
      router.back();
      return;
    }
    loadSound(pendingSession.audioFilePath);
    return () => {
      progressAnimRef.current?.stop();
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  // React to settings once they're available (handles the rare case
  // where settings loads a moment after this screen mounts).
  useEffect(() => {
    if (autoSkipApplied.current) return;
    if (settings?.autoSkipPlayback === true) {
      autoSkipApplied.current = true;
      setHasListenedBack(true);
    }
  }, [settings?.autoSkipPlayback]);

  // Drive smooth progress bar
  useEffect(() => {
    progressAnimRef.current?.stop();
    if (isPlaying && durationMs > 0) {
      const remaining = durationMs - positionMs;
      if (remaining <= 0) return;
      const startValue = positionMs / durationMs;
      progressAnim.setValue(startValue);
      progressAnimRef.current = Animated.timing(progressAnim, {
        toValue: 1,
        duration: remaining,
        easing: Easing.linear,
        useNativeDriver: false,
      });
      progressAnimRef.current.start();
    } else {
      // Snap to current position when paused
      if (durationMs > 0) progressAnim.setValue(positionMs / durationMs);
    }
  }, [isPlaying, durationMs]);

  async function loadSound(uri: string) {
    await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
    const { sound } = await Audio.Sound.createAsync(
      { uri },
      { shouldPlay: false },
      onPlaybackStatus
    );
    soundRef.current = sound;
    setIsLoaded(true);
  }

  function onPlaybackStatus(status: AVPlaybackStatus) {
    if (!status.isLoaded) return;
    setIsPlaying(status.isPlaying);
    setPositionMs(status.positionMillis);
    if (status.durationMillis) setDurationMs(status.durationMillis);

    if (
      !hasListenedBack &&
      status.durationMillis &&
      status.positionMillis >= status.durationMillis * 0.95
    ) {
      setHasListenedBack(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    if (status.didJustFinish) {
      setIsPlaying(false);
      setHasListenedBack(true);
      progressAnim.setValue(1);
    }
  }

  async function togglePlay() {
    const sound = soundRef.current;
    if (!sound) return;
    if (isPlaying) {
      await sound.pauseAsync();
    } else {
      if (durationMs > 0 && positionMs >= durationMs - 200) {
        await sound.setPositionAsync(0);
        progressAnim.setValue(0);
      }
      await sound.playAsync();
    }
  }

  async function seek(ratio: number) {
    const sound = soundRef.current;
    if (!sound || !durationMs) return;
    const newPos = Math.floor(ratio * durationMs);
    progressAnimRef.current?.stop();
    progressAnim.setValue(ratio);
    await sound.setPositionAsync(newPos);
    if (isPlaying) {
      const remaining = durationMs - newPos;
      progressAnimRef.current = Animated.timing(progressAnim, {
        toValue: 1,
        duration: remaining,
        easing: Easing.linear,
        useNativeDriver: false,
      });
      progressAnimRef.current.start();
    }
  }

  async function handleSkip() {
    progressAnimRef.current?.stop();
    await soundRef.current?.stopAsync().catch(() => {});
    setIsPlaying(false);
    setHasListenedBack(true);
  }

  const ratingsComplete = clarity > 0 && confidence > 0 && pace > 0;
  const canSave = hasListenedBack && ratingsComplete;

  async function handleSave() {
    if (!canSave || !pendingSession || isSaving) return;
    setIsSaving(true);
    try {
      progressAnimRef.current?.stop();
      await soundRef.current?.stopAsync();
      const session: Session = {
        id: uuid(),
        promptId: pendingSession.promptId,
        promptText: pendingSession.promptText,
        audioFilePath: pendingSession.audioFilePath!,
        durationSeconds: pendingSession.durationSeconds,
        recordedAt: new Date().toISOString(),
        clarity, confidence, pace,
        reflectionText: reflection.trim() || null,
        listenedBack: true,
        prepBullets: pendingSession.prepBullets ?? null,
      };
      await insertSession(session);
      const today = todayStr();
      const result = await recordSessionAndUpdateStreak(today);
      await checkChallengeProgress(today);
      await refreshStreak();
      setPendingSession(null);
      if (result.milestone) {
        setMilestone(result);
      } else {
        router.replace('/(tabs)');
      }
    } catch {
      Alert.alert('Error', 'Could not save session.');
      setIsSaving(false);
    }
  }

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  if (!pendingSession) return null;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>Listen back</Text>
          {!hasListenedBack && <Text style={styles.subtitle}>Listen before rating</Text>}
        </View>

        <Text style={styles.promptText} numberOfLines={3}>
          {pendingSession.promptText}
        </Text>

        {/* Audio player */}
        <View style={styles.player}>
          <TouchableOpacity
            style={[styles.playPause, !isLoaded && styles.playPauseDisabled]}
            onPress={togglePlay}
            disabled={!isLoaded}
            activeOpacity={0.8}
          >
            {!isLoaded ? (
              <ActivityIndicator color={colors.ink} />
            ) : isPlaying ? (
              <Pause size={32} color={colors.ink} />
            ) : (
              <Play size={32} color={colors.ink} />
            )}
          </TouchableOpacity>

          <View style={styles.progressArea}>
            <TouchableOpacity
              style={styles.progressTrackTouchable}
              onPress={(e) => seek(e.nativeEvent.locationX / 240)}
              activeOpacity={1}
            >
              <View style={styles.progressTrackBg}>
                <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
              </View>
            </TouchableOpacity>
            <View style={styles.timeRow}>
              <Text style={styles.timeText}>{formatTime(positionMs)}</Text>
              <Text style={styles.timeText}>{formatTime(durationMs)}</Text>
            </View>
          </View>
        </View>

        {/* Skip listen-back */}
        {!hasListenedBack && (
          <TouchableOpacity style={styles.skipBtn} onPress={handleSkip} activeOpacity={0.75}>
            <Text style={styles.skipBtnText}>Skip listen-back</Text>
          </TouchableOpacity>
        )}

        {!hasListenedBack && (
          <View style={styles.lockBanner}>
            <Text style={styles.lockText}>Ratings unlock after playback completes</Text>
          </View>
        )}

        {/* Ratings */}
        <View style={styles.ratingsSection}>
          <RatingSlider
            label="Clarity"
            sublabel="Were your words precise and easy to follow?"
            value={clarity}
            color={colors.pulse}
            disabled={!hasListenedBack}
            onChange={setClarity}
          />
          <RatingSlider
            label="Confidence"
            sublabel="Did your voice carry authority and ease?"
            value={confidence}
            color={colors.coach}
            disabled={!hasListenedBack}
            onChange={setConfidence}
          />
          <RatingSlider
            label="Pace"
            sublabel="Did you speak at a rhythm that felt natural?"
            value={pace}
            color={colors.signal}
            disabled={!hasListenedBack}
            onChange={setPace}
          />
        </View>

        {/* Reflection */}
        <View style={styles.reflectionSection}>
          <Text style={styles.reflectionLabel}>What did I notice?</Text>
          <TextInput
            style={[styles.reflectionInput, !hasListenedBack && styles.inputDisabled]}
            placeholder="Optional — one line"
            placeholderTextColor={colors.textTertiary}
            value={reflection}
            onChangeText={(t) => setReflection(t.slice(0, 120))}
            maxLength={120}
            editable={hasListenedBack}
            returnKeyType="done"
          />
        </View>

        <TouchableOpacity
          style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={!canSave || isSaving}
          activeOpacity={0.85}
        >
          <Text style={styles.saveButtonText}>
            {isSaving ? 'Saving…' : 'Save session'}
          </Text>
        </TouchableOpacity>

        <View style={{ height: Math.max(insets.bottom, 16) }} />
      </ScrollView>

      {milestone && (
        <MilestoneModal
          milestone={milestone.milestone}
          day1Session={milestone.day1Session}
          day15Session={milestone.day15Session}
          onDismiss={() => {
            setMilestone(null);
            router.replace('/(tabs)');
          }}
        />
      )}
    </SafeAreaView>
  );
}
