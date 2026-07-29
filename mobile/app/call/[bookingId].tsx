/**
 * /call/[bookingId] — voice/video call room via Jitsi Meet WebView (Phase 4).
 *
 * States:
 *   - not_yet → pastel countdown card
 *   - open    → full-screen WebView loaded with jitsi URL + "Waiting for peer" chip
 *   - closed  → sage read-only "Session ended" card
 *
 * No custom in-call controls — Jitsi's own toolbar handles mic / camera / hangup.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';

import { api, Booking, SessionUrlResponse } from '@/src/api';
import { useAuth } from '@/src/auth';
import { computeWindow, formatCountdown } from '@/src/chatUtils';
import { formatIstFull } from '@/src/bookingUtils';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

const WAITING_LONG_MS = 3 * 60_000;

export default function CallScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { hydrated, token } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [sessionRes, setSessionRes] = useState<SessionUrlResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [stillWaiting, setStillWaiting] = useState(false);

  const stillWaitingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const initialLoad = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    setError(null);
    try {
      const [bRes, sRes] = await Promise.all([
        api.getBooking(bookingId),
        api.getSessionUrl(bookingId),
      ]);
      setBooking(bRes.booking);
      setSessionRes(sRes);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load session');
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (!hydrated) return;
    initialLoad();
  }, [hydrated, initialLoad]);

  // 1-second countdown tick
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // If the window flipped from not_yet → open (or open → closed) while we
  // sat on this screen, refetch the session URL so the WebView can mount.
  const windowSnap = useMemo(() => {
    if (!booking) return null;
    return computeWindow(booking.scheduled_at_iso, booking.duration_min, nowMs);
  }, [booking, nowMs]);

  useEffect(() => {
    if (!booking || !sessionRes || !windowSnap) return;
    if (sessionRes.window_status !== windowSnap.status) {
      // window transitioned — re-fetch to pick up (or clear) session_url.
      initialLoad();
    }
  }, [booking, sessionRes, windowSnap, initialLoad]);

  // Once "open" and mounted → start "still waiting" chip timer.
  useEffect(() => {
    if (sessionRes?.window_status === 'open' && sessionRes.session_url) {
      setStillWaiting(false);
      if (stillWaitingTimerRef.current) clearTimeout(stillWaitingTimerRef.current);
      stillWaitingTimerRef.current = setTimeout(() => setStillWaiting(true), WAITING_LONG_MS);
    }
    return () => {
      if (stillWaitingTimerRef.current) clearTimeout(stillWaitingTimerRef.current);
    };
  }, [sessionRes?.window_status, sessionRes?.session_url]);

  const mode = booking?.mode; // 'voice' | 'video' | 'chat'
  const tone = mode === 'voice' ? tones.butter : tones.rose;
  const peer = sessionRes?.peer_first_name ?? 'your specialist';
  const isTherapistView = sessionRes?.peer_role === 'client';

  if (!hydrated) return null;
  if (!token) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top + spacing.lg, backgroundColor: tones.cream.wash }}>
        <Text style={styles.err}>Please sign in to open this session.</Text>
      </View>
    );
  }
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: tones.cream.wash, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }
  if (error || !booking || !sessionRes) {
    return (
      <View style={{ flex: 1, backgroundColor: tones.cream.wash, paddingTop: insets.top + spacing.lg, paddingHorizontal: spacing.lg }}>
        <BackHeader tone={tone} label="Session" onBack={() => router.back()} testID="call-back-err" />
        <Text style={styles.err}>{error ?? 'Could not load this session.'}</Text>
        <Pressable onPress={initialLoad} style={[styles.retryBtn, { backgroundColor: tone.base, borderColor: tone.deep }]}>
          <Text style={styles.retryText}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  // Header + status pill
  const statusPill = (() => {
    const st = sessionRes.window_status;
    if (st === 'not_yet') {
      const secs = windowSnap?.secondsUntilOpen ?? sessionRes.seconds_until_open;
      return (
        <View style={[styles.statusPill, { backgroundColor: tones.butter.base, borderColor: tones.butter.deep }]}>
          <Text style={styles.statusPillText}>⏳ Opens in {formatCountdown(secs)}</Text>
        </View>
      );
    }
    if (st === 'open') {
      const secs = windowSnap?.secondsUntilClose ?? sessionRes.seconds_until_close ?? 0;
      return (
        <View style={[styles.statusPill, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}>
          <Text style={styles.statusPillText}>🟢 Ends in {formatCountdown(secs)}</Text>
        </View>
      );
    }
    return (
      <View style={[styles.statusPill, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}>
        <Text style={styles.statusPillText}>Session ended</Text>
      </View>
    );
  })();

  return (
    <View style={{ flex: 1, backgroundColor: tone.wash }} testID="call-screen">
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm, backgroundColor: tone.base, borderBottomColor: tone.deep }]}>
        <Pressable
          testID="call-back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))}
          style={[styles.backBtn, { backgroundColor: '#FFFFFF', borderColor: tone.deep }]}
        >
          <Ionicons name="arrow-back" size={18} color={colors.ink} />
        </Pressable>
        <View style={styles.headerBody}>
          <View style={styles.headerNameRow}>
            <Text style={styles.headerEmoji}>{mode === 'voice' ? '🎧' : '📹'}</Text>
            <Text style={styles.headerName} numberOfLines={1}>
              {isTherapistView ? peer : `Dr. ${booking.therapist_name.split(' ').slice(-1)[0]}`}
            </Text>
          </View>
          {statusPill}
        </View>
      </View>

      {sessionRes.window_status === 'not_yet' ? (
        <NotYetState
          tone={tone}
          mode={mode as 'voice' | 'video'}
          scheduledAtIso={booking.scheduled_at_iso}
          secondsUntilOpen={windowSnap?.secondsUntilOpen ?? sessionRes.seconds_until_open}
          onBack={() => router.back()}
        />
      ) : sessionRes.window_status === 'open' && sessionRes.session_url ? (
        <OpenState
          url={sessionRes.session_url}
          peerFirstName={peer}
          tone={tone}
          stillWaiting={stillWaiting}
        />
      ) : (
        <ClosedState
          onBack={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))}
          onRate={() => router.push(`/review/${encodeURIComponent(bookingId as string)}` as any)}
        />
      )}
    </View>
  );
}

// ---------- States ----------

function NotYetState({
  tone,
  mode,
  scheduledAtIso,
  secondsUntilOpen,
  onBack,
}: {
  tone: typeof tones.butter;
  mode: 'voice' | 'video';
  scheduledAtIso: string;
  secondsUntilOpen: number;
  onBack: () => void;
}) {
  return (
    <View style={styles.centerWrap}>
      <View style={[styles.centerCard, { backgroundColor: tone.base, borderColor: tone.deep }]} testID="call-not-yet">
        <Text style={styles.centerEmoji}>{mode === 'voice' ? '🎧' : '📹'}</Text>
        <Text style={styles.centerTitle}>
          Your {mode === 'voice' ? 'voice' : 'video'} session opens in
        </Text>
        <Text style={styles.bigCountdown} testID="call-countdown">
          {formatCountdown(secondsUntilOpen)}
        </Text>
        <Text style={styles.centerSub}>
          Your specialist will join at{'\n'}{formatIstFull(scheduledAtIso)}
        </Text>
      </View>
      <Pressable
        testID="call-back-to-bookings"
        onPress={onBack}
        style={[styles.ghostBtn]}
      >
        <Text style={styles.ghostText}>Back to bookings</Text>
      </Pressable>
    </View>
  );
}

function OpenState({
  url,
  peerFirstName,
  tone,
  stillWaiting,
}: {
  url: string;
  peerFirstName: string;
  tone: typeof tones.butter;
  stillWaiting: boolean;
}) {
  // react-native-webview is native-only. On web preview, fall back to an
  // iframe so QA is still possible in the browser. Native (Expo Go / real
  // builds) gets the full in-app WebView experience with camera + mic.
  if (Platform.OS === 'web') {
    return (
      <View style={{ flex: 1 }}>
        {/* @ts-expect-error — plain HTML iframe on web only */}
        <iframe
          data-testid="call-webview"
          src={url}
          allow="camera; microphone; fullscreen; autoplay; display-capture"
          style={{ flex: 1, border: 'none', width: '100%', height: '100%', backgroundColor: '#000' }}
        />
        <View
          testID="call-waiting-chip"
          style={[styles.waitingChip, { backgroundColor: tone.base, borderColor: tone.deep, top: 12 }]}
        >
          <Text style={styles.waitingText}>
            {stillWaiting
              ? `Still waiting — you can also try reaching out later`
              : `Waiting for ${peerFirstName}…`}
          </Text>
        </View>
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <WebView
        testID="call-webview"
        source={{ uri: url }}
        style={{ flex: 1, backgroundColor: '#000' }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType={'grant' as any}
        allowsProtectedMedia
        mixedContentMode={Platform.OS === 'android' ? 'always' : undefined}
        onPermissionRequest={(event: any) => {
          try { event?.grant?.(event.resources); } catch { /* ignore */ }
        }}
        startInLoadingState
        renderLoading={() => (
          <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color="#FFFFFF" />
            <Text style={{ color: '#FFFFFF', fontFamily: font.semibold, marginTop: 12 }}>Joining room…</Text>
          </View>
        )}
      />
      <View
        testID="call-waiting-chip"
        style={[
          styles.waitingChip,
          { backgroundColor: tone.base, borderColor: tone.deep, top: 12 },
        ]}
      >
        <Text style={styles.waitingText}>
          {stillWaiting
            ? `Still waiting — you can also try reaching out later`
            : `Waiting for ${peerFirstName}…`}
        </Text>
      </View>
    </View>
  );
}

function ClosedState({ onBack, onRate }: { onBack: () => void; onRate: () => void }) {
  return (
    <View style={styles.centerWrap}>
      <View style={[styles.centerCard, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]} testID="call-closed">
        <Text style={styles.centerEmoji}>🌸</Text>
        <Text style={styles.centerTitle}>Session ended · Read-only</Text>
        <Text style={styles.centerSub}>Thanks for using LUSHE MINDS 🌸</Text>
      </View>
      <View style={{ height: spacing.md }} />
      <Pressable
        testID="call-rate"
        onPress={onRate}
        style={[styles.rateBtn, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
      >
        <Text style={styles.rateText}>Rate this session</Text>
      </Pressable>
      <Pressable testID="call-back-to-bookings" onPress={onBack} style={styles.ghostBtn}>
        <Text style={styles.ghostText}>Back to bookings</Text>
      </Pressable>
    </View>
  );
}

function BackHeader({
  tone,
  label,
  onBack,
  testID,
}: {
  tone: typeof tones.butter;
  label: string;
  onBack: () => void;
  testID?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}>
      <Pressable
        testID={testID}
        onPress={onBack}
        style={[styles.backBtn, { backgroundColor: tone.base, borderColor: tone.deep }]}
      >
        <Ionicons name="arrow-back" size={18} color={colors.ink} />
      </Pressable>
      <Text style={{ fontFamily: font.extrabold, fontSize: 18, color: colors.ink }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  err: { fontFamily: font.semibold, fontSize: 14, color: '#B04747', textAlign: 'center', marginTop: spacing.lg, paddingHorizontal: spacing.lg },
  retryBtn: {
    marginTop: spacing.md, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999, borderWidth: 1,
  },
  retryText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },

  header: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  backBtn: {
    width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1,
  },
  headerBody: { flex: 1 },
  headerNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerEmoji: { fontSize: 18 },
  headerName: { flex: 1, fontFamily: font.extrabold, fontSize: 16, color: colors.ink },
  statusPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1,
    marginTop: 4,
  },
  statusPillText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },

  centerWrap: {
    flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg,
  },
  centerCard: {
    borderRadius: radius.xl, borderWidth: 1, padding: spacing.xl, alignItems: 'center', maxWidth: 340, ...shadow.soft,
  },
  centerEmoji: { fontSize: 48, lineHeight: 56 },
  centerTitle: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink, marginTop: spacing.sm, textAlign: 'center' },
  bigCountdown: {
    fontFamily: font.extrabold, fontSize: 42, lineHeight: 50, color: colors.ink, marginTop: spacing.sm,
    letterSpacing: 1,
  },
  centerSub: { fontFamily: font.semibold, fontSize: 13, lineHeight: 20, color: colors.ink, opacity: 0.75, marginTop: spacing.sm, textAlign: 'center' },
  ghostBtn: { marginTop: spacing.lg, paddingVertical: 10, alignItems: 'center' },
  ghostText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textDecorationLine: 'underline' },

  rateBtn: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 999, borderWidth: 1 },
  rateText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },

  waitingChip: {
    position: 'absolute',
    right: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 240,
  },
  waitingText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
});
