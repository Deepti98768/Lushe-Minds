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

import PastelCard from '@/components/PastelCard';
import PastelChip from '@/components/PastelChip';
import EmojiAvatar from '@/components/EmojiAvatar';
import { api, PublicReview, Therapist } from '@/src/api';
import { tones, colors, spacing, type as typography, font } from '@/src/theme';

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const s = Math.max(0, Math.floor((now - then) / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(mo / 12)}y ago`;
}

export default function TherapistDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [therapist, setTherapist] = useState<Therapist | null>(null);
  const [reviews, setReviews] = useState<PublicReview[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [data, revRes] = await Promise.all([
        api.therapist(id),
        api.therapistReviews(id, { limit: 5 }).catch(() => ({ reviews: [] })),
      ]);
      setTherapist(data);
      setReviews(revRes.reviews);
    } catch (e: any) {
      setError(e.message ?? 'Failed to load');
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const t = tones.blush;

  if (!therapist && !error) {
    return (
      <View style={[styles.center, { backgroundColor: t.wash }]}>
        <ActivityIndicator />
      </View>
    );
  }

  if (error || !therapist) {
    return (
      <View style={[styles.center, { backgroundColor: t.wash, paddingTop: insets.top }]}>
        <Text style={typography.body}>Couldn't load therapist.</Text>
        <Text style={[typography.small, { marginTop: spacing.xs }]}>{error}</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: spacing.md }}>
          <Text style={[typography.bodyMd, { color: colors.ink }]}>← Back</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: t.wash }]}>
      <ScrollView
        contentContainerStyle={{
          padding: spacing.lg,
          paddingTop: insets.top + spacing.md,
          paddingBottom: 120,
        }}
        showsVerticalScrollIndicator={false}
        testID="therapist-detail"
      >
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: t.base, borderColor: t.deep }]}
            testID="therapist-back-btn"
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
        </View>

        {/* Profile card */}
        <PastelCard tone="blush" padding="lg" style={{ marginTop: spacing.md, alignItems: 'center' }}>
          <EmojiAvatar emoji={therapist.emoji_avatar} tone="blush" size={104} photoUrl={therapist.photo_url} />
          <Text style={styles.name} testID="therapist-name">
            {therapist.name}
          </Text>
          <Text style={styles.title}>{therapist.title}</Text>
          <View style={styles.metaRow}>
            <View style={styles.metaPill}>
              <Ionicons name="ribbon-outline" size={13} color={colors.ink} />
              <Text style={styles.metaText}>{therapist.experience}</Text>
            </View>
            <View style={styles.metaPill}>
              <Ionicons name="chatbubbles-outline" size={13} color={colors.ink} />
              <Text style={styles.metaText}>{therapist.languages.length} languages</Text>
            </View>
          </View>
        </PastelCard>

        {/* Bio */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>ABOUT</Text>
          <Text style={styles.body} testID="therapist-bio">
            {therapist.bio}
          </Text>
        </View>

        {/* Specialities */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SPECIALITIES</Text>
          <View style={styles.chipRow}>
            {therapist.specialities.map((s) => (
              <PastelChip key={s} tone="blush" label={s} />
            ))}
          </View>
        </View>

        {/* Languages */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>LANGUAGES</Text>
          <View style={styles.chipRow}>
            {therapist.languages.map((l) => (
              <PastelChip key={l} tone="dustyLilac" label={l} />
            ))}
          </View>
        </View>

        <Text style={styles.footNote}>Available on chat, voice, and video.</Text>

        {/* Ratings & Reviews */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>RATINGS & REVIEWS</Text>
          {therapist.rating_summary && therapist.rating_summary.count > 0 ? (
            <View style={{ marginTop: 4 }}>
              <View style={styles.ratingRow} testID="therapist-rating-summary">
                <Text style={styles.ratingBig}>{therapist.rating_summary.avg_stars.toFixed(1)}</Text>
                <Text style={styles.ratingStar}>⭐</Text>
                <Text style={styles.ratingCount}>
                  Based on {therapist.rating_summary.count} {therapist.rating_summary.count === 1 ? 'review' : 'reviews'}
                </Text>
              </View>
              <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
                {reviews.map((r, idx) => (
                  <View
                    key={idx}
                    testID={`therapist-review-${idx}`}
                    style={[styles.reviewCard, { backgroundColor: tones.dustyLilac.wash, borderColor: tones.dustyLilac.border }]}
                  >
                    <View style={styles.reviewHeader}>
                      <Text style={styles.reviewStars}>
                        {'⭐'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}
                      </Text>
                      <Text style={styles.reviewMeta}>
                        — {r.client_first_name_masked} · {relativeTime(r.created_at_iso)}
                      </Text>
                    </View>
                    {r.text ? <Text style={styles.reviewText}>{r.text}</Text> : null}
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <Text style={[styles.body, { opacity: 0.7 }]} testID="therapist-no-reviews">
              No reviews yet.
            </Text>
          )}
        </View>
      </ScrollView>

      {/* Sticky Book CTA */}
      <View style={[styles.footerBar, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable
          testID="therapist-book-btn"
          onPress={() => router.push(`/booking/start?therapistId=${encodeURIComponent(therapist.id)}` as any)}
          style={[styles.bookCta, { backgroundColor: tones.blush.deep, borderColor: tones.blush.deep }]}
        >
          <Ionicons name="calendar-outline" size={16} color={colors.ink} />
          <Text style={styles.bookCtaText}>Book a Session with {therapist.name.split(' ')[0]}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  name: {
    fontFamily: font.extrabold,
    fontSize: 24,
    color: colors.ink,
    marginTop: spacing.md,
    textAlign: 'center',
  },
  title: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    opacity: 0.75,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  metaRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap', justifyContent: 'center' },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.7)',
  },
  metaText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  section: { marginTop: spacing.xl },
  sectionLabel: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.mist,
    marginBottom: spacing.md,
  },
  body: { fontFamily: font.regular, fontSize: 15, lineHeight: 24, color: colors.ink },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footNote: {
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    marginTop: spacing.xl,
    textAlign: 'center',
  },
  footerBar: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: tones.blush.border,
    paddingHorizontal: spacing.lg, paddingTop: spacing.md,
  },
  bookCta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 999, borderWidth: 1,
  },
  bookCtaText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  ratingRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 4 },
  ratingBig: { fontFamily: font.extrabold, fontSize: 32, color: colors.ink },
  ratingStar: { fontSize: 20 },
  ratingCount: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.7, marginLeft: 4 },
  reviewCard: { borderRadius: 16, borderWidth: 1, padding: spacing.md },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  reviewStars: { fontFamily: font.bold, fontSize: 13, color: colors.ink, letterSpacing: 1 },
  reviewMeta: { fontFamily: font.semibold, fontSize: 11, color: colors.mist, marginLeft: 6 },
  reviewText: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.ink, marginTop: 4 },
});
