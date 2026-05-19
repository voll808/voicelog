import type { Prompt, TrainingFocus, ThemeLock, CustomPrompt, PromptCategory } from '@/types';
import { PROMPTS, FOCUS_TO_CATEGORIES } from './library';

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(31, h) + s.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

function isLockExpired(lock: ThemeLock): boolean {
  if (!lock.expiresAt) return false;
  return new Date(lock.expiresAt) <= new Date();
}

function customToPrompt(c: CustomPrompt): Prompt {
  return { id: c.id, text: c.text, category: c.category, focusTags: [], isCustom: true };
}

export function getDailyPrompt(
  dateStr: string,
  focus: TrainingFocus,
  swapCount: number,
  themeLock: ThemeLock | null,
  customPrompts: CustomPrompt[]
): Prompt {
  const allPrompts: Prompt[] = [
    ...PROMPTS,
    ...customPrompts.map(customToPrompt),
  ];

  const hash = hashString(`${dateStr}|${focus}|${swapCount}`);

  // Theme lock active and not expired
  if (themeLock && !isLockExpired(themeLock) && themeLock.category !== 'all') {
    const pool = allPrompts.filter((p) =>
      themeLock.category === 'custom' ? p.isCustom : p.category === themeLock.category
    );
    const safePool = pool.length > 0 ? pool : allPrompts;
    return safePool[hash % safePool.length];
  }

  // Normal rotation: 70% focus, 30% wildcard
  const useFocus = hash % 10 < 7;
  const preferred = FOCUS_TO_CATEGORIES[focus] ?? [];
  const pool = useFocus
    ? allPrompts.filter(
        (p) => preferred.includes(p.category as any) || p.focusTags.includes(focus)
      )
    : allPrompts;
  const safePool = pool.length > 0 ? pool : allPrompts;
  return safePool[hash % safePool.length];
}

export function buildThemeLockExpiry(scope: 'day' | 'week'): string {
  const d = new Date();
  if (scope === 'day') {
    d.setHours(23, 59, 59, 999);
  } else {
    // End of the current week (Saturday night)
    const day = d.getDay(); // 0=Sun
    const daysUntilSat = day === 6 ? 0 : 6 - day;
    d.setDate(d.getDate() + daysUntilSat);
    d.setHours(23, 59, 59, 999);
  }
  return d.toISOString();
}
