/**
 * /booking/success — post-payment celebration + entry back into the app.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api, Booking } from '@/src/api';
import { formatInrFromPaise, formatIstFull, modeEmoji, modeLabel } from '@/src/bookingUtils';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

export default function SuccessScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();

  const [b, setB] = useState<Booking | null>(null);
  const [busy, setBusy] = useState(true);

  const load = useCallback(async () => {
    try {
      setBusy(true);
      const r = await api.getBooking(bookingId);
      setB(r.booking);
    } catch {
      // keep null — user can still navigate onwards
    } finally {
      setBusy(false);
    }
  }, [bookingId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <View style={{ flex: 1, backgroundColor: tones.sage.wash }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.xl,
          paddingBottom: 140,
          alignItems: 'stretch',
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroWrap}>
          <View style={[styles.checkBubble, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}>
            <Text style={styles.checkEmoji}>✓</Text>
          </View>
          <Text style={styles.title} testID="success-title">Your session is confirmed 🌸</Text>
          <Text style={styles.sub}>{"You'll get a reminder before it begins."}</Text>
        </View>

        {busy ? (
          <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.ink} />
        ) : b ? (
          <View style={[styles.card, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]} testID="success-summary">
            <Row icon="briefcase-outline" label="Service" value={b.service_title} />
            <Row icon="person-outline" label="Specialist" value={`${b.therapist_emoji}  ${b.therapist_name}`} />
            <Row icon="calendar-outline" label="Date & time" value={formatIstFull(b.scheduled_at_iso)} />
            <Row
              icon="timer-outline"
              label="Session"
              value={`${b.duration_min} min · ${modeEmoji(b.mode)} ${modeLabel(b.mode)}`}
            />
            <Row
              icon="cash-outline"
              label="Paid"
              value={formatInrFromPaise(b.amount_paise)}
              last
            />
          </View>
        ) : null}

        {b && b.mode === 'chat' ? (
          <View
            testID="success-chat-banner"
            style={[styles.chatBanner, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}
          >
            <Text style={styles.chatBannerEmoji}>💬</Text>
            <Text style={styles.chatBannerText}>
              Your chat with {b.therapist_name.split(' ')[0]} opens 5 minutes before your session — we&apos;ll notify you when it&apos;s live.
            </Text>
          </View>
        ) : null}
        {b && (b.mode === 'voice' || b.mode === 'video') ? (
          <View
            testID="success-session-banner"
            style={[
              styles.chatBanner,
              b.mode === 'voice'
                ? { backgroundColor: tones.butter.base, borderColor: tones.butter.deep }
                : { backgroundColor: tones.rose.base, borderColor: tones.rose.deep },
            ]}
          >
            <Text style={styles.chatBannerEmoji}>{b.mode === 'voice' ? '🎧' : '📹'}</Text>
            <Text style={styles.chatBannerText}>
              Your {b.mode === 'voice' ? 'voice' : 'video'} session opens 5 minutes before the scheduled time — we&apos;ll see you there.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable
          testID="success-view-bookings"
          onPress={() => router.replace('/(tabs)' as any)}
          style={[styles.cta, { backgroundColor: tones.sage.deep, borderColor: tones.sage.deep }]}
        >
          <Text style={styles.ctaText}>View my bookings</Text>
          <Ionicons name="calendar-outline" size={16} color={colors.ink} />
        </Pressable>
        <Pressable testID="success-home" onPress={() => router.replace('/(tabs)' as any)} style={styles.ghostBtn}>
          <Text style={styles.ghostText}>Back to home</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Row({
  icon,
  label,
  value,
  last,
}: {
  icon: any;
  label: string;
  value: string;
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

const styles = StyleSheet.create({
  heroWrap: { alignItems: 'center', marginBottom: spacing.lg },
  checkBubble: {
    width: 80, height: 80, borderRadius: 40, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
    ...shadow.soft,
  },
  checkEmoji: { fontFamily: font.extrabold, fontSize: 34, color: colors.ink, lineHeight: 40 },
  title: { fontFamily: font.extrabold, fontSize: 24, color: colors.ink, marginTop: spacing.md, textAlign: 'center' },
  sub: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.75, marginTop: 4 },

  card: {
    marginTop: spacing.lg, borderRadius: radius.xl, borderWidth: 1, padding: spacing.md, ...shadow.soft,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: 12 },
  rowDivider: { borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  rowIcon: {
    width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  rowLabel: { fontFamily: font.semibold, fontSize: 11, letterSpacing: 1, color: colors.mist },
  rowValue: { fontFamily: font.bold, fontSize: 14, color: colors.ink, marginTop: 2, lineHeight: 20 },

  chatBanner: {
    marginTop: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  chatBannerEmoji: { fontSize: 20, lineHeight: 24 },
  chatBannerText: { flex: 1, fontFamily: font.semibold, fontSize: 13, lineHeight: 18, color: colors.ink },

  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: tones.sage.border,
    paddingHorizontal: spacing.lg, paddingTop: spacing.md,
  },
  cta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: radius.pill, borderWidth: 1,
  },
  ctaText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  ghostBtn: { marginTop: 8, paddingVertical: 10, alignItems: 'center' },
  ghostText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textDecorationLine: 'underline' },
});
