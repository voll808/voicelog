import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Audio } from 'expo-av';
import * as FileSystem from 'expo-file-system/legacy';
import { colors, fonts } from '@/constants/theme';
import { Waveform } from '@/components/Waveform';
import { CountdownOverlay } from '@/components/CountdownOverlay';
import { useAppStore } from '@/store/useAppStore';
import { playEndChime } from '@/utils/audio';

const RECORDINGS_DIR = `${FileSystem.documentDirectory}voicelog/recordings/`;

async function ensureDir() {
  const info = await FileSystem.getInfoAsync(RECORDINGS_DIR);
  if (!info.exists) await FileSystem.makeDirectoryAsync(RECORDINGS_DIR, { intermediates: true });
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  return `${m}:${(seconds % 60).toString().padStart(2, '0')}`;
}

type Phase = 'countdown' | 'recording' | 'stopping';

export default function RecordingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { pendingSession, setPendingSession, settings } = useAppStore();

  const countdownEnabled = settings?.countdownEnabled ?? true;
  const countdownSound = settings?.countdownSound ?? 'beep';

  const [phase, setPhase] = useState<Phase>(countdownEnabled ? 'countdown' : 'recording');
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [metering, setMetering] = useState<number[]>([]);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const meteringRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedRef = useRef(0);

  useEffect(() => {
    if (!countdownEnabled) startRecording();
    return stopTimers;
  }, []);

  function stopTimers() {
    if (timerRef.current) clearInterval(timerRef.current);
    if (meteringRef.current) clearInterval(meteringRef.current);
  }

  async function startRecording() {
    setPhase('recording');
    try {
      // Explicitly check/request microphone permission
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) {
        Alert.alert(
          'Microphone access required',
          'Please enable microphone access for VoiceLog in your device Settings.',
        );
        router.back();
        return;
      }

      await ensureDir();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });

      // Use createAsync — the correct expo-av v16 API
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );

      setRecording(rec);
      elapsedRef.current = 0;

      timerRef.current = setInterval(() => {
        elapsedRef.current += 1;
        setElapsed(elapsedRef.current);
      }, 1000);

      meteringRef.current = setInterval(async () => {
        try {
          const status = await rec.getStatusAsync();
          if (status.isRecording && status.metering !== undefined)
            setMetering((p) => [...p.slice(-80), status.metering!]);
        } catch {}
      }, 150);
    } catch (err: any) {
      Alert.alert(
        'Could not start recording',
        err?.message ?? 'Check microphone permissions in Settings.',
      );
      router.back();
    }
  }

  const handleStop = useCallback(async () => {
    if (!recording || phase !== 'recording') return;
    setPhase('stopping');
    stopTimers();
    await playEndChime();
    try {
      await recording.stopAndUnloadAsync();
      const uri = recording.getURI();
      if (!uri || !pendingSession) { router.back(); return; }
      const sessionId = pendingSession.promptId + '_' + Date.now();
      const destPath = `${RECORDINGS_DIR}${sessionId}.m4a`;
      await FileSystem.moveAsync({ from: uri, to: destPath });
      setPendingSession({ ...pendingSession, audioFilePath: destPath, durationSeconds: elapsedRef.current });
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      router.replace('/playback');
    } catch {
      Alert.alert('Error', 'Could not save recording.');
      router.back();
    }
  }, [recording, pendingSession, phase]);

  const hint = elapsed >= 120 ? 'Wrap up when ready.' : elapsed >= 60 ? 'Good — keep going.' : '';
  const prepLines = (pendingSession?.prepBullets ?? '').split('\n').filter(Boolean);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* Countdown overlay — sits on top, tappable to skip */}
      {phase === 'countdown' && (
        <CountdownOverlay soundMode={countdownSound} onComplete={startRecording} />
      )}

      <View style={styles.container}>
        <TouchableOpacity
          style={styles.cancel}
          onPress={() => {
            recording?.stopAndUnloadAsync().catch(() => {});
            stopTimers();
            router.back();
          }}
        >
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>

        <View style={styles.center}>
          <Text style={styles.prompt} numberOfLines={4}>
            {pendingSession?.promptText ?? ''}
          </Text>
          <Text style={styles.timer}>{formatTime(elapsed)}</Text>
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
          <View style={styles.waveformWrap}>
            <Waveform metering={metering} isRecording={phase === 'recording'} />
          </View>
        </View>

        {/* Prep bullets overlay */}
        {prepLines.length > 0 && phase === 'recording' && (
          <View style={styles.bulletsOverlay} pointerEvents="none">
            {prepLines.slice(0, 6).map((line, i) => (
              <Text key={i} style={styles.bulletLine} numberOfLines={1}>{line}</Text>
            ))}
          </View>
        )}

        <View style={[styles.bottomArea, { paddingBottom: Math.max(insets.bottom, 20) + 8 }]}>
          <TouchableOpacity
            style={[styles.stopButton, phase !== 'recording' && styles.stopButtonDisabled]}
            onPress={handleStop}
            activeOpacity={0.85}
            disabled={phase !== 'recording' || elapsed < 3}
          >
            <View style={styles.stopSquare} />
          </TouchableOpacity>
          <Text style={styles.stopLabel}>
            {phase === 'countdown' ? 'Get ready…' : phase === 'stopping' ? 'Saving…' : 'Tap to stop'}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.recordingBg },
  container: { flex: 1, padding: 24 },
  cancel: { alignSelf: 'flex-start', paddingVertical: 8 },
  cancelText: { fontFamily: fonts.sansMedium, fontSize: 15, color: 'rgba(255,255,255,0.5)' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20 },
  prompt: { fontFamily: fonts.sansMedium, fontSize: 18, color: 'rgba(255,255,255,0.7)', textAlign: 'center', lineHeight: 26, paddingHorizontal: 16 },
  timer: { fontFamily: fonts.sansRegular, fontSize: 64, color: '#FFFFFF', letterSpacing: -2, fontVariant: ['tabular-nums'] as any },
  hint: { fontFamily: fonts.sansRegular, fontSize: 13, color: 'rgba(255,255,255,0.4)', letterSpacing: 0.3 },
  waveformWrap: { width: '100%', alignItems: 'center', marginTop: 8 },
  bulletsOverlay: { position: 'absolute', top: 60, right: 16, width: 140, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 8, padding: 8 },
  bulletLine: { fontFamily: fonts.sansRegular, fontSize: 11, color: 'rgba(255,255,255,0.28)', lineHeight: 17, marginBottom: 2 },
  bottomArea: { alignItems: 'center', gap: 12, paddingTop: 8 },
  stopButton: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.signal, justifyContent: 'center', alignItems: 'center' },
  stopButtonDisabled: { opacity: 0.3 },
  stopSquare: { width: 22, height: 22, borderRadius: 4, backgroundColor: colors.ink },
  stopLabel: { fontFamily: fonts.sansRegular, fontSize: 12, color: 'rgba(255,255,255,0.35)', letterSpacing: 0.5 },
});
