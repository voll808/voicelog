import type { Challenge, ChallengeLength, ChallengeStatus } from '@/types';
import {
  getActiveChallenge,
  updateChallengeStatus,
  insertChallenge,
  getChallengeDaysCompleted,
} from '@/db/database';
import { todayStr } from './streak';

export const CHALLENGE_SUBTITLES: Record<ChallengeLength, string> = {
  7: 'Build the habit',
  14: 'Cement the routine',
  30: 'Transform your voice',
};

function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function startChallenge(length: ChallengeLength): Promise<Challenge> {
  // Fail any currently active challenge first
  const existing = await getActiveChallenge();
  if (existing) {
    await updateChallengeStatus(existing.id, 'failed');
  }

  const challenge: Challenge = {
    id: uuid(),
    length,
    startDate: todayStr(),
    status: 'active',
    completedDate: null,
    currentDay: 0,
  };
  await insertChallenge(challenge);
  return challenge;
}

/**
 * Called after each completed session. Checks if the challenge just finished.
 * Returns true if the challenge was just completed.
 */
export async function checkChallengeProgress(today: string): Promise<boolean> {
  const challenge = await getActiveChallenge();
  if (!challenge || challenge.status !== 'active') return false;

  const daysCompleted = await getChallengeDaysCompleted(challenge.startDate);

  if (daysCompleted >= challenge.length) {
    await updateChallengeStatus(challenge.id, 'completed', today);
    return true;
  }
  return false;
}

/**
 * Called on app init. Checks if the active challenge has been broken
 * (missed a day). Returns true if it was just failed.
 */
export async function checkChallengeHealth(today: string): Promise<boolean> {
  const challenge = await getActiveChallenge();
  if (!challenge || challenge.status !== 'active') return false;

  const daysCompleted = await getChallengeDaysCompleted(challenge.startDate);
  if (daysCompleted >= challenge.length) return false; // already done

  // Figure out how many calendar days have elapsed since start
  const start = new Date(challenge.startDate);
  const todayDate = new Date(today);
  const elapsed = Math.round(
    (todayDate.getTime() - start.getTime()) / 86400000
  );

  // If elapsed calendar days > daysCompleted, there's a gap → challenge failed
  if (elapsed > daysCompleted && elapsed > 0) {
    await updateChallengeStatus(challenge.id, 'failed');
    return true;
  }
  return false;
}
