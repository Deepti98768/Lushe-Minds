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

LogBox.ignoreAllLogs(true);
SplashScreen.preventAutoHideAsync();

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

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: tones.cream.base }}>
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <OnboardingGate />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tones.cream.wash } }} />
      </AuthProvider>
    </SafeAreaProvider>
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
