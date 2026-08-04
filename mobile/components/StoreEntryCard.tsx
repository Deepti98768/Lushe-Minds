import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

export default function StoreEntryCard() {
  const router = useRouter();
  return (
    <Pressable
      testID="home-store-entry"
      onPress={() => router.push('/(tabs)/store' as any)}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: tones.butter.base,
          borderColor: tones.butter.deep,
          transform: [{ scale: pressed ? 0.99 : 1 }],
        },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: tones.butter.wash, borderColor: tones.butter.deep }]}>
        <Text style={styles.icon}>🎁</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.eyebrow}>LM STORE</Text>
        <Text style={styles.title}>Curated wellness tools for you &amp; your child</Text>
        <Text style={styles.sub}>Books · comics · printables — digital-first, gently priced.</Text>
      </View>
      <View style={styles.cta}>
        <Text style={styles.ctaText}>Explore</Text>
        <Ionicons name="arrow-forward" size={14} color={colors.ink} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    ...shadow.card,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  icon: { fontSize: 28 },
  eyebrow: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1.4, color: tones.butter.deep },
  title: { fontFamily: font.extrabold, fontSize: 15, lineHeight: 20, color: colors.ink, marginTop: 2 },
  sub: { fontFamily: font.regular, fontSize: 12, lineHeight: 17, color: colors.ink, opacity: 0.75, marginTop: 2 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.ink,
    backgroundColor: '#FFFFFF',
  },
  ctaText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
});
