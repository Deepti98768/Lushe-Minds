import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import AsyncStorage from '@react-native-async-storage/async-storage';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { api, DailyContent } from '@/src/api';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function AffirmationScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const dateKey = useMemo(() => todayLocal(), []);
  const storageKey = `affirmation_own_${dateKey}`;
  const [daily, setDaily] = useState<DailyContent | null>(null);
  const [ownDraft, setOwnDraft] = useState('');
  const [ownSaved, setOwnSaved] = useState<string | null>(null);
  const [taps, setTaps] = useState<number>(0);
  const bounces = useMemo(
    () => [new Animated.Value(1), new Animated.Value(1), new Animated.Value(1)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    (async () => {
      try {
        const cachedDaily = await AsyncStorage.getItem(`daily_${dateKey}`);
        if (cachedDaily) setDaily(JSON.parse(cachedDaily));
      } catch {
        // ignore
      }
      try {
        const tzOffset = new Date().getTimezoneOffset();
        const fresh = await api.dailyContent({ date: dateKey, tz_offset_minutes: tzOffset });
        setDaily(fresh);
      } catch {
        // offline is fine
      }
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as { text: string; taps: number };
          setOwnSaved(parsed.text);
          setOwnDraft(parsed.text);
          setTaps(parsed.taps ?? 0);
        }
      } catch {
        // ignore
      }
    })();
  }, [dateKey, storageKey]);

  const persist = useCallback(
    async (text: string, tapCount: number) => {
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify({ text, taps: tapCount }));
      } catch {
        // ignore
      }
    },
    [storageKey],
  );

  const onSaveOwn = useCallback(async () => {
    const trimmed = ownDraft.trim();
    if (!trimmed) return;
    setOwnSaved(trimmed);
    setTaps(0);
    await persist(trimmed, 0);
  }, [ownDraft, persist]);

  const onTapDot = useCallback(
    (i: number) => {
      if (!ownSaved) return;
      if (i !== taps) return; // must tap next in sequence
      const next = taps + 1;
      setTaps(next);
      // bounce animation
      const b = bounces[i];
      b.setValue(0.6);
      Animated.spring(b, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start();
      persist(ownSaved, next);
    },
    [taps, ownSaved, bounces, persist],
  );

  const onReset = useCallback(async () => {
    setTaps(0);
    if (ownSaved) await persist(ownSaved, 0);
  }, [ownSaved, persist]);

  const t = tones.dustyLilac;

  return (
    <View style={[styles.container, { backgroundColor: t.wash, paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.headerRow}>
        <Pressable
          testID="affirmation-back"
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: t.base, borderColor: t.deep }]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>AFFIRMATION PRACTICE</Text>
          <Text style={styles.title}>Words that hold you 🤍</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Today's daily affirmation */}
          <View
            style={[styles.dailyCard, { backgroundColor: tones.blush.base, borderColor: tones.blush.border }]}
            testID="affirmation-daily"
          >
            <Text style={[styles.dailyLabel, { color: tones.blush.onBase }]}>TODAY'S AFFIRMATION</Text>
            {daily ? (
              <Text style={styles.dailyText}>🤍  {daily.affirmation}</Text>
            ) : (
              <ActivityIndicator style={{ marginTop: spacing.sm }} color={colors.mist} />
            )}
          </View>

          {/* Own affirmation editor */}
          <View style={[styles.editorCard, { backgroundColor: '#FFFFFF', borderColor: t.border }]}>
            <Text style={styles.ownLabel}>WRITE YOUR OWN</Text>
            <TextInput
              testID="affirmation-input"
              value={ownDraft}
              onChangeText={setOwnDraft}
              placeholder="Write your own affirmation for today…"
              placeholderTextColor={colors.mist}
              multiline
              style={styles.input}
            />
            <Pressable
              testID="affirmation-save"
              onPress={onSaveOwn}
              disabled={!ownDraft.trim()}
              style={[
                styles.saveBtn,
                {
                  backgroundColor: t.deep,
                  borderColor: t.deep,
                  opacity: !ownDraft.trim() ? 0.5 : 1,
                },
              ]}
            >
              <Text style={styles.saveText}>{ownSaved ? 'Save changes' : 'Save my affirmation'}</Text>
            </Pressable>
          </View>

          {/* Repeat card */}
          {ownSaved ? (
            <View
              style={[styles.repeatCard, { backgroundColor: t.base, borderColor: t.deep }]}
              testID="affirmation-repeat"
            >
              <Text style={styles.repeatQuote}>“{ownSaved}”</Text>
              <Text style={styles.repeatPrompt}>Repeat 3 times slowly 🕊️</Text>
              <View style={styles.dotsRow}>
                {[0, 1, 2].map((i) => {
                  const filled = i < taps;
                  return (
                    <Pressable
                      key={i}
                      testID={`affirmation-dot-${i}`}
                      onPress={() => onTapDot(i)}
                      hitSlop={10}
                    >
                      <Animated.View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: filled ? t.deep : '#FFFFFF',
                            borderColor: t.deep,
                            transform: [{ scale: bounces[i] }],
                          },
                        ]}
                      >
                        {filled ? <Ionicons name="checkmark" size={16} color={colors.ink} /> : null}
                      </Animated.View>
                    </Pressable>
                  );
                })}
              </View>
              {taps === 0 ? (
                <Text style={styles.tapHint}>Tap the first dot when you're ready.</Text>
              ) : taps < 3 ? (
                <Text style={styles.tapHint}>Say it slowly — {3 - taps} more.</Text>
              ) : (
                <View style={styles.completeRow}>
                  <Text style={styles.completeText}>Well done — carry this with you 🌸</Text>
                  <Pressable testID="affirmation-reset" onPress={onReset} style={styles.resetBtn}>
                    <Ionicons name="refresh" size={13} color={colors.ink} />
                    <Text style={styles.resetText}>Repeat again</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ) : null}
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
    marginBottom: spacing.md,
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

  dailyCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    ...shadow.soft,
  },
  dailyLabel: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, marginBottom: spacing.sm, opacity: 0.85 },
  dailyText: {
    fontFamily: font.semibold,
    fontStyle: 'italic',
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
  },

  editorCard: {
    marginTop: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
  },
  ownLabel: { fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: colors.mist, marginBottom: spacing.sm },
  input: {
    minHeight: 80,
    backgroundColor: '#FAF7FE',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#E7DFF3',
    padding: spacing.md,
    fontFamily: font.semibold,
    fontStyle: 'italic',
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  saveBtn: {
    marginTop: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  saveText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },

  repeatCard: {
    marginTop: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: 'center',
    ...shadow.soft,
  },
  repeatQuote: {
    fontFamily: font.extrabold,
    fontSize: 22,
    lineHeight: 30,
    color: colors.ink,
    textAlign: 'center',
  },
  repeatPrompt: {
    fontFamily: font.semibold,
    fontSize: 13,
    color: colors.mist,
    letterSpacing: 0.5,
    marginTop: spacing.md,
  },
  dotsRow: { flexDirection: 'row', gap: 16, marginTop: spacing.md },
  dot: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapHint: {
    marginTop: spacing.md,
    fontFamily: font.regular,
    fontSize: 13,
    color: colors.mist,
    textAlign: 'center',
  },
  completeRow: { alignItems: 'center', marginTop: spacing.md, gap: spacing.sm },
  completeText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  resetText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
});
