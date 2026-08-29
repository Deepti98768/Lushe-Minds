/**
 * LUSHE MINDS — OAuth deep-link landing route.
 *
 * Handles the `lusheminds://auth?session_id=…` deep link that Emergent's
 * managed Google OAuth may fire after Chrome Custom Tabs punts the redirect
 * to the default browser instead of letting `openAuthSessionAsync` catch it.
 *
 * RACE-CONDITION HANDLING (v2):
 * On some Android devices, both handlers race:
 *   • signin.tsx's `openAuthSessionAsync` catches the redirect and completes
 *     the session exchange in-process.
 *   • The OS ALSO fires the `lusheminds://auth?…` intent, waking this route.
 * When we win the race we complete auth ourselves. When signin.tsx wins we
 * would previously try to exchange an already-consumed session_id and show
 * a spurious "Sign-in didn't complete" screen for ~2 seconds until the
 * home tab took over.
 *
 * The fix: this route now acts as a SILENT SAFETY NET.
 *   1. On mount, if `useAuth().user` is already set → replace to home. Done.
 *   2. If no user + no session_id in params → wait 800 ms for signin.tsx to
 *      finish, re-check user, else fall through to error.
 *   3. If session_id present → try the exchange. On failure, wait 800 ms and
 *      re-check user before showing any error UI (signin.tsx may have
 *      completed in parallel).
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

const RACE_WAIT_MS = 800;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export default function OAuthCallbackScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ session_id?: string; error?: string }>();
  const { user, signInWithResponse, getDeviceId } = useAuth();
  const [phase, setPhase] = useState<Phase>('working');
  const [errMsg, setErrMsg] = useState<string>('');
  const ran = useRef(false);
  // Latest ref so the async worker can observe user changes during the wait.
  const userRef = useRef(user);
  userRef.current = user;

  const goHome = useCallback(() => {
    router.replace('/(tabs)' as any);
  }, [router]);

  const exchange = useCallback(async () => {
    if (ran.current) return;
    ran.current = true;

    // 1. Already signed in? Bail immediately — signin.tsx won the race.
    if (userRef.current) {
      goHome();
      return;
    }

    // 2. Extract session_id from params or the raw initial URL (hash frags).
    let sessionId = typeof params.session_id === 'string' ? params.session_id : '';
    if (!sessionId) {
      const initial = await Linking.getInitialURL();
      const m = initial?.match(/[#&?]session_id=([^&#]+)/);
      if (m && m[1]) sessionId = decodeURIComponent(m[1]);
    }

    // 3. No session_id AND no user → wait a beat for signin.tsx.
    if (!sessionId) {
      await sleep(RACE_WAIT_MS);
      if (userRef.current) { goHome(); return; }
      setErrMsg('Missing Google session id. Please try Continue with Google again.');
      setPhase('error');
      return;
    }

    // 4. Try the exchange. If it fails, give signin.tsx one more chance
    //    before showing an error — it may have completed auth already using
    //    the same session_id.
    try {
      const did = await getDeviceId();
      const res = await api.googleSessionExchange(sessionId, did);
      await signInWithResponse(res, { remember: true });
      router.replace(res.is_new_user ? '/auth/interest-picker' : ('/(tabs)' as any));
    } catch (e: any) {
      await sleep(RACE_WAIT_MS);
      if (userRef.current) { goHome(); return; }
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
  }, [params.session_id, getDeviceId, signInWithResponse, router, goHome]);

  useEffect(() => {
    exchange();
  }, [exchange]);

  // Also react if useAuth() flips to signed-in AFTER we've already started
  // the flow (rare but possible when signin.tsx finishes just after us).
  useEffect(() => {
    if (user && phase !== 'error') goHome();
  }, [user, phase, goHome]);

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
