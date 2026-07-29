import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelCard from '@/components/PastelCard';
import { tones, colors, spacing, type as typography, font } from '@/src/theme';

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
        {/* Brand wordmark — single line */}
        <View style={styles.brandRow} testID="home-brand">
          <View style={[styles.brandDot, { backgroundColor: tones.blush.deep }]} />
          <Text style={styles.wordmark} numberOfLines={1} adjustsFontSizeToFit>
            LUSHE MINDS
          </Text>
        </View>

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
    marginBottom: spacing.xl,
  },
  brandDot: { width: 16, height: 16, borderRadius: 999 },
  wordmark: {
    fontFamily: font.extrabold,
    fontSize: 26,
    letterSpacing: 3,
    color: colors.ink,
    lineHeight: 30,
    flexShrink: 1,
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
});
