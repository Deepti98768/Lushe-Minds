/**
 * /booking/review — final confirmation + create booking (pending_payment).
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import {
  api,
  BookingDuration,
  BookingMode,
  CreateBookingResponse,
  Service,
  Therapist,
} from '@/src/api';
import { saveSelection } from '@/src/bookingStore';
import {
  formatInr,
  formatIstFull,
  lookupServicePrice,
  modeEmoji,
  modeLabel,
} from '@/src/bookingUtils';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

export default function ReviewScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    serviceId: string;
    therapistId: string;
    duration: string;
    mode: string;
    scheduledAt: string;
  }>();
  const duration = Number(params.duration || '30') as BookingDuration;
  const mode = params.mode as BookingMode;

  const [svc, setSvc] = useState<Service | null>(null);
  const [th, setTh] = useState<Therapist | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [conflict, setConflict] = useState(false);

  const load = useCallback(async () => {
    try {
      setBusy(true);
      const [s, t] = await Promise.all([
        api.service(params.serviceId),
        api.therapist(params.therapistId),
      ]);
      setSvc(s);
      setTh(t);
    } catch (e: any) {
      setErr(e?.message ?? 'Could not load your selection');
    } finally {
      setBusy(false);
    }
  }, [params.serviceId, params.therapistId]);

  useEffect(() => {
    load();
  }, [load]);

  const price = svc ? lookupServicePrice(svc, duration, mode) : 0;

  const proceed = useCallback(async () => {
    if (!svc || !th) return;
    setSubmitting(true);
    setErr(null);
    setConflict(false);
    try {
      await saveSelection({ notes });
      const res: CreateBookingResponse = await api.createBooking({
        therapist_id: th.id,
        service_id: svc.id,
        duration_min: duration,
        mode,
        scheduled_at_iso: params.scheduledAt,
        notes_by_client: notes.trim() || undefined,
      });
      router.replace(
        `/booking/payment?bookingId=${encodeURIComponent(res.booking.id)}&orderId=${encodeURIComponent(res.razorpay.order_id)}&amountPaise=${res.razorpay.amount_paise}&isDev=${res.razorpay.is_dev_mode ? '1' : '0'}` as any,
      );
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      if (msg.includes('409')) {
        setConflict(true);
      } else {
        setErr(msg || 'Could not create booking');
      }
    } finally {
      setSubmitting(false);
    }
  }, [svc, th, duration, mode, params.scheduledAt, notes, router]);

  return (
    <View style={{ flex: 1, backgroundColor: tones.blush.wash }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingTop: insets.top + spacing.md,
            paddingBottom: 160,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerRow}>
            <Pressable
              testID="booking-back"
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <Text style={styles.stepText}>Step 4 of 4</Text>
          </View>

          <Text style={styles.title}>Review your booking</Text>

          {busy ? (
            <ActivityIndicator color={colors.ink} style={{ marginTop: spacing.xl }} />
          ) : err ? (
            <Text style={styles.err}>{err}</Text>
          ) : svc && th ? (
            <>
              {/* Summary */}
              <View style={[styles.card, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]} testID="review-summary">
                <Row label="Service" value={svc.title} icon="briefcase-outline" />
                <Row
                  label="Specialist"
                  value={`${th.emoji_avatar}  ${th.name}`}
                  icon="person-outline"
                />
                <Row label="Date & time" value={formatIstFull(params.scheduledAt)} icon="calendar-outline" />
                <Row
                  label="Session"
                  value={`${duration} min · ${modeEmoji(mode)} ${modeLabel(mode)}`}
                  icon="timer-outline"
                  last
                />
              </View>

              {/* Notes */}
              <Text style={styles.sectionEyebrow}>NOTES TO SPECIALIST</Text>
              <TextInput
                testID="review-notes"
                value={notes}
                onChangeText={setNotes}
                placeholder="Anything you'd like to share before the session? (optional)"
                placeholderTextColor={colors.mist}
                multiline
                maxLength={500}
                style={styles.notesInput}
              />

              {/* Bill */}
              <View style={[styles.billCard, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}>
                <BillRow label="Session fee" value={formatInr(price)} />
                <View style={styles.billDivider} />
                <BillRow label="Amount payable" value={formatInr(price)} bold />
              </View>

              {/* Cancellation policy */}
              <View style={[styles.policyCard, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}>
                <Ionicons name="shield-checkmark-outline" size={16} color={colors.ink} />
                <Text style={styles.policyText}>
                  Free cancellation up to 2 hours before your session.
                </Text>
              </View>
            </>
          ) : null}
        </ScrollView>

        {/* Sticky CTA */}
        {svc && th ? (
          <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
            <Pressable
              testID="review-proceed"
              onPress={proceed}
              disabled={submitting}
              style={[
                styles.cta,
                {
                  backgroundColor: tones.peach.deep,
                  borderColor: tones.peach.deep,
                  opacity: submitting ? 0.7 : 1,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color={colors.ink} />
              ) : (
                <>
                  <Text style={styles.ctaText}>Proceed to payment  {formatInr(price)}</Text>
                  <Ionicons name="arrow-forward" size={16} color={colors.ink} />
                </>
              )}
            </Pressable>
          </View>
        ) : null}
      </KeyboardAvoidingView>

      {/* Slot conflict modal */}
      <Modal transparent animationType="fade" visible={conflict} onRequestClose={() => setConflict(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard} testID="review-conflict-modal">
            <Text style={styles.modalEmoji}>🌸</Text>
            <Text style={styles.modalTitle}>That slot was just taken</Text>
            <Text style={styles.modalBody}>
              Please pick another available time — the therapist just got booked at this slot.
            </Text>
            <Pressable
              testID="review-conflict-back"
              onPress={() => {
                setConflict(false);
                router.back();
              }}
              style={[styles.modalBtn, { backgroundColor: tones.peach.deep, borderColor: tones.peach.deep }]}
            >
              <Text style={styles.modalBtnText}>Back to schedule</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Row({
  label,
  value,
  icon,
  last,
}: {
  label: string;
  value: string;
  icon: any;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.rowDivider]}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={16} color={colors.ink} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue}>{value}</Text>
      </View>
    </View>
  );
}

function BillRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.billRow}>
      <Text style={[styles.billLabel, bold && { fontFamily: font.extrabold }]}>{label}</Text>
      <Text style={[styles.billValue, bold && { fontFamily: font.extrabold, fontSize: 18 }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  stepText: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.8, color: colors.mist },
  title: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink, marginTop: spacing.lg },
  err: { marginTop: spacing.lg, fontFamily: font.semibold, color: '#B04747' },

  card: {
    marginTop: spacing.lg, borderRadius: radius.xl, borderWidth: 1,
    padding: spacing.md, ...shadow.soft,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  rowIcon: {
    width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  rowLabel: { fontFamily: font.semibold, fontSize: 11, letterSpacing: 1, color: colors.mist },
  rowValue: { fontFamily: font.bold, fontSize: 14, color: colors.ink, marginTop: 2, lineHeight: 20 },

  sectionEyebrow: {
    fontFamily: font.bold, fontSize: 11, letterSpacing: 1.6, color: colors.mist,
    marginTop: spacing.xl, marginBottom: spacing.sm,
  },
  notesInput: {
    minHeight: 90, backgroundColor: '#FFFFFF', borderRadius: radius.lg,
    borderWidth: 1, borderColor: tones.blush.border,
    padding: 12, fontFamily: font.regular, fontSize: 14, color: colors.ink,
    textAlignVertical: 'top',
  },

  billCard: {
    marginTop: spacing.xl, borderRadius: radius.lg, borderWidth: 1, padding: spacing.md,
  },
  billRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  billLabel: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  billValue: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  billDivider: { height: 1, backgroundColor: 'rgba(0,0,0,0.08)', marginVertical: 8 },

  policyCard: {
    marginTop: spacing.md, borderRadius: radius.lg, borderWidth: 1,
    padding: 12, flexDirection: 'row', gap: 8, alignItems: 'center',
  },
  policyText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, flex: 1 },

  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: tones.blush.border,
    paddingHorizontal: spacing.lg, paddingTop: spacing.md,
  },
  cta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: radius.pill, borderWidth: 1,
  },
  ctaText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  modalCard: {
    width: '100%', maxWidth: 360, backgroundColor: '#FFFFFF',
    borderRadius: radius.xl, padding: spacing.lg, alignItems: 'center', ...shadow.soft,
  },
  modalEmoji: { fontSize: 40, lineHeight: 44 },
  modalTitle: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink, marginTop: 8, textAlign: 'center' },
  modalBody: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.ink, opacity: 0.75, textAlign: 'center', marginTop: 6 },
  modalBtn: {
    marginTop: spacing.lg, paddingVertical: 12, paddingHorizontal: 22,
    borderRadius: radius.pill, borderWidth: 1,
  },
  modalBtnText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
});
