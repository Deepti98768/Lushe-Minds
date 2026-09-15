import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { API_BASE } from '@/src/api';

type Bracket = { key: string; label: string; emoji: string };

const BRACKETS: Bracket[] = [
  { key: 'toddlers', label: 'Toddlers 2-5', emoji: '🧸' },
  { key: 'early', label: 'Early Childhood 6-9', emoji: '🎨' },
  { key: 'preteens', label: 'Pre-Teens 10-13', emoji: '🌱' },
  { key: 'teens', label: 'Teens 14+', emoji: '🎧' },
];

type AgeGuide = { id: string; bracket_key: string; text: string; order: number };

export default function AgeGuidesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [active, setActive] = useState<string>('toddlers');
  const [guides, setGuides] = useState<AgeGuide[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await fetch(`${API_BASE}/api/age-guides`);
      const d = await r.json();
      setGuides(d.guides || []);
    } catch (e: any) {
      setError(String(e?.message ?? 'Could not load.'));
      setGuides([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const tipsForActive = (guides || []).filter((g) => g.bracket_key === active);

  return (
    <View
      style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.sky.wash }]}
      testID="age-guides-screen"
    >
      <Stack.Screen options={{ title: 'Age-Based Behavior Guides' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable testID="age-back" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>AGE-BASED BEHAVIOR GUIDES</Text>
        <Text style={styles.sub}>
          Bite-sized psychology tips for each stage. Tap a bracket to explore.
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {BRACKETS.map((b) => {
            const selected = active === b.key;
            return (
              <Pressable
                key={b.key}
                testID={`age-chip-${b.key}`}
                onPress={() => setActive(b.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? tones.sky.deep : '#FFFFFF',
                    borderColor: selected ? tones.sky.deep : tones.sky.border,
                  },
                ]}
              >
                <Text style={styles.chipEmoji}>{b.emoji}</Text>
                <Text style={styles.chipText}>{b.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {guides === null ? (
          <ActivityIndicator color={colors.ink} style={{ marginTop: spacing.lg }} />
        ) : error ? (
          <Text style={styles.footNote}>{error}</Text>
        ) : (
          <View style={{ gap: spacing.md, marginTop: spacing.md }}>
            <Text style={styles.counter} testID="age-tips-counter">
              Showing {tipsForActive.length} tips
            </Text>
            {tipsForActive.map((g, i) => (
              <View key={g.id} style={styles.tipCard} testID={`age-tip-${active}-${i}`}>
                <Text style={styles.tipText}>{g.text}</Text>
              </View>
            ))}
          </View>
        )}

        <Text style={styles.footNote}>
          Every child is unique. These are gentle patterns, not rules.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  h1: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.mist, marginTop: 4 },
  chipRow: { gap: 8, paddingVertical: spacing.md, paddingRight: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipEmoji: { fontSize: 14 },
  chipText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  counter: {
    fontFamily: font.semibold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.mist,
    textTransform: 'uppercase',
  },
  tipCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.sky.border,
    padding: spacing.md,
    ...shadow.soft,
  },
  tipText: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20, color: colors.ink },
  footNote: {
    marginTop: spacing.xl,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
