import React, { useCallback, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

type Trigger = {
  key: string;
  label: string;
  emoji: string;
  tryPhrases: string[];
  avoid: string[];
};

const TRIGGERS: Trigger[] = [
  {
    key: 'tantrums',
    label: 'Tantrums',
    emoji: '🌪️',
    tryPhrases: [
      "I see how upset you are. I'm right here.",
      "You're safe. When you're ready, we can hug it out.",
      "It's okay to cry. I'll wait.",
      'Big feelings need big breaths. Let\u2019s breathe together.',
    ],
    avoid: ['Stop crying now.', "You're being ridiculous."],
  },
  {
    key: 'screen-time',
    label: 'Screen time',
    emoji: '📱',
    tryPhrases: [
      "Screens off in five — what do you want to do first when it\u2019s time?",
      "Let\u2019s finish this level together, then we switch.",
      "I know it\u2019s hard to stop something fun. That makes sense.",
      "Bodies need to move after screens — race you to the door?",
    ],
    avoid: ['Because I said so.', 'You\u2019re addicted to that thing.'],
  },
  {
    key: 'bedtime',
    label: 'Bedtime',
    emoji: '🌙',
    tryPhrases: [
      "Ten more minutes of your book or ten more minutes of talking with me?",
      "Your body is tired even when your brain isn\u2019t. Let\u2019s help it rest.",
      "Tomorrow needs a strong you. Sleep is how we make one.",
      "I\u2019ll sit with you for a few minutes. Deep breaths together.",
    ],
    avoid: ['Go to sleep RIGHT now.', "I've had it with you."],
  },
  {
    key: 'sibling-fights',
    label: 'Sibling fights',
    emoji: '⚔️',
    tryPhrases: [
      "I\u2019m not here to pick sides — I\u2019m here to help you both feel heard.",
      "Tell me what happened, one at a time.",
      "You don\u2019t have to love each other every minute. You do have to be kind.",
      "What would fair look like right now?",
    ],
    avoid: ['You\u2019re the older one, you should know better.', 'Stop fighting!'],
  },
  {
    key: 'homework',
    label: 'Homework',
    emoji: '📚',
    tryPhrases: [
      "Which one do you want to tackle first — the easiest or the toughest?",
      "You don\u2019t need to finish it right, you need to try it fully.",
      "Let\u2019s do 15 minutes and then take a proper break.",
      "I\u2019ll sit near you while you work — no phone, just company.",
    ],
    avoid: ['Why can\u2019t you focus like your sister?', 'You\u2019re being lazy.'],
  },
  {
    key: 'public-meltdowns',
    label: 'Public meltdowns',
    emoji: '🛒',
    tryPhrases: [
      "Let\u2019s find a quiet spot together. I\u2019ve got you.",
      "You\u2019re not in trouble. Big feelings just need small rooms.",
      "I\u2019m going to keep my voice soft. Try to match mine.",
      "We\u2019ll finish this later. Right now, you matter more.",
    ],
    avoid: ['Everyone is looking at you!', 'You\u2019re embarrassing me.'],
  },
];

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    // Web
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && (navigator as any).clipboard?.writeText) {
      await (navigator as any).clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through
  }
  return false;
}

export default function ScriptsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [active, setActive] = useState<string>(TRIGGERS[0].key);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeTrigger = TRIGGERS.find((t) => t.key === active)!;

  const onCopy = useCallback(async (key: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1600);
    } else {
      Alert.alert('Phrase', text);
    }
  }, []);

  return (
    <View
      style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.butter.wash }]}
      testID="scripts-screen"
    >
      <Stack.Screen options={{ title: '"What to Say" Scripts' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable testID="scripts-back" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>&ldquo;What to Say&rdquo; Scripts 💬</Text>
        <Text style={styles.sub}>Pick a common trigger. Try the warm phrases. Skip the sharp ones.</Text>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {TRIGGERS.map((t) => {
            const selected = active === t.key;
            return (
              <Pressable
                key={t.key}
                testID={`script-chip-${t.key}`}
                onPress={() => setActive(t.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? tones.butter.deep : '#FFFFFF',
                    borderColor: selected ? tones.butter.deep : tones.butter.border,
                  },
                ]}
              >
                <Text style={styles.chipEmoji}>{t.emoji}</Text>
                <Text style={styles.chipText}>{t.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.sectionTitle}>Try saying</Text>
        <View style={{ gap: spacing.sm, marginTop: 4 }}>
          {activeTrigger.tryPhrases.map((phrase, idx) => {
            const key = `${activeTrigger.key}-try-${idx}`;
            const copied = copiedKey === key;
            return (
              <View key={key} style={styles.phraseCard} testID={key}>
                <Text style={styles.phraseText}>&ldquo;{phrase}&rdquo;</Text>
                <Pressable
                  onPress={() => onCopy(key, phrase)}
                  testID={`${key}-copy`}
                  style={[styles.copyBtn, copied && { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}
                >
                  <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={14} color={colors.ink} />
                  <Text style={styles.copyText}>{copied ? 'Copied' : 'Copy'}</Text>
                </Pressable>
              </View>
            );
          })}
        </View>

        <Text style={styles.sectionTitle}>Avoid</Text>
        <View style={{ gap: spacing.sm, marginTop: 4 }}>
          {activeTrigger.avoid.map((phrase, idx) => (
            <View key={idx} style={styles.avoidCard} testID={`${activeTrigger.key}-avoid-${idx}`}>
              <Text style={styles.avoidX}>❌</Text>
              <Text style={styles.avoidText}>&ldquo;{phrase}&rdquo;</Text>
            </View>
          ))}
        </View>

        <Text style={styles.footNote}>
          Warm words don\u2019t fix everything, but they change what your child remembers.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  h1: { fontFamily: font.extrabold, fontSize: 24, color: colors.ink },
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
  sectionTitle: {
    fontFamily: font.bold,
    fontSize: 12,
    letterSpacing: 1.2,
    color: colors.mist,
    marginTop: spacing.md,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  phraseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.butter.border,
    padding: spacing.md,
    ...shadow.soft,
  },
  phraseText: { fontFamily: font.semibold, fontSize: 15, lineHeight: 22, color: colors.ink },
  copyBtn: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: tones.butter.border,
    backgroundColor: tones.butter.wash,
  },
  copyText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  avoidCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: tones.rose.wash,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.rose.border,
    padding: spacing.md,
  },
  avoidX: { fontSize: 16 },
  avoidText: {
    flex: 1,
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    textDecorationLine: 'line-through',
    opacity: 0.75,
  },
  footNote: {
    marginTop: spacing.xl,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
