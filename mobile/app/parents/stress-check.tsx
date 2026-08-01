import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import PastelCard from '@/components/PastelCard';
import PastelButton from '@/components/PastelButton';
import { tones, Tone, colors, spacing, font, radius, shadow } from '@/src/theme';
import { pickDailySlice, todayLocalYMD } from '@/src/dailyPick';

type Scoring = 'standard' | 'reversed';
type Option = { label: string; score: number };
type Question = { text: string; scoring: Scoring };

const STD_OPTIONS: Option[] = [
  { label: 'Never', score: 0 },
  { label: 'Rarely', score: 1 },
  { label: 'Sometimes', score: 2 },
  { label: 'Often', score: 3 },
  { label: 'Every day', score: 4 },
];
const REV_OPTIONS: Option[] = [
  { label: 'Never', score: 4 },
  { label: 'Rarely', score: 3 },
  { label: 'Sometimes', score: 2 },
  { label: 'Often', score: 1 },
  { label: 'Every day', score: 0 },
];

const QUESTION_POOL: Question[] = [
  { text: "In the past week, how often did you feel overwhelmed by your child's behavior?", scoring: 'standard' },
  { text: 'How often did you lose patience or raise your voice with your child?', scoring: 'standard' },
  { text: 'Did you feel emotionally drained at the end of most days?', scoring: 'standard' },
  { text: 'Did you find yourself enjoying small parenting moments?', scoring: 'reversed' },
  { text: 'Did you feel supported by your partner or family?', scoring: 'reversed' },
  { text: 'Did you sleep at least 6 hours most nights?', scoring: 'reversed' },
  { text: 'Did screen time or homework battles leave you exhausted?', scoring: 'standard' },
  { text: 'Did you have a moment just for yourself this week?', scoring: 'reversed' },
  { text: 'Did you feel guilt about your parenting?', scoring: 'standard' },
  { text: "Did your child's meltdown feel disproportionate to the trigger?", scoring: 'standard' },
  { text: 'Did you snap at your partner or family over parenting stress?', scoring: 'standard' },
  { text: 'Did you connect meaningfully with your child today?', scoring: 'reversed' },
  { text: 'Did you feel resentful of the demands of parenting?', scoring: 'standard' },
  { text: 'Did you enjoy a full meal without interruption?', scoring: 'reversed' },
  { text: 'Did small daily tasks feel harder than usual?', scoring: 'standard' },
  { text: 'Did you laugh out loud with your child?', scoring: 'reversed' },
  { text: 'Did you feel isolated or lonely as a parent?', scoring: 'standard' },
  { text: 'Did you have time to move your body (walk, stretch, exercise)?', scoring: 'reversed' },
  { text: 'Did bedtime routines feel like a battle?', scoring: 'standard' },
  { text: 'Did you feel proud of a small parenting choice you made?', scoring: 'reversed' },
  { text: 'Did you find yourself scrolling to numb out at night?', scoring: 'standard' },
  { text: 'Did you ask for help when you needed it?', scoring: 'reversed' },
  { text: 'Did you feel like you were on autopilot most of the week?', scoring: 'standard' },
  { text: 'Did you notice a moment of pure joy with your child?', scoring: 'reversed' },
  { text: 'Did you compare yourself to other parents (online or in person)?', scoring: 'standard' },
  { text: 'Did you eat regular meals during the day?', scoring: 'reversed' },
  { text: "Did your child's behaviour feel like a reflection of your worth?", scoring: 'standard' },
  { text: 'Did you make space to talk with your partner (or a trusted friend)?', scoring: 'reversed' },
  { text: 'Did you feel a knot in your chest when you thought about tomorrow?', scoring: 'standard' },
  { text: 'Did you catch yourself using kind, warm words with your child?', scoring: 'reversed' },
];

type Band = { min: number; max: number; tone: Tone; message: string };
const BANDS: Band[] = [
  { min: 0, max: 5, tone: 'sage', message: "You're doing beautifully 🌸 — small check-ins keep it that way." },
  { min: 6, max: 10, tone: 'butter', message: 'Some strain is showing 🌿 — a small self-care pause can help.' },
  { min: 11, max: 15, tone: 'apricot', message: 'Signs of parenting burnout 🌷 — please prioritise your own wellbeing.' },
  { min: 16, max: 20, tone: 'blush', message: "You're carrying a lot 💗 — reaching out to a specialist is a strong, caring step." },
];

const LAST_KEY_PREFIX = 'stress_check_last_';
const NUM_QUESTIONS = 5;

export default function StressCheckScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dateKey = useMemo(() => todayLocalYMD(), []);

  // Deterministic daily slice — offset +23 so it doesn't sync with other daily content.
  const todaysQuestions = useMemo(
    () => pickDailySlice(QUESTION_POOL, NUM_QUESTIONS, 23),
    [dateKey], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const [answers, setAnswers] = useState<Record<number, number | null>>({});
  const [submitted, setSubmitted] = useState(false);
  const [lastCheckIn, setLastCheckIn] = useState<{ date: string; score: number } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const keys = await AsyncStorage.getAllKeys();
        const stressKeys = keys.filter((k) => k.startsWith(LAST_KEY_PREFIX));
        if (stressKeys.length) {
          stressKeys.sort();
          const latest = stressKeys[stressKeys.length - 1];
          const raw = await AsyncStorage.getItem(latest);
          if (raw) {
            const parsed = JSON.parse(raw);
            setLastCheckIn({ date: latest.slice(LAST_KEY_PREFIX.length), score: parsed.score });
          }
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  const total = useMemo(() => {
    return Object.values(answers).reduce<number>((sum, v) => sum + (v ?? 0), 0);
  }, [answers]);

  const allAnswered = todaysQuestions.every((_, i) => answers[i] !== undefined && answers[i] !== null);
  const band = useMemo(() => BANDS.find((b) => total >= b.min && total <= b.max) ?? BANDS[0], [total]);

  const onSubmit = useCallback(async () => {
    if (!allAnswered) return;
    setSubmitted(true);
    try {
      await AsyncStorage.setItem(`${LAST_KEY_PREFIX}${dateKey}`, JSON.stringify({ score: total }));
      setLastCheckIn({ date: dateKey, score: total });
    } catch {
      // ignore
    }
  }, [allAnswered, dateKey, total]);

  const restart = useCallback(() => {
    setAnswers({});
    setSubmitted(false);
  }, []);

  if (submitted) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones[band.tone].wash }]} testID="stress-result">
        <Stack.Screen options={{ title: 'Stress Check' }} />
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
          <Pressable testID="stress-back-hub" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <Text style={styles.eyebrow}>YOUR CHECK-IN</Text>
          <Text style={styles.h1}>Score: {total} / 20</Text>

          <PastelCard tone={band.tone} padding="lg" style={{ marginTop: spacing.md }} testID="stress-result-card">
            <Text style={styles.resultMessage}>{band.message}</Text>
          </PastelCard>

          <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
            <PastelButton
              tone="dustyLilac"
              label="Explore Self Care"
              onPress={() => router.push('/(tabs)/selfcare' as any)}
              testID="stress-cta-selfcare"
            />
            <PastelButton
              tone="blush"
              label="Talk to a Specialist"
              onPress={() => router.push('/(tabs)/specialists' as any)}
              testID="stress-cta-specialists"
            />
            <PastelButton
              tone="peach"
              variant="secondary"
              label="Retake the check-in"
              onPress={restart}
              testID="stress-retake"
            />
          </View>

          <Text style={styles.footNote}>
            This is a gentle self-reflection tool, not a diagnosis. Trust what feels true for you.
          </Text>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.apricot.wash }]} testID="stress-check">
      <Stack.Screen options={{ title: 'Stress Check' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable testID="stress-back-hub" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>Parenting Stress Check</Text>
        <Text style={styles.sub}>
          Answer honestly — this is only for you. Takes about a minute.
        </Text>

        <View style={styles.dailyPill} testID="stress-daily-pill">
          <Ionicons name="sparkles" size={12} color={colors.ink} />
          <Text style={styles.dailyPillText}>
            Today&rsquo;s questions · Come back tomorrow for a fresh set.
          </Text>
        </View>

        {lastCheckIn ? (
          <View style={styles.lastPill} testID="stress-last-pill">
            <Ionicons name="calendar" size={12} color={colors.ink} />
            <Text style={styles.lastPillText}>
              Last check-in: {lastCheckIn.date} · Score {lastCheckIn.score}/20
            </Text>
          </View>
        ) : null}

        <View style={{ gap: spacing.md, marginTop: spacing.md }}>
          {todaysQuestions.map((q, idx) => {
            const options = q.scoring === 'reversed' ? REV_OPTIONS : STD_OPTIONS;
            return (
              <View key={idx} style={styles.qCard} testID={`stress-q-${idx}`}>
                <Text style={styles.qNum}>{`Q${idx + 1}`}</Text>
                <Text style={styles.qText}>{q.text}</Text>
                <View style={styles.optRow}>
                  {options.map((opt) => {
                    const selected = answers[idx] === opt.score;
                    return (
                      <Pressable
                        key={opt.label}
                        testID={`stress-q${idx}-${opt.label}`}
                        onPress={() => setAnswers((prev) => ({ ...prev, [idx]: opt.score }))}
                        style={[
                          styles.optChip,
                          {
                            backgroundColor: selected ? tones.apricot.deep : '#FFFFFF',
                            borderColor: selected ? tones.apricot.deep : tones.apricot.border,
                          },
                        ]}
                      >
                        <Text style={styles.optText}>{opt.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>

        <PastelButton
          tone="apricot"
          label={allAnswered ? 'See my result' : `Answer all ${todaysQuestions.length} questions`}
          disabled={!allAnswered}
          onPress={onSubmit}
          testID="stress-submit"
          style={{ marginTop: spacing.lg }}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  eyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.4, color: colors.mist },
  h1: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink, marginTop: 2 },
  sub: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.mist, marginTop: 4 },
  dailyPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.md,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: tones.butter.base,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tones.butter.border,
  },
  dailyPillText: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
  lastPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: tones.apricot.base,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tones.apricot.border,
  },
  lastPillText: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
  qCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.apricot.border,
    padding: spacing.md,
    ...shadow.soft,
  },
  qNum: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.mist,
    marginBottom: 4,
  },
  qText: { fontFamily: font.semibold, fontSize: 15, lineHeight: 21, color: colors.ink },
  optRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.sm },
  optChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  optText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  resultMessage: {
    fontFamily: font.semibold,
    fontStyle: 'italic',
    fontSize: 17,
    lineHeight: 24,
    color: colors.ink,
  },
  footNote: {
    marginTop: spacing.lg,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
