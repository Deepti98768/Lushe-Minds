import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, StoreOrder } from '@/src/api';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

export default function OrderSuccessScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const [order, setOrder] = useState<StoreOrder | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.storeMyOrders();
        setOrder(r.orders.find((o) => o.id === orderId) ?? null);
      } finally {
        setLoading(false);
      }
    })();
  }, [orderId]);

  const onOpenLink = useCallback(async () => {
    if (!order?.digital_delivery_url) return;
    try {
      await Linking.openURL(order.digital_delivery_url);
    } catch {
      Alert.alert('Could not open the delivery link');
    }
  }, [order]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.sage.wash }]} testID="order-success-screen">
      <Stack.Screen options={{ title: 'Order Confirmed' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : !order ? (
          <Text style={styles.err}>Order not found.</Text>
        ) : (
          <>
            <View style={styles.hero}>
              <Text style={styles.heroEmoji}>🌸</Text>
              <Text style={styles.h1}>ORDER CONFIRMED</Text>
              <Text style={styles.sub}>Thank you — your item is ready to enjoy.</Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.eyebrow}>YOUR ORDER</Text>
              <View style={styles.itemRow}>
                <Text style={styles.itemEmoji}>{order.product_emoji || '📦'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{order.product_title}</Text>
                  <Text style={styles.itemMeta}>{order.amount_display}</Text>
                </View>
              </View>
              {order.digital_delivery_url ? (
                <PastelButton
                  tone="sage"
                  label="Download / Access your product"
                  onPress={onOpenLink}
                  testID="order-download-btn"
                  style={{ marginTop: spacing.md }}
                />
              ) : (
                <Text style={styles.pendingText}>Delivery link is being prepared. Please refresh.</Text>
              )}
            </View>

            <Pressable
              testID="order-view-all"
              onPress={() => router.push('/store/orders' as any)}
              style={styles.ghostBtn}
            >
              <Ionicons name="receipt-outline" size={16} color={colors.ink} />
              <Text style={styles.ghostText}>View all my orders</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: 20 },
  hero: { alignItems: 'center', marginTop: spacing.md, marginBottom: spacing.lg },
  heroEmoji: { fontSize: 64 },
  h1: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink, letterSpacing: 1, marginTop: 4 },
  sub: { fontFamily: font.regular, fontSize: 14, color: colors.mist, marginTop: 4 },
  card: {
    padding: spacing.lg,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.sage.border,
    ...shadow.soft,
  },
  eyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.4, color: colors.mist },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  itemEmoji: { fontSize: 34 },
  itemTitle: { fontFamily: font.extrabold, fontSize: 15, color: colors.ink },
  itemMeta: { fontFamily: font.semibold, fontSize: 12, color: colors.ink, opacity: 0.7, marginTop: 2 },
  pendingText: { marginTop: spacing.md, fontFamily: font.regular, fontSize: 12, color: colors.mist, fontStyle: 'italic' },
  ghostBtn: {
    marginTop: spacing.xl,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tones.sage.border,
    backgroundColor: '#FFFFFF',
  },
  ghostText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
});
