import { create } from 'zustand';
import type {
  TrainingFocus, PendingSession, Prompt, UserSettings, StreakState,
  Challenge, ThemeLock, ThemeLockCategory, DailySwapState, CustomPrompt,
} from '@/types';
import {
  getSettings, saveSettings, getStreakState,
  getActiveChallenge, getThemeLock, getDailySwapState, getCustomPrompts,
} from '@/db/database';
import { getDailyPrompt } from '@/prompts/rotation';
import { todayStr } from '@/utils/streak';

const MAX_SWAPS = 3;

interface AppState {
  settings: UserSettings | null;
  streak: StreakState | null;
  todayPrompt: Prompt | null;
  activeChallenge: Challenge | null;
  challengeFailed: boolean;   // set true when app-open health check detects failure
  themeLock: ThemeLock | null;
  swapState: DailySwapState | null;
  customPrompts: CustomPrompt[];
  pendingSession: PendingSession | null;
  devUnlocked: boolean;       // session-only, not persisted

  initialize: () => Promise<void>;
  refreshStreak: () => Promise<void>;
  refreshChallenge: () => Promise<void>;
  setTrainingFocus: (focus: TrainingFocus) => Promise<void>;
  setNotificationTime: (time: string) => Promise<void>;
  setNotificationsEnabled: (enabled: boolean) => Promise<void>;
  setOnboarded: () => Promise<void>;
  setAutoSkipPlayback: (v: boolean) => Promise<void>;
  setCountdownEnabled: (v: boolean) => Promise<void>;
  setCountdownSound: (v: UserSettings['countdownSound']) => Promise<void>;
  setSelectedGoals: (goals: string) => Promise<void>;
  setPendingSession: (session: PendingSession | null) => void;
  unlockDev: () => void;
  dismissChallengeFailed: () => void;

  setThemeLock: (lock: ThemeLock) => Promise<void>;
  clearThemeLock: () => Promise<void>;

  swapPrompt: () => Promise<boolean>; // returns false if no swaps left
  refreshSwapState: () => Promise<void>;

  reloadCustomPrompts: () => Promise<void>;
}

function buildPrompt(
  settings: UserSettings,
  swapCount: number,
  themeLock: ThemeLock | null,
  customPrompts: CustomPrompt[]
): Prompt {
  return getDailyPrompt(todayStr(), settings.trainingFocus, swapCount, themeLock, customPrompts);
}

export const useAppStore = create<AppState>((set, get) => ({
  settings: null,
  streak: null,
  todayPrompt: null,
  activeChallenge: null,
  challengeFailed: false,
  themeLock: null,
  swapState: null,
  customPrompts: [],
  pendingSession: null,
  devUnlocked: false,

  initialize: async () => {
    const [settings, streak, challenge, lock, swapState, customPrompts] = await Promise.all([
      getSettings(),
      getStreakState(),
      getActiveChallenge(),
      getThemeLock(),
      getDailySwapState(todayStr()),
      getCustomPrompts(),
    ]);
    const todayPrompt = buildPrompt(settings, swapState.swapsUsed, lock, customPrompts);
    set({ settings, streak, activeChallenge: challenge, themeLock: lock,
          swapState, customPrompts, todayPrompt });
  },

  refreshStreak: async () => {
    const streak = await getStreakState();
    set({ streak });
  },

  refreshChallenge: async () => {
    const challenge = await getActiveChallenge();
    set({ activeChallenge: challenge, challengeFailed: false });
  },

  setTrainingFocus: async (focus) => {
    await saveSettings({ trainingFocus: focus });
    const { themeLock, swapState, customPrompts } = get();
    const settings = await getSettings();
    const todayPrompt = buildPrompt(settings, swapState?.swapsUsed ?? 0, themeLock, customPrompts);
    set({ settings, todayPrompt });
  },

  setNotificationTime: async (time) => {
    await saveSettings({ notificationTime: time });
    const settings = await getSettings();
    set({ settings });
  },

  setNotificationsEnabled: async (enabled) => {
    await saveSettings({ notificationsEnabled: enabled });
    const settings = await getSettings();
    set({ settings });
  },

  setOnboarded: async () => {
    await saveSettings({ onboarded: true });
    const { themeLock, swapState, customPrompts } = get();
    const settings = await getSettings();
    const todayPrompt = buildPrompt(settings, swapState?.swapsUsed ?? 0, themeLock, customPrompts);
    set({ settings, todayPrompt });
  },

  setAutoSkipPlayback: async (v) => {
    await saveSettings({ autoSkipPlayback: v });
    set({ settings: await getSettings() });
  },
  setCountdownEnabled: async (v) => {
    await saveSettings({ countdownEnabled: v });
    set({ settings: await getSettings() });
  },
  setCountdownSound: async (v) => {
    await saveSettings({ countdownSound: v });
    set({ settings: await getSettings() });
  },
  setSelectedGoals: async (goals) => {
    await saveSettings({ selectedGoals: goals });
    set({ settings: await getSettings() });
  },

  setPendingSession: (session) => set({ pendingSession: session }),

  unlockDev: () => set({ devUnlocked: true }),

  dismissChallengeFailed: () => set({ challengeFailed: false }),

  setThemeLock: async (lock) => {
    const { saveThemeLock } = await import('@/db/database');
    await saveThemeLock(lock);
    const { settings, swapState, customPrompts } = get();
    if (!settings) return;
    const todayPrompt = buildPrompt(settings, swapState?.swapsUsed ?? 0, lock, customPrompts);
    set({ themeLock: lock, todayPrompt });
  },

  clearThemeLock: async () => {
    const cleared: ThemeLock = { category: 'all', scope: 'day', expiresAt: null };
    const { saveThemeLock } = await import('@/db/database');
    await saveThemeLock(cleared);
    const { settings, swapState, customPrompts } = get();
    if (!settings) return;
    const todayPrompt = buildPrompt(settings, swapState?.swapsUsed ?? 0, null, customPrompts);
    set({ themeLock: cleared, todayPrompt });
  },

  swapPrompt: async () => {
    const { swapState, settings, themeLock, customPrompts } = get();
    const today = todayStr();
    const used = swapState?.swapsUsed ?? 0;
    if (used >= MAX_SWAPS || !settings) return false;
    const { incrementSwapCount } = await import('@/db/database');
    const newCount = await incrementSwapCount(today);
    const todayPrompt = buildPrompt(settings, newCount, themeLock, customPrompts);
    set({ swapState: { date: today, swapsUsed: newCount }, todayPrompt });
    return true;
  },

  refreshSwapState: async () => {
    const state = await getDailySwapState(todayStr());
    set({ swapState: state });
  },

  reloadCustomPrompts: async () => {
    const customPrompts = await getCustomPrompts();
    const { settings, swapState, themeLock } = get();
    if (!settings) { set({ customPrompts }); return; }
    const todayPrompt = buildPrompt(settings, swapState?.swapsUsed ?? 0, themeLock, customPrompts);
    set({ customPrompts, todayPrompt });
  },
}));
