import React from 'react';
import { Redirect } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';
import { View, ActivityIndicator } from 'react-native';
import { useTheme } from '@/constants/ThemeContext';

export default function Index() {
  const { colors } = useTheme();
  const settings = useAppStore((s) => s.settings);

  if (!settings) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color={colors.textTertiary} />
      </View>
    );
  }

  return <Redirect href={settings.onboarded ? '/(tabs)' : '/onboarding'} />;
}
