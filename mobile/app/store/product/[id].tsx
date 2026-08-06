import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Dimensions, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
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

function ProductGallery({ product }: { product: StoreProduct }) {
  const width = Dimensions.get('window').width - 48; // account for lg padding
  const imgs = useMemo(() => {
    const arr = (product.image_urls && product.image_urls.length > 0)
      ? product.image_urls
      : product.thumbnail_image_url ? [product.thumbnail_image_url] : [];
    return arr;
  }, [product.image_urls, product.thumbnail_image_url]);
  const [idx, setIdx] = useState(0);

  if (imgs.length === 0) {
    return (
      <View style={styles.galleryWrap} testID="product-gallery">
        <View style={[styles.gallerySlide, { width }]}>
          <Text style={styles.galleryEmoji}>{product.emoji || '📦'}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.galleryWrap} testID="product-gallery">
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const i = Math.round(e.nativeEvent.contentOffset.x / width);
          setIdx(i);
        }}
      >
        {imgs.map((u, i) => (
          <View key={`${u}-${i}`} style={[styles.gallerySlide, { width }]}>
            <Image source={{ uri: fullImageUrl(u) }} style={styles.gallerySlideImg} />
          </View>
        ))}
      </ScrollView>
      {imgs.length > 1 ? (
        <View style={styles.dotsRow} testID="product-gallery-dots">
          {imgs.map((_, i) => (
            <View key={i} style={[styles.dot, i === idx && styles.dotActive]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export default function ProductDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signedIn } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [owned, setOwned] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.storeProduct(id);
      setProduct(r.product);
      // Also probe whether the current user already owns this product so we
      // can flip the CTA to "Play in App".
      if (signedIn) {
        try {
          const my = await api.storeMyOrders();
          const owned = (my.orders || []).some((o) => o.product_id === id && (o.status === 'confirmed' || o.status === 'fulfilled'));
          setOwned(owned);
        } catch { setOwned(false); }
      }
    } catch (e: any) {
      setError(e?.message ?? 'Could not load product.');
    } finally {
      setLoading(false);
    }
  }, [id, signedIn]);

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

  const onPlay = useCallback(() => {
    if (!product) return;
    router.push(`/store/play/${id}?title=${encodeURIComponent(product.title)}` as any);
  }, [id, product, router]);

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
            <ProductGallery product={product} />

            <Text style={styles.title}>{product.title}</Text>
            <Text style={styles.price}>{product.price_display}</Text>
            <Text style={styles.desc}>{product.description}</Text>

            {owned ? (
              <PastelButton
                tone="dustyLilac"
                label="▶️  Play in App"
                onPress={onPlay}
                testID="product-play-btn"
                style={{ marginTop: spacing.lg }}
              />
            ) : (
              <PastelButton
                tone="butter"
                label="Buy Now"
                onPress={onBuy}
                testID="product-buy-btn"
                style={{ marginTop: spacing.lg }}
              />
            )}
            <Text style={styles.deliveryNote}>
              {owned
                ? 'You own this. Tap Play in App to open your item instantly.'
                : 'Digital delivery — play in-app the moment payment succeeds.'}
            </Text>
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
  galleryWrap: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: tones.butter.deep,
    ...shadow.card,
  },
  gallerySlide: {
    height: 240,
    backgroundColor: tones.butter.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gallerySlideImg: { width: '100%', height: '100%' },
  galleryEmoji: { fontSize: 96 },
  dotsRow: {
    position: 'absolute', bottom: 8, left: 0, right: 0,
    flexDirection: 'row', justifyContent: 'center', gap: 4,
  },
  dot: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
  dotActive: { backgroundColor: '#FFFFFF', width: 16 },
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
