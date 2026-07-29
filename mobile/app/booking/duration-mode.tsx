/**
 * /booking/duration-mode — pick duration + mode with live price.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

import { api, BookingDuration, BookingMode, Service } from '@/src/api';
import { saveSelection } from '@/src/bookingStore';
import { formatInr, lookupServicePrice, modeLabel } from '@/src/bookingUtils';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import type { Tone } from '@/src/theme';

const DURATIONS: BookingDuration[] = [15, 30, 45, 60];

const MODES: { key: BookingMode; emoji: string; tone: Tone }[] = [
  { key: 'chat', emoji: '💬', tone: 'sky' },
  { key: 'voice', emoji: '🔊', tone: 'butter' },
  { key: 'video', emoji: '📹', tone: 'rose' },
];

export default function DurationModeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ serviceId?: string; therapistId?: string }>();
  const serviceId = (params.serviceId as string | undefined) ?? '';
  const therapistId = (params.therapistId as string | undefined) ?? '';

  const [svc, setSvc] = useState<Service | null>(null);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [duration, setDuration] = useState<BookingDuration>(30);
  const [mode, setMode] = useState<BookingMode | null>(null);

  const load = useCallback(async () => {
    if (!serviceId) {
      setBusy(false);
      return;
    }
    try {
      setBusy(true);
      setSvc(await api.service(serviceId));
    } catch (e: any) {
      setErr(e?.message ?? 'Could not load service');
    } finally {
      setBusy(false);
    }
  }, [serviceId]);

  useEffect(() => {
    load();
  }, [load]);

  const totalInr = useMemo(
    () => (svc && mode ? lookupServicePrice(svc, duration, mode) : 0),
    [svc, duration, mode],
  );

  const cont = useCallback(async () => {
    if (!mode) return;
    await saveSelection({ duration, mode });
    router.push(
      `/booking/schedule?serviceId=${encodeURIComponent(serviceId)}&therapistId=${encodeURIComponent(therapistId)}&duration=${duration}&mode=${mode}` as any,
    );
  }, [duration, mode, router, serviceId, therapistId]);

  return (
    <View style={{ flex: 1, backgroundColor: tones.peach.wash }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.md,
          paddingBottom: 140,
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <Pressable
            testID="booking-back"
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: tones.peach.base, borderColor: tones.peach.deep }]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
          <Text style={styles.stepText}>Step 2 of 4</Text>
        </View>

        <Text style={styles.title}>Duration & mode</Text>
        <Text style={styles.sub}>{svc ? svc.title : 'Loading service…'}</Text>

        {busy ? (
          <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.ink} />
        ) : err ? (
          <Text style={styles.err}>{err}</Text>
        ) : (
          <>
            <Text style={styles.sectionEyebrow}>CHOOSE DURATION</Text>
            <View style={styles.chipRow} testID="duration-chips">
              {DURATIONS.map((d) => {
                const active = d === duration;
                return (
                  <Pressable
                    key={d}
                    testID={`duration-${d}`}
                    onPress={() => setDuration(d)}
                    style={[
                      styles.durChip,
                      {
                        backgroundColor: active ? tones.peach.base : '#FFFFFF',
                        borderColor: active ? tones.peach.deep : tones.peach.border,
                      },
                    ]}
                  >
                    <Text style={[styles.durChipText, active && { fontFamily: font.extrabold }]}>{d} min</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.sectionEyebrow, { marginTop: spacing.xl }]}>CHOOSE MODE</Text>
            <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
              {MODES.map((m) => {
                const active = mode === m.key;
                const t = tones[m.tone];
                const price = svc ? lookupServicePrice(svc, duration, m.key) : 0;
                return (
                  <Pressable
                    key={m.key}
                    testID={`mode-${m.key}`}
                    onPress={() => setMode(m.key)}
                    style={({ pressed }) => [
                      styles.modeCard,
                      {
                        backgroundColor: active ? t.base : '#FFFFFF',
                        borderColor: active ? t.deep : t.border,
                        transform: [{ scale: pressed ? 0.985 : 1 }],
                      },
                    ]}
                  >
                    <View style={[styles.modeEmojiBubble, { backgroundColor: t.wash, borderColor: t.deep }]}>
                      <Text style={styles.modeEmoji}>{m.emoji}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.modeTitle}>{modeLabel(m.key)}</Text>
                      <Text style={styles.modePrice}>{price ? formatInr(price) : '—'}</Text>
                    </View>
                    <View
                      style={[
                        styles.radio,
                        { borderColor: active ? t.deep : t.border, backgroundColor: active ? t.deep : 'transparent' },
                      ]}
                    >
                      {active ? <Text style={styles.radioTick}>✓</Text> : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <View style={styles.footerRow}>
          <View>
            <Text style={styles.footerEyebrow}>Total</Text>
            <Text style={styles.footerAmount} testID="duration-mode-total">
              {totalInr ? formatInr(totalInr) : '—'}
            </Text>
          </View>
          <Pressable
            testID="duration-mode-continue"
            onPress={cont}
            disabled={!mode}
            style={[
              styles.cta,
              {
                backgroundColor: mode ? tones.peach.deep : '#EED9C4',
                borderColor: tones.peach.deep,
                opacity: mode ? 1 : 0.7,
              },
            ]}
          >
            <Text style={styles.ctaText}>Continue</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.ink} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  stepText: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.8, color: colors.mist },
  title: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink, marginTop: spacing.lg },
  sub: { fontFamily: font.semibold, fontSize: 14, color: colors.ink, opacity: 0.75, marginTop: 4 },
  err: { marginTop: spacing.lg, fontFamily: font.semibold, color: '#B04747' },
  sectionEyebrow: {
    fontFamily: font.bold, fontSize: 11, letterSpacing: 1.6, color: colors.mist,
    marginTop: spacing.xl, marginBottom: spacing.sm,
  },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  durChip: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 999, borderWidth: 1 },
  durChipText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  modeCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md,
    borderRadius: radius.lg, borderWidth: 1, ...shadow.soft,
  },
  modeEmojiBubble: {
    width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  modeEmoji: { fontSize: 22, lineHeight: 26 },
  modeTitle: { fontFamily: font.extrabold, fontSize: 15, color: colors.ink },
  modePrice: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.85, marginTop: 2 },
  radio: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
  },
  radioTick: { color: '#FFFFFF', fontFamily: font.extrabold, fontSize: 12 },
  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: tones.peach.border,
    paddingHorizontal: spacing.lg, paddingTop: spacing.md,
  },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footerEyebrow: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1.6, color: colors.mist },
  footerAmount: { fontFamily: font.extrabold, fontSize: 20, color: colors.ink, marginTop: 2 },
  cta: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 20, paddingVertical: 14, borderRadius: radius.pill, borderWidth: 1,
  },
  ctaText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
});
