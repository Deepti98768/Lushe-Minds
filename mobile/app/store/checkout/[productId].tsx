import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, StoreProduct } from '@/src/api';
import { useAuth } from '@/src/auth';
import { formatInrFromPaise } from '@/src/bookingUtils';
import { openRazorpayCheckout, isRazorpayWebSupported } from '@/src/razorpay';
import { isRazorpayTestMode } from '@/src/razorpayMode';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

function generateDevPaymentId(): string {
  const hex = Array.from({ length: 24 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `pay_dev_${hex}`;
}

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user: authUser } = useAuth();
  const { productId } = useLocalSearchParams<{ productId: string }>();
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [loadingProduct, setLoadingProduct] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.storeProduct(productId);
        setProduct(r.product);
      } catch (e: any) {
        setError(e?.message ?? 'Could not load product.');
      } finally {
        setLoadingProduct(false);
      }
    })();
  }, [productId]);

  const onPay = useCallback(async () => {
    setProcessing(true);
    setError(null);
    try {
      const created = await api.storeCreateOrder(productId);
      const rzp = created.razorpay;
      let paymentPayload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
      if (rzp.is_dev_mode) {
        paymentPayload = {
          razorpay_order_id: rzp.order_id,
          razorpay_payment_id: generateDevPaymentId(),
          razorpay_signature: 'dev_success',
        };
      } else if (isRazorpayWebSupported()) {
        paymentPayload = await openRazorpayCheckout({
          keyId: rzp.key_id,
          orderId: rzp.order_id,
          amountPaise: rzp.amount_paise,
          currency: rzp.currency,
          name: 'LUSHE MINDS · LM Store',
          description: product?.title,
          prefill: {
            name: [authUser?.first_name, authUser?.last_name].filter(Boolean).join(' '),
            email: authUser?.email || undefined,
            contact: authUser?.phone || undefined,
          },
          themeColor: '#F5DE84',
        });
      } else {
        throw new Error('Real Razorpay checkout on native Expo Go is coming next. Please use the web preview to pay in test mode.');
      }
      const verified = await api.storeVerifyOrder(created.order.id, paymentPayload);
      router.replace(`/store/success/${verified.order.id}` as any);
    } catch (e: any) {
      setError(e?.message ?? 'Payment could not be completed.');
    } finally {
      setProcessing(false);
    }
  }, [authUser, product, productId, router]);

  const discountPaise = product && product.price_paise > 0 ? undefined : 0; // placeholder — real values in order response

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.butter.wash }]} testID="checkout-screen">
      <Stack.Screen options={{ title: 'Checkout' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="checkout-back">
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>CHECKOUT</Text>

        {loadingProduct ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : !product ? (
          <Text style={styles.err}>{error ?? 'Product not found.'}</Text>
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.eyebrow}>ORDER SUMMARY</Text>
              <View style={styles.itemRow}>
                <Text style={styles.itemEmoji}>{product.emoji || '📦'}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemTitle}>{product.title}</Text>
                </View>
                <Text style={styles.itemPrice}>{product.price_display}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Total</Text>
                <Text style={styles.summaryTotal}>{product.price_display}</Text>
              </View>
              <Text style={styles.lmPlusNote}>
                LM PLUS members save 15% ✨ Discount applied at payment if active.
              </Text>
            </View>

            {isRazorpayTestMode() ? (
              <View style={styles.devChip} testID="checkout-dev-chip">
                <Text style={styles.devChipText}>🔐  Razorpay Test Mode · use test card 4111 1111 1111 1111</Text>
              </View>
            ) : (
              <View style={[styles.devChip, { backgroundColor: '#EEF6EE', borderColor: '#B9DDB6' }]} testID="checkout-secure-chip">
                <Text style={[styles.devChipText, { color: '#2F5E3E' }]}>🔒  Secure payment by Razorpay</Text>
              </View>
            )}

            {error ? (
              <View style={styles.errCard} testID="checkout-error">
                <Ionicons name="alert-circle-outline" size={16} color="#B04747" />
                <Text style={styles.errText}>{error}</Text>
              </View>
            ) : null}

            <PastelButton
              tone="butter"
              label={processing ? 'Processing…' : `Pay ${formatInrFromPaise(product.price_paise)}`}
              onPress={onPay}
              disabled={processing}
              testID="checkout-pay-btn"
              style={{ marginTop: spacing.lg }}
            />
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
  h1: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink, letterSpacing: 1 },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: 20 },
  card: {
    marginTop: spacing.lg,
    padding: spacing.lg,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.butter.border,
    ...shadow.soft,
  },
  eyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.4, color: colors.mist },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  itemEmoji: { fontSize: 34 },
  itemTitle: { fontFamily: font.semibold, fontSize: 15, color: colors.ink },
  itemPrice: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  divider: { height: 1, backgroundColor: tones.butter.border, marginVertical: spacing.md },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  summaryLabel: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  summaryTotal: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink },
  lmPlusNote: {
    marginTop: spacing.sm,
    fontFamily: font.regular,
    fontSize: 11,
    fontStyle: 'italic',
    color: colors.mist,
  },
  devChip: {
    marginTop: spacing.md,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: tones.butter.base,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tones.butter.deep,
  },
  devChipText: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
  errCard: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEE',
    borderRadius: 10,
    padding: 10,
  },
  errText: { flex: 1, fontFamily: font.semibold, fontSize: 12, color: '#B04747' },
});
