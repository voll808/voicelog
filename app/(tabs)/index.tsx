import React, { useCallback, useMemo, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Modal, Pressable, Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { useTheme } from '@/constants/ThemeContext';
import { type ThemeMode, fonts, typography, spacing, radius, makeCard } from '@/constants/theme';
import { Logo } from '@/components/Logo';
import { Flame, Stop } from '@/components/icons';
import { RotateCw, ChevronDown, Lock, X } from 'lucide-react-native';
import { useAppStore } from '@/store/useAppStore';
import { buildThemeLockExpiry } from '@/prompts/rotation';
import { getTodaySessions } from '@/db/database';
import type { Session, ThemeLockCategory } from '@/types';

const MAX_SWAPS = 3;

const LOCK_CATEGORIES: { value: ThemeLockCategory; label: string }[] = [
  { value: 'all', label: 'All themes' },
  { value: 'interviews', label: 'Interviews' },
  { value: 'presentations', label: 'Presentations' },
  { value: 'everyday', label: 'Everyday' },
  { value: 'storytelling', label: 'Storytelling' },
  { value: 'persuasion', label: 'Persuasion' },
  { value: 'custom', label: 'My Prompts' },
];

function makeStyles(c: ReturnType<typeof useTheme>['colors'], mode: ThemeMode) {
  const cardBase = makeCard(c, mode);
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    content: { padding: spacing.xl, alignItems: 'center', minHeight: '100%' as any },
    topBar: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      width: '100%', marginBottom: spacing.lg,
    },
    streakBadge: {
      flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
      backgroundColor: c.surface, borderRadius: radius.sm,
      paddingHorizontal: spacing.md, paddingVertical: 6,
      borderWidth: 0.5, borderColor: c.border,
    },
    streakCount: { ...typography.label, color: c.coach, fontVariant: ['tabular-nums'] as any },
    welcomeBack: { ...typography.caption, color: c.textSecondary, marginBottom: spacing.md, alignSelf: 'flex-start' as any },
    sessionCount: { ...typography.caption, color: c.signal, fontFamily: fonts.sansSemibold, alignSelf: 'flex-start' as any, marginBottom: spacing.sm },
    challengeFailBanner: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      width: '100%', backgroundColor: c.destructiveBg, borderRadius: radius.md,
      padding: spacing.md, marginBottom: spacing.md,
    },
    challengeFailText: { ...typography.caption, flex: 1, color: c.coach, lineHeight: 18 },
    lockRow: { alignSelf: 'flex-start' as any, marginBottom: spacing.md },
    lockChip: {
      backgroundColor: c.surface, borderRadius: radius.md,
      paddingHorizontal: 14, paddingVertical: spacing.sm,
      borderWidth: 0.5, borderColor: c.border,
    },
    lockChipActive: { borderColor: c.signal },
    lockChipInner: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    lockChipText: { ...typography.label, color: c.textSecondary },
    lockChipTextActive: { color: c.signal },
    promptCard: { width: '100%', ...cardBase, marginBottom: spacing.md },
    promptLabel: { ...typography.sectionHeader, color: c.textTertiary, marginBottom: 14 },
    promptText: {
      ...typography.displayPrompt, color: c.textPrimary, marginBottom: spacing.lg,
    },
    promptCategory: { ...typography.caption, color: c.textTertiary },
    completedCard: {
      width: '100%', backgroundColor: c.surface,
      borderRadius: radius.lg, padding: spacing.xl, marginBottom: spacing.xl,
      borderWidth: 1.5, borderColor: c.signal,
    },
    completedHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 14 },
    completedCheck: { fontSize: 20, color: c.signal },
    completedLabel: { ...typography.label, color: c.signal, flex: 1 },
    completedScore: { ...typography.h2, color: c.textPrimary, fontVariant: ['tabular-nums'] as any },
    completedButtons: { flexDirection: 'row', gap: 10, marginBottom: spacing.md },
    viewResultsBtn: {
      flex: 1, backgroundColor: c.surfaceAlt,
      borderRadius: radius.md, paddingVertical: 11, alignItems: 'center',
    },
    viewResultsBtnText: { ...typography.button, color: c.textPrimary },
    practiceAgainBtn: {
      flex: 1, backgroundColor: c.signal,
      borderRadius: radius.md, paddingVertical: 11, alignItems: 'center',
    },
    practiceAgainBtnText: { ...typography.button, color: c.ink },
    swapRow: {
      flexDirection: 'row', alignItems: 'center', gap: 10,
      alignSelf: 'flex-start' as any, marginBottom: spacing.xl, width: '100%',
    },
    swapBtn: {
      backgroundColor: c.surface, borderRadius: radius.pill,
      paddingHorizontal: spacing.lg, paddingVertical: 10,
      borderWidth: 0.5, borderColor: c.border,
    },
    swapBtnDisabled: { opacity: 0.4 },
    swapBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    swapBtnText: { ...typography.label, color: c.textPrimary },
    swapBtnTextDisabled: { color: c.textTertiary },
    swapsLeft: { ...typography.caption, color: c.textTertiary },
    recordWrapper: {
      width: 116, height: 116,
      justifyContent: 'center', alignItems: 'center',
      marginBottom: spacing.sm,
    },
    recordHalo: {
      position: 'absolute', width: 116, height: 116,
      borderRadius: 58, backgroundColor: c.signal, opacity: 0.12,
    },
    recordButton: {
      width: 96, height: 96, borderRadius: 48,
      backgroundColor: c.signal, justifyContent: 'center', alignItems: 'center',
    },
    recordLabel: { ...typography.label, color: c.textPrimary, marginBottom: spacing.md },
    hint: { ...typography.caption, color: c.textSecondary, marginBottom: spacing.xxl },
    statsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
    stat: { alignItems: 'center' },
    statValue: { ...typography.dataLarge, color: c.textPrimary },
    statLabel: { ...typography.sectionHeader, color: c.textTertiary, marginTop: spacing.xs },
    statDivider: { width: 1, height: 28, backgroundColor: c.border },
    sheetBackdrop: { flex: 1, backgroundColor: c.overlay, justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: c.surface,
      borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: spacing.xl,
    },
    sheetTitle: { ...typography.h2, color: c.textPrimary, marginBottom: spacing.lg },
    sheetRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 10 },
    sheetRadio: {
      width: 20, height: 20, borderRadius: 10,
      borderWidth: 1.5, borderColor: c.slate400,
    },
    sheetRadioActive: { borderColor: c.signal, backgroundColor: c.signal },
    sheetRowLabel: { ...typography.body, color: c.textPrimary },
    scopeRow: { flexDirection: 'row', gap: 10, marginTop: spacing.md, marginBottom: spacing.sm },
    scopeBtn: {
      flex: 1, paddingVertical: 10, borderRadius: radius.md,
      backgroundColor: c.surfaceAlt, alignItems: 'center',
    },
    scopeBtnActive: { backgroundColor: c.signal },
    scopeBtnText: { ...typography.label, color: c.textSecondary },
    scopeBtnTextActive: { color: c.ink },
    sheetApply: {
      backgroundColor: c.signal, borderRadius: radius.lg,
      paddingVertical: 14, alignItems: 'center', marginTop: spacing.lg,
    },
    sheetApplyText: { ...typography.button, color: c.ink },
  });
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();
  const styles = useMemo(() => makeStyles(colors, mode), [colors, mode]);
  const {
    todayPrompt, streak, activeChallenge, challengeFailed,
    dismissChallengeFailed, refreshStreak, refreshChallenge,
    setPendingSession, swapPrompt, swapState, themeLock, setThemeLock, clearThemeLock,
  } = useAppStore();

  const [lockSheetOpen, setLockSheetOpen] = useState(false);
  const [lockScopeChoice, setLockScopeChoice] = useState<'day' | 'week'>('day');
  const [lockCatChoice, setLockCatChoice] = useState<ThemeLockCategory>('all');
  const [todaySessions, setTodaySessions] = useState<Session[]>([]);

  useFocusEffect(
    useCallback(() => {
      refreshStreak();
      refreshChallenge();
      getTodaySessions().then(setTodaySessions);
    }, [])
  );

  function handleRecord() {
    if (!todayPrompt) return;
    setPendingSession({
      promptId: todayPrompt.id,
      promptText: todayPrompt.text,
      audioFilePath: null,
      durationSeconds: 0,
      restartsUsed: 0,
      prepBullets: null,
    });
    router.push('/recording');
  }

  async function handleSwap() {
    const ok = await swapPrompt();
    if (!ok) Alert.alert('No swaps left', 'You\'ve used all 3 swaps for today.');
  }

  async function applyLock() {
    if (lockCatChoice === 'all') {
      await clearThemeLock();
    } else {
      await setThemeLock({
        category: lockCatChoice,
        scope: lockScopeChoice,
        expiresAt: buildThemeLockExpiry(lockScopeChoice),
      });
    }
    setLockSheetOpen(false);
  }

  const currentStreak = streak?.currentStreak ?? 0;
  const swapsUsed = swapState?.swapsUsed ?? 0;
  const swapsLeft = MAX_SWAPS - swapsUsed;
  const activeLock = themeLock && themeLock.category !== 'all' &&
    (!themeLock.expiresAt || new Date(themeLock.expiresAt) > new Date());
  const lockLabel = activeLock
    ? LOCK_CATEGORIES.find(c => c.value === themeLock?.category)?.label ?? 'Custom'
    : 'All themes';

  const completedToday = todaySessions.length > 0;
  const todayAvgScore = completedToday
    ? todaySessions
        .filter(s => s.clarity && s.confidence && s.pace)
        .map(s => ((s.clarity! + s.confidence! + s.pace!) / 3))
        .reduce((a, b, _, arr) => a + b / arr.length, 0)
    : 0;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 20) + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top bar */}
        <View style={styles.topBar}>
          <Logo variant="lockup" size={22} />
          {currentStreak > 0 && (
            <View style={styles.streakBadge}>
              <Flame size={14} color={colors.coach} />
              <Text style={styles.streakCount}>{currentStreak}</Text>
            </View>
          )}
        </View>

        {currentStreak === 0 && streak?.longestStreak !== undefined && streak.longestStreak > 0 && (
          <Text style={styles.welcomeBack}>Welcome back. Day 1.</Text>
        )}

        {challengeFailed && (
          <View style={styles.challengeFailBanner}>
            <Text style={styles.challengeFailText}>Your challenge ended. Start a new one in Progress.</Text>
            <TouchableOpacity onPress={dismissChallengeFailed} style={{ paddingLeft: 10 }}>
              <X size={16} color={colors.textTertiary} strokeWidth={2} />
            </TouchableOpacity>
          </View>
        )}

        {todaySessions.length > 1 && (
          <Text style={styles.sessionCount}>{todaySessions.length} sessions today</Text>
        )}

        {/* Theme lock chip */}
        <View style={styles.lockRow}>
          <TouchableOpacity
            style={[styles.lockChip, activeLock && styles.lockChipActive]}
            onPress={() => {
              setLockCatChoice(themeLock?.category ?? 'all');
              setLockScopeChoice(themeLock?.scope ?? 'day');
              setLockSheetOpen(true);
            }}
            activeOpacity={0.75}
          >
            <View style={styles.lockChipInner}>
              {activeLock && <Lock size={12} color={colors.signal} strokeWidth={2} />}
              <Text style={[styles.lockChipText, activeLock && styles.lockChipTextActive]}>
                {lockLabel}
              </Text>
              <ChevronDown size={14} color={activeLock ? colors.signal : colors.textTertiary} strokeWidth={2} />
            </View>
          </TouchableOpacity>
        </View>

        {/* Today's prompt */}
        <View style={styles.promptCard}>
          <Text style={styles.promptLabel}>TODAY'S PROMPT</Text>
          <Text style={styles.promptText}>{todayPrompt?.text ?? 'Loading…'}</Text>
          <Text style={styles.promptCategory}>
            {todayPrompt?.category
              ? todayPrompt.category.charAt(0).toUpperCase() + todayPrompt.category.slice(1)
              : ''}
          </Text>
        </View>

        {completedToday ? (
          <View style={styles.completedCard}>
            <View style={styles.completedHeader}>
              <Text style={styles.completedCheck}>✓</Text>
              <Text style={styles.completedLabel}>Completed</Text>
              {todayAvgScore > 0 && (
                <Text style={styles.completedScore}>{todayAvgScore.toFixed(1)}/5</Text>
              )}
            </View>
            <View style={styles.completedButtons}>
              <TouchableOpacity
                style={styles.viewResultsBtn}
                onPress={() => router.push('/(tabs)/progress')}
                activeOpacity={0.8}
              >
                <Text style={styles.viewResultsBtnText}>View Results</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.practiceAgainBtn} onPress={handleRecord} activeOpacity={0.8}>
                <Text style={styles.practiceAgainBtnText}>Practice Again</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <>
            {/* Swap prompt */}
            <View style={styles.swapRow}>
              <TouchableOpacity
                style={[styles.swapBtn, swapsLeft === 0 && styles.swapBtnDisabled]}
                onPress={handleSwap}
                disabled={swapsLeft === 0}
                activeOpacity={0.75}
              >
                <View style={styles.swapBtnInner}>
                  <RotateCw size={16} color={swapsLeft === 0 ? colors.textTertiary : colors.textPrimary} strokeWidth={2} />
                  <Text style={[styles.swapBtnText, swapsLeft === 0 && styles.swapBtnTextDisabled]}>
                    Swap prompt
                  </Text>
                </View>
              </TouchableOpacity>
              <Text style={styles.swapsLeft}>
                {swapsLeft > 0 ? `${swapsLeft} swap${swapsLeft === 1 ? '' : 's'} left today` : 'No swaps left'}
              </Text>
            </View>

            {/* Record button */}
            <View style={styles.recordWrapper}>
              <View style={styles.recordHalo} />
              <TouchableOpacity style={styles.recordButton} onPress={handleRecord} activeOpacity={0.85}>
                <Stop size={32} color={colors.ink} />
              </TouchableOpacity>
            </View>
            <Text style={styles.recordLabel}>Record</Text>

            <Text style={styles.hint}>Speak for 1–2 minutes. Then listen back.</Text>
          </>
        )}

        {/* Stats row */}
        {streak && (
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statValue}>{currentStreak}</Text>
              <Text style={styles.statLabel}>streak</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statValue}>{streak.longestStreak}</Text>
              <Text style={styles.statLabel}>best</Text>
            </View>
            {activeChallenge && (
              <>
                <View style={styles.statDivider} />
                <View style={styles.stat}>
                  <Text style={styles.statValue}>
                    {Math.min(activeChallenge.currentDay ?? 0, activeChallenge.length)}/{activeChallenge.length}
                  </Text>
                  <Text style={styles.statLabel}>challenge</Text>
                </View>
              </>
            )}
          </View>
        )}
      </ScrollView>

      {/* Theme lock sheet */}
      <Modal visible={lockSheetOpen} transparent animationType="slide" onRequestClose={() => setLockSheetOpen(false)}>
        <Pressable style={styles.sheetBackdrop} onPress={() => setLockSheetOpen(false)}>
          <Pressable style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]} onPress={() => {}}>
            <Text style={styles.sheetTitle}>Theme lock</Text>
            {LOCK_CATEGORIES.map((cat) => (
              <TouchableOpacity key={cat.value} style={styles.sheetRow} onPress={() => setLockCatChoice(cat.value)}>
                <View style={[styles.sheetRadio, lockCatChoice === cat.value && styles.sheetRadioActive]} />
                <Text style={styles.sheetRowLabel}>{cat.label}</Text>
              </TouchableOpacity>
            ))}
            {lockCatChoice !== 'all' && (
              <View style={styles.scopeRow}>
                {(['day', 'week'] as const).map((scope) => (
                  <TouchableOpacity
                    key={scope}
                    style={[styles.scopeBtn, lockScopeChoice === scope && styles.scopeBtnActive]}
                    onPress={() => setLockScopeChoice(scope)}
                  >
                    <Text style={[styles.scopeBtnText, lockScopeChoice === scope && styles.scopeBtnTextActive]}>
                      {scope === 'day' ? 'For today' : 'For this week'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <TouchableOpacity style={styles.sheetApply} onPress={applyLock} activeOpacity={0.85}>
              <Text style={styles.sheetApplyText}>
                {lockCatChoice === 'all' ? 'Remove lock' : 'Apply'}
              </Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
