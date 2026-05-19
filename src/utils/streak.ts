import type { StreakState, MilestoneDay, MilestoneResult } from '@/types';
import { getStreakState, saveStreakState, getNthSession, getSessionCount } from '@/db/database';

export function toDateStr(date: Date): string {
  return date.toISOString().split('T')[0]; // YYYY-MM-DD
}

export function todayStr(): string {
  return toDateStr(new Date());
}

function daysBetween(a: string, b: string): number {
  const msPerDay = 86400000;
  return Math.round((new Date(b).getTime() - new Date(a).getTime()) / msPerDay);
}

function monthStr(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

interface StreakUpdateResult {
  newStreak: number;
  newLongest: number;
  graceDaysUsedThisMonth: number;
  lastGraceMonth: string | null;
  streakBroken: boolean;
}

function computeStreakUpdate(state: StreakState, today: string): StreakUpdateResult {
  const { lastSessionDate, currentStreak, longestStreak } = state;

  if (!lastSessionDate) {
    return {
      newStreak: 1,
      newLongest: Math.max(1, longestStreak),
      graceDaysUsedThisMonth: state.graceDaysUsedThisMonth,
      lastGraceMonth: state.lastGraceMonth,
      streakBroken: false,
    };
  }

  const diff = daysBetween(lastSessionDate, today);

  if (diff === 0) {
    // Already practiced today
    return {
      newStreak: currentStreak,
      newLongest: longestStreak,
      graceDaysUsedThisMonth: state.graceDaysUsedThisMonth,
      lastGraceMonth: state.lastGraceMonth,
      streakBroken: false,
    };
  }

  if (diff === 1) {
    const newStreak = currentStreak + 1;
    return {
      newStreak,
      newLongest: Math.max(newStreak, longestStreak),
      graceDaysUsedThisMonth: state.graceDaysUsedThisMonth,
      lastGraceMonth: state.lastGraceMonth,
      streakBroken: false,
    };
  }

  // diff >= 2: possibly apply grace day
  if (diff === 2 && currentStreak >= 7) {
    const currentMonth = monthStr(today);
    const graceAvailable =
      state.lastGraceMonth !== currentMonth &&
      state.graceDaysUsedThisMonth === 0;

    if (graceAvailable) {
      const newStreak = currentStreak + 1;
      return {
        newStreak,
        newLongest: Math.max(newStreak, longestStreak),
        graceDaysUsedThisMonth: 1,
        lastGraceMonth: currentMonth,
        streakBroken: false,
      };
    }
  }

  // Streak broken
  return {
    newStreak: 1,
    newLongest: longestStreak,
    graceDaysUsedThisMonth: state.graceDaysUsedThisMonth,
    lastGraceMonth: state.lastGraceMonth,
    streakBroken: true,
  };
}

const MILESTONE_DAYS: MilestoneDay[] = [3, 7, 30, 90];

export async function recordSessionAndUpdateStreak(today: string): Promise<MilestoneResult> {
  const state = await getStreakState();
  const update = computeStreakUpdate(state, today);

  const newState: StreakState = {
    currentStreak: update.newStreak,
    longestStreak: update.newLongest,
    lastSessionDate: today,
    graceDaysUsedThisMonth: update.graceDaysUsedThisMonth,
    lastGraceMonth: update.lastGraceMonth,
  };
  await saveStreakState(newState);

  // Don't trigger milestone if already practiced today
  const alreadyPracticed = state.lastSessionDate === today;
  if (alreadyPracticed) {
    return { milestone: null, day1Session: null, day15Session: null };
  }

  const hitMilestone = MILESTONE_DAYS.includes(update.newStreak as MilestoneDay)
    ? (update.newStreak as MilestoneDay)
    : null;

  if (!hitMilestone) {
    return { milestone: null, day1Session: null, day15Session: null };
  }

  const totalCount = await getSessionCount();
  let day1Session = null;
  let day15Session = null;

  if (hitMilestone >= 7 && totalCount >= 1) {
    day1Session = await getNthSession(1);
  }
  if (hitMilestone >= 30 && totalCount >= 15) {
    day15Session = await getNthSession(15);
  }

  return { milestone: hitMilestone, day1Session, day15Session };
}
