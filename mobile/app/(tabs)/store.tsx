import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api, API_BASE, StoreCategory, StoreProduct } from '@/src/api';
import SectionHeader from '@/components/SectionHeader';
import AppBackground from '@/components/ui/AppBackground';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

function fullImageUrl(u?: string | null): string | undefined {
  if (!u) return undefined;
  if (u.startsWith('http')) return u;
  return `${API_BASE}${u}`;
}

export default function StoreScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [prods, cats] = await Promise.all([
        api.storeProducts(true, selectedCat || undefined),
        api.storeCategoriesList(),
      ]);
      setProducts(prods.products);
      setCategories(cats.categories);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load store.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCat]);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const catMap = useMemo(() => {
    const m: Record<string, StoreCategory> = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);

  return (
    <AppBackground>
    <View
      style={[styles.container, { paddingTop: insets.top + spacing.md }]}
      testID="store-screen"
    >
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.mist} />}
      >
        <SectionHeader
          title="LM STORE"
          subtitle="Nurture your family's emotional growth with expert-guided resources created for home, heart, and mind."
        />

        {/* Category chips */}
        {categories.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catRow}
            testID="store-cat-row"
          >
            <Pressable
              testID="store-cat-all"
              onPress={() => setSelectedCat(null)}
              style={[
                styles.catChip,
                {
                  backgroundColor: !selectedCat ? tones.butter.deep : '#FFFFFF',
                  borderColor: !selectedCat ? tones.butter.deep : tones.butter.border,
                },
              ]}
            >
              <Text style={[styles.catText, !selectedCat && { fontFamily: font.extrabold }]}>All</Text>
            </Pressable>
            {categories.map((c) => {
              const active = selectedCat === c.id;
              return (
                <Pressable
                  key={c.id}
                  testID={`store-cat-${c.slug}`}
                  onPress={() => setSelectedCat(active ? null : c.id)}
                  style={[
                    styles.catChip,
                    {
                      backgroundColor: active ? tones.butter.deep : '#FFFFFF',
                      borderColor: active ? tones.butter.deep : tones.butter.border,
                    },
                  ]}
                >
                  <Text style={[styles.catText, active && { fontFamily: font.extrabold }]}>
                    {c.icon_emoji ? `${c.icon_emoji} ` : ''}{c.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : null}

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={styles.err} testID="store-error">{error}</Text>
        ) : products.length === 0 ? (
          <Text style={styles.empty}>No products in this category yet ✨</Text>
        ) : (
          <View style={{ gap: spacing.md, marginTop: spacing.sm }}>
            {products.map((p) => {
              const cat = p.category_id ? catMap[p.category_id] : null;
              return (
                <Pressable
                  key={p.id}
                  testID={`store-product-${p.id}`}
                  onPress={() => router.push(`/store/product/${p.id}` as any)}
                  style={({ pressed }) => [
                    styles.card,
                    { backgroundColor: tones.butter.base, borderColor: tones.butter.deep, transform: [{ scale: pressed ? 0.99 : 1 }] },
                  ]}
                >
                  <View style={styles.thumb}>
                    {p.thumbnail_image_url ? (
                      <Image source={{ uri: fullImageUrl(p.thumbnail_image_url) }} style={styles.thumbImg} />
                    ) : (
                      <Text style={styles.thumbEmoji}>{p.emoji || '📦'}</Text>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.badgeRow}>
                      {cat ? (
                        <View style={styles.catBadge}>
                          <Text style={styles.catBadgeText}>{cat.icon_emoji ? `${cat.icon_emoji} ` : ''}{cat.name}</Text>
                        </View>
                      ) : null}
                      {p.is_lm_plus_early_access ? (
                        <View style={styles.earlyBadge}>
                          <Text style={styles.earlyBadgeText}>🎁 LM Plus early access</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.title} numberOfLines={2}>{p.title}</Text>
                    <Text style={styles.desc} numberOfLines={2}>{p.description}</Text>
                    <View style={styles.priceRow}>
                      <Text style={styles.price}>{p.price_display}</Text>
                      <View style={styles.buyPill}>
                        <Text style={styles.buyText}>Buy</Text>
                        <Ionicons name="arrow-forward" size={12} color={colors.ink} />
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <Pressable
          testID="store-my-orders"
          onPress={() => router.push('/store/orders' as any)}
          style={({ pressed }) => [styles.ordersLink, { opacity: pressed ? 0.85 : 1 }]}
        >
          <Ionicons name="receipt-outline" size={16} color={colors.ink} />
          <Text style={styles.ordersLinkText}>My Orders</Text>
        </Pressable>
      </ScrollView>
    </View>
    </AppBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: 20 },
  empty: { fontFamily: font.regular, fontSize: 13, color: colors.mist, marginTop: 20, fontStyle: 'italic', textAlign: 'center' },
  catRow: { flexDirection: 'row', gap: 6, marginTop: spacing.md, paddingRight: spacing.lg },
  catChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1 },
  catText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    ...shadow.soft,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: radius.lg,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbEmoji: { fontSize: 34 },
  thumbImg: { width: '100%', height: '100%' },
  badgeRow: { flexDirection: 'row', gap: 4, flexWrap: 'wrap', marginBottom: 4 },
  catBadge: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999,
    borderWidth: 1, borderColor: tones.butter.deep, backgroundColor: '#FFFFFF',
  },
  catBadgeText: { fontFamily: font.bold, fontSize: 9, color: colors.ink, letterSpacing: 0.4 },
  earlyBadge: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999,
    borderWidth: 1, borderColor: tones.dustyLilac.deep, backgroundColor: tones.dustyLilac.wash,
  },
  earlyBadgeText: { fontFamily: font.extrabold, fontSize: 9, color: '#4B3D6B', letterSpacing: 0.4 },
  title: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink },
  desc: { fontFamily: font.regular, fontSize: 12, lineHeight: 17, color: colors.ink, opacity: 0.7, marginTop: 2 },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  price: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink },
  buyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tones.butter.deep,
    backgroundColor: '#FFFFFF',
  },
  buyText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  ordersLink: {
    marginTop: spacing.xl,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tones.butter.border,
    backgroundColor: '#FFFFFF',
  },
  ordersLinkText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
});
