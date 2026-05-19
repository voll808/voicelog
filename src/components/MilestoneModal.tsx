import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Pressable } from 'react-native';
import { useTheme } from '@/constants/ThemeContext';
import { fonts, typography, spacing, radius } from '@/constants/theme';
import { Play } from '@/components/icons';
import type { MilestoneDay, Session } from '@/types';

const MILESTONE_CONTENT: Record<MilestoneDay, { title: string; body: string }> = {
  3: { title: '3 days.', body: "You've made it past the hardest part. Most people quit before day 3." },
  7: { title: 'One week.', body: 'Listen to your day 1 recording. Notice anything different?' },
  30: { title: 'One month.', body: 'Compare your day 1, day 15, and today. The difference is in your voice.' },
  90: { title: 'Ninety days.', body: "You've built the habit. Your voice is different now. Take a moment and look back." },
};

interface MilestoneModalProps {
  milestone: MilestoneDay | null;
  day1Session: Session | null;
  day15Session: Session | null;
  onPlaySession?: (session: Session) => void;
  onDismiss: () => void;
}

export function MilestoneModal({ milestone, day1Session, day15Session, onPlaySession, onDismiss }: MilestoneModalProps) {
  const { colors } = useTheme();
  if (!milestone) return null;
  const content = MILESTONE_CONTENT[milestone];

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onDismiss}>
      <Pressable style={[styles.backdrop, { backgroundColor: colors.overlay }]} onPress={onDismiss}>
        <Pressable style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => {}}>
          <Text style={[styles.streak, { color: colors.signal }]}>{milestone}</Text>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{content.title}</Text>
          <Text style={[styles.body, { color: colors.textSecondary }]}>{content.body}</Text>

          {milestone >= 7 && day1Session && onPlaySession && (
            <TouchableOpacity style={[styles.playButton, { backgroundColor: colors.signal }]} onPress={() => onPlaySession(day1Session)} activeOpacity={0.75}>
              <View style={styles.playBtnInner}>
                <Play size={16} color={colors.ink} />
                <Text style={[styles.playButtonText, { color: colors.ink }]}>Play day 1 recording</Text>
              </View>
            </TouchableOpacity>
          )}

          {milestone >= 30 && day15Session && onPlaySession && (
            <TouchableOpacity style={[styles.playButton, styles.playButtonSecondary, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]} onPress={() => onPlaySession(day15Session)} activeOpacity={0.75}>
              <View style={styles.playBtnInner}>
                <Play size={16} color={colors.textPrimary} />
                <Text style={[styles.playButtonText, { color: colors.textPrimary }]}>Play day 15 recording</Text>
              </View>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.dismissButton} onPress={onDismiss} activeOpacity={0.75}>
            <Text style={[styles.dismissText, { color: colors.textTertiary }]}>Continue</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
  card: { width: '100%', borderRadius: radius.xl, borderWidth: 0.5, padding: spacing.xxl, alignItems: 'center' },
  streak: { fontFamily: fonts.sansSemibold, fontSize: 56, lineHeight: 64, marginBottom: spacing.sm, fontVariant: ['tabular-nums'] as any },
  title: { ...typography.h3, marginBottom: spacing.md, textAlign: 'center' as any },
  body: { ...typography.body, textAlign: 'center' as any, lineHeight: 22, marginBottom: spacing.xl },
  playButton: { width: '100%', borderRadius: radius.md, paddingVertical: 12, alignItems: 'center', marginBottom: 10 },
  playButtonSecondary: { borderWidth: 0.5 },
  playBtnInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  playButtonText: { ...typography.button },
  dismissButton: { marginTop: spacing.sm, paddingVertical: 10, paddingHorizontal: 24 },
  dismissText: { ...typography.caption },
});
