import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, API_BASE, StoreProduct } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

function fullImageUrl(u?: string | null) {
  if (!u) return undefined;
  return u.startsWith('http') ? u : `${API_BASE}${u}`;
}

export default function ProductDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signedIn } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.storeProduct(id);
      setProduct(r.product);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load product.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const onBuy = useCallback(() => {
    if (!signedIn) {
      router.push('/auth/welcome' as any);
      return;
    }
    router.push(`/store/checkout/${id}` as any);
  }, [id, router, signedIn]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.butter.wash }]} testID="product-detail-screen">
      <Stack.Screen options={{ title: 'Product' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="product-back">
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : error || !product ? (
          <Text style={styles.err}>{error ?? 'Product not found.'}</Text>
        ) : (
          <>
            <View style={styles.heroCard}>
              {product.thumbnail_image_url ? (
                <Image source={{ uri: fullImageUrl(product.thumbnail_image_url) }} style={styles.heroImg} />
              ) : (
                <Text style={styles.heroEmoji}>{product.emoji || '📦'}</Text>
              )}
            </View>

            <Text style={styles.title}>{product.title}</Text>
            <Text style={styles.price}>{product.price_display}</Text>
            <Text style={styles.desc}>{product.description}</Text>

            <PastelButton
              tone="butter"
              label="Buy Now"
              onPress={onBuy}
              testID="product-buy-btn"
              style={{ marginTop: spacing.lg }}
            />
            <Text style={styles.deliveryNote}>Digital delivery — you&rsquo;ll get an instant download link.</Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: 20 },
  heroCard: {
    height: 240,
    borderRadius: radius.xl,
    backgroundColor: tones.butter.base,
    borderWidth: 1,
    borderColor: tones.butter.deep,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...shadow.card,
  },
  heroEmoji: { fontSize: 96 },
  heroImg: { width: '100%', height: '100%' },
  title: { fontFamily: font.extrabold, fontSize: 24, color: colors.ink, marginTop: spacing.lg },
  price: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink, marginTop: 6 },
  desc: { fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: colors.ink, opacity: 0.8, marginTop: spacing.md },
  deliveryNote: {
    marginTop: spacing.sm,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
