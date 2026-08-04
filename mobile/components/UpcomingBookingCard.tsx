import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api, Booking } from '@/src/api';
import { useAuth } from '@/src/auth';
import { formatIstFull, modeEmoji, modeLabel } from '@/src/bookingUtils';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import OpenChatButton from './OpenChatButton';
import OpenSessionButton from './OpenSessionButton';

export default function UpcomingBookingCard({ pulseNonce }: { pulseNonce?: number }) {
  const router = useRouter();
  const { signedIn, hydrated, user } = useAuth();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    if (!hydrated || !signedIn || user?.role !== 'client') {
      setBooking(null);
      setLoaded(true);
      return;
    }
    try {
      const res = await api.nextUpcoming();
      setBooking(res.booking);
    } catch {
      setBooking(null);
    } finally {
      setLoaded(true);
    }
  }, [hydrated, signedIn, user]);

  useEffect(() => {
    load();
  }, [load, pulseNonce]);

  // Guests / not-yet-loaded / non-clients → render nothing.
  if (!hydrated || !signedIn || user?.role !== 'client' || !loaded) return null;

  // Signed-in client with no upcoming session → empty state.
  if (!booking) {
    return (
      <Pressable
        testID="home-upcoming-empty"
        onPress={() => router.push('/(tabs)/parents-corner' as any)}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: tones.peach.wash,
            borderColor: tones.peach.deep,
            transform: [{ scale: pressed ? 0.99 : 1 }],
          },
        ]}
      >
        <Text style={styles.eyebrow}>NO UPCOMING APPOINTMENTS</Text>
        <Text style={styles.emptySub}>Book a session anytime from your Parents Corner tools.</Text>
        <View style={styles.linkRow}>
          <Text style={styles.linkText}>Explore Parents Corner</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.ink} />
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      testID="home-upcoming-card"
      onPress={() => router.push('/profile/bookings' as any)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: tones.peach.base,
          borderColor: tones.peach.deep,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={styles.eyebrow}>UPCOMING SESSION</Text>
        <View style={[styles.pill, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}>
          <Ionicons name="checkmark-circle" size={11} color={colors.ink} />
          <Text style={styles.pillText}>Confirmed</Text>
        </View>
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {booking.service_title}
      </Text>
      <Text style={styles.sub}>
        {booking.therapist_emoji}  {booking.therapist_name}
      </Text>

      <View style={styles.metaRow}>
        <View style={styles.metaChip}>
          <Ionicons name="calendar-outline" size={12} color={colors.ink} />
          <Text style={styles.metaText}>{formatIstFull(booking.scheduled_at_iso)}</Text>
        </View>
      </View>
      <View style={styles.metaRow}>
        <View style={styles.metaChip}>
          <Text style={styles.metaText}>
            {modeEmoji(booking.mode)} {modeLabel(booking.mode)} · {booking.duration_min} min
          </Text>
        </View>
      </View>

      <View style={styles.linkRow}>
        <Text style={styles.linkText}>View details</Text>
        <Ionicons name="chevron-forward" size={14} color={colors.ink} />
      </View>

      {booking.mode === 'chat' && booking.status === 'confirmed' ? (
        <View style={{ marginTop: spacing.sm }}>
          <OpenChatButton
            bookingId={booking.id}
            scheduledAtIso={booking.scheduled_at_iso}
            durationMin={booking.duration_min}
            testID={`home-open-chat-${booking.id}`}
          />
        </View>
      ) : null}
      {(booking.mode === 'voice' || booking.mode === 'video') && booking.status === 'confirmed' ? (
        <View style={{ marginTop: spacing.sm }}>
          <OpenSessionButton
            bookingId={booking.id}
            mode={booking.mode}
            scheduledAtIso={booking.scheduled_at_iso}
            durationMin={booking.duration_min}
            testID={`home-open-session-${booking.id}`}
          />
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.md,
    ...shadow.soft,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1.8, color: colors.mist },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1,
  },
  pillText: { fontFamily: font.bold, fontSize: 10, color: colors.ink },
  title: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink, marginTop: 6 },
  sub: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.75, marginTop: 2 },
  emptySub: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.ink, opacity: 0.75, marginTop: 6 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, gap: 6 },
  metaChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(255,255,255,0.7)',
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999,
  },
  metaText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  linkRow: {
    flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10,
    alignSelf: 'flex-start',
  },
  linkText: { fontFamily: font.bold, fontSize: 13, color: colors.ink, textDecorationLine: 'underline' },
});
