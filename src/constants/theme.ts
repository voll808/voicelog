const lightColors = {
  ink: '#0E1116',
  bone: '#F5F2EC',
  signal: '#00E08A',
  coach: '#FF7A4D',
  pulse: '#7B8CFF',
  slate700: '#2A2F38',
  slate400: '#7A8290',
  slate100: '#E5E3DD',
  surface: '#FFFFFF',
  surfaceAlt: '#F5F2EC',
  background: '#F5F2EC',
  // Legacy compat aliases
  surfaceLight: '#FFFFFF',
  surfaceLightAlt: '#F5F2EC',
  textPrimary: '#0E1116',
  textSecondary: '#2A2F38',
  textTertiary: '#7A8290',
  border: '#E5E3DD',
  destructive: '#C0392B',
  destructiveBg: '#FCEBEB',
  overlay: 'rgba(14,17,22,0.5)',
  recordingBg: '#0F0F12',
};

const darkColors = {
  ink: '#0E1116',
  bone: '#F5F2EC',
  signal: '#00C77A',
  coach: '#FF8A60',
  pulse: '#8FA0FF',
  slate700: '#C5CAD3',
  slate400: '#7A8290',
  slate100: '#1E2229',
  surface: '#16191F',
  surfaceAlt: '#0A0D11',
  background: '#0A0D11',
  surfaceLight: '#16191F',
  surfaceLightAlt: '#0A0D11',
  textPrimary: '#F5F2EC',
  textSecondary: '#C5CAD3',
  textTertiary: '#7A8290',
  border: '#2F343D',
  destructive: '#E55B4B',
  destructiveBg: '#3A1F1C',
  overlay: 'rgba(14,17,22,0.7)',
  recordingBg: '#0F0F12',
};

export type ColorScheme = typeof lightColors;
export type ThemeMode = 'light' | 'dark';
export const themes: Record<ThemeMode, ColorScheme> = {
  light: lightColors,
  dark: darkColors,
};

export const colors = lightColors;

export const fonts = {
  sansRegular: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansSemibold: 'Inter_600SemiBold',
  sansBold: 'Inter_700Bold',
  serifRegular: 'Fraunces_400Regular',
  serifMedium: 'Fraunces_500Medium',
};

export const typography = {
  // Daily prompt — Inter Semibold display size
  displayPrompt: {
    fontFamily: fonts.sansSemibold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
  },
  h1: {
    fontFamily: fonts.sansSemibold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
  },
  h2: {
    fontFamily: fonts.sansSemibold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.2,
  },
  h3: {
    fontFamily: fonts.sansSemibold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.3,
  },
  body: {
    fontFamily: fonts.sansRegular,
    fontSize: 16,
    lineHeight: 24,
  },
  caption: {
    fontFamily: fonts.sansRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  label: {
    fontFamily: fonts.sansMedium,
    fontSize: 15,
    lineHeight: 20,
  },
  sectionHeader: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
  },
  dataLarge: {
    fontFamily: fonts.sansSemibold,
    fontSize: 28,
    lineHeight: 32,
    fontVariant: ['tabular-nums' as const],
  },
  button: {
    fontFamily: fonts.sansSemibold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.1,
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  pill: 999,
};

export function makeCard(c: ColorScheme, mode: ThemeMode = 'light') {
  return {
    backgroundColor: c.surface,
    borderRadius: radius.lg,
    borderWidth: (mode === 'dark' ? 1 : 0.5) as number,
    borderColor: c.border,
    padding: spacing.xl,
  };
}

export const card = {
  backgroundColor: lightColors.surface,
  borderRadius: radius.lg,
  borderWidth: 0.5 as const,
  borderColor: lightColors.border,
  padding: spacing.xl,
};
