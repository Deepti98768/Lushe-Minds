import React from "react";
import { StyleSheet, Text, View, Pressable, ScrollView } from "react-native";

import { recordCrash } from "@/src/crashLog";

type Props = { children: React.ReactNode };
type State = { hasError: boolean; error: Error | null };

/**
 * Root ErrorBoundary — catches ANY JS error during initial render or effects
 * and shows a friendly message instead of crashing the native process back
 * to the launcher / Play Store.
 *
 * NOTE: This CANNOT catch native module init crashes (e.g. Reanimated
 * turbomodule bootstrap failure). Those crashes happen before React mounts.
 * The real defense against native crashes is: (a) correct babel.config.js
 * with `react-native-worklets/plugin` last, (b) SDK-matched native
 * dependency versions. See /app/mobile/babel.config.js and the boot fix
 * notes.
 */
export default class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error("[LUSHE MINDS ErrorBoundary]", error, info?.componentStack);
    // Persist to the black box so the next boot can show it.
    // eslint-disable-next-line @typescript-eslint/no-floating-promises
    recordCrash(error, "boundary");
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    const msg = String(this.state.error?.message ?? "Unknown error");
    const stack = String(this.state.error?.stack ?? "").split("\n").slice(0, 6).join("\n");
    return (
      <View style={styles.wrap}>
        <Text style={styles.emoji}>🌸</Text>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.sub}>
          We hit an unexpected error while starting the app. Please try again — if it keeps happening, reinstall or update the app.
        </Text>
        <ScrollView style={styles.errBox} contentContainerStyle={{ padding: 12 }}>
          <Text style={styles.errText}>{msg}</Text>
          {stack ? <Text style={styles.stackText}>{stack}</Text> : null}
        </ScrollView>
        <Pressable onPress={this.handleReset} style={styles.btn} testID="error-boundary-retry">
          <Text style={styles.btnText}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1, backgroundColor: "#FFF5E1",
    alignItems: "center", justifyContent: "center", padding: 24,
  },
  emoji: { fontSize: 44, marginBottom: 10 },
  title: {
    fontSize: 22, fontWeight: "800", color: "#3D3B4B",
    textAlign: "center", marginBottom: 8,
  },
  sub: {
    fontSize: 14, lineHeight: 20, color: "#3D3B4B",
    opacity: 0.75, textAlign: "center", marginBottom: 16,
  },
  errBox: {
    maxHeight: 200, width: "100%",
    backgroundColor: "#FFFFFF", borderRadius: 12,
    borderWidth: 1, borderColor: "#F0DFB7", marginBottom: 20,
  },
  errText: { fontSize: 12, color: "#B04747", fontFamily: "monospace" },
  stackText: { fontSize: 10, color: "#8C8A9A", marginTop: 8, fontFamily: "monospace" },
  btn: {
    paddingHorizontal: 24, paddingVertical: 12, borderRadius: 999,
    backgroundColor: "#F4BEC3", borderWidth: 1, borderColor: "#E89AA1",
  },
  btnText: { fontSize: 15, fontWeight: "700", color: "#3D3B4B" },
});
