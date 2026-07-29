import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { api } from '@/src/api';

const DEVICE_ID_KEY = 'lm_device_id';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

async function countKindnessLast30(): Promise<number> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    let count = 0;
    for (const k of keys) {
      if (!k.startsWith('kindness_done_')) continue;
      const dateStr = k.slice('kindness_done_'.length);
      const d = new Date(dateStr);
      if (!isNaN(d.getTime()) && d >= cutoff) count += 1;
    }
    return count;
  } catch {
    return 0;
  }
}

export default function KindnessScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dateKey = useMemo(() => todayLocal(), []);
  const storageKey = `kindness_done_${dateKey}`;

  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [extra, setExtra] = useState<string | null>(null);
  const [month, setMonth] = useState(0);

  useEffect(() => {
    (async () => {
      let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
      if (!id) {
        id = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
        await AsyncStorage.setItem(DEVICE_ID_KEY, id);
      }
      setDeviceId(id);

      const doneRaw = await AsyncStorage.getItem(storageKey);
      if (doneRaw) setDone(true);

      setMonth(await countKindnessLast30());

      try {
        const tzOffset = new Date().getTimezoneOffset();
        const data = await api.kindnessToday({ date: dateKey, tz_offset_minutes: tzOffset });
        setPrompt(data.prompt);
      } catch (e: any) {
        setError(e?.message ?? 'Could not load');
      }
    })();
  }, [dateKey, storageKey]);

  const onDone = useCallback(async () => {
    if (done || !deviceId) return;
    setSaving(true);
    try {
      await AsyncStorage.setItem(storageKey, new Date().toISOString());
      setDone(true);
      setMonth((m) => m + 1);
      try {
        await api.kindnessComplete({ device_id: deviceId, date: dateKey });
      } catch {
        // best-effort
      }
    } finally {
      setSaving(false);
    }
  }, [done, deviceId, storageKey, dateKey]);

  const onAnother = useCallback(async () => {
    try {
      const r = await api.kindnessRandom();
      // Avoid showing the same as today's prompt
      if (r.prompt === prompt) {
        const r2 = await api.kindnessRandom();
        setExtra(r2.prompt === prompt ? r.prompt : r2.prompt);
      } else {
        setExtra(r.prompt);
      }
    } catch {
      // ignore
    }
  }, [prompt]);

  const t = tones.apricot;

  return (
    <View style={[styles.container, { backgroundColor: t.wash, paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.headerRow}>
        <Pressable
          testID="kindness-back"
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: t.base, borderColor: t.deep }]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>KINDNESS PROMPTS</Text>
          <Text style={styles.title}>A small act, today 💗</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
      >
        <View testID="kindness-card" style={[styles.card, { backgroundColor: t.base, borderColor: t.deep }]}>
          <Text style={[styles.cardEyebrow, { color: t.onBase }]}>TODAY'S KINDNESS PROMPT</Text>
          {prompt ? (
            <Text style={styles.cardBody} testID="kindness-prompt">
              {prompt}
            </Text>
          ) : error ? (
            <Text style={styles.errorText}>Couldn't load today's prompt.</Text>
          ) : (
            <ActivityIndicator style={{ marginTop: spacing.md }} color={colors.mist} />
          )}
        </View>

        {done ? (
          <View style={[styles.doneRow, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}>
            <Ionicons name="checkmark-circle" size={16} color={colors.ink} />
            <Text style={styles.doneText} testID="kindness-done-state">Done for today 🌸</Text>
          </View>
        ) : (
          <Pressable
            testID="kindness-mark-done"
            onPress={onDone}
            disabled={saving || !prompt}
            style={[styles.primaryBtn, { backgroundColor: t.deep, borderColor: t.deep, opacity: !prompt || saving ? 0.5 : 1 }]}
          >
            {saving ? (
              <ActivityIndicator color={colors.ink} />
            ) : (
              <Text style={styles.primaryText}>Mark as done ✓</Text>
            )}
          </Pressable>
        )}

        <Pressable
          testID="kindness-another"
          onPress={onAnother}
          style={styles.ghostBtn}
        >
          <Text style={styles.ghostText}>Show me another</Text>
        </Pressable>

        {extra ? (
          <View style={[styles.subCard, { backgroundColor: '#FFFFFF', borderColor: t.border }]} testID="kindness-extra">
            <Text style={[styles.cardEyebrow, { color: colors.mist }]}>ANOTHER IDEA</Text>
            <Text style={styles.subCardBody}>{extra}</Text>
          </View>
        ) : null}

        <View style={styles.journeyCard} testID="kindness-journey">
          <Text style={styles.journeyLabel}>YOUR KINDNESS JOURNEY</Text>
          <Text style={styles.journeyText}>
            {month === 0
              ? "Your first act of kindness this month is just a tap away."
              : month === 1
              ? "You've spread kindness 1 time this month 💛"
              : `You've spread kindness ${month} times this month 💛`}
          </Text>
        </View>
      </ScrollView>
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
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  eyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: colors.mist },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, marginTop: 2 },
  card: { borderRadius: radius.xl, borderWidth: 1, padding: spacing.lg, ...shadow.soft },
  cardEyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, marginBottom: spacing.sm },
  cardBody: { fontFamily: font.bold, fontSize: 20, lineHeight: 28, color: colors.ink },
  errorText: { fontFamily: font.regular, fontSize: 13, color: colors.mist },
  primaryBtn: {
    marginTop: spacing.lg,
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  doneRow: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  doneText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  ghostBtn: {
    marginTop: spacing.sm,
    paddingVertical: 12,
    borderRadius: radius.pill,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEBF97',
  },
  ghostText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  subCard: {
    marginTop: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
  },
  subCardBody: { fontFamily: font.semibold, fontSize: 15, lineHeight: 22, color: colors.ink },
  journeyCard: {
    marginTop: spacing.xl,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3E1CE',
  },
  journeyLabel: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.mist,
    marginBottom: 4,
  },
  journeyText: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20, color: colors.ink },
});
