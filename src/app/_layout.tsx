import { useEffect } from 'react';
import { AppState } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { Archivo_400Regular } from '@expo-google-fonts/archivo/400Regular';
import { Archivo_500Medium } from '@expo-google-fonts/archivo/500Medium';
import { Archivo_600SemiBold } from '@expo-google-fonts/archivo/600SemiBold';
import { Archivo_700Bold } from '@expo-google-fonts/archivo/700Bold';
import { Archivo_800ExtraBold } from '@expo-google-fonts/archivo/800ExtraBold';
import { ArchivoNarrow_700Bold } from '@expo-google-fonts/archivo-narrow/700Bold';
import { StoreProvider, useStore } from '@/lib/store';
import { configureReminders, rescheduleReminders } from '@/lib/reminders';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureReminders();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
    Archivo_800ExtraBold,
    ArchivoNarrow_700Bold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <StoreProvider>
      <StatusBar style="dark" />
      <RootStack />
    </StoreProvider>
  );
}

function RootStack() {
  const { settings, items } = useStore();

  // Keep the coming weeks of daily reminders in sync with the list.
  useEffect(() => {
    const t = setTimeout(() => rescheduleReminders(items, settings), 800);
    return () => clearTimeout(t);
  }, [items, settings]);

  // Also refresh whenever the app comes back to the front, so food that
  // became due while it was closed is always reflected.
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') rescheduleReminders(items, settings);
    });
    return () => sub.remove();
  }, [items, settings]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.ground },
        animation: 'slide_from_right',
      }}
    >
      {/* First run only */}
      <Stack.Protected guard={!settings.onboarded} redirectTo="/">

        <Stack.Screen name="onboarding/welcome" />
        <Stack.Screen name="onboarding/how" />
        <Stack.Screen name="onboarding/places" />
        <Stack.Screen name="onboarding/reminder" />
        <Stack.Screen name="onboarding/camera" />
      </Stack.Protected>

      {/* The app, once set up */}
      <Stack.Protected guard={settings.onboarded} redirectTo="/onboarding/welcome">
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="shopping" options={{ animation: 'none' }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="item/[id]" />
      </Stack.Protected>

      {/* Adding food: used by onboarding and by the + button */}
      <Stack.Screen name="add/scan" options={{ animation: 'fade' }} />
      <Stack.Screen name="add/date" />
      <Stack.Screen name="add/scan-date" options={{ animation: 'fade' }} />
      <Stack.Screen name="add/confirm" />
      <Stack.Screen name="add/quick" />
    </Stack>
  );
}
