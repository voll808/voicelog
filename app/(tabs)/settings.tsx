import React, { useState, useCallback, useRef, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Alert, TextInput,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import { useTheme, ThemePreference } from '@/constants/ThemeContext';
import { type ThemeMode, fonts, typography, spacing, radius, makeCard } from '@/constants/theme';
import { Toggle } from '@/components/Toggle';
import { Plus, ChevronDown, ChevronUp, X } from 'lucide-react-native';
import { useAppStore } from '@/store/useAppStore';
import { clearAllData, insertCustomPrompt, deleteCustomPrompt, getActiveChallenge } from '@/db/database';
import { startChallenge, CHALLENGE_SUBTITLES } from '@/utils/challenge';
import {
  requestNotificationPermission, scheduleDailyReminder, cancelAllReminders,
} from '@/utils/notifications';
import { PROMPTS } from '@/prompts/library';
import type { TrainingFocus, PromptCategory, ChallengeLength, CustomPrompt } from '@/types';

const APP_VERSION = '1.0.0';
const DEV_UNLOCK_TAPS = 7;
const FOCUS_OPTIONS: { value: TrainingFocus; label: string }[] = [
  { value: 'interviews', label: 'Job Interviews' },
  { value: 'presentations', label: 'Presentations' },
  { value: 'everyday', label: 'Everyday Articulation' },
  { value: 'confidence', label: 'Confidence in General' },
];
const CATEGORY_LABELS: Record<string, string> = {
  interviews: 'Interviews', presentations: 'Presentations', everyday: 'Everyday',
  storytelling: 'Storytelling', persuasion: 'Persuasion',
};
const BUILT_IN_CATEGORIES: PromptCategory[] = ['interviews','presentations','everyday','storytelling','persuasion'];
const APPEARANCE_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function makeStyles(c: ReturnType<typeof useTheme>['colors'], mode: ThemeMode) {
  const cardBase = makeCard(c, mode);
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: c.background },
    scroll: { flex: 1 },
    content: { padding: spacing.xl, paddingBottom: 48 },
    heading: { ...typography.h1, color: c.textPrimary, marginBottom: spacing.xl },
    sectionCard: { ...cardBase, marginBottom: spacing.lg },
    sectionTitle: { ...typography.sectionHeader, color: c.textTertiary, marginBottom: 14 },
    radioRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
    radio: {
      width: 20, height: 20, borderRadius: 10,
      borderWidth: 1.5, borderColor: c.slate400,
      justifyContent: 'center', alignItems: 'center',
    },
    radioActive: { borderColor: c.signal, borderWidth: 2 },
    radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.signal },
    radioLabel: { ...typography.body, color: c.textPrimary },
    challengeActive: { ...typography.body, color: c.textPrimary, marginBottom: 10 },
    restartChallengeBtn: {
      backgroundColor: c.surfaceAlt, borderRadius: radius.pill,
      paddingVertical: spacing.sm, alignItems: 'center',
      borderWidth: 0.5, borderColor: c.border,
    },
    restartChallengeBtnText: { ...typography.button, color: c.signal },
    challengePicker: { marginTop: 10, gap: spacing.sm },
    challengeOption: {
      borderRadius: radius.md, padding: spacing.md,
      borderWidth: 0.5, borderColor: c.border, backgroundColor: c.surfaceAlt,
    },
    challengeOptionLabel: { ...typography.body, color: c.textPrimary },
    // Appearance segment
    appearanceRow: { flexDirection: 'row', gap: 4 },
    appearanceSeg: {
      flex: 1, paddingVertical: 9, alignItems: 'center',
      backgroundColor: c.slate100, borderRadius: radius.md,
    },
    appearanceSegActive: { backgroundColor: c.signal },
    appearanceSegText: { ...typography.label, color: c.textSecondary },
    appearanceSegTextActive: { ...typography.label, color: c.ink },
    appearanceCaption: { ...typography.caption, color: c.textTertiary, marginTop: spacing.sm },
    // Recording
    switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
    switchLabel: { ...typography.label, color: c.textPrimary },
    segmentRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md, flexWrap: 'wrap' as any, gap: 6 },
    seg: { backgroundColor: c.slate100, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 6 },
    segActive: { backgroundColor: c.signal },
    segText: { ...typography.caption, color: c.textSecondary },
    segTextActive: { ...typography.caption, color: c.ink, fontFamily: fonts.sansSemibold },
    notifNote: { ...typography.caption, color: c.textTertiary, marginTop: spacing.xs },
    // Prompts
    myPromptsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
    myPromptsTitle: { ...typography.label, color: c.textPrimary },
    addPromptBtn: { backgroundColor: c.slate100, borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 5 },
    addPromptBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    addPromptBtnText: { ...typography.button, color: c.signal },
    addPromptForm: {
      backgroundColor: c.surfaceAlt, borderRadius: radius.md,
      padding: spacing.md, marginBottom: 10,
      borderWidth: 0.5, borderColor: c.border,
    },
    addPromptInput: {
      ...typography.body, color: c.textPrimary,
      borderRadius: radius.sm, borderWidth: 0.5, borderColor: c.border,
      padding: 10, minHeight: 70, textAlignVertical: 'top' as any, marginBottom: spacing.sm,
    },
    addPromptSubmit: { backgroundColor: c.signal, borderRadius: radius.sm, paddingVertical: spacing.sm, alignItems: 'center' },
    addPromptSubmitText: { ...typography.button, color: c.ink },
    customPromptRow: {
      flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm,
      paddingVertical: spacing.sm, borderTopWidth: 0.5, borderTopColor: c.border,
    },
    customPromptText: { ...typography.caption, color: c.textSecondary, flex: 1, lineHeight: 19 },
    deleteBtn: { padding: 4 },
    noCustomPrompts: { ...typography.caption, color: c.textTertiary, paddingVertical: 6 },
    separator: { height: 0.5, backgroundColor: c.border, marginVertical: spacing.md },
    libraryNote: { ...typography.caption, color: c.textSecondary, marginBottom: spacing.sm },
    categoryRow: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      paddingVertical: 10, borderTopWidth: 0.5, borderTopColor: c.border,
    },
    categoryLabel: { ...typography.body, color: c.textPrimary },
    categoryCountRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    categoryCount: { ...typography.label, color: c.textTertiary, fontVariant: ['tabular-nums'] as any },
    promptItem: { ...typography.caption, color: c.textSecondary, lineHeight: 20, paddingLeft: spacing.sm, paddingVertical: 2 },
    // Notifications
    timeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    timeInputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    timeInput: {
      ...typography.label, color: c.textPrimary,
      backgroundColor: c.slate100, borderRadius: radius.md,
      paddingHorizontal: 10, paddingVertical: 6, width: 70, textAlign: 'center' as any,
      fontVariant: ['tabular-nums'] as any,
    },
    timeSet: { backgroundColor: c.signal, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 6 },
    timeSetText: { ...typography.button, color: c.ink },
    // Data
    dangerButton: {
      backgroundColor: c.destructiveBg, borderRadius: radius.md,
      paddingVertical: 12, alignItems: 'center', marginBottom: spacing.sm,
    },
    dangerButtonText: { fontFamily: fonts.sansSemibold, fontSize: 15, color: c.destructive },
    dataNote: { ...typography.caption, color: c.textTertiary, textAlign: 'center' as any },
    // About
    versionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    versionLabel: { ...typography.label, color: c.textPrimary },
    versionText: { ...typography.label, color: c.textTertiary },
    versionHint: { ...typography.caption, color: c.signal, marginTop: spacing.xs },
    devMenuButton: { backgroundColor: c.ink, borderRadius: radius.lg, paddingVertical: 14, alignItems: 'center', marginBottom: spacing.sm },
    devMenuButtonText: { fontFamily: fonts.sansSemibold, fontSize: 14, color: c.coach },
  });
}

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode, preference, setPreference } = useTheme();
  const styles = useMemo(() => makeStyles(colors, mode), [colors, mode]);
  const {
    settings, setTrainingFocus, setNotificationTime, setNotificationsEnabled,
    setAutoSkipPlayback, setCountdownEnabled, setCountdownSound,
    activeChallenge, refreshChallenge, devUnlocked, unlockDev,
    reloadCustomPrompts, customPrompts,
  } = useAppStore();

  const [notifTimeInput, setNotifTimeInput] = useState('');
  const [expandedCategory, setExpandedCategory] = useState<PromptCategory | null>(null);
  const [newPromptText, setNewPromptText] = useState('');
  const [newPromptCat] = useState<PromptCategory>('custom' as any);
  const [addPromptOpen, setAddPromptOpen] = useState(false);
  const [showChallengePicker, setShowChallengePicker] = useState(false);

  const versionTapCount = useRef(0);
  const versionTapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (settings) setNotifTimeInput(settings.notificationTime);
      reloadCustomPrompts();
    }, [settings])
  );

  function handleVersionTap() {
    if (devUnlocked) { router.push('/dev'); return; }
    versionTapCount.current += 1;
    if (versionTapTimer.current) clearTimeout(versionTapTimer.current);
    if (versionTapCount.current >= DEV_UNLOCK_TAPS) {
      versionTapCount.current = 0;
      unlockDev();
      Alert.alert('Developer mode unlocked', 'You can now access the dev panel from Settings.');
      return;
    }
    versionTapTimer.current = setTimeout(() => { versionTapCount.current = 0; }, 2500);
  }

  async function handleToggleNotifications(enabled: boolean) {
    if (enabled) {
      const granted = await requestNotificationPermission();
      if (!granted) { Alert.alert('Permission required', 'Enable notifications in your device settings.'); return; }
      await scheduleDailyReminder(settings?.notificationTime ?? '09:00');
    } else {
      await cancelAllReminders();
    }
    await setNotificationsEnabled(enabled);
  }

  async function handleUpdateNotifTime() {
    const time = notifTimeInput.trim();
    if (!/^\d{1,2}:\d{2}$/.test(time)) { Alert.alert('Invalid time', 'Use HH:MM format, e.g. 08:30'); return; }
    await setNotificationTime(time);
    if (settings?.notificationsEnabled) await scheduleDailyReminder(time);
    Alert.alert('Saved', `Daily reminder set for ${time}`);
  }

  async function handleClearData() {
    Alert.alert('Clear all data?', 'This deletes all recordings, sessions, and your streak. Cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear everything', style: 'destructive', onPress: async () => {
          try {
            const dir = `${FileSystem.documentDirectory}voicelog/recordings/`;
            const info = await FileSystem.getInfoAsync(dir);
            if (info.exists) await FileSystem.deleteAsync(dir, { idempotent: true });
            await clearAllData();
            router.replace('/onboarding');
          } catch { Alert.alert('Error', 'Could not clear all data.'); }
        },
      },
    ]);
  }

  async function handleAddPrompt() {
    if (!newPromptText.trim()) return;
    const p: CustomPrompt = {
      id: uuid(), text: newPromptText.trim(),
      category: newPromptCat, createdAt: new Date().toISOString(),
    };
    await insertCustomPrompt(p);
    await reloadCustomPrompts();
    setNewPromptText('');
    setAddPromptOpen(false);
  }

  async function handleDeletePrompt(id: string) {
    Alert.alert('Delete prompt?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        await deleteCustomPrompt(id);
        await reloadCustomPrompts();
      }},
    ]);
  }

  async function handleStartChallenge(length: ChallengeLength) {
    await startChallenge(length);
    await refreshChallenge();
    setShowChallengePicker(false);
    Alert.alert(`${length}-day challenge started`, 'Track progress in the Progress tab.');
  }

  if (!settings) return null;

  const SectionCard = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <View style={styles.sectionCard}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView style={styles.scroll} contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 20) + 28 }]} showsVerticalScrollIndicator={false}>
        <Text style={styles.heading}>Settings</Text>

        {/* Training focus */}
        <SectionCard title="Training Focus">
          {FOCUS_OPTIONS.map((opt) => (
            <TouchableOpacity key={opt.value} style={styles.radioRow} onPress={() => setTrainingFocus(opt.value)} activeOpacity={0.7}>
              <View style={[styles.radio, settings.trainingFocus === opt.value && styles.radioActive]}>
                {settings.trainingFocus === opt.value && <View style={styles.radioInner} />}
              </View>
              <Text style={styles.radioLabel}>{opt.label}</Text>
            </TouchableOpacity>
          ))}
        </SectionCard>

        {/* Active challenge */}
        <SectionCard title="Active Challenge">
          {activeChallenge ? (
            <View>
              <Text style={styles.challengeActive}>
                {activeChallenge.length}-day challenge · {CHALLENGE_SUBTITLES[activeChallenge.length as ChallengeLength]}
              </Text>
              <TouchableOpacity style={styles.restartChallengeBtn} onPress={() => setShowChallengePicker(!showChallengePicker)}>
                <Text style={styles.restartChallengeBtnText}>Start a different challenge</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.restartChallengeBtn} onPress={() => setShowChallengePicker(!showChallengePicker)}>
              <Text style={styles.restartChallengeBtnText}>Start a challenge</Text>
            </TouchableOpacity>
          )}
          {showChallengePicker && (
            <View style={styles.challengePicker}>
              {([7, 14, 30] as ChallengeLength[]).map((len) => (
                <TouchableOpacity key={len} style={styles.challengeOption} onPress={() => handleStartChallenge(len)} activeOpacity={0.75}>
                  <Text style={styles.challengeOptionLabel}>{len} days — {CHALLENGE_SUBTITLES[len]}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </SectionCard>

        {/* Appearance */}
        <SectionCard title="Appearance">
          <View style={styles.appearanceRow}>
            {APPEARANCE_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.appearanceSeg, preference === opt.value && styles.appearanceSegActive]}
                onPress={() => setPreference(opt.value)}
                activeOpacity={0.75}
              >
                <Text style={[styles.appearanceSegText, preference === opt.value && styles.appearanceSegTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.appearanceCaption}>Switch between modes anytime. Your choice is saved.</Text>
        </SectionCard>

        {/* Recording */}
        <SectionCard title="Recording">
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Countdown before recording</Text>
            <Toggle value={settings.countdownEnabled} onValueChange={setCountdownEnabled} />
          </View>
          {settings.countdownEnabled && (
            <View style={styles.segmentRow}>
              <Text style={[styles.switchLabel, { marginRight: 8 }]}>Sound</Text>
              {(['beep', 'haptic', 'silent'] as const).map((v) => (
                <TouchableOpacity
                  key={v}
                  style={[styles.seg, settings.countdownSound === v && styles.segActive]}
                  onPress={() => setCountdownSound(v)}
                >
                  <Text style={[styles.segText, settings.countdownSound === v && styles.segTextActive]}>
                    {v.charAt(0).toUpperCase() + v.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <View style={[styles.switchRow, { marginBottom: 0 }]}>
            <Text style={styles.switchLabel}>Auto-skip playback</Text>
            <Toggle value={settings.autoSkipPlayback} onValueChange={setAutoSkipPlayback} />
          </View>
          <Text style={styles.notifNote}>Skip forces listening. Only enable if you prefer to rate immediately.</Text>
        </SectionCard>

        {/* Prompt library */}
        <SectionCard title="Prompt Library">
          <View style={styles.myPromptsHeader}>
            <Text style={styles.myPromptsTitle}>My Prompts ({customPrompts.length})</Text>
            <TouchableOpacity style={styles.addPromptBtn} onPress={() => setAddPromptOpen(!addPromptOpen)}>
              <View style={styles.addPromptBtnInner}>
                <Plus size={14} color={colors.signal} strokeWidth={2.5} />
                <Text style={styles.addPromptBtnText}>Add</Text>
              </View>
            </TouchableOpacity>
          </View>
          {addPromptOpen && (
            <View style={styles.addPromptForm}>
              <TextInput
                style={styles.addPromptInput}
                value={newPromptText}
                onChangeText={setNewPromptText}
                placeholder="Your custom prompt (max 200 chars)"
                placeholderTextColor={colors.textTertiary}
                multiline maxLength={200}
              />
              <TouchableOpacity style={styles.addPromptSubmit} onPress={handleAddPrompt}>
                <Text style={styles.addPromptSubmitText}>Add prompt</Text>
              </TouchableOpacity>
            </View>
          )}
          {customPrompts.map((p) => (
            <View key={p.id} style={styles.customPromptRow}>
              <Text style={styles.customPromptText} numberOfLines={2}>{p.text}</Text>
              <TouchableOpacity onPress={() => handleDeletePrompt(p.id)} style={styles.deleteBtn}>
                <X size={16} color={colors.textTertiary} strokeWidth={2} />
              </TouchableOpacity>
            </View>
          ))}
          {customPrompts.length === 0 && !addPromptOpen && (
            <Text style={styles.noCustomPrompts}>No custom prompts yet.</Text>
          )}
          <View style={styles.separator} />
          <Text style={styles.libraryNote}>{PROMPTS.length} built-in prompts</Text>
          {BUILT_IN_CATEGORIES.map((cat) => {
            const catPrompts = PROMPTS.filter((p) => p.category === cat);
            const isOpen = expandedCategory === cat;
            return (
              <View key={cat}>
                <TouchableOpacity style={styles.categoryRow} onPress={() => setExpandedCategory(isOpen ? null : cat)} activeOpacity={0.75}>
                  <Text style={styles.categoryLabel}>{CATEGORY_LABELS[cat]}</Text>
                  <View style={styles.categoryCountRow}>
                    <Text style={styles.categoryCount}>{catPrompts.length}</Text>
                    {isOpen
                      ? <ChevronUp size={14} color={colors.textTertiary} strokeWidth={2} />
                      : <ChevronDown size={14} color={colors.textTertiary} strokeWidth={2} />
                    }
                  </View>
                </TouchableOpacity>
                {isOpen && catPrompts.map((p) => (
                  <Text key={p.id} style={styles.promptItem}>· {p.text}</Text>
                ))}
              </View>
            );
          })}
        </SectionCard>

        {/* Notifications */}
        <SectionCard title="Daily Reminder">
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>Notifications</Text>
            <Toggle value={settings.notificationsEnabled} onValueChange={handleToggleNotifications} />
          </View>
          {settings.notificationsEnabled && (
            <View style={styles.timeRow}>
              <Text style={styles.switchLabel}>Reminder time</Text>
              <View style={styles.timeInputRow}>
                <TextInput
                  style={styles.timeInput}
                  value={notifTimeInput}
                  onChangeText={setNotifTimeInput}
                  placeholder="09:00"
                  placeholderTextColor={colors.textTertiary}
                  keyboardType="numbers-and-punctuation"
                  maxLength={5}
                  returnKeyType="done"
                  onSubmitEditing={handleUpdateNotifTime}
                />
                <TouchableOpacity style={styles.timeSet} onPress={handleUpdateNotifTime}>
                  <Text style={styles.timeSetText}>Set</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          <Text style={styles.notifNote}>Notifications are quiet. No streak-shaming.</Text>
        </SectionCard>

        {/* Data */}
        <SectionCard title="Data">
          <TouchableOpacity style={styles.dangerButton} onPress={handleClearData} activeOpacity={0.8}>
            <Text style={styles.dangerButtonText}>Clear all data</Text>
          </TouchableOpacity>
          <Text style={styles.dataNote}>Deletes all recordings and resets the app. Cannot be undone.</Text>
        </SectionCard>

        {/* About */}
        <SectionCard title="About">
          <TouchableOpacity onPress={handleVersionTap} activeOpacity={0.6} style={styles.versionRow}>
            <Text style={styles.versionLabel}>VoiceLog</Text>
            <Text style={styles.versionText}>v{APP_VERSION}</Text>
          </TouchableOpacity>
          <Text style={styles.versionHint}>
            {devUnlocked ? 'Dev mode on — tap version to open panel' : ' '}
          </Text>
        </SectionCard>

        {devUnlocked && (
          <TouchableOpacity style={styles.devMenuButton} onPress={() => router.push('/dev')} activeOpacity={0.85}>
            <Text style={styles.devMenuButtonText}>⚙ Developer Panel</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
