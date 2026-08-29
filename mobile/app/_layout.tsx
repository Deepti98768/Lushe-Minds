import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef, useState } from "react";
import { LogBox, View, ActivityIndicator, Text, Pressable, ScrollView, StyleSheet } from "react-native";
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
import { NativeRazorpayHost } from "@/src/nativeRazorpay";
import { popUnseenCrash, recordCrashFireAndForget, CrashRecord } from "@/src/crashLog";

// SAFE BOOT — set `EXPO_PUBLIC_SAFE_BOOT=1` at build/env time to skip fonts,
// auth, navigation, and providers. Renders a bare screen so we can prove the
// crash is (or is not) inside our provider/nav tree vs the native shell.
const SAFE_BOOT = process.env.EXPO_PUBLIC_SAFE_BOOT === "1";

LogBox.ignoreAllLogs(true);
SplashScreen.preventAutoHideAsync().catch(() => {
  // no-op: preventAutoHideAsync can reject if splash is already hidden.
});

// Global JS error trap — logs any unhandled promise rejection so `adb logcat`
// shows *something* instead of a silent crash-to-launcher, AND persists the
// error to AsyncStorage so the next boot can display it.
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
        recordCrashFireAndForget(err, "global");
        if (prev) prev(err, isFatal);
      });
    }
  }
}

// -----------------------------------------------------------------------------
// SAFE BOOT variant — no fonts, no auth, no router, no providers.
// Guarded by EXPO_PUBLIC_SAFE_BOOT=1. Used to bisect crash cause.
// -----------------------------------------------------------------------------
function SafeBootLayout() {
  return (
    <View style={safeStyles.wrap}>
      <Text style={safeStyles.emoji}>🌸</Text>
      <Text style={safeStyles.title}>LUSHE MINDS</Text>
      <Text style={safeStyles.body}>booting in safe mode…</Text>
      <Text style={safeStyles.caption}>
        If you see this screen, the native shell is healthy. The full app tree
        is disabled. Remove EXPO_PUBLIC_SAFE_BOOT and rebuild to re-enable.
      </Text>
    </View>
  );
}

const safeStyles = StyleSheet.create({
  wrap: {
    flex: 1, backgroundColor: "#FFF5E1",
    alignItems: "center", justifyContent: "center", padding: 24,
  },
  emoji: { fontSize: 44, marginBottom: 10 },
  title: { fontSize: 24, fontWeight: "800", color: "#3D3B4B", letterSpacing: 2, marginBottom: 6 },
  body: { fontSize: 15, color: "#3D3B4B", opacity: 0.85, marginBottom: 20 },
  caption: { fontSize: 12, color: "#8C8A9A", textAlign: "center", lineHeight: 18 },
});

// -----------------------------------------------------------------------------
// Full app root (normal boot path)
// -----------------------------------------------------------------------------
export default function RootLayout() {
  // Hooks MUST be called unconditionally on every render (Rules of Hooks).
  // SAFE_BOOT is a build-time constant so calling the hooks in that mode is
  // still safe — we just ignore their result and return the bare screen.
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

  // Splash hide: on ready OR after a 4s hard timeout — splash can never hang.
  useEffect(() => {
    let hidden = false;
    const hide = () => {
      if (hidden) return;
      hidden = true;
      SplashScreen.hideAsync().catch(() => {});
    };
    if (SAFE_BOOT || ready) hide();
    const timer = setTimeout(hide, SAFE_BOOT ? 200 : 4000);
    return () => clearTimeout(timer);
  }, [ready]);

  if (SAFE_BOOT) return <SafeBootLayout />;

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
          <LastCrashBanner />
          <OnboardingGate />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tones.cream.wash } }} />
          {/* Global Razorpay checkout host — WebView-based Standard Checkout
              modal, opened imperatively via openNativeRazorpay(opts). Must
              be mounted inside AuthProvider so it sees the current user's
              prefill (email/phone) if needed. */}
          <NativeRazorpayHost />
        </AuthProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

/**
 * If the last boot crashed, show a small non-blocking banner with the
 * captured error for ~8 seconds. Dismissible. Only shown once per crash.
 */
function LastCrashBanner() {
  const [crash, setCrash] = useState<CrashRecord | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      const rec = await popUnseenCrash();
      if (!rec) return;
      setCrash(rec);
      hideTimer.current = setTimeout(() => setCrash(null), 8000);
    })();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, []);

  if (!crash) return null;
  return (
    <View style={crashStyles.wrap} testID="last-crash-banner" pointerEvents="box-none">
      <View style={crashStyles.card}>
        <Text style={crashStyles.title}>Previous crash captured 🐛</Text>
        <ScrollView style={crashStyles.scroll}>
          <Text style={crashStyles.body}>{crash.message}</Text>
          {crash.stack ? <Text style={crashStyles.stack}>{crash.stack}</Text> : null}
        </ScrollView>
        <Pressable onPress={() => setCrash(null)} style={crashStyles.btn} testID="last-crash-dismiss">
          <Text style={crashStyles.btnText}>Dismiss</Text>
        </Pressable>
      </View>
    </View>
  );
}

const crashStyles = StyleSheet.create({
  wrap: {
    position: "absolute", top: 40, left: 12, right: 12, zIndex: 9999,
  },
  card: {
    backgroundColor: "#FFF7E1", borderColor: "#E6C879", borderWidth: 1,
    borderRadius: 12, padding: 12,
  },
  title: { fontSize: 13, fontWeight: "800", color: "#6B4E00", marginBottom: 6 },
  scroll: { maxHeight: 120, marginBottom: 8 },
  body: { fontSize: 11, color: "#3D3B4B", fontFamily: "monospace" },
  stack: { fontSize: 9, color: "#8C8A9A", marginTop: 6, fontFamily: "monospace" },
  btn: { alignSelf: "flex-end", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: "#F4BEC3" },
  btnText: { fontSize: 11, fontWeight: "700", color: "#3D3B4B" },
});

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
      if (!seen && currentPath !== "onboarding") {
        router.replace("/onboarding" as any);
      }
      setChecked(true);
    })();
  }, [checked, router, segments]);
  return null;
}
