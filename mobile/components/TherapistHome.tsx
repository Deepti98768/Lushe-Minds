import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api, AuthUser, Booking, TherapistEarnings } from '@/src/api';
import { formatIstFull, modeEmoji, modeLabel } from '@/src/bookingUtils';import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import OpenChatButton from './OpenChatButton';
import OpenSessionButton from './OpenSessionButton';

type Tab = 'upcoming' | 'past' | 'cancelled';
const TABS: Tab[] = ['upcoming', 'past', 'cancelled'];
const TAB_LABEL: Record<Tab, string> = { upcoming: 'Upcoming', past: 'Past', cancelled: 'Cancelled' };

type Props = { user: AuthUser };

const DECLINE_REASONS: { key: string; label: string }[] = [
  { key: 'emergency', label: '🚨 Emergency' },
  { key: 'schedule_conflict', label: '📆 Schedule conflict' },
  { key: 'other', label: '💭 Other' },
];

const PERIOD_LABEL: Record<'this_week' | 'this_month' | 'all_time', string> = {
  this_week: 'This week',
  this_month: 'This month',
  all_time: 'All time',
};

function labelForClient(b: Booking): string {
  if (b.client_display_name) return b.client_display_name;
  const initial = (b.user_id.replace(/[^a-zA-Z0-9]/g, '').slice(-1) || 'X').toUpperCase();
  return `Client ${initial}.`;
}

function isTherapistDeclined(b: Booking): boolean {
  return (b.cancellation_reason ?? '').startsWith('therapist_reject');
}

export default function TherapistHome({ user }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const initial = (user.first_name?.[0] ?? '').toUpperCase() || '🌷';
  const fullName = `${user.first_name}${user.last_name ? ' ' + user.last_name : ''}`.trim();

  const [tab, setTab] = useState<Tab>('upcoming');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [declineFor, setDeclineFor] = useState<Booking | null>(null);
  const [declining, setDeclining] = useState(false);
  const [earnings, setEarnings] = useState<TherapistEarnings | null>(null);
  const [earningsPeriod, setEarningsPeriod] = useState<'this_week' | 'this_month' | 'all_time'>('this_month');
  const [showPeriodMenu, setShowPeriodMenu] = useState(false);

  useEffect(() => {
    let alive = true;
    api.therapistEarnings(earningsPeriod)
      .then((e) => { if (alive) setEarnings(e); })
      .catch(() => { /* ignore */ });
    return () => { alive = false; };
  }, [earningsPeriod]);

  const load = useCallback(
    async (t: Tab, pull = false) => {
      if (pull) setRefreshing(true); else setBusy(true);
      setErr(null);
      try {
        const res = await api.listBookings({ role_view: 'therapist', tab: t });
        setBookings(res.bookings);
      } catch (e: any) {
        setErr(e?.message ?? 'Could not load your bookings');
      } finally {
        setBusy(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    load(tab);
  }, [tab, load]);

  const confirmDecline = useCallback((b: Booking) => {
    const msg = 'Decline this session? A full refund will be issued to the client.';
    if (Platform.OS === 'web') {
      // window.confirm is synchronous, safe on web preview.
      if (typeof window !== 'undefined' && window.confirm(msg)) {
        setDeclineFor(b);
      }
    } else {
      Alert.alert('Decline session', msg, [
        { text: 'Not now', style: 'cancel' },
        { text: 'Decline', style: 'destructive', onPress: () => setDeclineFor(b) },
      ]);
    }
  }, []);

  const submitDecline = useCallback(async (reason: string) => {
    if (!declineFor) return;
    setDeclining(true);
    try {
      await api.cancelBooking(declineFor.id, reason, true);
      setDeclineFor(null);
      load(tab);
    } catch (e: any) {
      setErr(e?.message ?? 'Could not decline. Try again.');
    } finally {
      setDeclining(false);
    }
  }, [declineFor, load, tab]);

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.lavender.wash, tones.blush.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <ScrollView
        testID="therapist-home"
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.lg,
          paddingBottom: spacing.xxl,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(tab, true)} tintColor={colors.ink} />}
      >
        {/* Brand */}
        <View style={styles.brandRow}>
          <Image
            source={require('@/assets/brand-logo-full.png')}
            style={styles.brandLogo}
            accessibilityLabel="LUSHE MINDS, Little Minds Big Feelings"
          />
          <View style={{ flex: 1 }} />
          <Pressable
            testID="therapist-avatar"
            onPress={() => router.push('/auth/profile' as any)}
            style={[styles.avatarCircle, { backgroundColor: tones.lavender.base, borderColor: tones.lavender.deep }]}
          >
            <Text style={styles.avatarInitials}>{initial}</Text>
          </Pressable>
        </View>
        <Text style={styles.slogan}>Practitioner workspace · early preview</Text>

        {/* Greeting */}
        <Text style={styles.greeting} testID="therapist-greeting-name">
          WELCOME, {(fullName || 'Specialist').toUpperCase()}
        </Text>
        <Text style={styles.greetingSub}>Your upcoming sessions</Text>

        {/* Preview banner */}
        <View style={[styles.banner, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}>
          <Ionicons name="sparkles-outline" size={16} color={colors.ink} />
          <Text style={styles.bannerText}>Full workspace with session tools coming in the next update ✨</Text>
        </View>

        {/* Earnings widget */}
        {earnings ? (
          <View
            testID="therapist-earnings-card"
            style={[styles.earningsCard, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
          >
            <View style={styles.earningsHeaderRow}>
              <Text style={styles.earningsEyebrow}>
                YOUR EARNINGS · {PERIOD_LABEL[earnings.period]}
              </Text>
              <Pressable
                testID="therapist-earnings-period"
                onPress={() => setShowPeriodMenu((v) => !v)}
                style={[styles.periodBtn, { backgroundColor: '#FFFFFF', borderColor: tones.dustyLilac.deep }]}
              >
                <Text style={styles.periodBtnText}>{PERIOD_LABEL[earnings.period]} ▾</Text>
              </Pressable>
            </View>
            <Text style={styles.earningsBig} testID="therapist-earnings-net">
              {earnings.display.net}
            </Text>
            <Text style={styles.earningsCaption}>net payout</Text>
            <View style={styles.earningsDivider} />
            <Text style={styles.earningsBreakdown}>
              {earnings.sessions_count} {earnings.sessions_count === 1 ? 'session' : 'sessions'} · gross {earnings.display.gross} · platform fee {earnings.display.fee} · gateway fee {earnings.display.gateway}
            </Text>
            <Text style={styles.earningsFoot}>Net payouts are transferred to your registered bank account bi-weekly.</Text>
            {showPeriodMenu ? (
              <View style={[styles.periodMenu, { backgroundColor: '#FFFFFF', borderColor: tones.dustyLilac.deep }]}>
                {(['this_week', 'this_month', 'all_time'] as const).map((p) => (
                  <Pressable
                    key={p}
                    testID={`therapist-earnings-period-${p}`}
                    onPress={() => { setEarningsPeriod(p); setShowPeriodMenu(false); }}
                    style={styles.periodMenuRow}
                  >
                    <Text style={[styles.periodMenuText, earningsPeriod === p && { fontFamily: font.extrabold }]}>
                      {PERIOD_LABEL[p]}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Tabs */}
        <View style={styles.tabsRow} testID="therapist-tabs">
          {TABS.map((t) => {
            const active = tab === t;
            return (
              <Pressable
                key={t}
                testID={`therapist-tab-${t}`}
                onPress={() => setTab(t)}
                style={[
                  styles.tabPill,
                  {
                    backgroundColor: active ? tones.lavender.base : '#FFFFFF',
                    borderColor: active ? tones.lavender.deep : tones.lavender.border,
                  },
                ]}
              >
                <Text style={[styles.tabPillText, active && { fontFamily: font.extrabold }]}>{TAB_LABEL[t]}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* List */}
        {busy ? (
          <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.ink} />
        ) : err ? (
          <Text style={styles.err}>{err}</Text>
        ) : bookings.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: '#FFFFFF', borderColor: tones.lavender.border }]} testID={`therapist-empty-${tab}`}>
            <Text style={styles.emptyEmoji}>{tab === 'upcoming' ? '🌸' : tab === 'past' ? '🌿' : '🌷'}</Text>
            <Text style={styles.emptyText}>
              {tab === 'upcoming'
                ? 'No upcoming sessions, enjoy the quiet 🌿'
                : tab === 'past'
                ? 'No past sessions yet'
                : 'Nothing cancelled, beautifully steady 💖'}
            </Text>
          </View>
        ) : (
          <View style={{ gap: spacing.md, marginTop: spacing.md }}>
            {bookings.map((b) => (
              <View
                key={b.id}
                testID={`therapist-booking-${b.id}`}
                style={[styles.card, { backgroundColor: '#FFFFFF', borderColor: tones.lavender.border }]}
              >
                <View style={styles.cardHeaderRow}>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {b.service_title}
                  </Text>
                  {tab === 'cancelled' ? (
                    <View
                      testID={`therapist-cancel-tag-${b.id}`}
                      style={[
                        styles.statusPill,
                        isTherapistDeclined(b)
                          ? { backgroundColor: tones.rose.wash, borderColor: tones.rose.deep }
                          : { backgroundColor: '#F5F5F7', borderColor: '#E4E1EC' },
                      ]}
                    >
                      <Text style={styles.statusText}>
                        {isTherapistDeclined(b) ? 'You declined' : 'Client cancelled'}
                      </Text>
                    </View>
                  ) : (
                    <View style={[styles.statusPill, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}>
                      <Text style={styles.statusText}>
                        {b.status === 'confirmed' ? 'Confirmed' : b.status.replace('_', ' ')}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={styles.cardSub}>👤  {labelForClient(b)}</Text>
                <View style={styles.cardMetaRow}>
                  <Ionicons name="calendar-outline" size={14} color={colors.ink} />
                  <Text style={styles.cardMetaText}>{formatIstFull(b.scheduled_at_iso)}</Text>
                </View>
                <View style={styles.cardMetaRow}>
                  <Text style={styles.cardMetaText}>
                    {modeEmoji(b.mode)} {modeLabel(b.mode)} · {b.duration_min} min
                  </Text>
                </View>
                {tab === 'upcoming' && b.mode === 'chat' && b.status === 'confirmed' ? (
                  <View style={{ marginTop: spacing.sm }}>
                    <OpenChatButton
                      bookingId={b.id}
                      scheduledAtIso={b.scheduled_at_iso}
                      durationMin={b.duration_min}
                      testID={`therapist-open-chat-${b.id}`}
                    />
                  </View>
                ) : null}
                {tab === 'upcoming' && (b.mode === 'voice' || b.mode === 'video') && b.status === 'confirmed' ? (
                  <View style={{ marginTop: spacing.sm }}>
                    <OpenSessionButton
                      bookingId={b.id}
                      mode={b.mode}
                      scheduledAtIso={b.scheduled_at_iso}
                      durationMin={b.duration_min}
                      testID={`therapist-open-session-${b.id}`}
                    />
                  </View>
                ) : null}
                {tab === 'upcoming' && b.status === 'confirmed' ? (
                  <View style={{ marginTop: spacing.sm, alignSelf: 'flex-start' }}>
                    <Pressable
                      testID={`therapist-decline-${b.id}`}
                      onPress={() => confirmDecline(b)}
                      style={[styles.declineBtn, { backgroundColor: '#FFFFFF', borderColor: tones.rose.deep }]}
                    >
                      <Ionicons name="close-circle-outline" size={13} color={tones.rose.deep} />
                      <Text style={[styles.declineText, { color: tones.rose.deep }]}>Decline</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        )}

        <Text style={styles.footNote}>
          Session declines issue a full refund automatically. More workspace tools coming soon ✨
        </Text>
      </ScrollView>

      {/* Decline reason picker */}
      <Modal
        transparent
        visible={!!declineFor}
        animationType="fade"
        onRequestClose={() => setDeclineFor(null)}
      >
        <Pressable style={styles.sheetOverlay} onPress={() => !declining && setDeclineFor(null)}>
          <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
            <Text style={styles.sheetTitle}>Why are you declining?</Text>
            <Text style={styles.sheetSub}>The client will receive a full refund.</Text>
            <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
              {DECLINE_REASONS.map((r) => (
                <Pressable
                  key={r.key}
                  testID={`therapist-decline-reason-${r.key}`}
                  disabled={declining}
                  onPress={() => submitDecline(r.key)}
                  style={[styles.reasonBtn, { backgroundColor: tones.rose.base, borderColor: tones.rose.deep }]}
                >
                  <Text style={styles.reasonText}>{r.label}</Text>
                </Pressable>
              ))}
              <Pressable
                testID="therapist-decline-cancel"
                onPress={() => !declining && setDeclineFor(null)}
                style={[styles.reasonBtn, { backgroundColor: '#FFFFFF', borderColor: colors.mist }]}
              >
                <Text style={[styles.reasonText, { color: colors.mist }]}>Not now</Text>
              </Pressable>
            </View>
            {declining ? (
              <View style={{ marginTop: spacing.md, alignItems: 'center' }}>
                <ActivityIndicator color={colors.ink} />
              </View>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 6 },
  brandLogo: { width: 72, height: 72, resizeMode: 'contain' },
  brandDot: { width: 16, height: 16, borderRadius: 999 },
  wordmark: { fontFamily: font.extrabold, fontSize: 26, letterSpacing: 3, color: colors.ink, flexShrink: 1 },
  avatarCircle: {
    width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  avatarInitials: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink },
  slogan: { fontFamily: font.semibold, fontSize: 12, color: colors.mist, marginLeft: spacing.md + 8, marginBottom: spacing.lg },
  greeting: { fontFamily: font.extrabold, fontSize: 24, color: colors.ink },
  greetingSub: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.75, marginTop: 4 },

  banner: {
    marginTop: spacing.lg, padding: 12, borderRadius: radius.lg, borderWidth: 1,
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  bannerText: { flex: 1, fontFamily: font.semibold, fontSize: 12, color: colors.ink },

  tabsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  tabPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  tabPillText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },

  err: { marginTop: spacing.xl, fontFamily: font.semibold, color: '#B04747' },
  empty: { marginTop: spacing.xl, borderRadius: radius.xl, borderWidth: 1, padding: spacing.xl, alignItems: 'center', ...shadow.soft },
  emptyEmoji: { fontSize: 32, lineHeight: 36 },
  emptyText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink, opacity: 0.75, marginTop: 6, textAlign: 'center' },

  card: { borderRadius: radius.xl, borderWidth: 1, padding: spacing.md, ...shadow.soft },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  cardTitle: { flex: 1, fontFamily: font.extrabold, fontSize: 15, color: colors.ink, lineHeight: 20 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  statusText: { fontFamily: font.bold, fontSize: 10, color: colors.ink },
  cardSub: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.75, marginTop: 2 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  cardMetaText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },

  footNote: { marginTop: spacing.xl, fontFamily: font.regular, fontSize: 12, color: colors.mist, textAlign: 'center' },
  declineBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1,
  },
  declineText: { fontFamily: font.bold, fontSize: 11 },

  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF', padding: spacing.lg,
    borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
  },
  sheetTitle: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink },
  sheetSub: { fontFamily: font.semibold, fontSize: 12, color: colors.mist, marginTop: 2 },
  reasonBtn: { paddingVertical: 12, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center' },
  reasonText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },

  earningsCard: {
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    ...shadow.soft,
    position: 'relative',
  },
  earningsHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  earningsEyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.5, color: colors.ink },
  periodBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  periodBtnText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  earningsBig: { fontFamily: font.extrabold, fontSize: 34, color: colors.ink, marginTop: 6 },
  earningsCaption: { fontFamily: font.semibold, fontSize: 12, color: colors.ink, opacity: 0.75, marginTop: 2 },
  earningsDivider: { height: 1, backgroundColor: 'rgba(0,0,0,0.08)', marginVertical: spacing.md },
  earningsBreakdown: { fontFamily: font.semibold, fontSize: 12, color: colors.ink, opacity: 0.8, lineHeight: 18 },
  earningsFoot: { fontFamily: font.regular, fontSize: 11, color: colors.mist, marginTop: 8, fontStyle: 'italic' },
  periodMenu: {
    position: 'absolute',
    top: 44,
    right: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    ...shadow.soft,
    zIndex: 20,
  },
  periodMenuRow: { paddingVertical: 10, paddingHorizontal: 14 },
  periodMenuText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
});
