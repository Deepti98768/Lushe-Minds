import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api, StoreOrder } from '@/src/api';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

export default function MyOrdersScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [orders, setOrders] = useState<StoreOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.storeMyOrders();
      setOrders(r.orders);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openLink = useCallback(async (url: string | null) => {
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Could not open the delivery link');
    }
  }, []);

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.butter.wash }]} testID="my-orders-screen">
      <Stack.Screen options={{ title: 'My Orders' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="my-orders-back">
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>MY ORDERS</Text>

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={styles.err}>{error}</Text>
        ) : orders.length === 0 ? (
          <Text style={styles.empty}>No orders yet.</Text>
        ) : (
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            {orders.map((o) => (
              <View key={o.id} style={styles.card} testID={`my-order-${o.id}`}>
                <View style={styles.headerRow}>
                  <Text style={styles.itemEmoji}>{o.product_emoji || '📦'}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{o.product_title}</Text>
                    <Text style={styles.itemMeta}>{o.amount_display} · {o.status}</Text>
                  </View>
                </View>
                {(o.status === 'confirmed' || o.status === 'fulfilled') ? (
                  <Pressable
                    testID={`my-order-play-${o.id}`}
                    onPress={() =>
                      router.push(
                        `/store/play/${o.product_id}?title=${encodeURIComponent(o.product_title || 'Now Playing')}` as any,
                      )
                    }
                    style={styles.linkBtn}
                  >
                    <Ionicons name="play" size={14} color={colors.ink} />
                    <Text style={styles.linkText}>Play / Open in App</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  h1: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink, letterSpacing: 1 },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: 20 },
  empty: { fontFamily: font.regular, fontSize: 13, color: colors.mist, marginTop: 20, fontStyle: 'italic', textAlign: 'center' },
  card: {
    padding: spacing.md,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.butter.border,
    ...shadow.soft,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  itemEmoji: { fontSize: 28 },
  itemTitle: { fontFamily: font.extrabold, fontSize: 14, color: colors.ink },
  itemMeta: { fontFamily: font.semibold, fontSize: 11, color: colors.ink, opacity: 0.7, marginTop: 2 },
  linkBtn: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tones.butter.deep,
    backgroundColor: tones.butter.base,
  },
  linkText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
});
