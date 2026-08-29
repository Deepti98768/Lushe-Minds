import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, Subscription } from '@/src/api';
import { useAuth } from '@/src/auth';
import { openRazorpayCheckout, isRazorpayWebSupported } from '@/src/razorpay';
import { isRazorpayTestMode } from '@/src/razorpayMode';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

const BENEFITS: { emoji: string; label: string }[] = [
  { emoji: '🛍️', label: '15% off all LM Store purchases' },
  { emoji: '📚', label: 'Exclusive content library (meditations, worksheets, guides)' },
  { emoji: '⭐', label: 'LM Plus badge on your forum posts & replies' },
  { emoji: '🎁', label: 'Early access to new store products (48-hour window)' },
];

export default function SubscriptionPlanScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signedIn, hydrated, user: authUser } = useAuth();
  const [sub, setSub] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!hydrated || !signedIn) {
      setSub(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const r = await api.subscriptionMe();
      setSub(r.subscription);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load subscription status.');
    } finally {
      setLoading(false);
    }
  }, [hydrated, signedIn]);

  useEffect(() => {
    load();
  }, [load]);

  const onSubscribe = useCallback(async () => {
    if (!signedIn) {
      router.push('/auth/welcome' as any);
      return;
    }
    setProcessing(true);
    setError(null);
    try {
      const order = await api.subscriptionCreateOrder();
      const rzp = order.razorpay;
      let paymentPayload: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
      if (rzp.is_dev_mode) {
        paymentPayload = {
          razorpay_order_id: rzp.order_id,
          razorpay_payment_id: `pay_dev_${Date.now()}`,
          razorpay_signature: 'dev_success',
        };
      } else if (isRazorpayWebSupported()) {
        paymentPayload = await openRazorpayCheckout({
          keyId: rzp.key_id,
          orderId: rzp.order_id,
          amountPaise: rzp.amount_paise,
          currency: rzp.currency,
          name: 'LUSHE MINDS · LM PLUS',
          description: 'LM PLUS monthly subscription',
          prefill: {
            name: [authUser?.first_name, authUser?.last_name].filter(Boolean).join(' '),
            email: authUser?.email || undefined,
            contact: authUser?.phone || undefined,
          },
          themeColor: '#B9A4CB',
        });
      } else {
        throw new Error('Real Razorpay checkout on native Expo Go is coming next. Please use the web preview to pay in test mode.');
      }
      const r = await api.subscriptionVerify(paymentPayload);
      setSub(r.subscription);
      Alert.alert(
        'Welcome to LM PLUS ✨',
        `You now have full LM PLUS access.\nRenews in ${r.subscription.days_remaining} days.`,
      );
    } catch (e: any) {
      setError(e?.message ?? 'Payment could not be completed.');
    } finally {
      setProcessing(false);
    }
  }, [authUser, router, signedIn]);

  const isActive = !!sub?.is_active;

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + spacing.md, backgroundColor: tones.dustyLilac.wash },
      ]}
      testID="subscription-plan-screen"
    >
      <Stack.Screen options={{ title: 'LM PLUS' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="sub-back">
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>LM PLUS</Text>
        <Text style={styles.sub}>Recurring monthly membership — cancel anytime. Renews at ₹399 every 30 days.</Text>

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : isActive ? (
          <View
            style={[styles.card, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}
            testID="sub-active-card"
          >
            <Text style={styles.eyebrow}>YOU&rsquo;RE LM PLUS ✨</Text>
            <Text style={styles.priceRow}>
              Renews in <Text style={styles.priceBold}>{sub!.days_remaining} days</Text>
            </Text>
            <View style={styles.benefits}>
              {BENEFITS.map((b) => (
                <View key={b.label} style={styles.benefitRow}>
                  <Text style={styles.benefitEmoji}>{b.emoji}</Text>
                  <Text style={styles.benefitText}>{b.label}</Text>
                </View>
              ))}
            </View>
            <PastelButton
              tone="dustyLilac"
              label={processing ? 'Extending…' : 'Extend membership'}
              onPress={onSubscribe}
              disabled={processing}
              testID="sub-extend-btn"
              style={{ marginTop: spacing.md }}
            />
            <PastelButton
              tone="dustyLilac"
              variant="secondary"
              label="📚 Open Content Library"
              onPress={() => router.push('/plus/content-library' as any)}
              testID="sub-open-library"
              style={{ marginTop: spacing.sm }}
            />
          </View>
        ) : (
          <View
            style={[styles.card, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
            testID="sub-inactive-card"
          >
            <Text style={styles.planTitle}>LM PLUS</Text>
            <Text style={styles.price}>
              ₹399 <Text style={styles.pricePeriod}>/ month</Text>
            </Text>
            <Text style={styles.priceHint}>Recurring monthly membership · auto-renews · cancel anytime.</Text>
            <View style={styles.benefits}>
              {BENEFITS.map((b) => (
                <View key={b.label} style={styles.benefitRow}>
                  <Text style={styles.benefitEmoji}>{b.emoji}</Text>
                  <Text style={styles.benefitText}>{b.label}</Text>
                </View>
              ))}
            </View>
            <PastelButton
              tone="blush"
              label={processing ? 'Processing…' : 'Become an LM PLUS member'}
              onPress={onSubscribe}
              disabled={processing}
              testID="sub-subscribe-btn"
              style={{ marginTop: spacing.md }}
            />
            {isRazorpayTestMode() ? (
              <Text style={styles.devHint}>Razorpay Test Mode · test card 4111 1111 1111 1111.</Text>
            ) : (
              <Text style={styles.devHint}>🔒 Secure payment by Razorpay.</Text>
            )}
          </View>
        )}

        {error ? (
          <Text style={styles.errorText} testID="sub-error">
            {error}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  h1: { fontFamily: font.extrabold, fontSize: 30, letterSpacing: 2, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.mist, marginTop: 4 },
  card: {
    marginTop: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    ...shadow.card,
  },
  planTitle: {
    fontFamily: font.extrabold,
    fontSize: 22,
    letterSpacing: 2,
    color: colors.ink,
  },
  price: {
    fontFamily: font.extrabold,
    fontSize: 36,
    color: colors.ink,
    marginTop: 4,
  },
  pricePeriod: { fontFamily: font.semibold, fontSize: 14, color: colors.ink, opacity: 0.7 },
  priceHint: {
    fontFamily: font.regular,
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink,
    opacity: 0.7,
    marginTop: 4,
  },
  eyebrow: { fontFamily: font.bold, fontSize: 12, letterSpacing: 1.4, color: colors.ink },
  priceRow: { fontFamily: font.semibold, fontSize: 16, color: colors.ink, marginTop: 6 },
  priceBold: { fontFamily: font.extrabold },
  benefits: { marginTop: spacing.md, gap: 8 },
  benefitRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  benefitEmoji: { fontSize: 18 },
  benefitText: { flex: 1, fontFamily: font.semibold, fontSize: 14, lineHeight: 20, color: colors.ink },
  devHint: {
    marginTop: spacing.sm,
    fontFamily: font.regular,
    fontSize: 11,
    color: colors.mist,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  errorText: {
    marginTop: spacing.md,
    fontFamily: font.semibold,
    fontSize: 13,
    color: '#B04747',
  },
});
