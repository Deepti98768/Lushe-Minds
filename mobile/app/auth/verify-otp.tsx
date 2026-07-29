import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { api } from '@/src/api';
import { useAuth } from '@/src/auth';

export default function VerifyOtpScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signInWithResponse, getDeviceId } = useAuth();
  const params = useLocalSearchParams<{ phone?: string; mode?: string; first_name?: string }>();
  const phone = (params.phone as string) || '';
  const firstName = (params.first_name as string) || '';

  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const inputs = useRef<Array<TextInput | null>>([]);

  const code = useMemo(() => digits.join(''), [digits]);

  const submit = useCallback(
    async (fullCode: string) => {
      setBusy(true);
      setError(null);
      try {
        const did = await getDeviceId();
        const res = await api.phoneVerifyOtp({
          phone,
          code: fullCode,
          first_name: firstName || undefined,
          device_id: did,
        });
        await signInWithResponse(res);
        router.replace(res.is_new_user ? '/auth/interest-picker' : ('/(tabs)' as any));
      } catch (e: any) {
        const msg = String(e?.message ?? '');
        setError(msg.includes('401') ? 'That code is invalid or expired.' : 'Something went wrong.');
        setDigits(['', '', '', '', '', '']);
        setTimeout(() => inputs.current[0]?.focus(), 60);
      } finally {
        setBusy(false);
      }
    },
    [phone, firstName, router, signInWithResponse, getDeviceId],
  );

  const handleChange = (idx: number, val: string) => {
    const cleaned = val.replace(/\D/g, '').slice(0, 1);
    setDigits((prev) => {
      const next = [...prev];
      next[idx] = cleaned;
      const full = next.join('');
      if (cleaned && idx < 5) inputs.current[idx + 1]?.focus();
      if (full.length === 6 && next.every((d) => d !== '')) {
        // auto-submit on 6th digit
        setTimeout(() => submit(full), 60);
      }
      return next;
    });
  };

  const handleKey = (idx: number, key: string) => {
    if (key === 'Backspace' && !digits[idx] && idx > 0) {
      inputs.current[idx - 1]?.focus();
    }
  };

  const resend = useCallback(async () => {
    if (!phone) return;
    setResending(true);
    setError(null);
    try {
      await api.phoneSendOtp({ phone });
    } catch {
      setError('Could not resend code.');
    } finally {
      setResending(false);
    }
  }, [phone]);

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.blush.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerRow}>
            <Pressable
              testID="verify-back"
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>VERIFY YOUR PHONE</Text>
              <Text style={styles.title}>Enter the 6-digit code</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.subline}>
              We sent it to <Text style={styles.phone}>{phone}</Text>
            </Text>

            <View style={styles.otpRow}>
              {digits.map((d, i) => (
                <TextInput
                  key={i}
                  ref={(r) => {
                    inputs.current[i] = r;
                  }}
                  testID={`otp-digit-${i}`}
                  value={d}
                  onChangeText={(v) => handleChange(i, v)}
                  onKeyPress={(e) => handleKey(i, e.nativeEvent.key)}
                  keyboardType="number-pad"
                  maxLength={1}
                  autoFocus={i === 0}
                  style={[styles.digit, d ? styles.digitFilled : null]}
                />
              ))}
            </View>

            <View style={[styles.devHint, { backgroundColor: tones.butter.wash, borderColor: tones.butter.deep }]} testID="otp-dev-hint">
              <Text style={styles.devHintText}>Dev mode: use 000000</Text>
            </View>

            {busy ? <ActivityIndicator style={{ marginTop: spacing.md }} color={colors.mist} /> : null}
            {error ? <Text style={styles.errorText} testID="otp-error">{error}</Text> : null}

            <Pressable
              testID="otp-submit"
              onPress={() => code.length === 6 && submit(code)}
              disabled={code.length !== 6 || busy}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: code.length === 6 ? tones.blush.deep : '#F1E6E8',
                  borderColor: tones.blush.deep,
                  opacity: code.length === 6 && !busy ? 1 : 0.6,
                },
              ]}
            >
              <Text style={styles.primaryText}>Verify</Text>
            </Pressable>

            <Pressable
              testID="otp-resend"
              onPress={resend}
              disabled={resending}
              style={{ alignSelf: 'center', marginTop: spacing.md }}
            >
              <Text style={styles.resendText}>
                {resending ? 'Sending…' : 'Resend code'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  eyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: colors.mist },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.blush.border,
    padding: spacing.lg,
    ...shadow.soft,
  },
  subline: { fontFamily: font.regular, fontSize: 14, color: colors.ink, textAlign: 'center', marginBottom: spacing.md },
  phone: { fontFamily: font.bold, color: colors.ink },
  otpRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginBottom: spacing.md },
  digit: {
    width: 44,
    height: 54,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: tones.blush.border,
    backgroundColor: tones.cream.wash,
    textAlign: 'center',
    fontFamily: font.extrabold,
    fontSize: 22,
    color: colors.ink,
  },
  digitFilled: { borderColor: tones.blush.deep, backgroundColor: '#FFFFFF' },
  devHint: {
    marginTop: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'center',
  },
  devHintText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  primaryBtn: {
    marginTop: spacing.lg,
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  errorText: { marginTop: spacing.sm, fontFamily: font.semibold, fontSize: 13, color: '#B04747', textAlign: 'center' },
  resendText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textDecorationLine: 'underline' },
});
