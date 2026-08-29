/**
 * LUSHE MINDS — OAuth deep-link landing route.
 *
 * Expo Router maps this file to the `lusheminds://auth` deep link that
 * Emergent's managed Google OAuth redirects to after a successful sign-in.
 *
 * Two paths trigger this screen:
 *   1. Cold: user is signed out, taps "Continue with Google", `openAuthSessionAsync`
 *      catches the redirect and closes the in-app browser — the app never
 *      navigates here. (Happy path.)
 *   2. Fallback: on some Android builds Chrome Custom Tabs punts the redirect
 *      to the default browser, so `openAuthSessionAsync` returns `dismiss`
 *      instead of `success`. Android then re-launches the app via the
 *      `lusheminds://auth?session_id=…` intent and Expo Router lands here.
 *      Without this file, the user saw the ugly "Unmatched Route" screen
 *      for ~3 seconds before the intent handoff resolved. Now they see a
 *      branded pastel "Signing you in…" screen and we complete the session
 *      exchange ourselves.
 *
 * IMPORTANT: this route reads `session_id` from the URL params exactly the
 * way signin.tsx does, then calls the same `api.googleSessionExchange`
 * endpoint (`POST /api/auth/google/session`) so behaviour is identical.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, ActivityIndicator, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';

import { api } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, font, spacing } from '@/src/theme';

type Phase = 'working' | 'error';

export default function OAuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ session_id?: string; error?: string }>();
  const { signInWithResponse, getDeviceId } = useAuth();
  const [phase, setPhase] = useState<Phase>('working');
  const [errMsg, setErrMsg] = useState<string>('');
  const ran = useRef(false);

  const exchange = useCallback(async () => {
    if (ran.current) return;
    ran.current = true;
    try {
      // 1. Prefer the session_id already parsed by Expo Router.
      let sessionId = typeof params.session_id === 'string' ? params.session_id : '';
      // 2. Fallback: fetch the raw initial URL (covers hash-based fragments
      //    that Expo Router won't automatically parse as query params).
      if (!sessionId) {
        const initial = await Linking.getInitialURL();
        const m = initial?.match(/[#&?]session_id=([^&#]+)/);
        if (m && m[1]) sessionId = decodeURIComponent(m[1]);
      }
      if (!sessionId) {
        throw new Error('Missing Google session id. Please try Continue with Google again.');
      }

      const did = await getDeviceId();
      const res = await api.googleSessionExchange(sessionId, did);
      await signInWithResponse(res, { remember: true });
      router.replace(res.is_new_user ? '/auth/interest-picker' : ('/(tabs)' as any));
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      let display: string;
      if (msg.includes('502') || msg.includes('503') || msg.toLowerCase().includes('bad gateway')) {
        display = 'Google sign-in is temporarily unavailable. Please try again in a moment.';
      } else if (msg.includes('401')) {
        display = 'Google session expired. Please tap Continue with Google again.';
      } else if (msg.includes('400')) {
        display = 'Google sign-in was cancelled or incomplete. Please try again.';
      } else {
        const detail = msg.split(': ').slice(1).join(': ').trim();
        display = detail || 'Google sign-in failed. Please try again.';
      }
      setErrMsg(display);
      setPhase('error');
    }
  }, [params.session_id, getDeviceId, signInWithResponse, router]);

  useEffect(() => {
    exchange();
  }, [exchange]);

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.blush.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.wrap}
    >
      <View style={styles.card}>
        {phase === 'working' ? (
          <>
            <Text style={styles.emoji}>🌸</Text>
            <Text style={styles.title}>Signing you in…</Text>
            <ActivityIndicator style={{ marginVertical: spacing.md }} />
            <Text style={styles.sub}>Handing you back to LUSHE MINDS.</Text>
          </>
        ) : (
          <>
            <Text style={styles.emoji}>🌷</Text>
            <Text style={styles.title}>Sign-in didn&apos;t complete</Text>
            <Text style={styles.sub}>{errMsg}</Text>
            <Pressable
              testID="oauth-retry"
              onPress={() => router.replace('/auth/signin' as any)}
              style={styles.btn}
            >
              <Text style={styles.btnText}>Back to sign-in</Text>
            </Pressable>
          </>
        )}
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
  btn: {
    marginTop: spacing.md,
    paddingHorizontal: 22, paddingVertical: 11, borderRadius: 999,
    backgroundColor: tones.blush.deep,
    borderWidth: 1, borderColor: tones.blush.border,
  },
  btnText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
});
