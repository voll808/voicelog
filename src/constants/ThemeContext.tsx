import React, {
  createContext, useContext, useState, useEffect,
  useRef, ReactNode,
} from 'react';
import { useColorScheme, View, StyleSheet, Animated, Easing } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { themes, ColorScheme, ThemeMode } from './theme';

export type ThemePreference = 'light' | 'dark' | 'system';

type ThemeContextValue = {
  colors: ColorScheme;
  mode: ThemeMode;
  preference: ThemePreference;
  setPreference: (p: ThemePreference) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = '@voicelog:themePreference';
const TRANSITION_MS = 250;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [activeMode, setActiveMode] = useState<ThemeMode>('light');
  const [overlayColor, setOverlayColor] = useState<string | null>(null);

  const overlayOpacity = useRef(new Animated.Value(0)).current;
  const initialized = useRef(false);

  // Load persisted preference on mount
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((value) => {
      if (value === 'light' || value === 'dark' || value === 'system') {
        setPreferenceState(value);
      }
    });
  }, []);

  const resolvedMode: ThemeMode =
    preference === 'system'
      ? systemScheme === 'dark' ? 'dark' : 'light'
      : preference;

  // First render: set mode directly, no animation
  useEffect(() => {
    if (!initialized.current) {
      setActiveMode(resolvedMode);
      initialized.current = true;
    }
  }, [resolvedMode]);

  // Subsequent changes: crossfade
  useEffect(() => {
    if (!initialized.current) return;
    if (resolvedMode === activeMode) return;

    // Capture old background for overlay
    const oldBg = themes[activeMode].background;
    setOverlayColor(oldBg);

    // Switch theme instantly underneath
    setActiveMode(resolvedMode);

    // Show overlay at full opacity, then fade out
    overlayOpacity.setValue(1);
    Animated.timing(overlayOpacity, {
      toValue: 0,
      duration: TRANSITION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setOverlayColor(null);
    });
  }, [resolvedMode]);

  const setPreference = (p: ThemePreference) => {
    setPreferenceState(p);
    AsyncStorage.setItem(STORAGE_KEY, p);
  };

  return (
    <ThemeContext.Provider value={{ colors: themes[activeMode], mode: activeMode, preference, setPreference }}>
      <View style={styles.root}>
        {children}
        {overlayColor !== null && (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFillObject,
              { backgroundColor: overlayColor, opacity: overlayOpacity },
            ]}
          />
        )}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
