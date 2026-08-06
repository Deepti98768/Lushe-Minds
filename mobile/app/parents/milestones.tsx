import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import PastelButton from '@/components/PastelButton';
import { tones, Tone, colors, spacing, font, radius, shadow } from '@/src/theme';
import { pickDailySlice } from '@/src/dailyPick';

type Bracket = { key: string; label: string };
const BRACKETS: Bracket[] = [
  { key: 'toddlers', label: 'Toddlers 2-5' },
  { key: 'early', label: 'Early Childhood 6-9' },
  { key: 'preteens', label: 'Pre-Teens 10-13' },
  { key: 'teens', label: 'Teens 14+' },
];

const MILESTONES: Record<string, string[]> = {
  toddlers: [
    'Uses 2-3 word phrases meaningfully',
    'Can name basic emotions ("happy", "sad", "angry")',
    'Tolerates brief separation from parent',
    'Engages in pretend play',
    'Follows simple 2-step instructions',
    'Shows empathy (comforts a crying friend/sibling)',
    'Recovers from a tantrum within ~15 minutes',
    'Sleeps mostly through the night',
  ],
  early: [
    'Can describe their day with 2-3 sentences',
    'Manages small frustrations without a full meltdown',
    'Has 1-2 friendships they choose',
    'Follows classroom rules most days',
    'Reads or attempts to read familiar words',
    'Can wait their turn in games or conversation',
    'Recognises when they need help and asks for it',
  ],
  preteens: [
    'Shares feelings with at least one trusted adult',
    'Handles disagreements with words, not fists',
    'Can plan and finish a small task independently',
    'Shows interest in something outside home (hobby/sport/art)',
    'Understands consequences of their choices',
    'Manages phone / screens with some self-regulation',
    'Starts to think about fairness and identity',
  ],
  teens: [
    'Comfortable saying "no" to peers when needed',
    'Manages sleep, food, and study with some autonomy',
    'Has at least one adult (not parent) they trust',
    'Handles a setback without withdrawing for long',
    'Communicates about big feelings, even briefly',
    'Shows curiosity about their future self',
    'Understands consent and healthy boundaries',
  ],
};

type Cta = { emoji: string; label: string; route: string };

const CTA_POOL: Cta[] = [
  { emoji: '💬', label: 'Ask the LM Forum community', route: '/(tabs)/forum' },
  { emoji: '🧠', label: "Read today's parenting insight", route: '/(tabs)/?scrollTo=daily' },
  { emoji: '✨', label: 'Try a Connection Card tonight', route: '/parents/connection-card' },
  { emoji: '💬', label: 'Get script ideas for common battles', route: '/parents/scripts' },
  { emoji: '🌱', label: 'Read Age Guides for your bracket', route: '/parents/age-guides' },
  { emoji: '🧸', label: "Take today's stress check", route: '/parents/stress-check' },
  { emoji: '🪷', label: 'Try a 5-min grounding exercise', route: '/selfcare/grounding' },
  { emoji: '💛', label: 'Write in your Gratitude Journal', route: '/selfcare/journal' },
  { emoji: '🌬️', label: '3-minute breathing', route: '/selfcare/breathing?duration=3' },
  { emoji: '📚', label: 'Read a learning nugget', route: '/selfcare/learning' },
];

const KEY = (bracket: string) => `milestones_${bracket}_checked`;

export default function MilestonesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [active, setActive] = useState<string>('toddlers');
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY(active));
        setChecked(raw ? JSON.parse(raw) : {});
      } catch {
        setChecked({});
      } finally {
        setHydrated(true);
      }
    })();
  }, [active]);

  const toggle = useCallback(
    async (idx: number) => {
      const next = { ...checked, [String(idx)]: !checked[String(idx)] };
      setChecked(next);
      try {
        await AsyncStorage.setItem(KEY(active), JSON.stringify(next));
      } catch {
        // ignore
      }
    },
    [checked, active],
  );

  const items = MILESTONES[active];
  const doneCount = items.filter((_, i) => checked[String(i)]).length;
  const pct = items.length ? doneCount / items.length : 0;

  const summary: { tone: Tone; message: string } = useMemo(() => {
    if (pct >= 0.8) return { tone: 'sage', message: 'Your child seems to be tracking beautifully 🌸' };
    if (pct >= 0.5)
      return { tone: 'butter', message: "Some milestones are still on the way \u2014 that's completely normal." };
    return { tone: 'apricot', message: 'A few gentle nudges may help. A specialist can offer reassurance.' };
  }, [pct]);

  const dailyCtas = useMemo(() => pickDailySlice(CTA_POOL, 3, 31), []);

  return (
    <View
      style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.sage.wash }]}
      testID="milestones-screen"
    >
      <Stack.Screen options={{ title: 'Milestone Checklist' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable testID="milestones-back" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>MILESTONE CHECKLIST</Text>
        <Text style={styles.sub}>
          Gentle developmental markers. Tick what you\u2019ve seen — this is a snapshot, not a test.
        </Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {BRACKETS.map((b) => {
            const selected = active === b.key;
            return (
              <Pressable
                key={b.key}
                testID={`milestones-chip-${b.key}`}
                onPress={() => setActive(b.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? tones.sage.deep : '#FFFFFF',
                    borderColor: selected ? tones.sage.deep : tones.sage.border,
                  },
                ]}
              >
                <Text style={styles.chipText}>{b.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.progress} testID="milestones-progress">
          {doneCount} / {items.length} noticed
        </Text>

        <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
          {items.map((item, i) => {
            const isChecked = !!checked[String(i)];
            return (
              <Pressable
                key={i}
                testID={`milestone-${active}-${i}`}
                onPress={() => hydrated && toggle(i)}
                style={[styles.itemCard, isChecked && { backgroundColor: tones.sage.base }]}
              >
                <View style={[styles.checkbox, isChecked && { backgroundColor: tones.sage.deep, borderColor: tones.sage.deep }]}>
                  {isChecked ? <Ionicons name="checkmark" size={14} color={colors.ink} /> : null}
                </View>
                <Text style={[styles.itemText, isChecked && styles.itemTextChecked]}>{item}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.summaryCard, { backgroundColor: tones[summary.tone].base, borderColor: tones[summary.tone].deep }]} testID="milestones-summary">
          <Text style={styles.summaryText}>{summary.message}</Text>
        </View>

        <Text style={styles.ctaEyebrow}>SUGGESTED NEXT STEPS · TODAY</Text>
        <View style={{ gap: spacing.sm, marginTop: 4 }}>
          {dailyCtas.map((cta, i) => (
            <Pressable
              key={cta.label}
              testID={`milestones-cta-${i}`}
              onPress={() => router.push(cta.route as any)}
              style={({ pressed }) => [styles.ctaBtn, { opacity: pressed ? 0.85 : 1 }]}
            >
              <Text style={styles.ctaEmoji}>{cta.emoji}</Text>
              <Text style={styles.ctaLabel} numberOfLines={2}>
                {cta.label}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.ink} />
            </Pressable>
          ))}
        </View>

        <View style={styles.noteCard}>
          <Text style={styles.noteText}>
            Every child develops on their own timeline. If several items feel far off for your child, remember
            you are not alone — share, ask, and connect with other parents in the LM Forum.
          </Text>
          <PastelButton
            tone="sky"
            label="Ask the LM Forum"
            onPress={() => router.push('/(tabs)/forum' as any)}
            testID="milestones-cta-forum"
            style={{ marginTop: spacing.sm }}
          />
        </View>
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  progress: {
    fontFamily: font.semibold,
    fontSize: 12,
    letterSpacing: 1.2,
    color: colors.mist,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.sage.border,
    padding: spacing.md,
    ...shadow.soft,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: tones.sage.deep,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: { flex: 1, fontFamily: font.semibold, fontSize: 14, lineHeight: 20, color: colors.ink },
  itemTextChecked: { opacity: 0.7 },
  summaryCard: {
    marginTop: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.md,
  },
  summaryText: {
    fontFamily: font.semibold,
    fontStyle: 'italic',
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
  },
  ctaEyebrow: {
    marginTop: spacing.lg,
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.mist,
    textTransform: 'uppercase',
  },
  ctaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.sage.border,
    paddingVertical: 12,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  ctaEmoji: { fontSize: 20 },
  ctaLabel: { flex: 1, fontFamily: font.bold, fontSize: 14, lineHeight: 19, color: colors.ink },
  noteCard: {
    marginTop: spacing.xl,
    backgroundColor: tones.blush.wash,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.blush.border,
    padding: spacing.md,
  },
  noteText: {
    fontFamily: font.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.ink,
  },
});
