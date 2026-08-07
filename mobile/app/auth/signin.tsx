import React, { useCallback, useMemo, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { api } from '@/src/api';
import { useAuth } from '@/src/auth';

type Mode = 'signin' | 'signup';

const SPECIAL_RE = /[!@#$%^&*()_+\-=]/;

function pwChecks(pw: string) {
  return {
    length: pw.length >= 8,
    number: /\d/.test(pw),
    special: SPECIAL_RE.test(pw),
  };
}

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signInWithResponse, getDeviceId } = useAuth();

  const [mode, setMode] = useState<Mode>('signin');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [remember, setRemember] = useState(true);
  const [showPw, setShowPw] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');

  const checks = useMemo(() => pwChecks(password), [password]);
  const pwOk = checks.length && checks.number && checks.special;

  const submit = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signup') {
        if (!firstName.trim()) throw new Error('Please tell us your first name');
        if (!pwOk) throw new Error('Please satisfy all password rules.');
        const did = await getDeviceId();
        const res = await api.emailSignup({
          email: email.trim(),
          password,
          first_name: firstName.trim(),
          device_id: did,
        });
        await signInWithResponse(res, { remember });
        router.replace(res.is_new_user ? '/auth/interest-picker' : ('/(tabs)' as any));
      } else {
        const res = await api.emailLogin({ email: email.trim(), password });
        await signInWithResponse(res, { remember });
        router.replace('/(tabs)');
      }
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      if (msg.includes('409')) setError('That email is already registered. Try signing in instead.');
      else if (msg.includes('401')) setError('Invalid email or password.');
      else if (msg.includes('400')) {
        // Try to surface backend detail (e.g. password rule messages).
        const detail = msg.split(': ').slice(1).join(': ').trim();
        setError(detail || 'Please check your inputs.');
      } else if (msg.includes('422')) setError('Please check your email format.');
      else setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [email, password, firstName, mode, remember, pwOk, router, signInWithResponse, getDeviceId]);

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
              testID="signin-back"
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <Text style={styles.title}>WELCOME</Text>
          </View>

          {/* Sign in / Sign up toggle */}
          <View style={styles.modeRow} testID="signin-mode-toggle">
            {(['signin', 'signup'] as const).map((m) => {
              const active = mode === m;
              return (
                <Pressable
                  key={m}
                  testID={`mode-${m}`}
                  onPress={() => setMode(m)}
                  style={[
                    styles.modeBtn,
                    { backgroundColor: active ? tones.blush.deep : '#FFFFFF', borderColor: active ? tones.blush.deep : tones.blush.border },
                  ]}
                >
                  <Text style={styles.modeText}>{m === 'signin' ? 'Sign in' : 'Sign up'}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.formCard}>
            {mode === 'signup' ? (
              <TextInput
                testID="signin-first-name"
                value={firstName}
                onChangeText={setFirstName}
                placeholder="Your first name"
                placeholderTextColor={colors.mist}
                autoCapitalize="words"
                style={styles.input}
              />
            ) : null}

            <TextInput
              testID="signin-email"
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={colors.mist}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              style={styles.input}
            />

            <View style={styles.pwRow}>
              <TextInput
                testID="signin-password"
                value={password}
                onChangeText={setPassword}
                placeholder={mode === 'signup' ? 'Create password' : 'Password'}
                placeholderTextColor={colors.mist}
                secureTextEntry={!showPw}
                autoComplete={mode === 'signup' ? 'password-new' : 'password'}
                style={[styles.input, { flex: 1 }]}
              />
              <Pressable
                testID="signin-show-pw"
                onPress={() => setShowPw((s) => !s)}
                hitSlop={8}
                style={styles.pwEye}
              >
                <Ionicons name={showPw ? 'eye-off-outline' : 'eye-outline'} size={18} color={colors.mist} />
              </Pressable>
            </View>

            {mode === 'signup' ? (
              <View style={styles.strengthWrap} testID="signin-strength">
                <StrengthRow ok={checks.length} label="At least 8 characters" testID="strength-length" />
                <StrengthRow ok={checks.number} label="Includes a number" testID="strength-number" />
                <StrengthRow ok={checks.special} label="Includes a special char (!@#$%^&*)" testID="strength-special" />
              </View>
            ) : (
              <Pressable
                testID="signin-forgot-password"
                onPress={() => router.push('/auth/forgot-password' as any)}
                hitSlop={6}
                style={styles.forgotRow}
              >
                <Text style={styles.forgotText}>Forgot password?</Text>
              </Pressable>
            )}

            <Pressable
              testID="signin-remember"
              onPress={() => setRemember((r) => !r)}
              style={styles.rememberRow}
            >
              <View style={[styles.check, remember && styles.checkOn]}>
                {remember ? <Ionicons name="checkmark" size={14} color={colors.ink} /> : null}
              </View>
              <Text style={styles.rememberText}>Remember me on this device</Text>
            </Pressable>

            <PrimaryBtn
              testID="signin-submit"
              label={mode === 'signup' ? 'Create account' : 'Sign in'}
              onPress={submit}
              busy={busy}
              disabled={mode === 'signup' && !pwOk}
            />

            {error ? <Text style={styles.errorText} testID="signin-error">{error}</Text> : null}
          </View>

          <Pressable
            testID="signin-guest"
            onPress={() => router.replace('/(tabs)')}
            style={styles.ghostLink}
          >
            <Text style={styles.ghostLinkText}>Continue as guest</Text>
          </Pressable>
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

function PrimaryBtn({ label, onPress, busy, testID, disabled }: { label: string; onPress: () => void; busy: boolean; testID?: string; disabled?: boolean }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={busy || disabled}
      style={[styles.primaryBtn, {
        backgroundColor: tones.blush.deep,
        borderColor: tones.blush.deep,
        opacity: busy || disabled ? 0.55 : 1,
      }]}
    >
      {busy ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.primaryText}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink },
  modeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: tones.blush.border,
    marginBottom: spacing.md,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  modeText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.blush.border,
    padding: spacing.lg,
    gap: spacing.md,
    ...shadow.soft,
  },
  input: {
    backgroundColor: tones.cream.wash,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#F0DFB7',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: font.semibold,
    fontSize: 15,
    color: colors.ink,
  },
  pwRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pwEye: {
    width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: tones.blush.border, backgroundColor: '#FFFFFF',
  },
  strengthWrap: { gap: 6, marginTop: -4 },
  strengthRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  strengthDot: {
    width: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1,
  },
  strengthLabel: { fontFamily: font.semibold, fontSize: 12, color: colors.mist },
  forgotRow: { alignSelf: 'flex-end', padding: 4 },
  forgotText: { fontFamily: font.bold, fontSize: 13, color: colors.ink, textDecorationLine: 'underline' },
  rememberRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  check: {
    width: 20, height: 20, borderRadius: 5, borderWidth: 1, borderColor: tones.blush.border,
    backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
  },
  checkOn: { backgroundColor: tones.blush.base, borderColor: tones.blush.deep },
  rememberText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  primaryBtn: {
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  errorText: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', textAlign: 'center' },
  ghostLink: { alignSelf: 'center', marginTop: spacing.lg, padding: spacing.sm },
  ghostLinkText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textDecorationLine: 'underline' },
});
