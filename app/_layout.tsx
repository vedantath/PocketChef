import { Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider } from 'react-native-paper';
import 'react-native-reanimated';

import { getThemes } from '@/constants/theme';
import { StateView } from '@/src/components/StateView';
import { AuthProvider, useAuth } from '@/src/lib/auth';
import { ToastProvider } from '@/src/lib/toast';

export const unstable_settings = {
  anchor: '(tabs)',
};

export default function RootLayout() {
  const themes = getThemes(useColorScheme() === 'dark');

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <PaperProvider theme={themes.paper}>
        <ThemeProvider value={themes.navigation}>
          <AuthProvider>
            <ToastProvider>
              <RootStack />
            </ToastProvider>
          </AuthProvider>
          <StatusBar style="auto" />
        </ThemeProvider>
      </PaperProvider>
    </GestureHandlerRootView>
  );
}

function RootStack() {
  const { session, loading } = useAuth();
  // Wait for the stored session so a signed-in user is not bounced to login.
  if (loading) return <StateView loading />;

  return (
    <Stack>
      <Stack.Protected guard={!!session}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'PocketChef' }} />
        <Stack.Screen name="recipe/[id]" options={{ title: 'Recipe' }} />
        <Stack.Screen name="recipe/edit/[id]" options={{ title: 'Edit recipe' }} />
        <Stack.Screen name="name" options={{ title: 'Your name' }} />
      </Stack.Protected>
      <Stack.Protected guard={!session}>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}
