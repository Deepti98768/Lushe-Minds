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
import { api, Therapist } from '@/src/api';
import { tones, colors, spacing, type as typography, font } from '@/src/theme';

export default function TherapistDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [therapist, setTherapist] = useState<Therapist | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await api.therapist(id);
      setTherapist(data);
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
          <EmojiAvatar emoji={therapist.emoji_avatar} tone="blush" size={104} />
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
});
