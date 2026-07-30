import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import PastelButton from '@/components/PastelButton';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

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

        <Text style={styles.h1}>Milestone Checklist 📈</Text>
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

        <View style={styles.noteCard}>
          <Text style={styles.noteText}>
            Every child develops on their own timeline. If several items feel far off for your child, a specialist can
            offer gentle reassurance or guidance.
          </Text>
          <PastelButton
            tone="blush"
            label="Talk to a Specialist"
            onPress={() => router.push('/(tabs)/specialists' as any)}
            testID="milestones-cta-specialists"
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
