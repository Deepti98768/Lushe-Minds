import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import PastelButton from '@/components/PastelButton';
import { tones, Tone, colors, spacing, font, radius, shadow } from '@/src/theme';

type Bracket = { key: string; label: string };
const BRACKETS: Bracket[] = [
  { key: 'toddlers', label: 'Toddlers 2-5' },
  { key: 'early', label: 'Early Childhood 6-9' },
  { key: 'preteens', label: 'Pre-Teens 10-13' },
  { key: 'teens', label: 'Teens 14+' },
];

// Milestone categories drive the SUGGESTED NEXT STEPS rotation. Every
// milestone string is tagged with one of these; when a milestone is ticked,
// the block shows suggestions relevant to that category.
type MilestoneCategory = 'motor' | 'language' | 'social' | 'emotional' | 'cognitive' | 'independence';

type Milestone = { text: string; category: MilestoneCategory };

const MILESTONES: Record<string, Milestone[]> = {
  toddlers: [
    { text: 'Uses 2-3 word phrases meaningfully', category: 'language' },
    { text: 'Can name basic emotions ("happy", "sad", "angry")', category: 'emotional' },
    { text: 'Tolerates brief separation from parent', category: 'social' },
    { text: 'Engages in pretend play', category: 'cognitive' },
    { text: 'Follows simple 2-step instructions', category: 'cognitive' },
    { text: 'Shows empathy (comforts a crying friend/sibling)', category: 'social' },
    { text: 'Recovers from a tantrum within ~15 minutes', category: 'emotional' },
    { text: 'Sleeps mostly through the night', category: 'independence' },
  ],
  early: [
    { text: 'Can describe their day with 2-3 sentences', category: 'language' },
    { text: 'Manages small frustrations without a full meltdown', category: 'emotional' },
    { text: 'Has 1-2 friendships they choose', category: 'social' },
    { text: 'Follows classroom rules most days', category: 'social' },
    { text: 'Reads or attempts to read familiar words', category: 'cognitive' },
    { text: 'Can wait their turn in games or conversation', category: 'social' },
    { text: 'Recognises when they need help and asks for it', category: 'independence' },
  ],
  preteens: [
    { text: 'Shares feelings with at least one trusted adult', category: 'emotional' },
    { text: 'Handles disagreements with words, not fists', category: 'social' },
    { text: 'Can plan and finish a small task independently', category: 'independence' },
    { text: 'Shows interest in something outside home (hobby/sport/art)', category: 'cognitive' },
    { text: 'Understands consequences of their choices', category: 'cognitive' },
    { text: 'Manages phone / screens with some self-regulation', category: 'independence' },
    { text: 'Starts to think about fairness and identity', category: 'emotional' },
  ],
  teens: [
    { text: 'Comfortable saying "no" to peers when needed', category: 'social' },
    { text: 'Manages sleep, food, and study with some autonomy', category: 'independence' },
    { text: 'Has at least one adult (not parent) they trust', category: 'social' },
    { text: 'Handles a setback without withdrawing for long', category: 'emotional' },
    { text: 'Communicates about big feelings, even briefly', category: 'emotional' },
    { text: 'Shows curiosity about their future self', category: 'cognitive' },
    { text: 'Understands consent and healthy boundaries', category: 'independence' },
  ],
};

type Cta = { emoji: string; label: string; route: string };

// Category-specific suggestions, when a milestone in category X is ticked,
// these are the CTAs the parent sees. Rotation feels meaningful because the
// content ties to what they've just noticed about their child.
const SUGGESTIONS_BY_CATEGORY: Record<MilestoneCategory, Cta[]> = {
  language: [
    { emoji: '📖', label: 'Read out loud for 10 minutes tonight', route: '/parents/scripts' },
    { emoji: '💬', label: 'Get script ideas for tough conversations', route: '/parents/scripts' },
    { emoji: '🎤', label: 'Play a describe-your-day game at dinner', route: '/(tabs)/forum' },
    { emoji: '📚', label: 'Read a language-development nugget', route: '/selfcare/learning' },
  ],
  motor: [
    { emoji: '🤸', label: 'Try 15 minutes of unstructured outdoor play', route: '/selfcare/breathing?duration=3' },
    { emoji: '🌱', label: 'Read Age Guides on motor development', route: '/parents/age-guides' },
    { emoji: '🎯', label: 'Set up a simple obstacle course at home', route: '/(tabs)/forum' },
  ],
  social: [
    { emoji: '👨‍👩‍👧', label: 'Plan a playdate this week', route: '/(tabs)/forum' },
    { emoji: '💬', label: 'Ask the LM Forum community for tips', route: '/(tabs)/forum' },
    { emoji: '✨', label: 'Try a Connection Card tonight', route: '/parents/connection-card' },
    { emoji: '🧸', label: 'Practise turn-taking with a family game', route: '/(tabs)/forum' },
  ],
  emotional: [
    { emoji: '🌬️', label: '3-minute breathing together', route: '/selfcare/breathing?duration=3' },
    { emoji: '🪷', label: 'Try a 5-min grounding exercise together', route: '/selfcare/grounding' },
    { emoji: '💛', label: "Name feelings in your Gratitude Journal", route: '/selfcare/journal' },
    { emoji: '🧠', label: "Read today's parenting insight", route: '/(tabs)/?scrollTo=daily' },
    { emoji: '🧸', label: "Take today's stress check", route: '/parents/stress-check' },
  ],
  cognitive: [
    { emoji: '🌱', label: 'Read Age Guides for your bracket', route: '/parents/age-guides' },
    { emoji: '📚', label: 'Read a learning nugget', route: '/selfcare/learning' },
    { emoji: '🧩', label: 'Try an open-ended question at bedtime', route: '/parents/scripts' },
  ],
  independence: [
    { emoji: '🌱', label: 'Hand over one small daily choice to them', route: '/parents/age-guides' },
    { emoji: '💛', label: 'Write about their independence in your Journal', route: '/selfcare/journal' },
    { emoji: '🧸', label: "Take today's stress check", route: '/parents/stress-check' },
    { emoji: '💬', label: 'Ask the LM Forum how others let go', route: '/(tabs)/forum' },
  ],
};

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
  // GATE: summary + suggestions only appear once the parent has ticked
  // at least one item. Prevents "Suggested next steps" from screaming at
  // them the moment they open the screen.
  const hasAnyChecked = doneCount > 0;

  const summary: { tone: Tone; message: string } | null = useMemo(() => {
    if (!hasAnyChecked) return null;
    if (pct >= 0.8) return { tone: 'sage', message: 'Your child seems to be tracking beautifully 🌸' };
    if (pct >= 0.5)
      return { tone: 'butter', message: "Some milestones are still on the way, that's completely normal." };
    return { tone: 'apricot', message: 'A few gentle nudges may help. A specialist can offer reassurance.' };
  }, [pct, hasAnyChecked]);

  // Rotate suggestions based on WHICH categories the parent has ticked.
  // Weight by count so a bracket with many "emotional" ticks favours
  // emotional CTAs.
  const dailyCtas: Cta[] = useMemo(() => {
    if (!hasAnyChecked) return [];
    const weight: Partial<Record<MilestoneCategory, number>> = {};
    items.forEach((m, i) => {
      if (checked[String(i)]) weight[m.category] = (weight[m.category] ?? 0) + 1;
    });
    const catsInOrder = (Object.entries(weight) as [MilestoneCategory, number][])
      .sort((a, b) => b[1] - a[1])
      .map(([c]) => c);
    // Interleave: take one CTA from each weighted category, cycling until 3.
    const pool: Cta[] = [];
    const seen = new Set<string>();
    let cycle = 0;
    while (pool.length < 3 && cycle < 5) {
      let progressed = false;
      for (const cat of catsInOrder) {
        const list = SUGGESTIONS_BY_CATEGORY[cat] ?? [];
        const cta = list[cycle % Math.max(list.length, 1)];
        if (cta && !seen.has(cta.label)) {
          seen.add(cta.label);
          pool.push(cta);
          progressed = true;
          if (pool.length >= 3) break;
        }
      }
      if (!progressed) break;
      cycle += 1;
    }
    return pool;
  }, [hasAnyChecked, items, checked]);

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
          Gentle developmental markers. Tick what you have seen. Note that this is a snapshot, not a test.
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
          {items.map((m, i) => {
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
                <Text style={[styles.itemText, isChecked && styles.itemTextChecked]}>{m.text}</Text>
              </Pressable>
            );
          })}
        </View>

        {summary ? (
          <View style={[styles.summaryCard, { backgroundColor: tones[summary.tone].base, borderColor: tones[summary.tone].deep }]} testID="milestones-summary">
            <Text style={styles.summaryText}>{summary.message}</Text>
          </View>
        ) : null}

        {hasAnyChecked && dailyCtas.length > 0 ? (
          <>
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
          </>
        ) : null}

        <View style={styles.noteCard}>
          <Text style={styles.noteText}>
            Every child develops on their own timeline. If several items feel far off for your child, remember
            you are not alone, share, ask, and connect with other parents in the LM Forum.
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
