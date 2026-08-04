import React, { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api, API_BASE, StoreProduct } from '@/src/api';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

function fullImageUrl(u?: string | null) {
  if (!u) return undefined;
  return u.startsWith('http') ? u : `${API_BASE}${u}`;
}

export default function StoreCarouselBanner() {
  const router = useRouter();
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loaded, setLoaded] = useState(false);

  const load = React.useCallback(async () => {
    try {
      const r = await api.storeProducts(true);
      setProducts(r.products.slice(0, 10));
    } catch {
      // silent — carousel simply shows empty
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    React.useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <View style={styles.card} testID="home-store-carousel">
      <Pressable
        testID="store-carousel-header"
        onPress={() => router.push('/(tabs)/store' as any)}
        style={({ pressed }) => [styles.headerRow, { opacity: pressed ? 0.85 : 1 }]}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>LM STORE</Text>
          <Text style={styles.title}>Explore Products</Text>
        </View>
        <View style={styles.chevronPill}>
          <Text style={styles.chevronText}>See all</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.ink} />
        </View>
      </Pressable>

      {loaded && products.length === 0 ? (
        <View style={styles.emptyBox} testID="store-carousel-empty">
          <Text style={styles.emptyText}>New products coming soon ✨</Text>
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollRow}
          testID="store-carousel-scroll"
        >
          {products.map((p) => (
            <Pressable
              key={p.id}
              testID={`store-carousel-item-${p.id}`}
              onPress={() => router.push(`/store/product/${p.id}` as any)}
              style={({ pressed }) => [
                styles.mini,
                { opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <View style={styles.thumb}>
                {p.thumbnail_image_url ? (
                  <Image source={{ uri: fullImageUrl(p.thumbnail_image_url) }} style={styles.thumbImg} />
                ) : (
                  <Text style={styles.thumbEmoji}>{p.emoji || '📦'}</Text>
                )}
              </View>
              <Text style={styles.miniTitle} numberOfLines={2}>
                {p.title}
              </Text>
              <Text style={styles.miniPrice}>{p.price_display}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.butter.deep,
    backgroundColor: tones.butter.base,
    paddingVertical: spacing.md,
    ...shadow.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg,
  },
  eyebrow: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1.4, color: tones.butter.deep },
  title: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink, marginTop: 2 },
  chevronPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.ink,
    backgroundColor: '#FFFFFF',
  },
  chevronText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  scrollRow: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: 12 },
  mini: {
    width: 108,
    alignItems: 'center',
    padding: 8,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.butter.border,
    backgroundColor: '#FFFFFF',
  },
  thumb: {
    width: 84,
    height: 84,
    borderRadius: 12,
    backgroundColor: tones.butter.wash,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbEmoji: { fontSize: 40 },
  thumbImg: { width: '100%', height: '100%' },
  miniTitle: {
    marginTop: 6,
    fontFamily: font.bold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink,
    textAlign: 'center',
  },
  miniPrice: { marginTop: 2, fontFamily: font.extrabold, fontSize: 13, color: colors.ink },
  emptyBox: {
    marginTop: spacing.md,
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: tones.butter.wash,
    borderWidth: 1,
    borderColor: tones.butter.border,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: font.semibold,
    fontStyle: 'italic',
    fontSize: 13,
    color: colors.ink,
    opacity: 0.75,
  },
});
