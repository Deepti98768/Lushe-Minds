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
import { api, Service } from '@/src/api';
import { tones, Tone, colors, spacing, type as typography, font, radius } from '@/src/theme';

const DURATIONS: { key: string; label: string }[] = [
  { key: '15min', label: '15 min' },
  { key: '30min', label: '30 min' },
  { key: '45min', label: '45 min' },
  { key: '60min', label: '60 min' },
];

const MODES: { key: 'chat' | 'voice' | 'video'; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'chat', label: 'Chat', icon: 'chatbubbles-outline' },
  { key: 'voice', label: 'Voice', icon: 'call-outline' },
  { key: 'video', label: 'Video', icon: 'videocam-outline' },
];

export default function ServiceDetailScreen() {
  const { serviceId } = useLocalSearchParams<{ serviceId: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [svc, setSvc] = useState<Service | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await api.service(serviceId);
      setSvc(data);
    } catch (e: any) {
      setError(e.message ?? 'Failed to load');
    }
  }, [serviceId]);

  useEffect(() => {
    load();
  }, [load]);

  const tone: Tone = (svc?.tone as Tone) ?? 'mint';
  const t = tones[tone];

  if (!svc && !error) {
    return (
      <View style={[styles.center, { backgroundColor: t.wash }]}>
        <ActivityIndicator />
      </View>
    );
  }

  if (error || !svc) {
    return (
      <View style={[styles.center, { backgroundColor: t.wash, paddingTop: insets.top }]}>
        <Text style={typography.body}>Couldn't load service.</Text>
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
        testID="service-detail"
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: t.base, borderColor: t.deep }]}
            testID="service-back-btn"
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
        </View>

        {/* Title card */}
        <PastelCard tone={tone} padding="lg" style={{ marginTop: spacing.md }}>
          <Text style={styles.title} testID="service-title">
            {svc.title}
          </Text>
          {svc.tagline ? <Text style={styles.tagline}>{svc.tagline}</Text> : null}
        </PastelCard>

        {/* About */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>ABOUT THIS SERVICE</Text>
          <Text style={styles.aboutText} testID="service-about">
            {svc.about}
          </Text>
        </View>

        {/* Bullets */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>WHAT WE COVER</Text>
          <View style={{ gap: spacing.sm }}>
            {svc.bullets.map((b, i) => (
              <View key={i} style={[styles.bullet, { backgroundColor: t.base, borderColor: t.border }]}>
                <Text style={styles.bulletText} testID={`service-bullet-${i}`}>
                  {b}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Pricing matrix */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>PRICING · INR</Text>
          <View style={[styles.table, { borderColor: t.deep }]} testID="service-pricing">
            {/* Header row */}
            <View style={[styles.tr, { backgroundColor: t.base }]}>
              <Text style={[styles.th, styles.thDur]}>Duration</Text>
              {MODES.map((m) => (
                <View key={m.key} style={[styles.th, styles.thMode]}>
                  <Ionicons name={m.icon} size={14} color={colors.ink} />
                  <Text style={styles.thText}>{m.label}</Text>
                </View>
              ))}
            </View>
            {/* Body rows */}
            {DURATIONS.map((d, idx) => {
              const row = svc.pricing[d.key];
              if (!row) return null;
              return (
                <View
                  key={d.key}
                  style={[
                    styles.tr,
                    { backgroundColor: idx % 2 === 0 ? '#FFFFFF' : t.wash, borderTopColor: t.border },
                  ]}
                >
                  <View style={styles.tdDur}>
                    <Text style={styles.tdDurText}>{d.label}</Text>
                  </View>
                  <View style={styles.tdMode}>
                    <Text style={styles.priceText} testID={`price-${d.key}-chat`}>
                      ₹{row.chat.toLocaleString('en-IN')}
                    </Text>
                  </View>
                  <View style={styles.tdMode}>
                    <Text style={styles.priceText} testID={`price-${d.key}-voice`}>
                      ₹{row.voice.toLocaleString('en-IN')}
                    </Text>
                  </View>
                  <View style={styles.tdMode}>
                    <Text style={styles.priceText} testID={`price-${d.key}-video`}>
                      ₹{row.video.toLocaleString('en-IN')}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>
          <Text style={styles.note}>All prices in Indian Rupees.</Text>
        </View>
      </ScrollView>

      {/* Sticky Book CTA */}
      <View style={[styles.footerBar, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable
          testID="service-book-btn"
          onPress={() => router.push(`/booking/start?serviceId=${encodeURIComponent(svc.id)}` as any)}
          style={[styles.bookCta, { backgroundColor: tones.peach.deep, borderColor: tones.peach.deep }]}
        >
          <Ionicons name="calendar-outline" size={16} color={colors.ink} />
          <Text style={styles.bookCtaText}>Book This Session</Text>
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
  title: { fontFamily: font.extrabold, fontSize: 24, color: colors.ink, lineHeight: 30 },
  tagline: {
    fontFamily: font.semibold,
    fontSize: 14,
    color: colors.ink,
    opacity: 0.8,
    marginTop: spacing.sm,
    lineHeight: 20,
  },
  section: { marginTop: spacing.xl },
  sectionLabel: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.mist,
    marginBottom: spacing.md,
  },
  aboutText: { fontFamily: font.regular, fontSize: 15, lineHeight: 24, color: colors.ink },
  bullet: {
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
  },
  bulletText: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: colors.ink },
  table: {
    borderRadius: radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  tr: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: 'transparent' },
  th: {
    paddingVertical: 12,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  thDur: { flex: 1.1, justifyContent: 'flex-start', paddingLeft: 14 },
  thMode: { flex: 1 },
  thText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  tdDur: { flex: 1.1, paddingVertical: 14, paddingLeft: 14, justifyContent: 'center' },
  tdDurText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  tdMode: { flex: 1, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  priceText: { fontFamily: font.extrabold, fontSize: 14, color: colors.ink },
  note: {
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  footerBar: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: tones.peach.border,
    paddingHorizontal: spacing.lg, paddingTop: spacing.md,
  },
  bookCta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: 999, borderWidth: 1,
  },
  bookCtaText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
});
