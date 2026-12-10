import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useColors, useSettings, useThemeMode } from '@/state/settings';
import { initializeAds } from '@/monetization/ads';
import { disposeBilling, initializeBilling } from '@/monetization/billing';
import { useMonetization } from '@/state/monetization';
import { SplashSequence } from '@/ui/SplashSequence';

// Hold the native splash until the stored settings are back. Without this the
// app paints its first frame against whatever the window background happens to
// be — the grey flash — and then jumps again once the theme is known.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colors = useColors();
  const mode = useThemeMode();
  const hydrated = useSettings((state) => state.hydrated);
  const onboarded = useSettings((state) => state.onboarded);
  const monetizationHydrated = useMonetization((state) => state.hydrated);
  const router = useRouter();
  const segments = useSegments();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    if (!hydrated) return;
    void SplashScreen.hideAsync();
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated || !monetizationHydrated) return;
    void initializeBilling();
    return () => {
      void disposeBilling();
    };
  }, [hydrated, monetizationHydrated]);

  useEffect(() => {
    if (hydrated && monetizationHydrated && onboarded) void initializeAds();
  }, [hydrated, monetizationHydrated, onboarded]);

  useEffect(() => {
    if (!hydrated) return;
    const onWelcome = segments[0] === 'welcome';
    if (!onboarded && !onWelcome) router.replace('/welcome');
    if (onboarded && onWelcome) router.replace('/');
  }, [hydrated, onboarded, router, segments]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
            animation: 'fade_from_bottom',
          }}
        />
        {hydrated && !splashDone ? <SplashSequence onDone={() => setSplashDone(true)} /> : null}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
