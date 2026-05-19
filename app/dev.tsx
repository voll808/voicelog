import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, Modal, Clipboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as FileSystem from 'expo-file-system/legacy';
import * as Notifications from 'expo-notifications';
import { useAppStore } from '@/store/useAppStore';
import {
  getDb, getStreakState, saveStreakState, clearAllData,
  getActiveChallenge, updateChallengeStatus, seedTestSessions,
  getSettings, saveSettings, insertSession,
} from '@/db/database';
import { todayStr } from '@/utils/streak';
import { MilestoneModal } from '@/components/MilestoneModal';
import type { MilestoneDay, MilestoneResult } from '@/types';

const MONO = { fontFamily: 'Courier' } as const;

export default function DevPanel() {
  const router = useRouter();
  const { refreshStreak, refreshChallenge, initialize, settings, setCountdownEnabled, setCountdownSound, setAutoSkipPlayback } = useAppStore();

  const [streakInput, setStreakInput] = useState('');
  const [challengeDayInput, setChallengeDayInput] = useState('');
  const [milestoneInput, setMilestoneInput] = useState<string>('3');
  const [milestone, setMilestone] = useState<MilestoneResult | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [dumpVisible, setDumpVisible] = useState(false);
  const [dumpText, setDumpText] = useState('');

  function addLog(msg: string) {
    setLog((p) => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...p.slice(0, 19)]);
  }

  async function setStreak() {
    const n = parseInt(streakInput, 10);
    if (isNaN(n) || n < 0) { addLog('Invalid streak value'); return; }
    const state = await getStreakState();
    const today = todayStr();
    // Set last_session_date to today - 1 so the next real session counts
    const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
    await saveStreakState({
      ...state, currentStreak: n, longestStreak: Math.max(n, state.longestStreak),
      lastSessionDate: yesterday.toISOString().split('T')[0],
    });
    await refreshStreak();
    addLog(`Streak set to ${n}`);
  }

  async function setChallengeDay() {
    const n = parseInt(challengeDayInput, 10);
    if (isNaN(n) || n < 1) { addLog('Invalid day value'); return; }
    await seedTestSessions(n);
    addLog(`Seeded ${n} test sessions for challenge progress`);
    await refreshChallenge();
  }

  async function triggerMilestone() {
    const day = parseInt(milestoneInput, 10) as MilestoneDay;
    if (![3, 7, 30, 90].includes(day)) { addLog('Invalid milestone'); return; }
    const db = await getDb();
    let day1 = null, day15 = null;
    if (day >= 7) day1 = await (await import('@/db/database')).getNthSession(1);
    if (day >= 30) day15 = await (await import('@/db/database')).getNthSession(15);
    setMilestone({ milestone: day, day1Session: day1, day15Session: day15 });
    addLog(`Triggered milestone Day ${day}`);
  }

  async function simulateMissedDay() {
    const state = await getStreakState();
    const twoDaysAgo = new Date(); twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    await saveStreakState({ ...state, lastSessionDate: twoDaysAgo.toISOString().split('T')[0] });
    await refreshStreak();
    addLog('Backdated last session by 2 days');
  }

  async function resetGraceDay() {
    const state = await getStreakState();
    await saveStreakState({ ...state, graceDaysUsedThisMonth: 0, lastGraceMonth: null });
    addLog('Grace day reset');
  }

  async function fireNotification() {
    await Notifications.scheduleNotificationAsync({
      content: { title: 'VoiceLog', body: "Today's prompt is ready." },
      trigger: null, // fire immediately
    });
    addLog('Notification fired');
  }

  async function fireChallengeCelebration() {
    Alert.alert('Challenge Complete!', 'You completed your challenge.\n\n(This is the celebration moment.)',
      [{ text: 'OK' }]);
    addLog('Challenge celebration fired');
  }

  async function resetOnboardingOnly() {
    await saveSettings({ onboarded: false });
    await initialize();
    addLog('Onboarding reset — navigate to onboarding manually');
    router.replace('/onboarding');
  }

  async function skipTodayChallenge() {
    const today = todayStr();
    const id = 'skip_' + Date.now();
    await insertSession({
      id, promptId: 'dev', promptText: '[Dev] Skipped today',
      audioFilePath: '/dev/null', durationSeconds: 60,
      recordedAt: new Date().toISOString(),
      clarity: 3, confidence: 3, pace: 3,
      reflectionText: null, listenedBack: true, prepBullets: null,
    });
    addLog('Today challenge skipped with placeholder session');
  }

  async function dumpState() {
    const s = await getSettings();
    const streak = await getStreakState();
    const challenge = await getActiveChallenge();
    const db = await getDb();
    const sessions = await db.getAllAsync('SELECT id, recorded_at, clarity, confidence, pace FROM sessions ORDER BY recorded_at DESC LIMIT 5');
    const json = JSON.stringify({ settings: s, streak, challenge, recentSessions: sessions }, null, 2);
    setDumpText(json);
    setDumpVisible(true);
  }

  function forceCrash() {
    throw new Error('[DEV] Intentional crash for error boundary testing');
  }

  async function handleClearData() {
    Alert.alert('Clear all data?', 'This deletes everything — irreversible.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear', style: 'destructive', onPress: async () => {
          try {
            const dir = `${FileSystem.documentDirectory}voicelog/recordings/`;
            const info = await FileSystem.getInfoAsync(dir);
            if (info.exists) await FileSystem.deleteAsync(dir, { idempotent: true });
            await clearAllData();
            await initialize();
            addLog('All data cleared');
            router.replace('/onboarding');
          } catch (e: any) { addLog('Error: ' + e.message); }
        },
      },
    ]);
  }

  async function handleSeedData() {
    Alert.alert('Seed test data?', 'Creates 30 fake sessions with random ratings.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Seed', onPress: async () => {
          await seedTestSessions(30);
          addLog('Seeded 30 test sessions');
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <Text style={s.devLabel}>DEV MODE</Text>
          <TouchableOpacity onPress={() => router.back()} style={s.back}>
            <Text style={s.backText}>← Back</Text>
          </TouchableOpacity>
        </View>

        <DevSection title="STREAK">
          <Row label="Set streak to">
            <TextInput style={s.input} value={streakInput} onChangeText={setStreakInput}
              keyboardType="number-pad" placeholder="e.g. 7" placeholderTextColor="#666" />
            <DevButton label="Apply" onPress={setStreak} />
          </Row>
        </DevSection>

        <DevSection title="CHALLENGE">
          <Row label="Set progress to day">
            <TextInput style={s.input} value={challengeDayInput} onChangeText={setChallengeDayInput}
              keyboardType="number-pad" placeholder="e.g. 5" placeholderTextColor="#666" />
            <DevButton label="Apply" onPress={setChallengeDay} />
          </Row>
        </DevSection>

        <DevSection title="MILESTONES">
          <Row label="Trigger milestone">
            <View style={s.segmentRow}>
              {['3','7','30','90'].map((v) => (
                <TouchableOpacity key={v} style={[s.seg, milestoneInput===v && s.segActive]}
                  onPress={() => setMilestoneInput(v)}>
                  <Text style={[s.segText, milestoneInput===v && s.segTextActive]}>Day {v}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <DevButton label="Fire" onPress={triggerMilestone} />
          </Row>
        </DevSection>

        <DevSection title="STREAK / GRACE">
          <DevButton label="Simulate missed day (backdate -2d)" onPress={simulateMissedDay} full />
          <DevButton label="Reset grace day used" onPress={resetGraceDay} full />
        </DevSection>

        <DevSection title="NOTIFICATIONS">
          <DevButton label="Fire daily reminder now" onPress={fireNotification} full />
          <DevButton label="Fire challenge-complete celebration" onPress={fireChallengeCelebration} full />
        </DevSection>

        <DevSection title="USER STATE">
          <DevButton label="Reset onboarding only" onPress={resetOnboardingOnly} full />
          <DevButton label="Skip today's challenge (placeholder session)" onPress={skipTodayChallenge} full />
        </DevSection>

        <DevSection title="FEATURE FLAGS">
          <Row label="Countdown">
            <DevButton label={settings?.countdownEnabled ? 'ON' : 'OFF'} onPress={() => setCountdownEnabled(!settings?.countdownEnabled)} />
          </Row>
          <Row label="Countdown sound">
            {(['beep','haptic','silent'] as const).map(v => (
              <TouchableOpacity key={v} style={[s.seg, settings?.countdownSound===v && s.segActive]} onPress={() => setCountdownSound(v)}>
                <Text style={[s.segText, settings?.countdownSound===v && s.segTextActive]}>{v}</Text>
              </TouchableOpacity>
            ))}
          </Row>
          <Row label="Auto-skip playback">
            <DevButton label={settings?.autoSkipPlayback ? 'ON' : 'OFF'} onPress={() => setAutoSkipPlayback(!settings?.autoSkipPlayback)} />
          </Row>
        </DevSection>

        <DevSection title="DATA">
          <DevButton label="Seed 30 test sessions" onPress={handleSeedData} full />
          <View style={s.gap} />
          <DevButton label="Dump app state (JSON)" onPress={dumpState} full />
          <View style={s.gap} />
          <DevButton label="Clear all data" onPress={handleClearData} full danger />
          <View style={s.gap} />
          <DevButton label="Force crash (test error boundary)" onPress={forceCrash} full danger />
        </DevSection>

        {log.length > 0 && (
          <DevSection title="LOG">
            {log.map((l, i) => <Text key={i} style={s.logLine}>{l}</Text>)}
          </DevSection>
        )}
      </ScrollView>

      {/* State dump modal */}
      <Modal visible={dumpVisible} transparent animationType="slide" onRequestClose={() => setDumpVisible(false)}>
        <View style={s.dumpBackdrop}>
          <View style={s.dumpCard}>
            <View style={s.dumpHeader}>
              <Text style={s.dumpTitle}>App State</Text>
              <View style={s.dumpHeaderBtns}>
                <TouchableOpacity onPress={() => { Clipboard.setString(dumpText); addLog('Copied to clipboard'); }}>
                  <Text style={s.dumpCopy}>Copy</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setDumpVisible(false)}>
                  <Text style={s.dumpClose}>✕</Text>
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView style={s.dumpScroll}>
              <Text style={s.dumpText}>{dumpText}</Text>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {milestone && (
        <MilestoneModal
          milestone={milestone.milestone}
          day1Session={milestone.day1Session}
          day15Session={milestone.day15Session}
          onDismiss={() => setMilestone(null)}
        />
      )}
    </SafeAreaView>
  );
}

function DevSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLabel}>{label}</Text>
      <View style={s.rowControls}>{children}</View>
    </View>
  );
}

function DevButton({ label, onPress, full, danger }: {
  label: string; onPress: () => void; full?: boolean; danger?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[s.btn, full && s.btnFull, danger && s.btnDanger]}
      onPress={onPress} activeOpacity={0.75}>
      <Text style={[s.btnText, danger && s.btnTextDanger]}>{label}</Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#1A1A1A' },
  content: { padding: 16, paddingBottom: 48 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  devLabel: { ...MONO, fontSize: 13, fontWeight: '700', color: '#FF6B35', letterSpacing: 1.5 },
  back: { paddingVertical: 6, paddingHorizontal: 10 },
  backText: { ...MONO, fontSize: 13, color: '#888' },
  section: { backgroundColor: '#242424', borderRadius: 10, padding: 14, marginBottom: 12 },
  sectionTitle: { ...MONO, fontSize: 10, fontWeight: '700', color: '#FF6B35', letterSpacing: 1.2, marginBottom: 10 },
  row: { marginBottom: 8 },
  rowLabel: { ...MONO, fontSize: 12, color: '#AAA', marginBottom: 6 },
  rowControls: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  input: {
    ...MONO, fontSize: 14, color: '#EEE', backgroundColor: '#333',
    borderRadius: 6, paddingHorizontal: 10, paddingVertical: 7, width: 90,
  },
  btn: {
    backgroundColor: '#333', borderRadius: 6, paddingHorizontal: 12,
    paddingVertical: 7, alignItems: 'center',
  },
  btnFull: { width: '100%', marginBottom: 6 },
  btnDanger: { backgroundColor: '#3A1010' },
  btnText: { ...MONO, fontSize: 12, color: '#CCC' },
  btnTextDanger: { color: '#FF4D4D' },
  gap: { height: 4 },
  segmentRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 8 },
  seg: { backgroundColor: '#333', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 },
  segActive: { backgroundColor: '#FF6B35' },
  segText: { ...MONO, fontSize: 12, color: '#AAA' },
  segTextActive: { color: '#FFF', fontWeight: '700' },
  logLine: { ...MONO, fontSize: 11, color: '#777', marginBottom: 3 },
  dumpBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', justifyContent: 'flex-end' },
  dumpCard: { backgroundColor: '#1E1E1E', borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: '80%', padding: 16 },
  dumpHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  dumpTitle: { ...MONO, fontSize: 13, fontWeight: '700', color: '#FF6B35' },
  dumpHeaderBtns: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  dumpCopy: { ...MONO, fontSize: 13, color: '#4A9EFF' },
  dumpClose: { ...MONO, fontSize: 16, color: '#888' },
  dumpScroll: { flex: 1 },
  dumpText: { ...MONO, fontSize: 11, color: '#CCC', lineHeight: 18 },
});
