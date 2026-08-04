/**
 * /booking/select-service — visible after starting from a therapist.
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

import { api, Service, Therapist, Vertical } from '@/src/api';
import { saveSelection } from '@/src/bookingStore';
import { tones, colors, spacing, font, radius, shadow, Tone } from '@/src/theme';

export default function SelectServiceScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { therapistId } = useLocalSearchParams<{ therapistId: string }>();

  const [therapist, setTherapist] = useState<Therapist | null>(null);
  const [verticals, setVerticals] = useState<Vertical[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setBusy(true);
      const [t, v, s] = await Promise.all([
        api.therapist(therapistId),
        api.verticals(),
        api.services(),
      ]);
      setTherapist(t);
      setVerticals(v);
      setServices(s);
    } catch (e: any) {
      setErr(e?.message ?? 'Could not load services');
    } finally {
      setBusy(false);
    }
  }, [therapistId]);

  useEffect(() => {
    load();
  }, [load]);

  const grouped = useMemo(() => {
    const out: { vertical: Vertical; items: Service[] }[] = [];
    for (const v of verticals) {
      const items = services.filter((s) => s.vertical_id === v.id).sort((a, b) => a.order - b.order);
      if (items.length) out.push({ vertical: v, items });
    }
    return out;
  }, [verticals, services]);

  const pick = useCallback(
    async (serviceId: string) => {
      await saveSelection({ serviceId });
      router.push(
        `/booking/duration-mode?serviceId=${encodeURIComponent(serviceId)}&therapistId=${encodeURIComponent(therapistId as string)}` as any,
      );
    },
    [router, therapistId],
  );

  return (
    <View style={{ flex: 1, backgroundColor: tones.peach.wash }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.md,
          paddingBottom: spacing.xxl,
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
          <Text style={styles.stepText}>Step 1 of 4</Text>
        </View>

        <Text style={styles.title}>WHAT WOULD YOU LIKE GUIDANCE ON?</Text>
        <Text style={styles.sub}>
          {therapist ? `${therapist.emoji_avatar}  ${therapist.name}` : 'Loading specialist…'}
        </Text>

        {busy ? (
          <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.ink} />
        ) : err ? (
          <Text style={styles.err}>{err}</Text>
        ) : (
          <View style={{ marginTop: spacing.lg, gap: spacing.lg }}>
            {grouped.map(({ vertical, items }) => {
              const tone: Tone = (vertical.tone as Tone) ?? 'mint';
              const t = tones[tone];
              return (
                <View key={vertical.id}>
                  <Text style={styles.groupTitle}>
                    {vertical.emoji}  {vertical.name}
                  </Text>
                  <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
                    {items.map((s) => (
                      <Pressable
                        key={s.id}
                        testID={`select-service-${s.id}`}
                        onPress={() => pick(s.id)}
                        style={({ pressed }) => [
                          styles.card,
                          {
                            backgroundColor: t.base,
                            borderColor: t.deep,
                            transform: [{ scale: pressed ? 0.985 : 1 }],
                          },
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={styles.cardTitle}>{s.title}</Text>
                          {s.tagline ? (
                            <Text style={styles.cardSub} numberOfLines={2}>
                              {s.tagline}
                            </Text>
                          ) : null}
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={colors.ink} />
                      </Pressable>
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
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
  groupTitle: { fontFamily: font.extrabold, fontSize: 15, color: colors.ink, marginTop: spacing.sm },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md,
    borderRadius: radius.lg, borderWidth: 1, ...shadow.soft,
  },
  cardTitle: { fontFamily: font.extrabold, fontSize: 14, color: colors.ink },
  cardSub: { fontFamily: font.regular, fontSize: 12, lineHeight: 17, color: colors.ink, opacity: 0.75, marginTop: 2 },
});
