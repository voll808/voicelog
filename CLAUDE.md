# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**VoiceLog** — a React Native / Expo speech practice app. Users record themselves speaking on daily prompts, listen back, self-rate on Clarity / Confidence / Pace (1–5), and track consistency over time. Philosophy: disciplined self-awareness, no AI judgment, no gamification.

## Commands

```bash
# Start dev server (QR code for Expo Go)
npx expo start

# Start with cache cleared — required after any babel/config changes
npx expo start --clear

# Type-check without building
npx tsc --noEmit

# Verify bundle compiles (catches import errors tsc misses)
npx expo export --platform ios

# Open a new Terminal window with the dev server (macOS)
osascript -e 'tell application "Terminal" to activate' -e 'tell application "Terminal" to do script "cd \"/Users/jonathanjiang/Desktop/APP1 copy/MyApp\" && npx expo start --clear"'
```

No test suite exists. There are no lint commands.

When adding Expo SDK packages: `npx expo install <pkg>`. Use `-- --legacy-peer-deps` if it conflicts on react-dom. Do NOT use plain `npm install` — SDK version resolution breaks.

## Stack

- Expo SDK 54, React Native 0.81, expo-router v6 (file-based)
- Zustand v5 (state), expo-sqlite v16 (persistence), expo-av v16 (audio)
- react-native-reanimated **3.16.1** (NOT 4.x — requires `react-native-worklets` which is not installed)
- Inter (all UI text) + Fraunces (loaded but reserved for future use — do not use in components)
- `@react-native-async-storage/async-storage` for theme preference persistence

## Path Alias

`@/` → `src/`. Configured in BOTH `tsconfig.json` (paths) AND `babel.config.js` (babel-plugin-module-resolver). Both must stay in sync — tsc passes if only tsconfig has it, Metro fails at runtime if babel.config.js is missing it.

`babel.config.js` requires `'react-native-reanimated/plugin'` as the **last** plugin. Removing it breaks any screen that imports a reanimated component.

## Navigation (expo-router v6)

```
app/
  _layout.tsx     Root Stack — wraps ThemeProvider, loads DB + Zustand, challenge health check
  index.tsx       Redirect → /onboarding or /(tabs) based on settings.onboarded
  onboarding.tsx  2-step: training focus → challenge length
  recording.tsx   fullScreenModal — countdown then records via expo-av
  playback.tsx    fullScreenModal — listen-back, rating sliders, save session
  dev.tsx         modal — hidden dev panel (7-tap unlock on version string in Settings)
  (tabs)/
    index.tsx     Today: prompt, record button, completion state, streak stats
    progress.tsx  Chart, heatmap, challenge bar, session history
    settings.tsx  All user settings, prompt library, appearance
```

`prep.tsx` was deleted — do not reference it. Navigating from tabs to root modals uses absolute paths (`router.push('/recording')`). Back-navigation from modals uses `router.back()`.

## Theme System

**Two-file setup:**

`src/constants/theme.ts` — exports `lightColors`, `darkColors`, `themes`, `ColorScheme`, `ThemeMode`, `fonts`, `typography`, `spacing`, `radius`, `makeCard(c, mode)`. `typography` is **structural only** (font family, size, spacing — no color values). Color always comes from `useTheme().colors`.

`src/constants/ThemeContext.tsx` — `ThemeProvider` (wrap at root), `useTheme()` hook returning `{ colors, mode, preference, setPreference }`. Preference persisted to AsyncStorage. Includes a 250ms crossfade overlay on theme change.

**Pattern for all screens/components:**
```typescript
const { colors, mode } = useTheme();
const styles = useMemo(() => makeStyles(colors, mode), [colors, mode]);

function makeStyles(c: ColorScheme, mode: ThemeMode) {
  return StyleSheet.create({
    card: makeCard(c, mode),   // border width is 1 in dark, 0.5 in light
    heading: { ...typography.h1, color: c.textPrimary },
  });
}
```

Static `StyleSheet.create` outside components is only valid for non-color styles (layout, border-radius, etc.).

**Key color tokens:** `c.background` (page), `c.surface` (cards), `c.surfaceAlt` (recessed areas), `c.signal` (primary action, green), `c.coach` (coral accent), `c.pulse` (indigo accent), `c.border`, `c.textPrimary/Secondary/Tertiary`.

## State Management (Zustand)

Single store: `src/store/useAppStore.ts`. Initialized once in `app/_layout.tsx` via `getDb().then(() => initialize())`.

**Write-through pattern:** All async actions write to SQLite first, then `set({ settings: await getSettings() })` to refresh from DB. Never optimistically update state before the DB write.

**`pendingSession`** is the handoff object across the recording flow:
- `(tabs)/index.tsx` → sets it before `router.push('/recording')`
- `recording.tsx` → updates `audioFilePath` + `durationSeconds`, navigates to `/playback`
- `playback.tsx` → inserts to DB via `insertSession`, clears it, navigates to `/(tabs)`

**`devUnlocked`** — session-only, not persisted, resets on app restart.

## Database (expo-sqlite v16)

Singleton at `src/db/database.ts`. `getDb()` opens + migrates on first call, returns cached instance.

Migration pattern — always try/catch, ignore "already exists":
```typescript
for (const sql of migrations) {
  try { await _db.execAsync(sql); } catch {}
}
```

When adding a column, add both to migrations array AND to `clearAllData()` reset — otherwise clear-data won't reset the new column.

Tables: `sessions`, `streak_state` (id=1), `user_settings` (id=1), `challenges`, `theme_lock` (id=1), `daily_swap_state` (id=1), `custom_prompts`.

## Recording Flow

1. User taps Record → `setPendingSession(...)` → `router.push('/recording')`
2. `recording.tsx`: CountdownOverlay (3→2→1) if `countdownEnabled`, then `Audio.Recording.createAsync(HIGH_QUALITY)` (NOT the old `new Audio.Recording()` pattern — that's broken in expo-av v16)
3. On stop: `playEndChime()` → move file to `${documentDirectory}voicelog/recordings/` → update `pendingSession` → `router.replace('/playback')`
4. `playback.tsx`: ratings unlock when `positionMs >= durationMillis * 0.95`, or via "Skip listen-back" button, or via `autoSkipPlayback` setting (checked via a `useEffect([settings?.autoSkipPlayback])` with a ref guard)
5. On save: `insertSession()` → `recordSessionAndUpdateStreak()` → `checkChallengeProgress()` → `router.replace('/(tabs)')`

## Audio

`expo-file-system/legacy` — NOT the top-level `expo-file-system`. The v19 class-based API removed `documentDirectory` from the top-level export.

`playsInSilentModeIOS: false` for chimes (respects iOS silent switch). All audio failures are caught silently — never block the recording flow.

Chime files in `assets/sounds/`: `start_chime.wav`, `end_chime.wav`, `beep_440/523/659/880.wav`.

## Key Business Logic

**Streak** (`src/utils/streak.ts`): Grace day — silently forgives one missed day per calendar month when streak ≥ 7 and `daysBetween === 2`. Not shown to users.

**Challenge** (`src/utils/challenge.ts`): Separate from streak. Fails if calendar days elapsed > distinct session days since `startDate`. Health check runs on every app open in `_layout.tsx`.

**Prompt rotation** (`src/prompts/rotation.ts`): Deterministic hash of `dateStr|focus|swapCount`. Same inputs always return same prompt. Up to 3 swaps/day by incrementing `swapCount`. Built-in 50 prompts in `src/prompts/library.ts` merge with `custom_prompts` from DB before selection. Theme lock overrides the focus pool.

**Ratings scale**: 1–5 (not 0–4). The chart Y-axis must go from 0 to 5. Any Y_MAX of 4 will clip ratings of 5.

## Components

`src/components/`:
- `Toggle.tsx` — animated spring toggle using RN `Animated` (NOT reanimated). `value` and `onValueChange` are raw booleans — no negation in any call site.
- `TrendChart.tsx` — self-contained: manages time range (7d/30d/90d/All), receives `allSessions` from parent. Custom SVG chart via `react-native-svg`. Y range fixed 0–5.
- `Logo.tsx`, `AnimatedV.tsx` — use `useTheme()` for colors.
- `icons/` — custom SVG icons (Flame, Play, Pause, Stop) at 56×56 viewBox.
- `CountdownOverlay.tsx` — 3→2→1→● sequence using RN `Animated` spring/fade. No reanimated dependency.

## Safe Area

All screens: `SafeAreaView` from `react-native-safe-area-context` (not from `react-native`). Tab screens: `edges={['top','left','right']}` + `useSafeAreaInsets()` for scroll container bottom padding.

## Developer Panel

7 taps on the version string in Settings → About within 2.5 seconds unlocks `dev.tsx`. Exposes streak manipulation, challenge seeding, milestone replay, state dump. Session-only.
