import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api } from '@/src/api';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function ConnectionCardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dateKey = useMemo(() => todayLocal(), []);

  const [today, setToday] = useState<{ date: string; prompt: string } | null>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const fresh = await api.connectionCardToday({
          date: dateKey,
          tz_offset_minutes: new Date().getTimezoneOffset(),
        });
        setToday(fresh);
        setCurrent(fresh.prompt);
      } catch (e: any) {
        setError(e?.message ?? 'Could not load today\u2019s card.');
      } finally {
        setLoading(false);
      }
    })();
  }, [dateKey]);

  const onAnother = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await api.connectionCardRandom();
      setCurrent(r.prompt);
    } catch (e: any) {
      setError(e?.message ?? 'Could not fetch another prompt.');
    } finally {
      setLoading(false);
    }
  }, []);

  const onReset = useCallback(() => {
    if (today) setCurrent(today.prompt);
  }, [today]);

  return (
    <View
      style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.dustyLilac.wash }]}
      testID="connection-card-screen"
    >
      <Stack.Screen options={{ title: 'Daily Connection Card' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable testID="connection-back" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>Daily Family Connection ✨</Text>
        <Text style={styles.sub}>
          A warm prompt to spark a real conversation with your child tonight.
        </Text>

        <View style={styles.card} testID="connection-card">
          <Text style={styles.eyebrow}>TODAY&rsquo;S CONNECTION PROMPT</Text>
          {loading && !current ? (
            <ActivityIndicator color={colors.mist} style={{ marginVertical: spacing.md }} />
          ) : (
            <Text style={styles.prompt} testID="connection-prompt">
              &ldquo;{current ?? '—'}&rdquo;
            </Text>
          )}

          <View style={styles.actions}>
            <Pressable
              testID="connection-another-btn"
              onPress={onAnother}
              disabled={loading}
              style={({ pressed }) => [
                styles.ghostBtn,
                {
                  opacity: loading ? 0.6 : pressed ? 0.85 : 1,
                },
              ]}
            >
              <Ionicons name="shuffle" size={14} color={colors.ink} />
              <Text style={styles.ghostBtnText}>Show another</Text>
            </Pressable>

            {today && current !== today.prompt ? (
              <Pressable
                testID="connection-reset-btn"
                onPress={onReset}
                style={({ pressed }) => [
                  styles.ghostBtn,
                  { opacity: pressed ? 0.85 : 1, backgroundColor: '#FFFFFF' },
                ]}
              >
                <Ionicons name="calendar" size={14} color={colors.ink} />
                <Text style={styles.ghostBtnText}>Back to today&rsquo;s</Text>
              </Pressable>
            ) : null}
          </View>

          {error ? (
            <Text style={styles.errorText} testID="connection-error">
              {error}
            </Text>
          ) : null}
        </View>

        <Text style={styles.footNote}>Try this at dinner tonight 🌸</Text>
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
  card: {
    marginTop: spacing.lg,
    backgroundColor: tones.dustyLilac.base,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.dustyLilac.border,
    padding: spacing.lg,
    ...shadow.card,
  },
  eyebrow: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.4,
    color: colors.ink,
    opacity: 0.7,
    marginBottom: spacing.sm,
  },
  prompt: {
    fontFamily: font.semibold,
    fontStyle: 'italic',
    fontSize: 20,
    lineHeight: 28,
    color: colors.ink,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.lg },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: tones.dustyLilac.deep,
    backgroundColor: tones.dustyLilac.wash,
  },
  ghostBtnText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  errorText: {
    marginTop: spacing.sm,
    fontFamily: font.semibold,
    fontSize: 12,
    color: '#B04747',
  },
  footNote: {
    marginTop: spacing.xl,
    fontFamily: font.regular,
    fontSize: 13,
    color: colors.mist,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
