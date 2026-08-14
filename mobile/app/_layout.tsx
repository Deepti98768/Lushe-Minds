import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { LogBox, View, ActivityIndicator } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  useFonts,
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
} from "@expo-google-fonts/nunito";
import {
  PlayfairDisplay_400Regular,
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
} from "@expo-google-fonts/playfair-display";

import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import { tones } from "@/src/theme";
import { AuthProvider } from "@/src/auth";
import { hasSeenOnboarding } from "@/src/onboardingStore";
import ErrorBoundary from "@/components/ErrorBoundary";

LogBox.ignoreAllLogs(true);
SplashScreen.preventAutoHideAsync().catch(() => {
  // no-op: preventAutoHideAsync can reject if splash is already hidden.
});

// Global JS error trap — logs any unhandled promise rejection so `adb logcat`
// shows *something* instead of a silent crash-to-launcher.
if (typeof globalThis !== "undefined") {
  const g: any = globalThis;
  if (!g.__lm_error_handler_installed) {
    g.__lm_error_handler_installed = true;
    const ErrUtils = g.ErrorUtils;
    if (ErrUtils && typeof ErrUtils.setGlobalHandler === "function") {
      const prev = ErrUtils.getGlobalHandler?.();
      ErrUtils.setGlobalHandler((err: Error, isFatal?: boolean) => {
        // eslint-disable-next-line no-console
        console.error("[LUSHE MINDS GLOBAL]", isFatal ? "FATAL" : "non-fatal", err);
        if (prev) prev(err, isFatal);
      });
    }
  }
}

export default function RootLayout() {
  const [iconsLoaded, iconsError] = useIconFonts();
  const [fontsLoaded, fontsError] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    PlayfairDisplay_400Regular,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
  });

  const ready = (iconsLoaded || iconsError) && (fontsLoaded || fontsError);

  // Hide the native splash as soon as fonts settle. `finally`-style: we hide
  // on ready OR after a hard 4s timeout, so a stalled font load can NEVER
  // leave the user staring at the Emergent splash forever.
  useEffect(() => {
    let hidden = false;
    const hide = () => {
      if (hidden) return;
      hidden = true;
      SplashScreen.hideAsync().catch(() => {
        // splash may already be hidden; ignore
      });
    };
    if (ready) hide();
    const timer = setTimeout(hide, 4000);
    return () => clearTimeout(timer);
  }, [ready]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: tones.cream.base }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <AuthProvider>
          <OnboardingGate />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tones.cream.wash } }} />
        </AuthProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

/**
 * First-open gate. If the user has never seen onboarding, push them to it.
 * We check exactly ONCE per app launch — after that, navigation is free.
 */
function OnboardingGate() {
  const router = useRouter();
  const segments = useSegments();
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    if (checked) return;
    (async () => {
      const seen = await hasSeenOnboarding();
      const currentPath = segments.join("/");
      // If already on the onboarding screen (e.g. via deep-link) do nothing.
      if (!seen && currentPath !== "onboarding") {
        router.replace("/onboarding" as any);
      }
      setChecked(true);
    })();
  }, [checked, router, segments]);
  return null;
}
