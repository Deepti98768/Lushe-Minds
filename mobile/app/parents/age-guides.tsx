import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

type Bracket = { key: string; label: string; emoji: string };

const BRACKETS: Bracket[] = [
  { key: 'toddlers', label: 'Toddlers 2-5', emoji: '🧸' },
  { key: 'early', label: 'Early Childhood 6-9', emoji: '🎨' },
  { key: 'preteens', label: 'Pre-Teens 10-13', emoji: '🌱' },
  { key: 'teens', label: 'Teens 14+', emoji: '🎧' },
];

const TIPS: Record<string, string[]> = {
  toddlers: [
    '🧠 Big feelings, small brain: tantrums are their nervous system, not their character.',
    '🫂 Connect before you correct — a 10-second hug rewires resistance.',
    '🎨 Redirect, don\u2019t reason: distraction works far better than logic at this age.',
    '🧸 Predictable routines are more soothing than perfect words.',
    '🗣️ Narrate their feelings: \u201CYou\u2019re sad the toy is gone\u201D helps their brain learn to name them.',
  ],
  early: [
    '📚 Curiosity is regulation: turn \u201Cwhy?\u201D questions into shared exploration.',
    '⏳ They can wait for something they choose; less so for what\u2019s imposed.',
    '🎭 Watch for the feeling behind the behavior — anger often masks fear.',
    '⭐ Praise the effort, not the label (\u201Cyou worked hard\u201D beats \u201Cyou\u2019re so smart\u201D).',
    '🤝 Include them in small decisions — it builds ownership over cooperation.',
  ],
  preteens: [
    '🫧 Emotional privacy matters — ask \u201Cwant a listener or a fixer?\u201D before advising.',
    '🌱 They pull away because they\u2019re growing, not rejecting you.',
    '🚪 A closed door isn\u2019t rejection — it\u2019s a request for space, honored is love.',
    '📱 Boundaries around tech land better when you use them alongside them.',
    '💬 The car ride is a magical listening zone — no eye contact, less pressure.',
  ],
  teens: [
    '🌉 Connection > correction. Curiosity > control.',
    '🎧 Meet them in their world (music, games) before asking them into yours.',
    '🕰️ Their brains fully mature at 25 — short attention spans are biology, not defiance.',
    '🗣️ Listen without solving. Sometimes they just need to think out loud.',
    '🌊 Trust and autonomy grow together — offer more of both, in small steps.',
  ],
};

export default function AgeGuidesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [active, setActive] = useState<string>('toddlers');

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

        <Text style={styles.h1}>Age-Based Behavior Guides 🧩</Text>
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

        <View style={{ gap: spacing.md, marginTop: spacing.md }}>
          {TIPS[active].map((tip, i) => (
            <View key={i} style={styles.tipCard} testID={`age-tip-${active}-${i}`}>
              <Text style={styles.tipText}>{tip}</Text>
            </View>
          ))}
        </View>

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
