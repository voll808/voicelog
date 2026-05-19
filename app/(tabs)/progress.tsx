import React, { useState, useCallback, useRef, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Alert, Animated, Easing,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Audio, AVPlaybackStatus } from 'expo-av';
import { useTheme } from '@/constants/ThemeContext';
import { type ThemeMode, fonts, typography, spacing, radius, makeCard } from '@/constants/theme';
import { ArrowUp, ArrowDown } from 'lucide-react-native';
import { TrendChart } from '@/components/TrendChart';
import { CalendarHeatmap } from '@/components/CalendarHeatmap';
import { useAppStore } from '@/store/useAppStore';
import {
  getAllSessions, getStreakState, getActiveChallenge,
  getAllChallenges, getChallengeDaysCompleted,
} from '@/db/database';
import { startChallenge, CHALLENGE_SUBTITLES } from '@/utils/challenge';
import { Play, Pause } from '@/components/icons';
import type { Session, StreakState, Challenge, ChallengeLength } from '@/types';

function makeStyles(c: ReturnType<typeof useTheme>['colors'], mode: ThemeMode) {
  const cardBase = makeCard(c, mode);
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    scroll: { flex: 1 },
    content: { padding: spacing.xl, paddingBottom: 48 },
    heading: { ...typography.h1, color: c.textPrimary, marginBottom: spacing.xl },
    statsCard: { flexDirection: 'row', ...cardBase, marginBottom: spacing.lg },
    statBox: { flex: 1, alignItems: 'center' },
    statValue: { ...typography.dataLarge, color: c.textPrimary },
    statLabel: { ...typography.sectionHeader, color: c.textTertiary, marginTop: spacing.xs },
    divider: { width: 1, backgroundColor: c.border, marginHorizontal: spacing.xs },
    insightRow: { flexDirection: 'row', ...cardBase, marginBottom: spacing.lg },
    insightBox: { flex: 1, alignItems: 'center' },
    insightValue: {
      fontFamily: fonts.sansSemibold, fontSize: 20, lineHeight: 24,
      color: c.textPrimary, fontVariant: ['tabular-nums'] as any,
    },
    insightLabel: { ...typography.sectionHeader, color: c.textTertiary, marginTop: spacing.xs },
    wowRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    insightDivider: { width: 1, backgroundColor: c.border, marginHorizontal: spacing.xs },
    section: { ...cardBase, marginBottom: spacing.lg },
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
    sectionTitle: { ...typography.h2, color: c.textPrimary, marginBottom: spacing.md },
    challengeLabel: { ...typography.h3, color: c.textPrimary, marginBottom: 10 },
    progressTrack: {
      height: 8, backgroundColor: c.slate100,
      borderRadius: 4, overflow: 'hidden', marginBottom: spacing.sm,
    },
    progressFill: { height: 8, backgroundColor: c.signal, borderRadius: 4 },
    challengeSub: { ...typography.caption, color: c.textSecondary },
    noChallengeText: { ...typography.body, color: c.textTertiary, marginBottom: spacing.md },
    startChallengeBtn: {
      backgroundColor: c.surfaceAlt, borderRadius: radius.md,
      paddingVertical: 10, alignItems: 'center',
      borderWidth: 0.5, borderColor: c.border,
    },
    startChallengeBtnText: { ...typography.button, color: c.signal },
    challengePicker: { gap: spacing.sm, marginTop: spacing.xs },
    challengeOption: {
      borderRadius: radius.md, padding: 14,
      borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surfaceAlt,
    },
    challengeOptionDays: { ...typography.label, color: c.textPrimary },
    challengeOptionSub: { ...typography.caption, color: c.textSecondary, marginTop: 2 },
    completedRow: {
      flexDirection: 'row', alignItems: 'center', gap: spacing.md,
      paddingVertical: spacing.sm, borderTopWidth: 0.5, borderTopColor: c.border,
    },
    completedIcon: { fontSize: 16, width: 24, textAlign: 'center' as any },
    completedMeta: { flex: 1 },
    completedLabel: { ...typography.label, color: c.textPrimary },
    completedDate: { ...typography.caption, color: c.textSecondary, marginTop: 2 },
    empty: { ...typography.body, color: c.textTertiary, textAlign: 'center' as any, paddingVertical: spacing.lg },
    sessionRow: {
      flexDirection: 'row', alignItems: 'center',
      paddingVertical: 10, borderTopWidth: 0.5, borderTopColor: c.border, gap: spacing.md,
    },
    playBtn: {
      width: 36, height: 36, borderRadius: 18,
      backgroundColor: c.surfaceAlt, justifyContent: 'center', alignItems: 'center',
      borderWidth: 0.5, borderColor: c.border,
    },
    playBtnActive: { backgroundColor: c.signal },
    sessionMeta: { flex: 1 },
    sessionDate: { ...typography.caption, color: c.textSecondary, marginBottom: 2 },
    sessionPrompt: { ...typography.label, color: c.textPrimary },
    sessionReflection: { ...typography.caption, color: c.textSecondary, fontStyle: 'italic', marginTop: 2 },
    ratingBubble: {
      width: 36, height: 36, borderRadius: 18,
      backgroundColor: c.surfaceAlt, justifyContent: 'center', alignItems: 'center',
      borderWidth: 0.5, borderColor: c.border,
    },
    ratingBubbleText: {
      fontFamily: fonts.sansSemibold, fontSize: 13, color: c.textPrimary,
      fontVariant: ['tabular-nums'] as any,
    },
  });
}

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();
  const styles = useMemo(() => makeStyles(colors, mode), [colors, mode]);
  const { streak, refreshChallenge } = useAppStore();
  const [allSessions, setAllSessions] = useState<Session[]>([]);
  const [activeDates, setActiveDates] = useState<Set<string>>(new Set());
  const [streakState, setStreakState] = useState<StreakState | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<Challenge | null>(null);
  const [completedChallenges, setCompletedChallenges] = useState<Challenge[]>([]);
  const [challengeDays, setChallengeDays] = useState(0);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [showNewChallenge, setShowNewChallenge] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);
  const barAnim = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      load();
      return () => {
        soundRef.current?.unloadAsync().catch(() => {});
        soundRef.current = null;
        setPlayingId(null);
      };
    }, [])
  );

  async function load() {
    const [sessions, s, challenge, allChallenges] = await Promise.all([
      getAllSessions(), getStreakState(), getActiveChallenge(), getAllChallenges(),
    ]);
    setAllSessions(sessions);
    setActiveDates(new Set(sessions.map((s) => s.recordedAt.split('T')[0])));
    setStreakState(s);
    setActiveChallenge(challenge);
    setCompletedChallenges(allChallenges.filter((c) => c.status !== 'active'));

    if (challenge) {
      const days = await getChallengeDaysCompleted(challenge.startDate);
      setChallengeDays(days);
      barAnim.setValue(0);
      Animated.timing(barAnim, {
        toValue: Math.min(days / challenge.length, 1),
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    }
  }

  async function handleStartChallenge(length: ChallengeLength) {
    await startChallenge(length);
    await refreshChallenge();
    setShowNewChallenge(false);
    load();
  }

  async function togglePlay(session: Session) {
    if (playingId === session.id) {
      await soundRef.current?.pauseAsync();
      setPlayingId(null);
      return;
    }
    await soundRef.current?.unloadAsync().catch(() => {});
    soundRef.current = null;
    try {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false, playsInSilentModeIOS: true });
      const { sound } = await Audio.Sound.createAsync(
        { uri: session.audioFilePath }, { shouldPlay: true },
        (status: AVPlaybackStatus) => {
          if (status.isLoaded && status.didJustFinish) setPlayingId(null);
        }
      );
      soundRef.current = sound;
      setPlayingId(session.id);
    } catch { Alert.alert('Playback error', 'Could not play this recording.'); }
  }

  const current = streakState?.currentStreak ?? streak?.currentStreak ?? 0;
  const longest = streakState?.longestStreak ?? streak?.longestStreak ?? 0;
  const challengePercent = activeChallenge ? Math.min(challengeDays / activeChallenge.length, 1) : 0;

  function avgScore(sessions: Session[]): number {
    const rated = sessions.filter(s => s.clarity && s.confidence && s.pace);
    if (!rated.length) return 0;
    return rated.reduce((acc, s) => acc + (s.clarity! + s.confidence! + s.pace!) / 3, 0) / rated.length;
  }
  const personalBest = allSessions.length
    ? Math.max(...allSessions.filter(s => s.clarity && s.confidence && s.pace)
        .map(s => (s.clarity! + s.confidence! + s.pace!) / 3), 0)
    : 0;
  const cutoff7 = new Date(); cutoff7.setDate(cutoff7.getDate() - 7);
  const cutoff14 = new Date(); cutoff14.setDate(cutoff14.getDate() - 14);
  const last7 = allSessions.filter(s => new Date(s.recordedAt) >= cutoff7);
  const prev7 = allSessions.filter(s => new Date(s.recordedAt) >= cutoff14 && new Date(s.recordedAt) < cutoff7);
  const avg7 = avgScore(last7), avgPrev7 = avgScore(prev7);
  const wowChange = avgPrev7 > 0 ? ((avg7 - avgPrev7) / avgPrev7) * 100 : 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 20) + 28 }]} showsVerticalScrollIndicator={false}>
        <Text style={styles.heading}>Progress</Text>

        <View style={styles.statsCard}>
          <StatBox value={current} label="streak" styles={styles} />
          <View style={styles.divider} />
          <StatBox value={longest} label="best" styles={styles} />
          <View style={styles.divider} />
          <StatBox value={allSessions.length} label="sessions" styles={styles} />
        </View>

        {allSessions.length >= 2 && (
          <View style={styles.insightRow}>
            <View style={styles.insightBox}>
              <Text style={styles.insightValue}>{personalBest.toFixed(1)}</Text>
              <Text style={styles.insightLabel}>Personal best</Text>
            </View>
            <View style={styles.insightDivider} />
            <View style={styles.insightBox}>
              <Text style={styles.insightValue}>{current}</Text>
              <Text style={styles.insightLabel}>Current streak</Text>
            </View>
            <View style={styles.insightDivider} />
            <View style={styles.insightBox}>
              <View style={styles.wowRow}>
                {wowChange >= 0
                  ? <ArrowUp size={14} color={colors.signal} strokeWidth={2.5} />
                  : <ArrowDown size={14} color={colors.slate400} strokeWidth={2.5} />
                }
                <Text style={[styles.insightValue, { color: wowChange >= 0 ? colors.signal : colors.slate400 }]}>
                  {Math.abs(wowChange).toFixed(0)}%
                </Text>
              </View>
              <Text style={styles.insightLabel}>vs last week</Text>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Active Challenge</Text>
          {activeChallenge ? (
            <>
              <Text style={styles.challengeLabel}>
                Day {Math.min(challengeDays, activeChallenge.length)} of {activeChallenge.length}
              </Text>
              <View style={styles.progressTrack}>
                <Animated.View
                  style={[styles.progressFill, { width: barAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
                />
              </View>
              <Text style={styles.challengeSub}>
                {CHALLENGE_SUBTITLES[activeChallenge.length as ChallengeLength]}
                {challengePercent >= 1 ? ' — Complete! 🎉' : ''}
              </Text>
            </>
          ) : (
            <View>
              <Text style={styles.noChallengeText}>No active challenge.</Text>
              {!showNewChallenge ? (
                <TouchableOpacity style={styles.startChallengeBtn} onPress={() => setShowNewChallenge(true)}>
                  <Text style={styles.startChallengeBtnText}>Start a new challenge</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.challengePicker}>
                  {([7, 14, 30] as ChallengeLength[]).map((len) => (
                    <TouchableOpacity key={len} style={styles.challengeOption} onPress={() => handleStartChallenge(len)} activeOpacity={0.75}>
                      <Text style={styles.challengeOptionDays}>{len} days</Text>
                      <Text style={styles.challengeOptionSub}>{CHALLENGE_SUBTITLES[len]}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>

        {completedChallenges.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Completed Challenges</Text>
            {completedChallenges.map((c) => (
              <View key={c.id} style={styles.completedRow}>
                <Text style={[styles.completedIcon, { color: c.status === 'completed' ? colors.signal : colors.slate400 }]}>
                  {c.status === 'completed' ? '✓' : '✗'}
                </Text>
                <View style={styles.completedMeta}>
                  <Text style={styles.completedLabel}>
                    {c.length}-day challenge{c.status === 'completed' ? '' : ' (not completed)'}
                  </Text>
                  <Text style={styles.completedDate}>
                    Started {new Date(c.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    {c.completedDate ? ` · Finished ${new Date(c.completedDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : ''}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}

        <TrendChart sessions={allSessions} />

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Practice history</Text>
          <CalendarHeatmap activeDates={activeDates} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recordings</Text>
          {allSessions.length === 0 ? (
            <Text style={styles.empty}>No recordings yet.</Text>
          ) : (
            allSessions.map((session) => (
              <SessionRow
                key={session.id}
                session={session}
                isPlaying={playingId === session.id}
                onTogglePlay={() => togglePlay(session)}
                styles={styles}
                colors={colors}
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatBox({ value, label, styles }: { value: number; label: string; styles: ReturnType<typeof makeStyles> }) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function SessionRow({ session, isPlaying, onTogglePlay, styles, colors }: {
  session: Session; isPlaying: boolean; onTogglePlay: () => void;
  styles: ReturnType<typeof makeStyles>; colors: ReturnType<typeof useTheme>['colors'];
}) {
  const avg = session.clarity && session.confidence && session.pace
    ? ((session.clarity + session.confidence + session.pace) / 3).toFixed(1)
    : null;
  const dateLabel = new Date(session.recordedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return (
    <View style={styles.sessionRow}>
      <TouchableOpacity style={[styles.playBtn, isPlaying && styles.playBtnActive]} onPress={onTogglePlay} activeOpacity={0.8}>
        {isPlaying
          ? <Pause size={20} color={colors.ink} />
          : <Play size={20} color={colors.textSecondary} />
        }
      </TouchableOpacity>
      <View style={styles.sessionMeta}>
        <Text style={styles.sessionDate}>{dateLabel}</Text>
        <Text style={styles.sessionPrompt} numberOfLines={1}>{session.promptText}</Text>
        {session.reflectionText && (
          <Text style={styles.sessionReflection} numberOfLines={1}>"{session.reflectionText}"</Text>
        )}
      </View>
      {avg && (
        <View style={styles.ratingBubble}>
          <Text style={styles.ratingBubbleText}>{avg}</Text>
        </View>
      )}
    </View>
  );
}
