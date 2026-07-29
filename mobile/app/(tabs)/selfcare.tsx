import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelCard from '@/components/PastelCard';
import SectionHeader from '@/components/SectionHeader';
import { tones, Tone, colors, spacing, font, radius } from '@/src/theme';

type Tool = {
  key: string;
  emoji: string;
  title: string;
  subtitle: string;
  tone: Tone;
  route: string;
};

const TOOLS: Tool[] = [
  {
    key: 'journal',
    emoji: '💛',
    title: 'Gratitude Journal',
    subtitle: "Note down what you're grateful for today.",
    tone: 'butter',
    route: '/selfcare/journal',
  },
  {
    key: 'breathing',
    emoji: '🌬️',
    title: 'Guided Breathing',
    subtitle: 'A calming 3-minute box breathing exercise.',
    tone: 'sky',
    route: '/selfcare/breathing',
  },
  {
    key: 'grounding',
    emoji: '🌿',
    title: '5-4-3-2-1 Grounding',
    subtitle: 'A quick grounding technique for anxious or overwhelmed moments.',
    tone: 'sage',
    route: '/selfcare/grounding',
  },
  {
    key: 'affirmation',
    emoji: '🤍',
    title: 'Affirmation Practice',
    subtitle: 'Write and repeat a personal affirmation today.',
    tone: 'dustyLilac',
    route: '/selfcare/affirmation',
  },
  {
    key: 'kindness',
    emoji: '💗',
    title: 'Kindness Prompts',
    subtitle: 'A small act of kindness for today.',
    tone: 'apricot',
    route: '/selfcare/kindness',
  },
  {
    key: 'learning',
    emoji: '📚',
    title: 'Learning Nuggets',
    subtitle: 'A bite-sized insight for a curious mind.',
    tone: 'mint',
    route: '/selfcare/learning',
  },
];

export default function SelfCareScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + spacing.md, backgroundColor: tones.dustyLilac.wash },
      ]}
      testID="selfcare-screen"
    >
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
      >
        <SectionHeader
          eyebrow="LM Self Care"
          title="Small rituals for a calmer mind 🕊️"
          subtitle="Pick a gentle practice to reset, ground, or reflect."
        />

        <View style={{ gap: spacing.md, marginTop: spacing.sm }}>
          {TOOLS.map((t) => (
            <PastelCard
              key={t.key}
              tone={t.tone}
              padding="lg"
              testID={`selfcare-card-${t.key}`}
              onPress={() => router.push(t.route as any)}
            >
              <View style={styles.row}>
                <View
                  style={[
                    styles.emojiBubble,
                    { backgroundColor: tones[t.tone].deep },
                  ]}
                >
                  <Text style={styles.emoji}>{t.emoji}</Text>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.title}>{t.title}</Text>
                  <Text style={styles.sub}>{t.subtitle}</Text>
                </View>
              </View>
              <View style={styles.actionRow}>
                <View style={{ flex: 1 }} />
                <View
                  style={[
                    styles.beginBtn,
                    { backgroundColor: tones[t.tone].deep, borderColor: tones[t.tone].deep },
                  ]}
                >
                  <Text style={styles.beginText}>Begin</Text>
                  <Ionicons name="arrow-forward" size={14} color={colors.ink} />
                </View>
              </View>
            </PastelCard>
          ))}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            You're allowed to slow down. That's a form of self-respect.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  flex: { flex: 1 },
  emojiBubble: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 26 },
  title: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink, marginBottom: 2 },
  sub: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, color: colors.ink, opacity: 0.75 },
  actionRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.md },
  beginBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  beginText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  footer: { marginTop: spacing.xl, alignItems: 'center' },
  footerText: {
    fontFamily: font.regular,
    fontStyle: 'italic',
    fontSize: 13,
    color: colors.mist,
    textAlign: 'center',
    maxWidth: 300,
  },
});
