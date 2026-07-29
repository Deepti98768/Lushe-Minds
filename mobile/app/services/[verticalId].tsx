import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelCard from '@/components/PastelCard';
import { api, Service, Vertical } from '@/src/api';
import { tones, Tone, colors, spacing, type as typography, font } from '@/src/theme';

export default function VerticalServicesScreen() {
  const { verticalId } = useLocalSearchParams<{ verticalId: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [vertical, setVertical] = useState<Vertical | null>(null);
  const [services, setServices] = useState<Service[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [verticals, svcs] = await Promise.all([api.verticals(), api.services(verticalId)]);
      setVertical(verticals.find((v) => v.id === verticalId) ?? null);
      setServices(svcs);
    } catch (e: any) {
      setError(e.message ?? 'Failed to load');
    }
  }, [verticalId]);

  useEffect(() => {
    load();
  }, [load]);

  const tone: Tone = (vertical?.tone as Tone) ?? 'mint';
  const bg = useMemo(() => tones[tone].wash, [tone]);

  const minPrice = (svc: Service) =>
    Math.min(...Object.values(svc.pricing).map((p) => Math.min(p.chat, p.voice, p.video)));

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.sm, backgroundColor: bg }]}>
      {/* Header */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: tones[tone].base, borderColor: tones[tone].deep }]}
          testID="back-btn"
        >
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={[typography.small, { color: colors.mist, letterSpacing: 2 }]}>
            {vertical?.emoji} VERTICAL
          </Text>
          <Text style={styles.title} numberOfLines={2}>
            {vertical?.name ?? 'Services'}
          </Text>
        </View>
      </View>

      {services === null && !error ? (
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[typography.body, { color: colors.mist }]}>Couldn't load services.</Text>
          <Text style={[typography.small, { marginTop: spacing.xs }]}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={services}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          renderItem={({ item }) => (
            <PastelCard
              tone={tone}
              onPress={() => router.push(`/service/${item.id}`)}
              padding="lg"
              testID={`service-card-${item.id}`}
            >
              <Text style={styles.svcTitle}>{item.title}</Text>
              {item.tagline ? (
                <Text style={styles.tagline} numberOfLines={2}>
                  {item.tagline}
                </Text>
              ) : null}
              <View style={styles.metaRow}>
                <View style={styles.pill}>
                  <Ionicons name="pricetag-outline" size={13} color={colors.ink} />
                  <Text style={styles.pillText}>from ₹{minPrice(item).toLocaleString('en-IN')}</Text>
                </View>
                <View style={styles.pill}>
                  <Ionicons name="time-outline" size={13} color={colors.ink} />
                  <Text style={styles.pillText}>15–60 min</Text>
                </View>
                <View style={{ flex: 1 }} />
                <Ionicons name="chevron-forward" size={20} color={colors.ink} />
              </View>
            </PastelCard>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  headerText: { flex: 1 },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  svcTitle: { fontFamily: font.bold, fontSize: 17, color: colors.ink, marginBottom: 6 },
  tagline: { fontFamily: font.regular, fontSize: 13, lineHeight: 19, color: colors.ink, opacity: 0.75 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  pillText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
});
