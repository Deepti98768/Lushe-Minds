import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter, useFocusEffect } from 'expo-router';

import { api, Subscription } from '@/src/api';
import { useAuth } from '@/src/auth';
import { brand, colors, font, radius, shadow, spacing } from '@/src/theme';

/**
 * Prominent LM Plus promotional card on Home.
 * - Not subscribed  → "Explore Courses" → /subscription/plan
 * - Already active  → "Continue Learning" → /plus/content-library
 *
 * Uses the warm brand palette (not pastels) so it stands out from
 * the rest of the pastel home feed without recoloring other widgets.
 */
export default function LmPlusHeroCard() {
  const router = useRouter();
  const { signedIn, hydrated } = useAuth();
  const [sub, setSub] = useState<Subscription | null>(null);

  const load = useCallback(async () => {
    if (!hydrated || !signedIn) {
      setSub(null);
      return;
    }
    try {
      const r = await api.subscriptionMe();
      setSub(r.subscription);
    } catch {
      setSub(null);
    }
  }, [hydrated, signedIn]);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const isActive = !!sub?.is_active;

  const onPress = () => {
    if (isActive) router.push('/plus/content-library' as any);
    else router.push('/subscription/plan' as any);
  };

  return (
    <Pressable
      testID={isActive ? 'home-lmplus-hero-active' : 'home-lmplus-hero-promo'}
      onPress={onPress}
      style={({ pressed }) => [styles.outer, { transform: [{ scale: pressed ? 0.99 : 1 }] }]}
    >
      <LinearGradient
        colors={isActive ? [brand.olive, '#6D8A2E'] : [brand.coral, brand.warmYellow]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        <View style={styles.row}>
          <Text style={styles.eyebrow}>LM PLUS</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{isActive ? '✨ ACTIVE' : '₹399 / mo'}</Text>
          </View>
        </View>

        <Text style={styles.title} numberOfLines={3}>
          {isActive
            ? "You're subscribed. Pick up where you left off."
            : "Go beyond parenting tips. Understand your child's development with courses from child psychologist Deepthi Santosh."}
        </Text>

        <View style={styles.ctaRow}>
          {!isActive ? (
            <Text style={styles.price}>₹399</Text>
          ) : <View />}
          <View style={styles.ctaBtn}>
            <Text style={styles.ctaText} testID="home-lmplus-hero-cta">
              {isActive ? 'Continue Learning →' : 'Explore Courses →'}
            </Text>
          </View>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  outer: {
    marginBottom: spacing.md,
    borderRadius: radius.xl,
    ...shadow.card,
  },
  card: {
    minHeight: 160,
    borderRadius: radius.xl,
    padding: spacing.lg,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    fontFamily: font.sansBold,
    fontSize: 11,
    letterSpacing: 2,
    color: brand.cream,
  },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  badgeText: {
    fontFamily: font.sansBold,
    fontSize: 11,
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  title: {
    fontFamily: font.bold,
    fontSize: 16,
    lineHeight: 22,
    color: '#FFFFFF',
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  price: {
    fontFamily: font.extrabold,
    fontSize: 24,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  ctaBtn: {
    backgroundColor: brand.cream,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.pill,
  },
  ctaText: {
    fontFamily: font.sansBold,
    fontSize: 13,
    color: brand.brown,
    letterSpacing: 0.3,
  },
});

// Silence unused warning if colors ever drops below use.
void colors;
