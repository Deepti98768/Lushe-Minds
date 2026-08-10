/**
 * /booking/payment — DEV-mode Razorpay stand-in.
 *
 * TODO(razorpay-real): When Phase 8 flips RAZORPAY_KEY_ID/SECRET, replace this
 * dev-branch with the real Razorpay checkout:
 *   - Native (iOS/Android): `react-native-razorpay` (or the equivalent Expo
 *     module) — RazorpayCheckout.open({key, amount, order_id, prefill, ...})
 *     resolves with { razorpay_order_id, razorpay_payment_id, razorpay_signature }.
 *   - Web fallback: use the Razorpay <script src="https://checkout.razorpay.com/v1/checkout.js" />
 *     inside a WebView / plain window handler.
 * Then call api.verifyPayment(bookingId, {...}) exactly as we do below.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api } from '@/src/api';
import { clearSelection } from '@/src/bookingStore';
import { formatInrFromPaise } from '@/src/bookingUtils';
import { openRazorpayCheckout, isRazorpayWebSupported } from '@/src/razorpay';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

function generateDevPaymentId(): string {
  // A pseudo-Razorpay payment id — matches `pay_dev_<hex>` shape.
  const hex = Array.from({ length: 24 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('');
  return `pay_dev_${hex}`;
}

export default function PaymentScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user: authUser } = useAuth();
  const { bookingId, orderId, amountPaise, isDev } = useLocalSearchParams<{
    bookingId: string;
    orderId: string;
    amountPaise: string;
    isDev: string;
  }>();

  const amt = Number(amountPaise || '0');
  const isDevMode = isDev === '1';
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [discountPaise, setDiscountPaise] = useState(0);
  const [basePaise, setBasePaise] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.getBooking(bookingId);
        setDiscountPaise(Number(r.booking.subscription_discount_paise ?? 0));
        setBasePaise(Number(r.booking.base_amount_paise ?? r.booking.amount_paise ?? 0));
      } catch {
        // silent — the amount from query is already correct
      }
    })();
  }, [bookingId]);

  const pay = useCallback(async () => {
    setBusy(true);
    setErr(null);
    try {
      if (isDevMode) {
        // Dev-mode fallback (no keys configured): fake payment id + magic signature.
        const payment_id = generateDevPaymentId();
        await api.verifyPayment(bookingId, {
          razorpay_order_id: orderId,
          razorpay_payment_id: payment_id,
          razorpay_signature: 'dev_success',
        });
      } else if (isRazorpayWebSupported()) {
        // Real Razorpay via the web checkout widget.
        // Fetch the checkout key_id fresh from the booking record.
        const r = await api.getBooking(bookingId);
        const keyId = (r.booking as any).razorpay_key_id as string | undefined;
        // Note: `key_id` isn't stored on the booking — pull from state via the
        // original response. Use the public env key as a fallback.
        const publicKey = process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID || keyId || '';
        if (!publicKey) {
          setErr('Payment gateway is not configured. Please try again in a moment.');
          setBusy(false);
          return;
        }
        const paymentResult = await openRazorpayCheckout({
          keyId: publicKey,
          orderId,
          amountPaise: amt,
          name: 'LUSHE MINDS',
          description: 'LM Consult session',
          prefill: {
            name: [authUser?.first_name, authUser?.last_name].filter(Boolean).join(' '),
            email: authUser?.email || undefined,
            contact: authUser?.phone || undefined,
          },
          themeColor: '#F4BEC3',
        });
        await api.verifyPayment(bookingId, paymentResult);
      } else {
        setErr('Real Razorpay checkout on native Expo Go is coming next. Please use the web preview to pay in test mode.');
        setBusy(false);
        return;
      }
      await clearSelection();
      router.replace(`/booking/success?bookingId=${encodeURIComponent(bookingId)}` as any);
    } catch (e: any) {
      setErr(e?.message ?? 'Payment could not be verified. Please retry.');
    } finally {
      setBusy(false);
    }
  }, [amt, authUser, bookingId, orderId, isDevMode, router]);

  return (
    <View style={{ flex: 1, backgroundColor: tones.peach.wash }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.md,
          paddingBottom: 140,
        }}
      >
        <View style={styles.headerRow}>
          <Pressable
            testID="payment-back"
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: tones.peach.base, borderColor: tones.peach.deep }]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
          <Text style={styles.stepText}>Payment</Text>
        </View>

        <Text style={styles.title}>COMPLETE YOUR PAYMENT</Text>

        {isDevMode ? (
          <View style={[styles.devChip, { backgroundColor: tones.butter.base, borderColor: tones.butter.deep }]} testID="payment-dev-chip">
            <Text style={styles.devChipText}>🛠️  DEV MODE — no real payment will be charged</Text>
          </View>
        ) : null}

        <View style={[styles.amountCard, { backgroundColor: tones.peach.base, borderColor: tones.peach.deep }]}>
          <Text style={styles.amountLabel}>AMOUNT</Text>
          <Text style={styles.amountBig} testID="payment-amount">
            {formatInrFromPaise(amt)}
          </Text>
          {discountPaise > 0 ? (
            <View style={styles.discountRow} testID="payment-lm-plus-discount">
              <Text style={styles.discountSub}>
                Base: {formatInrFromPaise(basePaise)} · LM PLUS 20% off: -{formatInrFromPaise(discountPaise)} ✨
              </Text>
            </View>
          ) : null}
          <Text style={styles.amountFine}>Order: {orderId?.slice(0, 22)}…</Text>
        </View>

        {err ? (
          <View style={styles.errCard} testID="payment-error">
            <Ionicons name="alert-circle-outline" size={16} color="#B04747" />
            <Text style={styles.errText}>{err}</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
        <Pressable
          testID="payment-pay"
          onPress={pay}
          disabled={busy}
          style={[
            styles.cta,
            { backgroundColor: tones.peach.deep, borderColor: tones.peach.deep, opacity: busy ? 0.7 : 1 },
          ]}
        >
          {busy ? (
            <ActivityIndicator color={colors.ink} />
          ) : (
            <>
              <Text style={styles.ctaText}>Pay {formatInrFromPaise(amt)}</Text>
              <Ionicons name="lock-closed" size={14} color={colors.ink} />
            </>
          )}
        </Pressable>

        <Pressable
          testID="payment-cancel"
          onPress={() => router.back()}
          style={styles.linkBtn}
        >
          <Text style={styles.linkText}>Cancel and return</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  stepText: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.8, color: colors.mist },
  title: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink, marginTop: spacing.lg },
  devChip: {
    marginTop: spacing.md, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: 999, borderWidth: 1,
  },
  devChipText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },

  amountCard: {
    marginTop: spacing.xl, borderRadius: radius.xl, borderWidth: 1,
    padding: spacing.xl, alignItems: 'center', ...shadow.soft,
  },
  amountLabel: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.8, color: colors.mist },
  amountBig: { fontFamily: font.extrabold, fontSize: 44, color: colors.ink, marginTop: 6 },
  amountFine: { fontFamily: font.semibold, fontSize: 11, color: colors.mist, marginTop: 8 },
  discountRow: { marginTop: 6 },
  discountSub: { fontFamily: font.semibold, fontSize: 12, color: colors.ink, opacity: 0.85 },

  errCard: {
    marginTop: spacing.md, padding: 12, borderRadius: radius.lg,
    backgroundColor: '#FFF5F5', borderWidth: 1, borderColor: '#E5B4B4',
    flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  errText: { flex: 1, fontFamily: font.semibold, fontSize: 13, color: '#B04747' },

  footer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#FFFFFF',
    borderTopWidth: 1, borderTopColor: tones.peach.border,
    paddingHorizontal: spacing.lg, paddingTop: spacing.md,
  },
  cta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingVertical: 14, borderRadius: radius.pill, borderWidth: 1,
  },
  ctaText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  linkBtn: { marginTop: 8, paddingVertical: 8, alignItems: 'center' },
  linkText: {
    fontFamily: font.semibold, fontSize: 13, color: colors.mist, textDecorationLine: 'underline',
  },
});
