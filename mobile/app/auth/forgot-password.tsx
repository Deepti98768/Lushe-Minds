import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { api } from '@/src/api';

export default function ForgotPasswordScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const send = useCallback(async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const em = email.trim().toLowerCase();
      if (!em || !em.includes('@')) throw new Error('Please enter a valid email.');
      const r = await api.forgotPasswordRequest(em);
      let msg = r.message || 'If this email is registered, a reset code has been sent.';
      if (r.dev_otp) msg += `\n\n[DEV] OTP: ${r.dev_otp}`;
      setNotice(msg);
      // Small delay so users can read the toast, then jump to the OTP screen.
      setTimeout(() => {
        router.push({
          pathname: '/auth/reset-password',
          params: { email: em, dev_otp: r.dev_otp ?? '' },
        } as any);
      }, 500);
    } catch (e: any) {
      setError(String(e?.message ?? 'Could not send code.'));
    } finally {
      setBusy(false);
    }
  }, [email, router]);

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
              testID="forgot-back"
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <Text style={styles.title}>RESET PASSWORD</Text>
          </View>

          <Text style={styles.intro}>
            Enter the email on your Lushe Minds account. We&apos;ll send a 6-digit reset code (valid for 15 minutes).
          </Text>

          <View style={styles.card}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              testID="forgot-email"
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              placeholderTextColor={colors.mist}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              style={styles.input}
            />

            <Pressable
              testID="forgot-send"
              onPress={send}
              disabled={busy}
              style={[styles.primaryBtn, { backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, opacity: busy ? 0.6 : 1 }]}
            >
              {busy ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.primaryText}>Send OTP</Text>}
            </Pressable>

            {notice ? <Text style={styles.notice} testID="forgot-notice">{notice}</Text> : null}
            {error ? <Text style={styles.errorText} testID="forgot-error">{error}</Text> : null}
          </View>

          <Pressable testID="forgot-back-to-signin" onPress={() => router.replace('/auth/signin' as any)} style={styles.ghostLink}>
            <Text style={styles.ghostLinkText}>Back to sign in</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  title: { fontFamily: font.extrabold, fontSize: 20, color: colors.ink },
  intro: { fontFamily: font.regular, fontSize: 14, color: colors.ink, lineHeight: 20, marginBottom: spacing.md, opacity: 0.85 },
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
  primaryBtn: { paddingVertical: 14, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center' },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  notice: { fontFamily: font.semibold, fontSize: 13, color: '#2E7D5B', textAlign: 'center' },
  errorText: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', textAlign: 'center' },
  ghostLink: { alignSelf: 'center', marginTop: spacing.lg, padding: spacing.sm },
  ghostLinkText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textDecorationLine: 'underline' },
});
