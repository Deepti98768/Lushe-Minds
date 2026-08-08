import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelCard from '@/components/PastelCard';
import SectionHeader from '@/components/SectionHeader';
import AppBackground from '@/components/ui/AppBackground';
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
    key: 'stress-check',
    emoji: '🧸',
    title: 'Parenting Overload & Stress Check',
    subtitle: 'A 5-question warmth check for how you\u2019re holding up.',
    tone: 'apricot',
    route: '/parents/stress-check',
  },
  {
    key: 'age-guides',
    emoji: '🧩',
    title: 'Age-Based Behavior Guides',
    subtitle: 'Quick psychology-backed tips for each stage of childhood.',
    tone: 'sky',
    route: '/parents/age-guides',
  },
  {
    key: 'scripts',
    emoji: '💬',
    title: '\u201CWhat to Say\u201D Script Generator',
    subtitle: 'Warm phrases you can use in tricky parenting moments.',
    tone: 'butter',
    route: '/parents/scripts',
  },
  {
    key: 'milestones',
    emoji: '📈',
    title: 'Child Milestone Checklist',
    subtitle: 'Gentle developmental markers by age bracket.',
    tone: 'sage',
    route: '/parents/milestones',
  },
  {
    key: 'connection-card',
    emoji: '✨',
    title: 'Daily Family Connection Card',
    subtitle: 'A warm prompt to spark real conversation tonight.',
    tone: 'dustyLilac',
    route: '/parents/connection-card',
  },
];

export default function ParentsCornerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <AppBackground>
      <View
        style={[styles.container, { paddingTop: insets.top + spacing.md }]}
        testID="parents-corner-screen"
      >
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
      >
        <SectionHeader
          title="LM PARENTS CORNER"
          subtitle="Warm, psychology-backed tools for the everyday challenges of raising kids."
        />

        <View style={{ gap: spacing.md, marginTop: spacing.sm }}>
          {TOOLS.map((t) => (
            <PastelCard
              key={t.key}
              tone={t.tone}
              padding="lg"
              testID={`parents-card-${t.key}`}
              onPress={() => router.push(t.route as any)}
            >
              <View style={styles.row}>
                <View style={[styles.emojiBubble, { backgroundColor: tones[t.tone].deep }]}>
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
                  <Text style={styles.beginText}>Open</Text>
                  <Ionicons name="arrow-forward" size={14} color={colors.ink} />
                </View>
              </View>
            </PastelCard>
          ))}
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Every parent is doing their best with what they have today. You are enough.
          </Text>
        </View>
      </ScrollView>
      </View>
    </AppBackground>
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
  title: { fontFamily: font.extrabold, fontSize: 17, color: colors.ink, marginBottom: 2 },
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
