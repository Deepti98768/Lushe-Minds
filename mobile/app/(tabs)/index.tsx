import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelCard from '@/components/PastelCard';
import { tones, colors, spacing, type as typography, font, radius } from '@/src/theme';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.blush.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradient}
    >
      <ScrollView
        testID="home-screen"
        contentContainerStyle={[styles.container, { paddingTop: insets.top + spacing.lg }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Brand wordmark */}
        <View style={styles.brandRow} testID="home-brand">
          <View style={[styles.brandDot, { backgroundColor: tones.blush.deep }]} />
          <View>
            <Text style={styles.wordmark}>LUSHE</Text>
            <Text style={[styles.wordmark, styles.wordmarkAlt]}>MINDS</Text>
          </View>
        </View>

        <Text style={[typography.small, styles.eyebrow]} testID="home-eyebrow">
          PSYCHOLOGY-BACKED · MADE IN INDIA · ₹ INR
        </Text>

        <Text style={styles.hero} testID="home-tagline">
          Psychology-backed guidance for parents, individuals, and couples.
        </Text>

        <Text style={styles.sub}>
          Soft, private conversations with qualified psychologists — designed to help you feel
          heard, understood, and gently supported.
        </Text>

        {/* Two main entry cards */}
        <View style={styles.grid}>
          <PastelCard
            tone="mint"
            onPress={() => router.push('/(tabs)/services')}
            padding="lg"
            style={styles.entry}
            testID="home-card-services"
          >
            <View style={styles.entryHeader}>
              <View style={[styles.emojiBubble, { backgroundColor: tones.mint.deep }]}>
                <Text style={styles.emojiBubbleText}>🌿</Text>
              </View>
              <Ionicons name="arrow-forward" size={18} color={colors.ink} />
            </View>
            <Text style={styles.entryTitle}>LM Services</Text>
            <Text style={styles.entrySub}>
              Focused consultations across parenting and relational wellness.
            </Text>
            <Text style={[typography.small, styles.entryMeta]}>2 verticals · 6 services</Text>
          </PastelCard>

          <PastelCard
            tone="blush"
            onPress={() => router.push('/(tabs)/specialists')}
            padding="lg"
            style={styles.entry}
            testID="home-card-specialists"
          >
            <View style={styles.entryHeader}>
              <View style={[styles.emojiBubble, { backgroundColor: tones.blush.deep }]}>
                <Text style={styles.emojiBubbleText}>💗</Text>
              </View>
              <Ionicons name="arrow-forward" size={18} color={colors.ink} />
            </View>
            <Text style={styles.entryTitle}>LM Specialists</Text>
            <Text style={styles.entrySub}>
              Meet our licensed psychologists and counselors.
            </Text>
            <Text style={[typography.small, styles.entryMeta]}>Verified · Multilingual</Text>
          </PastelCard>
        </View>

        {/* Color-therapy strip */}
        <View style={styles.stripCard} testID="home-color-therapy">
          <Text style={[typography.h3, { marginBottom: spacing.sm }]}>
            A calm colour for every feeling
          </Text>
          <Text style={[typography.small, { color: colors.mist, marginBottom: spacing.md }]}>
            Each section of LUSHE MINDS carries its own gentle pastel — so your mind knows where it is.
          </Text>
          <View style={styles.swatchRow}>
            {(
              [
                ['mint', 'Parenting'],
                ['lavender', 'Relational'],
                ['blush', 'Specialists'],
                ['peach', 'Booking'],
                ['sky', 'Chat'],
                ['butter', 'Voice'],
                ['rose', 'Video'],
                ['sage', 'Success'],
              ] as const
            ).map(([tone, label]) => (
              <View key={tone} style={styles.swatchCol}>
                <View style={[styles.swatch, { backgroundColor: tones[tone].base, borderColor: tones[tone].deep }]} />
                <Text style={styles.swatchLabel}>{label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  container: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  brandDot: { width: 18, height: 18, borderRadius: 999 },
  wordmark: {
    fontFamily: font.extrabold,
    fontSize: 22,
    letterSpacing: 4,
    color: colors.ink,
    lineHeight: 24,
  },
  wordmarkAlt: {
    color: colors.mist,
    fontFamily: font.semibold,
  },
  eyebrow: { letterSpacing: 2, marginBottom: spacing.md, color: colors.mist },
  hero: {
    fontFamily: font.extrabold,
    fontSize: 30,
    lineHeight: 38,
    color: colors.ink,
    marginBottom: spacing.md,
  },
  sub: {
    fontFamily: font.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.mist,
    marginBottom: spacing.xl,
  },
  grid: { gap: spacing.md, marginBottom: spacing.xl },
  entry: { minHeight: 168 },
  entryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  emojiBubble: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiBubbleText: { fontSize: 22 },
  entryTitle: {
    fontFamily: font.extrabold,
    fontSize: 22,
    color: colors.ink,
    marginTop: spacing.md,
  },
  entrySub: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    marginTop: spacing.xs,
    opacity: 0.75,
  },
  entryMeta: { marginTop: spacing.sm },
  stripCard: {
    backgroundColor: colors.cloud,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: '#EFEBE3',
  },
  swatchRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  swatchCol: { alignItems: 'center', width: 64 },
  swatch: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, marginBottom: 6 },
  swatchLabel: { fontFamily: font.semibold, fontSize: 11, color: colors.mist },
});
