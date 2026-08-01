import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelCard from '@/components/PastelCard';
import SectionHeader from '@/components/SectionHeader';
import { api, Vertical } from '@/src/api';
import { tones, Tone, colors, spacing, type as typography, font } from '@/src/theme';

export default function ServicesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [verticals, setVerticals] = useState<Vertical[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await api.verticals();
      setVerticals(data);
    } catch (e: any) {
      setError(e.message ?? 'Failed to load');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <View
      style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.mint.wash }]}
      testID="services-screen"
    >
      <View style={{ paddingHorizontal: spacing.lg }}>
        <SectionHeader
          title="LM SERVICES"
          subtitle="We offer compassionate guidance through personalized 1-on-1 consultations. Our accredited specialists equip you with practical tools for parent-child bonding, relational wellness, and personal self-healing."
        />
      </View>

      {verticals === null && !error ? (
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[typography.body, { color: colors.mist }]} testID="services-error">
            Couldn't load services.
          </Text>
          <Text style={[typography.small, { marginTop: spacing.xs }]}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={verticals}
          keyExtractor={(v) => v.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <PastelCard
              tone={item.tone as Tone}
              onPress={() => router.push(`/services/${item.id}`)}
              padding="lg"
              testID={`vertical-card-${item.id}`}
            >
              <View style={styles.row}>
                <View style={[styles.emojiBubble, { backgroundColor: tones[item.tone as Tone].deep }]}>
                  <Text style={styles.emoji}>{item.emoji}</Text>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.title}>{item.name}</Text>
                  <Text style={styles.sub}>
                    {item.id === 'child_psychology_parenting'
                      ? 'Guidance for parents raising thriving children.'
                      : item.id === 'self_healing_emotional_balance'
                      ? 'Personal healing, emotional balance, and inner resilience.'
                      : 'Support for individuals and couples navigating relationships.'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={22} color={colors.ink} />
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  emojiBubble: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 26 },
  title: { fontFamily: font.bold, fontSize: 18, color: colors.ink, marginBottom: 2 },
  sub: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.ink, opacity: 0.7 },
});
