# VoiceLog

A React Native / Expo app for daily speech practice. Record yourself speaking on a daily prompt, listen back, self-rate on Clarity / Confidence / Pace, and track your consistency over time.

**Philosophy:** disciplined self-awareness. No AI judgment, no gamification — just you and your voice.

---

## Features

- **Daily prompts** — one new prompt each day, drawn from a library of 50 across Interviews, Presentations, Everyday, Storytelling, and Persuasion categories
- **Custom prompts** — add your own to the library
- **Theme lock** — lock the prompt category for the day or week
- **Swap prompts** — up to 3 swaps per day if the prompt isn't working for you
- **Recording** — 3-2-1 countdown, live waveform, end chime
- **Listen-back** — ratings unlock after you've listened to 95% of your recording (or tap Skip)
- **Ratings** — Clarity / Confidence / Pace on a 1–5 scale, with an optional one-line reflection
- **Streak tracking** — daily streak with a grace day system (one forgiven miss per month when streak ≥ 7)
- **Challenges** — opt-in 7/14/30-day challenges, tracked separately from the streak
- **Progress charts** — ratings over time (per dimension), calendar heatmap, personal bests
- **Dark mode** — system / light / dark, with a smooth 250ms crossfade transition
- **Auto-skip playback** — optional setting to jump straight to rating after recording

---

## Tech Stack

| Layer | Library |
|---|---|
| Framework | Expo SDK 54 / React Native 0.81 |
| Navigation | expo-router v6 (file-based) |
| State | Zustand v5 |
| Database | expo-sqlite v16 |
| Audio | expo-av v16 |
| Animation | react-native-reanimated 3.x |
| Charts | react-native-svg (custom) |
| Fonts | Inter (all UI) |

---

## Getting Started

### Prerequisites

- Node.js 18+
- [Expo Go](https://expo.dev/go) on your iOS or Android device

### Install

```bash
cd MyApp
npm install --legacy-peer-deps
```

### Run

```bash
npx expo start --clear
```

Scan the QR code with Expo Go.

---

## Project Structure

```
MyApp/
  app/                  expo-router screens
    (tabs)/             bottom tab screens (Today, Progress, Settings)
    recording.tsx       full-screen recording modal
    playback.tsx        listen-back + rating modal
    onboarding.tsx      first-run setup
    dev.tsx             hidden developer panel
  src/
    components/         shared UI components
    constants/          theme tokens + ThemeContext
    db/                 SQLite singleton + migrations
    prompts/            built-in prompt library + rotation logic
    store/              Zustand store
    types/              TypeScript types
    utils/              streak, challenge, audio, notification helpers
  assets/
    sounds/             chime and countdown beep WAV files
```

---

## Developer Panel

Tap the version string in **Settings → About** seven times within 2.5 seconds to unlock the developer panel. Exposes streak manipulation, challenge seeding, milestone replay, and a full state dump. Resets on app restart.
