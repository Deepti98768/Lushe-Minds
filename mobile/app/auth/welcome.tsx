import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.blush.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.brandLogoWrap}>
          <Image
            source={require('@/assets/brand-logo-full.png')}
            style={styles.brandLogo}
            accessibilityLabel="LUSHE MINDS, Little Minds Big Feelings"
          />
        </View>

        <View style={styles.heroCard} testID="welcome-hero">
          <Text style={styles.heroEmoji}>🌸</Text>
          <Text style={styles.heroTitle}>UNDERSTAND THEIR WHY.</Text>
          <Text style={styles.heroBody}>
            Child development & parenting education, from child psychologist Deepthi Santosh.
            Sign in to save your check-ins, journal, and learning journey across devices,
            or continue as a guest.
          </Text>
        </View>

        <Pressable
          testID="welcome-signin"
          onPress={() => router.push('/auth/signin')}
          style={[styles.primaryBtn, { backgroundColor: tones.blush.deep, borderColor: tones.blush.deep }]}
        >
          <Text style={styles.primaryText}>Sign in</Text>
        </Pressable>

        <Pressable
          testID="welcome-guest"
          onPress={() => router.replace('/(tabs)')}
          style={styles.ghostBtn}
        >
          <Text style={styles.ghostText}>Continue as guest</Text>
        </Pressable>

        <Text style={styles.footer}>
          By continuing you agree to our warm, non-judgmental space rules.
        </Text>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.lg, flexGrow: 1 },
  brandLogoWrap: { alignItems: 'center', marginBottom: spacing.md },
  brandLogo: { width: 140, height: 140, resizeMode: 'contain' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 4 },
  brandDot: { width: 16, height: 16, borderRadius: 999 },
  wordmark: { fontFamily: font.extrabold, fontSize: 26, letterSpacing: 3, color: colors.ink, flexShrink: 1 },
  slogan: {
    fontFamily: font.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.mist,
    marginLeft: spacing.md + 8,
    marginBottom: spacing.xl,
  },
  heroCard: {
    backgroundColor: tones.blush.wash,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.blush.border,
    padding: spacing.xl,
    alignItems: 'center',
    ...shadow.soft,
  },
  heroEmoji: { fontSize: 44, lineHeight: 52 },
  heroTitle: {
    fontFamily: font.extrabold,
    fontSize: 22,
    lineHeight: 28,
    color: colors.ink,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  heroBody: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 21,
    color: colors.ink,
    opacity: 0.8,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  primaryBtn: {
    marginTop: spacing.xl,
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  ghostBtn: {
    marginTop: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.pill,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: tones.blush.border,
  },
  ghostText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  footer: {
    marginTop: spacing.xl,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
  },
});
