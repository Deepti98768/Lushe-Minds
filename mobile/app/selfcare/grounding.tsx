import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

type Step = {
  key: string;
  count: number;
  sense: string;
  prompt: string;
  placeholder: string;
};

const STEPS: Step[] = [
  { key: 'see', count: 5, sense: 'see', prompt: 'Notice 5 things you can see', placeholder: 'e.g. a plant on the desk' },
  { key: 'touch', count: 4, sense: 'touch', prompt: 'Notice 4 things you can touch', placeholder: 'e.g. cool tabletop' },
  { key: 'hear', count: 3, sense: 'hear', prompt: 'Notice 3 things you can hear', placeholder: 'e.g. traffic outside' },
  { key: 'smell', count: 2, sense: 'smell', prompt: 'Notice 2 things you can smell', placeholder: 'e.g. warm chai' },
  { key: 'taste', count: 1, sense: 'taste', prompt: 'Notice 1 thing you can taste', placeholder: 'e.g. mint from earlier' },
];

export default function GroundingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [stepIdx, setStepIdx] = useState(0);
  const [items, setItems] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(STEPS.map((s) => [s.key, Array(s.count).fill('')])),
  );
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const step = STEPS[stepIdx];
  const done = stepIdx >= STEPS.length;

  const setItem = useCallback(
    (idx: number, value: string) => {
      setItems((prev) => {
        const next = { ...prev };
        const arr = [...(next[step.key] ?? [])];
        arr[idx] = value;
        next[step.key] = arr;
        return next;
      });
    },
    [step],
  );

  const advance = useCallback(() => {
    Animated.timing(fadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setStepIdx((i) => i + 1);
      Animated.timing(fadeAnim, { toValue: 1, duration: 250, useNativeDriver: true }).start();
    });
  }, [fadeAnim]);

  const restart = useCallback(() => {
    setItems(Object.fromEntries(STEPS.map((s) => [s.key, Array(s.count).fill('')])));
    setStepIdx(0);
  }, []);

  const progress = useMemo(() => (done ? 1 : stepIdx / STEPS.length), [stepIdx, done]);
  const t = tones.sage;

  return (
    <View style={[styles.container, { backgroundColor: t.wash, paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.headerRow}>
        <Pressable
          testID="grounding-back"
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: t.base, borderColor: t.deep }]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>5·4·3·2·1 GROUNDING</Text>
          <Text style={styles.title}>Anchor yourself here 🌿</Text>
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${progress * 100}%`, backgroundColor: t.deep },
          ]}
        />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          <Animated.View style={{ opacity: fadeAnim }}>
            {!done ? (
              <View
                testID={`grounding-step-${stepIdx + 1}`}
                style={[styles.stepCard, { backgroundColor: t.base, borderColor: t.border }]}
              >
                <Text style={styles.stepBadge}>{`STEP ${stepIdx + 1} OF ${STEPS.length}`}</Text>
                <Text style={styles.stepBigNumber}>{step.count}</Text>
                <Text style={styles.stepPrompt}>{step.prompt}</Text>
                <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
                  {Array.from({ length: step.count }).map((_, i) => (
                    <TextInput
                      key={i}
                      testID={`grounding-input-${step.key}-${i}`}
                      value={items[step.key][i]}
                      onChangeText={(v) => setItem(i, v)}
                      placeholder={step.placeholder}
                      placeholderTextColor={colors.mist}
                      style={styles.input}
                      returnKeyType={i === step.count - 1 ? 'done' : 'next'}
                    />
                  ))}
                </View>
                <Pressable
                  testID="grounding-next"
                  onPress={advance}
                  style={[styles.nextBtn, { backgroundColor: t.deep, borderColor: t.deep }]}
                >
                  <Text style={styles.nextText}>
                    {stepIdx === STEPS.length - 1 ? "I'm done" : 'Next'}
                  </Text>
                  <Ionicons name="arrow-forward" size={16} color={colors.ink} />
                </Pressable>
                <Text style={styles.skipHint}>
                  You can leave fields blank — just noticing is enough.
                </Text>
              </View>
            ) : (
              <View
                testID="grounding-complete"
                style={[styles.doneCard, { backgroundColor: t.base, borderColor: t.deep }]}
              >
                <Text style={styles.doneEmoji}>🌿</Text>
                <Text style={styles.doneHeading}>You're grounded, one breath at a time.</Text>
                <Text style={styles.doneSub}>Whenever the world speeds up, you can slow down.</Text>
                <View style={styles.doneRow}>
                  <Pressable
                    testID="grounding-again"
                    onPress={restart}
                    style={[styles.secondaryBtn, { borderColor: t.deep }]}
                  >
                    <Ionicons name="refresh" size={16} color={colors.ink} />
                    <Text style={styles.secondaryText}>Do it again</Text>
                  </Pressable>
                  <Pressable
                    testID="grounding-return"
                    onPress={() => router.replace('/(tabs)/selfcare')}
                    style={[styles.primaryBtn, { backgroundColor: t.deep, borderColor: t.deep }]}
                  >
                    <Text style={styles.primaryText}>Return to Self Care</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  eyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: colors.mist },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, marginTop: 2 },

  progressTrack: {
    marginHorizontal: spacing.lg,
    height: 5,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    marginBottom: spacing.md,
  },
  progressFill: { height: '100%', borderRadius: 999 },

  stepCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    ...shadow.soft,
  },
  stepBadge: { fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: colors.mist },
  stepBigNumber: {
    fontFamily: font.extrabold,
    fontSize: 84,
    lineHeight: 92,
    color: colors.ink,
    marginTop: spacing.sm,
  },
  stepPrompt: {
    fontFamily: font.extrabold,
    fontSize: 20,
    lineHeight: 26,
    color: colors.ink,
    marginTop: 4,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#D5E5CE',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: font.regular,
    fontSize: 14,
    color: colors.ink,
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.lg,
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  nextText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  skipHint: {
    marginTop: spacing.sm,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
  },

  doneCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: 'center',
    ...shadow.soft,
  },
  doneEmoji: { fontSize: 48, lineHeight: 56 },
  doneHeading: {
    fontFamily: font.extrabold,
    fontSize: 22,
    color: colors.ink,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  doneSub: {
    fontFamily: font.regular,
    fontSize: 14,
    color: colors.ink,
    opacity: 0.75,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  doneRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg, flexWrap: 'wrap', justifyContent: 'center' },
  primaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  primaryText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
  },
  secondaryText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
});
