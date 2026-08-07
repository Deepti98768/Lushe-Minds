import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { api } from '@/src/api';

const SPECIAL_RE = /[!@#$%^&*()_+\-=]/;

function pwChecks(pw: string) {
  return {
    length: pw.length >= 8,
    number: /\d/.test(pw),
    special: SPECIAL_RE.test(pw),
  };
}

export default function ResetPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; dev_otp?: string }>();
  const email = typeof params.email === 'string' ? params.email : '';

  const [otp, setOtp] = useState(typeof params.dev_otp === 'string' ? params.dev_otp : '');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const checks = useMemo(() => pwChecks(pw), [pw]);
  const pwOk = checks.length && checks.number && checks.special;
  const matches = pw && pw === pw2;

  const verify = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      if (otp.replace(/\D/g, '').length !== 6) throw new Error('Enter the 6-digit OTP.');
      const r = await api.forgotPasswordVerify(email, otp.trim());
      setResetToken(r.reset_token);
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      const detail = msg.split(': ').slice(1).join(': ').trim();
      setError(detail || 'Invalid or expired code.');
    } finally {
      setBusy(false);
    }
  }, [email, otp]);

  const reset = useCallback(async () => {
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      if (!resetToken) throw new Error('Please verify the OTP first.');
      if (!pwOk) throw new Error('Please satisfy all password rules.');
      if (!matches) throw new Error('Passwords do not match.');
      const r = await api.forgotPasswordReset(resetToken, pw);
      setOk(r.message || 'Password updated. Redirecting…');
      setTimeout(() => router.replace('/auth/signin' as any), 1200);
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      const detail = msg.split(': ').slice(1).join(': ').trim();
      setError(detail || 'Could not reset password.');
    } finally {
      setBusy(false);
    }
  }, [matches, pw, pwOk, resetToken, router]);

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.blush.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerRow}>
            <Pressable
              testID="reset-back"
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <Text style={styles.title}>VERIFY & RESET</Text>
          </View>

          <Text style={styles.intro}>
            We sent a 6-digit code to <Text style={styles.emailBold}>{email || 'your email'}</Text>. Enter it below.
          </Text>

          <View style={styles.card}>
            <Text style={styles.label}>OTP · 6 digits</Text>
            <TextInput
              testID="reset-otp"
              value={otp}
              onChangeText={setOtp}
              placeholder="000000"
              placeholderTextColor={colors.mist}
              keyboardType="number-pad"
              maxLength={8}
              editable={!resetToken}
              style={[styles.input, styles.otpInput, resetToken ? { opacity: 0.55 } : null]}
            />

            {!resetToken ? (
              <Pressable
                testID="reset-verify-otp"
                onPress={verify}
                disabled={busy}
                style={[styles.primaryBtn, { backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, opacity: busy ? 0.6 : 1 }]}
              >
                {busy ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.primaryText}>Verify OTP</Text>}
              </Pressable>
            ) : (
              <View style={styles.verifiedRow} testID="reset-verified">
                <Ionicons name="checkmark-circle" size={18} color={tones.sage.deep} />
                <Text style={styles.verifiedText}>Code verified — set your new password.</Text>
              </View>
            )}

            {resetToken ? (
              <>
                <Text style={styles.label}>New password</Text>
                <View style={styles.pwRow}>
                  <TextInput
                    testID="reset-new-pw"
                    value={pw}
                    onChangeText={setPw}
                    placeholder="Create new password"
                    placeholderTextColor={colors.mist}
                    secureTextEntry={!showPw}
                    autoComplete="password-new"
                    style={[styles.input, { flex: 1 }]}
                  />
                  <Pressable
                    testID="reset-show-pw"
                    onPress={() => setShowPw((s) => !s)}
                    hitSlop={8}
                    style={styles.pwEye}
                  >
                    <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.mist} />
                  </Pressable>
                </View>

                <View style={styles.strengthWrap} testID="reset-strength">
                  <StrengthRow ok={checks.length} label="At least 8 characters" testID="strength-length" />
                  <StrengthRow ok={checks.number} label="Includes a number" testID="strength-number" />
                  <StrengthRow ok={checks.special} label="Includes a special char (!@#$%^&*)" testID="strength-special" />
                </View>

                <Text style={styles.label}>Confirm password</Text>
                <TextInput
                  testID="reset-confirm-pw"
                  value={pw2}
                  onChangeText={setPw2}
                  placeholder="Re-enter password"
                  placeholderTextColor={colors.mist}
                  secureTextEntry={!showPw}
                  autoComplete="password-new"
                  style={styles.input}
                />
                {pw2.length > 0 && !matches ? (
                  <Text style={styles.errorText}>Passwords do not match.</Text>
                ) : null}

                <Pressable
                  testID="reset-submit"
                  onPress={reset}
                  disabled={busy || !pwOk || !matches}
                  style={[styles.primaryBtn, {
                    backgroundColor: tones.sage.deep,
                    borderColor: tones.sage.deep,
                    opacity: busy || !pwOk || !matches ? 0.55 : 1,
                  }]}
                >
                  {busy ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.primaryText}>Reset password</Text>}
                </Pressable>
              </>
            ) : null}

            {ok ? <Text style={styles.notice} testID="reset-ok">{ok}</Text> : null}
            {error ? <Text style={styles.errorText} testID="reset-error">{error}</Text> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

function StrengthRow({ ok, label, testID }: { ok: boolean; label: string; testID: string }) {
  return (
    <View style={styles.strengthRow} testID={testID}>
      <View style={[styles.strengthDot, { backgroundColor: ok ? tones.sage.deep : tones.blush.wash, borderColor: ok ? tones.sage.deep : tones.blush.border }]}>
        {ok ? <Ionicons name="checkmark" size={12} color="#FFFFFF" /> : null}
      </View>
      <Text style={[styles.strengthLabel, ok && { color: colors.ink, fontFamily: font.bold }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  title: { fontFamily: font.extrabold, fontSize: 20, color: colors.ink },
  intro: { fontFamily: font.regular, fontSize: 14, color: colors.ink, lineHeight: 20, marginBottom: spacing.md, opacity: 0.85 },
  emailBold: { fontFamily: font.extrabold, color: colors.ink },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.blush.border, padding: spacing.lg, gap: spacing.md, ...shadow.soft,
  },
  label: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist, textTransform: 'uppercase' },
  input: {
    backgroundColor: tones.cream.wash, borderRadius: radius.lg, borderWidth: 1,
    borderColor: '#F0DFB7', paddingHorizontal: 14, paddingVertical: 12,
    fontFamily: font.semibold, fontSize: 15, color: colors.ink,
  },
  otpInput: { fontSize: 22, letterSpacing: 6, textAlign: 'center' },
  pwRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pwEye: {
    width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: tones.blush.border, backgroundColor: '#FFFFFF',
  },
  verifiedRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: tones.sage.wash, borderColor: tones.sage.deep, borderWidth: 1,
    padding: spacing.sm, borderRadius: radius.lg,
  },
  verifiedText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  strengthWrap: { gap: 6 },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  strengthDot: {
    width: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1,
  },
  strengthLabel: { fontFamily: font.semibold, fontSize: 12, color: colors.mist },
  primaryBtn: { paddingVertical: 14, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center' },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  notice: { fontFamily: font.semibold, fontSize: 13, color: '#2E7D5B', textAlign: 'center' },
  errorText: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', textAlign: 'center' },
});
