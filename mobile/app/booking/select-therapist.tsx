/**
 * /booking/select-therapist — visible after starting from a service.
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

import { api, Service, Therapist } from '@/src/api';
import { saveSelection } from '@/src/bookingStore';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

export default function SelectTherapistScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { serviceId } = useLocalSearchParams<{ serviceId: string }>();

  const [svc, setSvc] = useState<Service | null>(null);
  const [list, setList] = useState<Therapist[]>([]);
  const [busy, setBusy] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setBusy(true);
      const [s, ths] = await Promise.all([api.service(serviceId), api.therapists()]);
      setSvc(s);
      setList(ths);
    } catch (e: any) {
      setErr(e?.message ?? 'Could not load specialists');
    } finally {
      setBusy(false);
    }
  }, [serviceId]);

  useEffect(() => {
    load();
  }, [load]);

  const pick = useCallback(
    async (therapistId: string) => {
      await saveSelection({ therapistId });
      router.push(
        `/booking/duration-mode?serviceId=${encodeURIComponent(serviceId as string)}&therapistId=${encodeURIComponent(therapistId)}` as any,
      );
    },
    [router, serviceId],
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

        <Text style={styles.title}>Choose your specialist</Text>
        <Text style={styles.sub}>
          {svc ? svc.title : 'Loading service…'}
        </Text>

        {busy ? (
          <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.ink} />
        ) : err ? (
          <Text style={styles.err}>{err}</Text>
        ) : (
          <View style={{ marginTop: spacing.lg, gap: spacing.md }}>
            {list.map((t) => (
              <Pressable
                key={t.id}
                testID={`select-therapist-${t.id}`}
                onPress={() => pick(t.id)}
                style={({ pressed }) => [
                  styles.card,
                  {
                    backgroundColor: tones.blush.base,
                    borderColor: tones.blush.deep,
                    transform: [{ scale: pressed ? 0.985 : 1 }],
                  },
                ]}
              >
                <View style={[styles.avatar, { backgroundColor: tones.blush.wash, borderColor: tones.blush.deep }]}>
                  <Text style={styles.avatarEmoji}>{t.emoji_avatar}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardName}>{t.name}</Text>
                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {t.title}
                  </Text>
                  <View style={styles.chipsRow}>
                    {t.languages.slice(0, 3).map((l) => (
                      <View
                        key={l}
                        style={[styles.chip, { backgroundColor: '#FFFFFF', borderColor: tones.blush.border }]}
                      >
                        <Text style={styles.chipText}>{l}</Text>
                      </View>
                    ))}
                  </View>
                </View>
                <View style={[styles.selectBtn, { backgroundColor: tones.blush.deep }]}>
                  <Text style={styles.selectBtnText}>Select</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backBtn: {
    width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1,
  },
  stepText: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.8, color: colors.mist },
  title: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink, marginTop: spacing.lg },
  sub: { fontFamily: font.semibold, fontSize: 14, color: colors.ink, opacity: 0.75, marginTop: 4 },
  err: { marginTop: spacing.lg, fontFamily: font.semibold, color: '#B04747' },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md,
    borderRadius: radius.xl, borderWidth: 1, ...shadow.soft,
  },
  avatar: {
    width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', borderWidth: 1,
  },
  avatarEmoji: { fontSize: 28, lineHeight: 32 },
  cardName: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink },
  cardTitle: { fontFamily: font.regular, fontSize: 12, lineHeight: 17, color: colors.ink, opacity: 0.75, marginTop: 2 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  chip: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
  selectBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999 },
  selectBtnText: { fontFamily: font.bold, fontSize: 12, color: '#FFFFFF' },
});
