/**
 * /review/[bookingId] — Star + text review form (Phase 5).
 * Dusty-lilac tone. If a review already exists, pre-fills for editing (PATCH).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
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

import { api, Booking, Review } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

const STAR_LABELS: Record<number, string> = {
  1: 'Not great',
  2: 'Could be better',
  3: 'It was okay',
  4: 'Really helpful',
  5: 'Life-changing 🌸',
};

export default function ReviewScreen() {
  const { bookingId } = useLocalSearchParams<{ bookingId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { hydrated, token } = useAuth();

  const [booking, setBooking] = useState<Booking | null>(null);
  const [existing, setExisting] = useState<Review | null>(null);
  const [stars, setStars] = useState<number>(0);
  const [text, setText] = useState<string>('');
  const [busy, setBusy] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!bookingId) return;
    setBusy(true);
    setError(null);
    try {
      const b = await api.getBooking(bookingId);
      setBooking(b.booking);
      try {
        const r = await api.reviewByBooking(bookingId);
        setExisting(r);
        setStars(r.stars);
        setText(r.text ?? '');
      } catch {
        /* no review yet — normal */
      }
    } catch (e: any) {
      setError(e?.message ?? 'Could not load this session.');
    } finally {
      setBusy(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (!hydrated) return;
    load();
  }, [hydrated, load]);

  const therapistFirst = useMemo(
    () => (booking?.therapist_name ?? '').split(' ')[0] || 'your specialist',
    [booking?.therapist_name],
  );

  const submit = useCallback(async () => {
    if (stars < 1) return;
    setSubmitting(true);
    setError(null);
    try {
      if (existing) {
        await api.updateReview(bookingId, { stars, text: text.trim() || null });
      } else {
        await api.createReview({ booking_id: bookingId, stars, text: text.trim() || null });
      }
      setDone(true);
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      if (msg.includes('409')) setError("You've already reviewed this session.");
      else if (msg.includes('400')) setError("You can rate this session once it's over.");
      else setError('Could not submit — please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [bookingId, existing, stars, text]);

  if (!hydrated) return null;
  if (!token) {
    return (
      <View style={{ flex: 1, backgroundColor: tones.dustyLilac.wash, paddingTop: insets.top + spacing.lg }}>
        <Text style={styles.err}>Please sign in to leave a review.</Text>
      </View>
    );
  }

  if (busy) {
    return (
      <View style={{ flex: 1, backgroundColor: tones.dustyLilac.wash, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  if (done) {
    return (
      <View style={{ flex: 1, backgroundColor: tones.sage.wash, alignItems: 'center', justifyContent: 'center', padding: spacing.lg }}>
        <View style={[styles.doneCard, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]} testID="review-done">
          <Text style={styles.doneEmoji}>🌸</Text>
          <Text style={styles.doneTitle}>Thank you</Text>
          <Text style={styles.doneSub}>Your review helps our specialists grow.</Text>
        </View>
        <Pressable
          testID="review-back-to-bookings"
          onPress={() => router.replace('/profile/bookings' as any)}
          style={[styles.cta, { backgroundColor: tones.sage.deep, borderColor: tones.sage.deep, marginTop: spacing.lg }]}
        >
          <Text style={styles.ctaText}>Back to bookings</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: tones.dustyLilac.wash }} testID="review-screen">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{
            paddingTop: insets.top + spacing.md,
            paddingHorizontal: spacing.lg,
            paddingBottom: 100,
          }}
        >
          <Pressable
            testID="review-back"
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)' as any))}
            style={[styles.backBtn, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
          >
            <Ionicons name="arrow-back" size={18} color={colors.ink} />
          </Pressable>

          <Text style={styles.title}>HOW WAS YOUR SESSION WITH {therapistFirst.toUpperCase()}?</Text>
          <Text style={styles.sub}>Your feedback is warm, private, and helps others find the right specialist.</Text>

          <View style={styles.starsRow} testID="review-stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setStars(n)} testID={`review-star-${n}`} hitSlop={6}>
                <Text style={[styles.starEmoji, { opacity: n <= stars ? 1 : 0.3 }]}>⭐</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.starLabel} testID="review-star-label">
            {stars > 0 ? STAR_LABELS[stars] : 'Tap to rate'}
          </Text>

          <TextInput
            testID="review-text"
            value={text}
            onChangeText={setText}
            placeholder="Tell us what stood out (optional)…"
            placeholderTextColor={colors.mist}
            multiline
            numberOfLines={5}
            maxLength={500}
            style={styles.textInput}
          />
          <Text style={styles.counter}>{text.length}/500</Text>

          {error ? <Text style={styles.errInline} testID="review-err">{error}</Text> : null}

          <Pressable
            testID="review-submit"
            onPress={submit}
            disabled={stars < 1 || submitting}
            style={[
              styles.cta,
              {
                backgroundColor: stars > 0 ? tones.dustyLilac.deep : tones.dustyLilac.base,
                borderColor: tones.dustyLilac.deep,
                opacity: stars < 1 || submitting ? 0.6 : 1,
              },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color={colors.ink} />
            ) : (
              <Text style={styles.ctaText}>{existing ? 'Update review' : 'Submit review'}</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  backBtn: {
    width: 38, height: 38, borderRadius: 19, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, marginTop: spacing.lg, lineHeight: 28 },
  sub: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.75, marginTop: spacing.sm, lineHeight: 18 },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: spacing.xl },
  starEmoji: { fontSize: 44, lineHeight: 52 },
  starLabel: { fontFamily: font.bold, fontSize: 15, color: colors.ink, textAlign: 'center', marginTop: spacing.sm },
  textInput: {
    minHeight: 120,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.dustyLilac.border,
    padding: spacing.md,
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    marginTop: spacing.xl,
    textAlignVertical: 'top',
  },
  counter: { fontFamily: font.semibold, fontSize: 11, color: colors.mist, textAlign: 'right', marginTop: 4 },
  errInline: { fontFamily: font.bold, fontSize: 12, color: '#B04747', marginTop: spacing.md, textAlign: 'center' },
  err: { fontFamily: font.semibold, fontSize: 14, color: '#B04747', textAlign: 'center' },
  cta: {
    marginTop: spacing.lg, paddingVertical: 14, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  ctaText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },

  doneCard: {
    borderRadius: radius.xl, borderWidth: 1, padding: spacing.xl, alignItems: 'center', maxWidth: 340, ...shadow.soft,
  },
  doneEmoji: { fontSize: 48, lineHeight: 56 },
  doneTitle: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, marginTop: spacing.sm },
  doneSub: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.75, marginTop: 4, textAlign: 'center' },
});
