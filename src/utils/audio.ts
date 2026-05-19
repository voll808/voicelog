import { Audio } from 'expo-av';

const START_CHIME = require('../../assets/sounds/start_chime.wav');
const END_CHIME = require('../../assets/sounds/end_chime.wav');

async function playChime(asset: number, respectSilent: boolean): Promise<void> {
  try {
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      // false = respect the iOS silent switch
      playsInSilentModeIOS: !respectSilent,
    });
    const { sound } = await Audio.Sound.createAsync(asset, { shouldPlay: true, volume: 0.8 });
    await new Promise<void>((resolve) => {
      sound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && (status.didJustFinish || !status.isPlaying)) {
          sound.unloadAsync().catch(() => {});
          resolve();
        }
      });
      // Fallback timeout so we never block longer than 2s
      setTimeout(resolve, 2000);
    });
  } catch {
    // Silent failure — never block recording over a chime error
  }
}

/** Plays start chime and waits for it to finish + 500ms grace period. */
export async function playStartChime(): Promise<void> {
  await playChime(START_CHIME, true);
  await new Promise((r) => setTimeout(r, 500));
}

/** Plays end chime and waits for it to finish before caller transitions. */
export async function playEndChime(): Promise<void> {
  await playChime(END_CHIME, true);
}
