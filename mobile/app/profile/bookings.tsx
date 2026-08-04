/**
 * /profile/bookings — client-side history (Upcoming / Past / Cancelled).
 * Cancel + Reschedule are inline actions. Reschedule opens a bottom-sheet /
 * centered dialog with a reused day+slot picker.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api, Booking, Slot } from '@/src/api';
import { formatInrFromPaise, formatIstFull, formatIstTime, modeEmoji, modeLabel, dateRowPills, istDateYmd } from '@/src/bookingUtils';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import OpenChatButton from '@/components/OpenChatButton';
import OpenSessionButton from '@/components/OpenSessionButton';

type Tab = 'upcoming' | 'past' | 'cancelled';

const TABS: Tab[] = ['upcoming', 'past', 'cancelled'];
const TAB_LABEL: Record<Tab, string> = {
  upcoming: 'Upcoming',
  past: 'Past',
  cancelled: 'Cancelled',
};

const STATUS_TONE: Record<string, { tone: keyof typeof tones; label: string }> = {
  confirmed: { tone: 'sage', label: 'Confirmed' },
  in_progress: { tone: 'butter', label: 'In session' },
  completed: { tone: 'sky', label: 'Completed' },
  cancelled: { tone: 'blush', label: 'Cancelled' },
  payment_failed: { tone: 'apricot', label: 'Payment failed' },
  pending_payment: { tone: 'apricot', label: 'Pending' },
  refunded: { tone: 'dustyLilac', label: 'Refunded' },
};

export default function BookingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [tab, setTab] = useState<Tab>('upcoming');
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [toast, setToast] = useState<{ tone: 'sage' | 'rose'; text: string } | null>(null);
  const [reviewMap, setReviewMap] = useState<Record<string, { stars: number }>>({});

  // Reschedule modal state
  const [rescheduleFor, setRescheduleFor] = useState<Booking | null>(null);

  const load = useCallback(
    async (t: Tab, pull = false) => {
      if (pull) setRefreshing(true); else setBusy(true);
      setErr(null);
      try {
        const res = await api.listBookings({ role_view: 'client', tab: t });
        setBookings(res.bookings);
        if (t === 'past') {
          try {
            const r = await api.myReviews();
            const map: Record<string, { stars: number }> = {};
            r.reviews.forEach((rv) => { map[rv.booking_id] = { stars: rv.stars }; });
            setReviewMap(map);
          } catch { /* ignore */ }
        }
      } catch (e: any) {
        setErr(e?.message ?? 'Could not load bookings');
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

  const flashToast = useCallback((tone: 'sage' | 'rose', text: string) => {
    setToast({ tone, text });
    setTimeout(() => setToast(null), 2600);
  }, []);

  const doCancel = useCallback(
    async (b: Booking) => {
      const scheduled = new Date(b.scheduled_at_iso);
      const hoursAhead = (scheduled.getTime() - Date.now()) / 3600_000;
      const refundLine =
        hoursAhead >= 2
          ? `You will receive a full refund of ${formatInrFromPaise(b.amount_paise)}.`
          : 'No refund will be issued (session is within 2 hours).';
      const message = `Cancel this session?\n\n${refundLine}`;

      const performCancel = async () => {
        try {
          await api.cancelBooking(b.id, 'client_cancelled');
          flashToast('sage', 'Session cancelled');
          load(tab);
        } catch {
          flashToast('rose', 'Could not cancel — please retry');
        }
      };

      if (Platform.OS === 'web') {
        if (typeof window !== 'undefined' && window.confirm(message)) {
          await performCancel();
        }
        return;
      }
      Alert.alert('Cancel session?', refundLine, [
        { text: 'Keep it', style: 'cancel' },
        { text: 'Cancel session', style: 'destructive', onPress: performCancel },
      ]);
    },
    [flashToast, load, tab],
  );

  return (
    <View style={{ flex: 1, backgroundColor: tones.cream.base }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.md,
          paddingBottom: 60,
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(tab, true)} tintColor={colors.ink} />}
      >
        <View style={styles.headerRow}>
          <Pressable
            testID="bookings-back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))}
            style={[styles.backBtn, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
          <Text style={styles.title}>MY BOOKINGS</Text>
        </View>

        {/* Tabs */}
        <View style={styles.tabsRow} testID="bookings-tabs">
          {TABS.map((t) => {
            const active = tab === t;
            return (
              <Pressable
                key={t}
                testID={`bookings-tab-${t}`}
                onPress={() => setTab(t)}
                style={[
                  styles.tabPill,
                  {
                    backgroundColor: active ? tones.blush.base : '#FFFFFF',
                    borderColor: active ? tones.blush.deep : tones.blush.border,
                  },
                ]}
              >
                <Text style={[styles.tabPillText, active && { fontFamily: font.extrabold }]}>
                  {TAB_LABEL[t]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Toast */}
        {toast ? (
          <View
            style={[
              styles.toast,
              toast.tone === 'sage'
                ? { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }
                : { backgroundColor: tones.rose.base, borderColor: tones.rose.deep },
            ]}
          >
            <Text style={styles.toastText}>{toast.text}</Text>
          </View>
        ) : null}

        {busy ? (
          <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.ink} />
        ) : err ? (
          <Text style={styles.err}>{err}</Text>
        ) : bookings.length === 0 ? (
          <EmptyState tab={tab} />
        ) : (
          <View style={{ marginTop: spacing.md, gap: spacing.md }}>
            {bookings.map((b) => (
              <BookingCard
                key={b.id}
                b={b}
                tab={tab}
                review={reviewMap[b.id]}
                onCancel={() => doCancel(b)}
                onReschedule={() => setRescheduleFor(b)}
                onBookAgain={() =>
                  router.push(`/booking/start?serviceId=${encodeURIComponent(b.service_id)}&therapistId=${encodeURIComponent(b.therapist_id)}` as any)
                }
                onRate={() => router.push(`/review/${encodeURIComponent(b.id)}` as any)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Reschedule modal */}
      <RescheduleModal
        booking={rescheduleFor}
        onClose={() => setRescheduleFor(null)}
        onSuccess={() => {
          setRescheduleFor(null);
          flashToast('sage', 'Session rescheduled ✨');
          load(tab);
        }}
        onConflict={() => flashToast('rose', 'That slot was just taken. Try another.')}
      />
    </View>
  );
}

function EmptyState({ tab }: { tab: Tab }) {
  const copy: Record<Tab, { emoji: string; text: string }> = {
    upcoming: { emoji: '🌸', text: 'No upcoming sessions yet' },
    past: { emoji: '🌿', text: 'No past sessions yet' },
    cancelled: { emoji: '🌷', text: 'Nothing cancelled — beautifully steady 💖' },
  };
  return (
    <View
      style={[styles.empty, { backgroundColor: '#FFFFFF', borderColor: tones.blush.border }]}
      testID={`bookings-empty-${tab}`}
    >
      <Text style={styles.emptyEmoji}>{copy[tab].emoji}</Text>
      <Text style={styles.emptyText}>{copy[tab].text}</Text>
    </View>
  );
}

function BookingCard({
  b,
  tab,
  review,
  onCancel,
  onReschedule,
  onBookAgain,
  onRate,
}: {
  b: Booking;
  tab: Tab;
  review?: { stars: number };
  onCancel: () => void;
  onReschedule: () => void;
  onBookAgain: () => void;
  onRate: () => void;
}) {
  const st = STATUS_TONE[b.status] ?? { tone: 'mist' as any, label: b.status };
  const statusTone = (tones as any)[st.tone] ?? tones.blush;
  return (
    <View
      testID={`booking-card-${b.id}`}
      style={[styles.card, { backgroundColor: '#FFFFFF', borderColor: tones.blush.border }]}
    >
      <View style={styles.cardHeaderRow}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {b.service_title}
        </Text>
        <View style={[styles.statusPill, { backgroundColor: statusTone.base, borderColor: statusTone.deep }]}>
          <Text style={styles.statusText}>{st.label}</Text>
        </View>
      </View>
      <Text style={styles.cardSub}>
        {b.therapist_emoji}  {b.therapist_name}
      </Text>

      <View style={styles.cardMetaRow}>
        <Ionicons name="calendar-outline" size={14} color={colors.ink} />
        <Text style={styles.cardMetaText}>{formatIstFull(b.scheduled_at_iso)}</Text>
      </View>
      <View style={styles.cardMetaRow}>
        <Text style={styles.cardMetaText}>
          {modeEmoji(b.mode)} {modeLabel(b.mode)} · {b.duration_min} min · {b.amount_inr_display}
        </Text>
      </View>

      {tab === 'upcoming' ? (
        <View style={styles.actionsRow}>
          {b.mode === 'chat' && b.status === 'confirmed' ? (
            <OpenChatButton
              bookingId={b.id}
              scheduledAtIso={b.scheduled_at_iso}
              durationMin={b.duration_min}
            />
          ) : null}
          {(b.mode === 'voice' || b.mode === 'video') && b.status === 'confirmed' ? (
            <OpenSessionButton
              bookingId={b.id}
              mode={b.mode}
              scheduledAtIso={b.scheduled_at_iso}
              durationMin={b.duration_min}
            />
          ) : null}
          {b.can_reschedule ? (
            <Pressable
              testID={`booking-reschedule-${b.id}`}
              onPress={onReschedule}
              style={[styles.actionBtn, { backgroundColor: tones.peach.base, borderColor: tones.peach.deep }]}
            >
              <Ionicons name="calendar" size={13} color={colors.ink} />
              <Text style={styles.actionText}>Reschedule</Text>
            </Pressable>
          ) : null}
          {b.can_cancel ? (
            <Pressable
              testID={`booking-cancel-${b.id}`}
              onPress={onCancel}
              style={[styles.actionBtn, { backgroundColor: '#FFFFFF', borderColor: tones.rose.deep }]}
            >
              <Text style={[styles.actionText, { color: '#B04747' }]}>Cancel</Text>
            </Pressable>
          ) : (
            <View style={[styles.infoPill, { backgroundColor: '#F5F5F7', borderColor: '#E4E1EC' }]}>
              <Text style={styles.infoPillText}>Within cancellation window</Text>
            </View>
          )}
        </View>
      ) : tab === 'past' ? (
        <View style={styles.actionsRow}>
          {review ? (
            <Pressable
              testID={`booking-review-stars-${b.id}`}
              onPress={onRate}
              style={[styles.reviewChip, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
            >
              <Text style={styles.reviewChipStars}>{'⭐'.repeat(review.stars)}{'☆'.repeat(5 - review.stars)}</Text>
            </Pressable>
          ) : (
            <Pressable
              testID={`booking-rate-${b.id}`}
              onPress={onRate}
              style={[styles.actionBtn, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
            >
              <Text style={styles.actionText}>⭐ Rate</Text>
            </Pressable>
          )}
          <Pressable
            testID={`booking-book-again-${b.id}`}
            onPress={onBookAgain}
            style={[styles.actionBtn, { backgroundColor: tones.mint.base, borderColor: tones.mint.deep }]}
          >
            <Ionicons name="refresh" size={13} color={colors.ink} />
            <Text style={styles.actionText}>Book again</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function RescheduleModal({
  booking,
  onClose,
  onSuccess,
  onConflict,
}: {
  booking: Booking | null;
  onClose: () => void;
  onSuccess: () => void;
  onConflict: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [dateYmd, setDateYmd] = useState<string>(istDateYmd(0));
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(false);
  const [pickedIso, setPickedIso] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const dates = useMemo(() => dateRowPills(14), []);

  const loadSlots = useCallback(async () => {
    if (!booking) return;
    setLoading(true);
    try {
      const res = await api.availability(booking.therapist_id, dateYmd, booking.duration_min);
      setSlots(res.slots);
    } catch {
      setSlots([]);
    } finally {
      setLoading(false);
    }
  }, [booking, dateYmd]);

  useEffect(() => {
    if (!booking) return;
    setPickedIso(null);
    loadSlots();
  }, [booking, dateYmd, loadSlots]);

  useEffect(() => {
    if (booking) setDateYmd(istDateYmd(0));
  }, [booking]);

  const confirm = useCallback(async () => {
    if (!booking || !pickedIso) return;
    setSubmitting(true);
    try {
      await api.rescheduleBooking(booking.id, pickedIso);
      onSuccess();
    } catch (e: any) {
      if (String(e?.message ?? '').includes('409')) {
        onConflict();
        loadSlots();
      } else {
        onConflict();
      }
    } finally {
      setSubmitting(false);
    }
  }, [booking, pickedIso, onSuccess, onConflict, loadSlots]);

  if (!booking) return null;

  return (
    <Modal transparent visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.rsOverlay}>
        <View
          style={[
            styles.rsSheet,
            {
              paddingBottom: insets.bottom + spacing.md,
              maxHeight: Platform.OS === 'web' ? '85%' : '90%',
              width: Platform.OS === 'web' ? 480 : '100%',
              alignSelf: 'center',
              borderRadius: Platform.OS === 'web' ? radius.xl : 0,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
            },
          ]}
          testID="reschedule-modal"
        >
          <View style={styles.rsHeader}>
            <Text style={styles.rsTitle}>Move your session</Text>
            <Pressable onPress={onClose} testID="reschedule-close" style={styles.rsClose}>
              <Ionicons name="close" size={20} color={colors.ink} />
            </Pressable>
          </View>
          <Text style={styles.rsSub}>
            {booking.service_title} · {booking.duration_min} min
          </Text>
          <Text style={styles.rsTz}>All times shown in IST (Asia/Kolkata)</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rsDateRow}>
            {dates.map((d) => {
              const active = d.ymd === dateYmd;
              return (
                <Pressable
                  key={d.ymd}
                  onPress={() => setDateYmd(d.ymd)}
                  testID={`reschedule-date-${d.ymd}`}
                  style={[
                    styles.rsDatePill,
                    {
                      backgroundColor: active ? tones.peach.base : '#FFFFFF',
                      borderColor: active ? tones.peach.deep : tones.peach.border,
                    },
                  ]}
                >
                  <Text style={styles.rsDateWk}>{d.weekday}</Text>
                  <Text style={styles.rsDateNum}>{d.day}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView style={{ maxHeight: 260 }} contentContainerStyle={{ paddingBottom: spacing.md }}>
            {loading ? (
              <ActivityIndicator style={{ marginTop: spacing.md }} color={colors.ink} />
            ) : slots.length === 0 ? (
              <Text style={styles.rsEmpty}>No slots for this day — try another.</Text>
            ) : (
              <View style={styles.rsSlots} testID="reschedule-slot-grid">
                {slots.map((s) => {
                  const active = pickedIso === s.start_iso;
                  return (
                    <Pressable
                      key={s.start_iso}
                      onPress={() => setPickedIso(s.start_iso)}
                      testID={`reschedule-slot-${s.start_iso}`}
                      style={[
                        styles.rsSlot,
                        {
                          backgroundColor: active ? tones.peach.deep : '#FFFFFF',
                          borderColor: active ? tones.peach.deep : tones.peach.border,
                        },
                      ]}
                    >
                      <Text
                        style={[styles.rsSlotText, active && { color: '#FFFFFF', fontFamily: font.extrabold }]}
                      >
                        {formatIstTime(s.start_iso)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </ScrollView>

          <Pressable
            testID="reschedule-confirm"
            onPress={confirm}
            disabled={!pickedIso || submitting}
            style={[
              styles.rsCta,
              {
                backgroundColor: pickedIso ? tones.peach.deep : '#EED9C4',
                borderColor: tones.peach.deep,
                opacity: !pickedIso || submitting ? 0.7 : 1,
              },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.ink} />
            ) : (
              <Text style={styles.rsCtaText}>Confirm reschedule</Text>
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  title: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink },

  tabsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  tabPill: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1,
  },
  tabPillText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },

  toast: {
    marginTop: spacing.md, paddingHorizontal: 12, paddingVertical: 10,
    borderRadius: radius.lg, borderWidth: 1, alignSelf: 'center',
  },
  toastText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },

  err: { marginTop: spacing.xl, fontFamily: font.semibold, color: '#B04747' },

  empty: {
    marginTop: spacing.xl, borderRadius: radius.xl, borderWidth: 1,
    padding: spacing.xl, alignItems: 'center', ...shadow.soft,
  },
  emptyEmoji: { fontSize: 36, lineHeight: 40 },
  emptyText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink, opacity: 0.75, marginTop: 8, textAlign: 'center' },

  card: { borderRadius: radius.xl, borderWidth: 1, padding: spacing.md, ...shadow.soft },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  cardTitle: { flex: 1, fontFamily: font.extrabold, fontSize: 15, color: colors.ink, lineHeight: 20 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  statusText: { fontFamily: font.bold, fontSize: 10, color: colors.ink },
  cardSub: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.75, marginTop: 2 },
  cardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  cardMetaText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  actionsRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1,
  },
  actionText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  reviewChip: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1,
  },
  reviewChipStars: { fontFamily: font.bold, fontSize: 12, color: colors.ink, letterSpacing: 1 },
  infoPill: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1,
  },
  infoPillText: { fontFamily: font.semibold, fontSize: 11, color: colors.mist },

  // Reschedule modal
  rsOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  rsSheet: { backgroundColor: '#FFFFFF', padding: spacing.lg },
  rsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rsTitle: { fontFamily: font.extrabold, fontSize: 20, color: colors.ink },
  rsClose: {
    width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
    backgroundColor: tones.cream.base,
  },
  rsSub: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.8, marginTop: 4 },
  rsTz: { fontFamily: font.semibold, fontSize: 11, color: colors.mist, marginTop: 2 },
  rsDateRow: { gap: spacing.sm, paddingVertical: spacing.md, paddingRight: spacing.lg },
  rsDatePill: {
    width: 52, borderRadius: 16, borderWidth: 1, alignItems: 'center', paddingVertical: 8,
  },
  rsDateWk: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
  rsDateNum: { fontFamily: font.bold, fontSize: 15, color: colors.ink, marginTop: 2 },
  rsSlots: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rsSlot: {
    paddingHorizontal: 12, paddingVertical: 9, borderRadius: 999, borderWidth: 1, minWidth: 76, alignItems: 'center',
  },
  rsSlotText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  rsEmpty: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textAlign: 'center', marginTop: spacing.md },
  rsCta: {
    marginTop: spacing.md, paddingVertical: 14, borderRadius: radius.pill,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  rsCtaText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
});
