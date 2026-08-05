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
import PastelChip from '@/components/PastelChip';
import EmojiAvatar from '@/components/EmojiAvatar';
import SectionHeader from '@/components/SectionHeader';
import { api, Therapist } from '@/src/api';
import { tones, colors, spacing, type as typography, font } from '@/src/theme';

export default function SpecialistsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [items, setItems] = useState<Therapist[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await api.therapists();
      setItems(data);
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
      style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.blush.wash }]}
      testID="specialists-screen"
    >
      <View style={{ paddingHorizontal: spacing.lg }}>
        <SectionHeader
          title="LM CONSULT"
          subtitle="Meet the compassionate minds dedicated to your transformation. Our accredited psychologists blend evidence-based care with genuine warmth, creating a safe haven where children, parents, and adults find clarity, healing, and strength."
        />
      </View>

      {items === null && !error ? (
        <View style={styles.center}>
          <ActivityIndicator />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={[typography.body, { color: colors.mist }]} testID="specialists-error">
            Couldn't load specialists.
          </Text>
          <Text style={[typography.small, { marginTop: spacing.xs }]}>{error}</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(t) => t.id}
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          renderItem={({ item }) => (
            <PastelCard
              tone="blush"
              onPress={() => router.push(`/therapist/${item.id}`)}
              padding="lg"
              testID={`therapist-card-${item.id}`}
            >
              <View style={styles.row}>
                <EmojiAvatar emoji={item.emoji_avatar} tone="blush" size={68} photoUrl={item.photo_url} />
                <View style={styles.flex}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.title} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <View style={styles.metaRow}>
                    <Ionicons name="ribbon-outline" size={14} color={colors.ink} />
                    <Text style={styles.meta}>{item.experience}</Text>
                    <View style={styles.dot} />
                    <Ionicons name="chatbubbles-outline" size={14} color={colors.ink} />
                    <Text style={styles.meta}>{item.languages.length} languages</Text>
                    {item.rating_summary && item.rating_summary.count > 0 ? (
                      <>
                        <View style={styles.dot} />
                        <View
                          testID={`therapist-rating-chip-${item.id}`}
                          style={[styles.ratingChip, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
                        >
                          <Text style={styles.ratingChipText}>
                            ⭐ {item.rating_summary.avg_stars.toFixed(1)}
                          </Text>
                        </View>
                      </>
                    ) : null}
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={22} color={colors.ink} />
              </View>
              <View style={styles.chipRow}>
                {item.specialities.slice(0, 3).map((s) => (
                  <PastelChip key={s} tone="blush" label={s} />
                ))}
                {item.specialities.length > 3 ? (
                  <PastelChip tone="blush" label={`+${item.specialities.length - 3}`} />
                ) : null}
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
  name: { fontFamily: font.extrabold, fontSize: 20, color: colors.ink, marginBottom: 2 },
  title: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.ink, opacity: 0.75 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  meta: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  dot: { width: 3, height: 3, borderRadius: 999, backgroundColor: colors.mist, marginHorizontal: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
  ratingChip: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1,
  },
  ratingChipText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
});
