export type TrainingFocus =
  | 'interviews'
  | 'presentations'
  | 'everyday'
  | 'confidence';

export type PromptCategory =
  | 'interviews'
  | 'presentations'
  | 'everyday'
  | 'storytelling'
  | 'persuasion'
  | 'custom';

export type CountdownSound = 'beep' | 'silent' | 'haptic';

export interface Prompt {
  id: string;
  text: string;
  category: PromptCategory;
  focusTags: TrainingFocus[];
  isCustom?: boolean;
}

export interface Session {
  id: string;
  promptId: string;
  promptText: string;
  audioFilePath: string;
  durationSeconds: number;
  recordedAt: string;
  clarity: number | null;
  confidence: number | null;
  pace: number | null;
  reflectionText: string | null;
  listenedBack: boolean;
  prepBullets: string | null;
}

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  lastSessionDate: string | null;
  graceDaysUsedThisMonth: number;
  lastGraceMonth: string | null;
}

export interface UserSettings {
  trainingFocus: TrainingFocus;
  notificationTime: string;
  notificationsEnabled: boolean;
  onboarded: boolean;
  // Playback
  autoSkipPlayback: boolean;
  // Recording countdown
  countdownEnabled: boolean;
  countdownSound: CountdownSound;
  // Onboarding goals (comma-separated)
  selectedGoals: string;
}

export type ChallengeLength = 7 | 14 | 30;
export type ChallengeStatus = 'active' | 'completed' | 'failed';

export interface Challenge {
  id: string;
  length: ChallengeLength;
  startDate: string;
  status: ChallengeStatus;
  completedDate: string | null;
  currentDay?: number;
}

export type ThemeLockCategory = PromptCategory | 'all';

export interface ThemeLock {
  category: ThemeLockCategory;
  scope: 'day' | 'week';
  expiresAt: string | null;
}

export interface DailySwapState {
  date: string;
  swapsUsed: number;
}

export interface CustomPrompt {
  id: string;
  text: string;
  category: PromptCategory;
  createdAt: string;
}

export interface PendingSession {
  promptId: string;
  promptText: string;
  audioFilePath: string | null;
  durationSeconds: number;
  restartsUsed: number;
  prepBullets: string | null;
}

export type MilestoneDay = 3 | 7 | 30 | 90;

export interface MilestoneResult {
  milestone: MilestoneDay | null;
  day1Session: Session | null;
  day15Session: Session | null;
}
