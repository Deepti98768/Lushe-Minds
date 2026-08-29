/**
 * LUSHE MINDS — OAuth deep-link landing route.
 *
 * Pure loading screen. NEVER shows an error state.
 *
 * The `lusheminds://auth` intent may arrive with or without `session_id`
 * depending on whether Chrome Custom Tabs or the default browser handled
 * Emergent's OAuth redirect. Either way, signin.tsx is usually racing to
 * complete auth in-process. So this route:
 *
 *   1. Always renders the pastel "🌸 Signing you in…" spinner.
 *   2. Polls `useAuth().user` every 500 ms and redirects home the moment
 *      auth flips to signed-in (regardless of whether we or signin.tsx
 *      did the actual exchange).
 *   3. If `session_id` is present in params, kicks off the exchange
 *      in parallel — but a failure is SWALLOWED (we just keep polling).
 *   4. After a 20 s hard timeout with no sign-in, silently sends the user
 *      back to `/auth/signin`. No error toast, no red screen.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';

import { api } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, font, spacing } from '@/src/theme';

const POLL_INTERVAL_MS = 500;
const HARD_TIMEOUT_MS = 20_000;

export default function OAuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ session_id?: string }>();
  const { user, signInWithResponse, getDeviceId } = useAuth();

  // Snapshot the incoming session_id ONCE — we don't want the exchange to
  // re-fire if Expo Router re-renders us with fresh params.
  const [sessionId] = useState<string>(() =>
    typeof params.session_id === 'string' ? params.session_id : '',
  );

  const exchanged = useRef(false);
  const timedOut = useRef(false);
  const userRef = useRef(user);
  userRef.current = user;

  // Try the session exchange once (in parallel with signin.tsx's own attempt).
  // Any failure is intentionally swallowed — we just keep polling for user.
  const tryExchange = useCallback(async () => {
    if (exchanged.current) return;
    exchanged.current = true;

    // Prefer the param already parsed by Expo Router; fall back to the raw
    // initial URL so hash-based fragments still work.
    let sid = sessionId;
    if (!sid) {
      try {
        const initial = await Linking.getInitialURL();
        const m = initial?.match(/[#&?]session_id=([^&#]+)/);
        if (m && m[1]) sid = decodeURIComponent(m[1]);
      } catch {
        /* ignore */
      }
    }
    if (!sid) return;

    try {
      const did = await getDeviceId();
      const res = await api.googleSessionExchange(sid, did);
      // If we're first to finish, sign in and route straight home /
      // interest-picker. If signin.tsx already signed in, this call is
      // still safe — signInWithResponse just refreshes token state.
      if (!userRef.current && !timedOut.current) {
        await signInWithResponse(res, { remember: true });
        router.replace(
          res.is_new_user ? '/auth/interest-picker' : ('/(tabs)' as any),
        );
      }
    } catch {
      // Swallow — polling below will still pick up signin.tsx's success.
    }
  }, [sessionId, getDeviceId, signInWithResponse, router]);

  useEffect(() => {
    tryExchange();
  }, [tryExchange]);

  // Poll for user. Once signin.tsx (or our own exchange) flips it, redirect.
  useEffect(() => {
    if (userRef.current) {
      router.replace('/(tabs)' as any);
      return;
    }
    const poll = setInterval(() => {
      if (userRef.current) {
        clearInterval(poll);
        router.replace('/(tabs)' as any);
      }
    }, POLL_INTERVAL_MS);

    const timeout = setTimeout(() => {
      timedOut.current = true;
      clearInterval(poll);
      // Silent fallback — user can tap Continue with Google again from signin.
      if (!userRef.current) router.replace('/auth/signin' as any);
    }, HARD_TIMEOUT_MS);

    return () => {
      clearInterval(poll);
      clearTimeout(timeout);
    };
  }, [router]);

  // Also react synchronously to `user` becoming set during our lifetime.
  useEffect(() => {
    if (user) router.replace('/(tabs)' as any);
  }, [user, router]);

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.blush.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.wrap}
    >
      <View style={styles.card} testID="oauth-loading">
        <Text style={styles.emoji}>🌸</Text>
        <Text style={styles.title}>Signing you in…</Text>
        <ActivityIndicator style={{ marginVertical: spacing.md }} />
        <Text style={styles.sub}>Handing you back to LUSHE MINDS.</Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: {
    width: '100%', maxWidth: 380,
    backgroundColor: '#FFFFFFCC',
    borderRadius: 20,
    borderWidth: 1, borderColor: tones.lavender.border,
    padding: spacing.lg,
    alignItems: 'center',
  },
  emoji: { fontSize: 44, marginBottom: spacing.xs },
  title: {
    fontFamily: font.extrabold, fontSize: 20,
    color: colors.ink, textAlign: 'center', marginTop: 4,
  },
  sub: {
    fontFamily: font.regular, fontSize: 13.5, lineHeight: 20,
    color: colors.ink, opacity: 0.78, textAlign: 'center',
    marginTop: 6,
  },
});
