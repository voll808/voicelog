import * as SQLite from 'expo-sqlite';
import type {
  Session,
  StreakState,
  UserSettings,
  Challenge,
  ChallengeStatus,
  ThemeLock,
  ThemeLockCategory,
  DailySwapState,
  CustomPrompt,
} from '@/types';

let _db: SQLite.SQLiteDatabase | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (_db) return _db;
  _db = await SQLite.openDatabaseAsync('voicelog.db');

  await _db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      prompt_id TEXT NOT NULL,
      prompt_text TEXT NOT NULL,
      audio_file_path TEXT NOT NULL,
      duration_seconds REAL NOT NULL,
      recorded_at TEXT NOT NULL,
      clarity INTEGER,
      confidence INTEGER,
      pace INTEGER,
      reflection_text TEXT,
      listened_back INTEGER NOT NULL DEFAULT 0,
      prep_bullets TEXT
    );

    CREATE TABLE IF NOT EXISTS streak_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      current_streak INTEGER NOT NULL DEFAULT 0,
      longest_streak INTEGER NOT NULL DEFAULT 0,
      last_session_date TEXT,
      grace_days_used_this_month INTEGER NOT NULL DEFAULT 0,
      last_grace_month TEXT
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      training_focus TEXT NOT NULL DEFAULT 'confidence',
      notification_time TEXT NOT NULL DEFAULT '09:00',
      notifications_enabled INTEGER NOT NULL DEFAULT 1,
      onboarded INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY,
      length INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      completed_date TEXT
    );

    CREATE TABLE IF NOT EXISTS theme_lock (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      category TEXT NOT NULL DEFAULT 'all',
      scope TEXT NOT NULL DEFAULT 'day',
      expires_at TEXT
    );

    CREATE TABLE IF NOT EXISTS daily_swap_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      date TEXT,
      swaps_used INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS custom_prompts (
      id TEXT PRIMARY KEY,
      text TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'custom',
      created_at TEXT NOT NULL
    );

    INSERT OR IGNORE INTO streak_state (id) VALUES (1);
    INSERT OR IGNORE INTO user_settings (id) VALUES (1);
    INSERT OR IGNORE INTO theme_lock (id) VALUES (1);
    INSERT OR IGNORE INTO daily_swap_state (id) VALUES (1);
  `);

  // Migrations for existing installs (ignore errors if column already exists)
  const migrations = [
    'ALTER TABLE sessions ADD COLUMN prep_bullets TEXT',
    'ALTER TABLE user_settings ADD COLUMN auto_skip_playback INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE user_settings ADD COLUMN countdown_enabled INTEGER NOT NULL DEFAULT 1',
    'ALTER TABLE user_settings ADD COLUMN countdown_sound TEXT NOT NULL DEFAULT "beep"',
    'ALTER TABLE user_settings ADD COLUMN selected_goals TEXT NOT NULL DEFAULT ""',
  ];
  for (const sql of migrations) {
    try { await _db.execAsync(sql); } catch {}
  }

  return _db;
}

// ── Sessions ──────────────────────────────────────────────────────────────────

type SessionRow = {
  id: string; prompt_id: string; prompt_text: string; audio_file_path: string;
  duration_seconds: number; recorded_at: string; clarity: number | null;
  confidence: number | null; pace: number | null; reflection_text: string | null;
  listened_back: number; prep_bullets: string | null;
};

function rowToSession(r: SessionRow): Session {
  return {
    id: r.id, promptId: r.prompt_id, promptText: r.prompt_text,
    audioFilePath: r.audio_file_path, durationSeconds: r.duration_seconds,
    recordedAt: r.recorded_at, clarity: r.clarity, confidence: r.confidence,
    pace: r.pace, reflectionText: r.reflection_text,
    listenedBack: r.listened_back === 1,
    prepBullets: r.prep_bullets ?? null,
  };
}

export async function insertSession(session: Session): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO sessions
      (id,prompt_id,prompt_text,audio_file_path,duration_seconds,recorded_at,
       clarity,confidence,pace,reflection_text,listened_back,prep_bullets)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    [session.id, session.promptId, session.promptText, session.audioFilePath,
     session.durationSeconds, session.recordedAt, session.clarity ?? null,
     session.confidence ?? null, session.pace ?? null, session.reflectionText ?? null,
     session.listenedBack ? 1 : 0, session.prepBullets ?? null]
  );
}

export async function getAllSessions(): Promise<Session[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<SessionRow>('SELECT * FROM sessions ORDER BY recorded_at DESC');
  return rows.map(rowToSession);
}

export async function getTodaySessions(): Promise<Session[]> {
  const db = await getDb();
  const today = new Date().toISOString().split('T')[0];
  const rows = await db.getAllAsync<SessionRow>(
    "SELECT * FROM sessions WHERE DATE(recorded_at) = ? ORDER BY recorded_at DESC",
    [today]
  );
  return rows.map(rowToSession);
}

export async function getRecentSessions(days: number): Promise<Session[]> {
  const db = await getDb();
  const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - days);
  const rows = await db.getAllAsync<SessionRow>(
    'SELECT * FROM sessions WHERE recorded_at >= ? ORDER BY recorded_at ASC',
    [cutoff.toISOString()]
  );
  return rows.map(rowToSession);
}

export async function getSessionById(id: string): Promise<Session | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<SessionRow>('SELECT * FROM sessions WHERE id = ?', [id]);
  return row ? rowToSession(row) : null;
}

export async function getNthSession(n: number): Promise<Session | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<SessionRow>(
    'SELECT * FROM sessions ORDER BY recorded_at ASC LIMIT 1 OFFSET ?', [n - 1]
  );
  return row ? rowToSession(row) : null;
}

export async function getSessionCount(): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM sessions');
  return row?.count ?? 0;
}

export async function seedTestSessions(count = 30): Promise<void> {
  const db = await getDb();
  const today = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(today); d.setDate(today.getDate() - i);
    const dateStr = d.toISOString();
    const id = `seed_${i}_${Date.now()}_${Math.random()}`;
    await db.runAsync(
      `INSERT OR IGNORE INTO sessions
        (id,prompt_id,prompt_text,audio_file_path,duration_seconds,recorded_at,
         clarity,confidence,pace,reflection_text,listened_back)
       VALUES (?,?,?,?,?,?,?,?,?,?,1)`,
      [id, 'seed', 'Test session', '/dev/null', 90, dateStr,
       Math.ceil(Math.random()*5), Math.ceil(Math.random()*5),
       Math.ceil(Math.random()*5), null]
    );
  }
}

// ── Streak ────────────────────────────────────────────────────────────────────

type StreakRow = {
  current_streak: number; longest_streak: number; last_session_date: string | null;
  grace_days_used_this_month: number; last_grace_month: string | null;
};

export async function getStreakState(): Promise<StreakState> {
  const db = await getDb();
  const row = await db.getFirstAsync<StreakRow>('SELECT * FROM streak_state WHERE id = 1');
  return {
    currentStreak: row?.current_streak ?? 0,
    longestStreak: row?.longest_streak ?? 0,
    lastSessionDate: row?.last_session_date ?? null,
    graceDaysUsedThisMonth: row?.grace_days_used_this_month ?? 0,
    lastGraceMonth: row?.last_grace_month ?? null,
  };
}

export async function saveStreakState(state: StreakState): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE streak_state SET current_streak=?,longest_streak=?,last_session_date=?,
     grace_days_used_this_month=?,last_grace_month=? WHERE id=1`,
    [state.currentStreak, state.longestStreak, state.lastSessionDate,
     state.graceDaysUsedThisMonth, state.lastGraceMonth]
  );
}

// ── Settings ──────────────────────────────────────────────────────────────────

type SettingsRow = {
  training_focus: string; notification_time: string;
  notifications_enabled: number; onboarded: number;
  auto_skip_playback: number; countdown_enabled: number;
  countdown_sound: string; selected_goals: string;
};

export async function getSettings(): Promise<UserSettings> {
  const db = await getDb();
  const row = await db.getFirstAsync<SettingsRow>('SELECT * FROM user_settings WHERE id=1');
  return {
    trainingFocus: (row?.training_focus ?? 'confidence') as UserSettings['trainingFocus'],
    notificationTime: row?.notification_time ?? '09:00',
    notificationsEnabled: (row?.notifications_enabled ?? 1) === 1,
    onboarded: (row?.onboarded ?? 0) === 1,
    autoSkipPlayback: (row?.auto_skip_playback ?? 0) === 1,
    countdownEnabled: (row?.countdown_enabled ?? 1) === 1,
    countdownSound: (row?.countdown_sound ?? 'beep') as UserSettings['countdownSound'],
    selectedGoals: row?.selected_goals ?? '',
  };
}

export async function saveSettings(settings: Partial<UserSettings>): Promise<void> {
  const db = await getDb();
  const current = await getSettings();
  const m = { ...current, ...settings };
  await db.runAsync(
    `UPDATE user_settings SET
      training_focus=?,notification_time=?,notifications_enabled=?,onboarded=?,
      auto_skip_playback=?,countdown_enabled=?,countdown_sound=?,selected_goals=?
     WHERE id=1`,
    [
      m.trainingFocus, m.notificationTime, m.notificationsEnabled ? 1 : 0, m.onboarded ? 1 : 0,
      m.autoSkipPlayback ? 1 : 0, m.countdownEnabled ? 1 : 0, m.countdownSound, m.selectedGoals,
    ]
  );
}

// ── Challenges ────────────────────────────────────────────────────────────────

type ChallengeRow = {
  id: string; length: number; start_date: string;
  status: string; completed_date: string | null;
};

function rowToChallenge(r: ChallengeRow): Challenge {
  return {
    id: r.id, length: r.length as any, startDate: r.start_date,
    status: r.status as ChallengeStatus, completedDate: r.completed_date,
  };
}

export async function insertChallenge(c: Challenge): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO challenges (id,length,start_date,status,completed_date) VALUES (?,?,?,?,?)',
    [c.id, c.length, c.startDate, c.status, c.completedDate]
  );
}

export async function getActiveChallenge(): Promise<Challenge | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<ChallengeRow>(
    "SELECT * FROM challenges WHERE status='active' ORDER BY start_date DESC LIMIT 1"
  );
  return row ? rowToChallenge(row) : null;
}

export async function getAllChallenges(): Promise<Challenge[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<ChallengeRow>('SELECT * FROM challenges ORDER BY start_date DESC');
  return rows.map(rowToChallenge);
}

export async function updateChallengeStatus(
  id: string,
  status: ChallengeStatus,
  completedDate?: string
): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE challenges SET status=?,completed_date=? WHERE id=?',
    [status, completedDate ?? null, id]
  );
}

export async function getChallengeDaysCompleted(startDate: string): Promise<number> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ cnt: number }>(
    `SELECT COUNT(DISTINCT DATE(recorded_at)) as cnt FROM sessions
     WHERE DATE(recorded_at) >= ? AND DATE(recorded_at) <= DATE('now')`,
    [startDate]
  );
  return row?.cnt ?? 0;
}

// ── Theme Lock ────────────────────────────────────────────────────────────────

type ThemeLockRow = { category: string; scope: string; expires_at: string | null };

export async function getThemeLock(): Promise<ThemeLock> {
  const db = await getDb();
  const row = await db.getFirstAsync<ThemeLockRow>('SELECT * FROM theme_lock WHERE id=1');
  return {
    category: (row?.category ?? 'all') as ThemeLockCategory,
    scope: (row?.scope ?? 'day') as 'day' | 'week',
    expiresAt: row?.expires_at ?? null,
  };
}

export async function saveThemeLock(lock: ThemeLock): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE theme_lock SET category=?,scope=?,expires_at=? WHERE id=1',
    [lock.category, lock.scope, lock.expiresAt]
  );
}

// ── Daily Swap State ──────────────────────────────────────────────────────────

type SwapRow = { date: string | null; swaps_used: number };

export async function getDailySwapState(today: string): Promise<DailySwapState> {
  const db = await getDb();
  const row = await db.getFirstAsync<SwapRow>('SELECT * FROM daily_swap_state WHERE id=1');
  if (!row || row.date !== today) {
    // New day — reset
    await db.runAsync('UPDATE daily_swap_state SET date=?,swaps_used=0 WHERE id=1', [today]);
    return { date: today, swapsUsed: 0 };
  }
  return { date: row.date, swapsUsed: row.swaps_used };
}

export async function incrementSwapCount(today: string): Promise<number> {
  const state = await getDailySwapState(today);
  const newCount = state.swapsUsed + 1;
  const db = await getDb();
  await db.runAsync(
    'UPDATE daily_swap_state SET date=?,swaps_used=? WHERE id=1',
    [today, newCount]
  );
  return newCount;
}

// ── Custom Prompts ────────────────────────────────────────────────────────────

type CustomPromptRow = { id: string; text: string; category: string; created_at: string };

function rowToCustom(r: CustomPromptRow): CustomPrompt {
  return { id: r.id, text: r.text, category: r.category as any, createdAt: r.created_at };
}

export async function getCustomPrompts(): Promise<CustomPrompt[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<CustomPromptRow>(
    'SELECT * FROM custom_prompts ORDER BY created_at DESC'
  );
  return rows.map(rowToCustom);
}

export async function insertCustomPrompt(p: CustomPrompt): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO custom_prompts (id,text,category,created_at) VALUES (?,?,?,?)',
    [p.id, p.text, p.category, p.createdAt]
  );
}

export async function deleteCustomPrompt(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM custom_prompts WHERE id=?', [id]);
}

export async function updateCustomPrompt(id: string, text: string, category: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE custom_prompts SET text=?,category=? WHERE id=?', [text, category, id]);
}

// ── Clear All ─────────────────────────────────────────────────────────────────

export async function clearAllData(): Promise<void> {
  const db = await getDb();
  await db.execAsync(`
    DELETE FROM sessions;
    DELETE FROM challenges;
    DELETE FROM custom_prompts;
    UPDATE streak_state SET current_streak=0,longest_streak=0,last_session_date=NULL,
      grace_days_used_this_month=0,last_grace_month=NULL WHERE id=1;
    UPDATE user_settings SET training_focus='confidence',notification_time='09:00',
      notifications_enabled=1,onboarded=0,auto_skip_playback=0,countdown_enabled=1,
      countdown_sound='beep',selected_goals='' WHERE id=1;
    UPDATE theme_lock SET category='all',scope='day',expires_at=NULL WHERE id=1;
    UPDATE daily_swap_state SET date=NULL,swaps_used=0 WHERE id=1;
  `);
}
