import React, { useCallback, useState } from 'react';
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
type Provider = 'phone' | 'email' | 'google';

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signInWithResponse, getDeviceId } = useAuth();

  const [mode, setMode] = useState<Mode>('signin');
  const [provider, setProvider] = useState<Provider>('phone');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Email
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');

  // Phone
  const [phone, setPhone] = useState('');

  const emailSubmit = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signup') {
        if (!firstName.trim()) throw new Error('Please tell us your first name');
        const did = await getDeviceId();
        const res = await api.emailSignup({
          email: email.trim(),
          password,
          first_name: firstName.trim(),
          device_id: did,
        });
        await signInWithResponse(res);
        router.replace(res.is_new_user ? '/auth/interest-picker' : ('/(tabs)' as any));
      } else {
        const res = await api.emailLogin({ email: email.trim(), password });
        await signInWithResponse(res);
        router.replace('/(tabs)');
      }
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      if (msg.includes('409')) setError('That email is already registered. Try signing in instead.');
      else if (msg.includes('401')) setError('Invalid email or password.');
      else if (msg.includes('422')) setError('Please check your email format and password (min 8 chars).');
      else setError('Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [email, password, firstName, mode, router, signInWithResponse, getDeviceId]);

  const phoneSubmit = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const digits = phone.replace(/[^\d+]/g, '');
      if (!digits) throw new Error('Please enter your phone number');
      await api.phoneSendOtp({ phone: digits });
      router.push({
        pathname: '/auth/verify-otp',
        params: { phone: digits, mode, first_name: firstName },
      } as any);
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      setError(msg.includes('400') ? 'Please enter a valid phone number.' : 'Could not send code.');
    } finally {
      setBusy(false);
    }
  }, [phone, mode, firstName, router]);

  const googleSubmit = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const devEmail = email.trim() || `guest+${Date.now()}@lushemindsapp.com`;
      const devFirst = firstName.trim() || 'Friend';
      const did = await getDeviceId();
      const res = await api.devGoogle({
        email: devEmail,
        first_name: devFirst,
        device_id: did,
      });
      await signInWithResponse(res);
      router.replace(res.is_new_user ? '/auth/interest-picker' : ('/(tabs)' as any));
    } catch (e: any) {
      setError('Could not sign in with Google.');
    } finally {
      setBusy(false);
    }
  }, [email, firstName, router, signInWithResponse, getDeviceId]);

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
            <Text style={styles.title}>Welcome</Text>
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

          {/* Provider tabs */}
          <View style={styles.tabRow} testID="signin-provider-tabs">
            {(['phone', 'email', 'google'] as const).map((p) => (
              <Pressable
                key={p}
                testID={`provider-${p}`}
                onPress={() => setProvider(p)}
                style={[styles.tab, provider === p && styles.tabActive]}
              >
                <Text style={[styles.tabText, provider === p && styles.tabTextActive]}>
                  {p === 'phone' ? '📱 Phone' : p === 'email' ? '📧 Email' : '🔵 Google'}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.formCard}>
            {mode === 'signup' && provider !== 'email' ? (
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

            {provider === 'phone' ? (
              <>
                <TextInput
                  testID="signin-phone"
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Phone (10 digits or +91…)"
                  placeholderTextColor={colors.mist}
                  keyboardType="phone-pad"
                  style={styles.input}
                />
                <PrimaryBtn testID="signin-submit-phone" label="Send code" onPress={phoneSubmit} busy={busy} />
              </>
            ) : provider === 'email' ? (
              <>
                {mode === 'signup' ? (
                  <TextInput
                    testID="signin-first-name-email"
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
                  style={styles.input}
                />
                <TextInput
                  testID="signin-password"
                  value={password}
                  onChangeText={setPassword}
                  placeholder={mode === 'signup' ? 'Password (min 8)' : 'Password'}
                  placeholderTextColor={colors.mist}
                  secureTextEntry
                  style={styles.input}
                />
                <PrimaryBtn
                  testID="signin-submit-email"
                  label={mode === 'signup' ? 'Create account' : 'Sign in'}
                  onPress={emailSubmit}
                  busy={busy}
                />
              </>
            ) : (
              <>
                <View style={[styles.devHint, { backgroundColor: tones.butter.wash, borderColor: tones.butter.deep }]}>
                  <Text style={styles.devHintText}>
                    DEV mode — Google OAuth client not configured yet. This creates a demo account by email.
                  </Text>
                </View>
                <TextInput
                  testID="signin-google-email"
                  value={email}
                  onChangeText={setEmail}
                  placeholder="Email (any)"
                  placeholderTextColor={colors.mist}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={styles.input}
                />
                <TextInput
                  testID="signin-google-first-name"
                  value={firstName}
                  onChangeText={setFirstName}
                  placeholder="Your first name"
                  placeholderTextColor={colors.mist}
                  autoCapitalize="words"
                  style={styles.input}
                />
                <PrimaryBtn
                  testID="signin-submit-google"
                  label="Continue with Dev Google"
                  onPress={googleSubmit}
                  busy={busy}
                />
              </>
            )}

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

function PrimaryBtn({ label, onPress, busy, testID }: { label: string; onPress: () => void; busy: boolean; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={busy}
      style={[styles.primaryBtn, { backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, opacity: busy ? 0.6 : 1 }]}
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
  tabRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.blush.border,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  tabActive: { backgroundColor: tones.blush.base, borderColor: tones.blush.deep },
  tabText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist },
  tabTextActive: { color: colors.ink, fontFamily: font.bold },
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
  devHint: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.sm,
  },
  devHintText: {
    fontFamily: font.semibold,
    fontSize: 12,
    color: colors.ink,
    textAlign: 'center',
  },
});
