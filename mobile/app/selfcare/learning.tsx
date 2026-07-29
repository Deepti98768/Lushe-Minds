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

type Nugget = { title: string; body: string };
type SavedNugget = Nugget & { savedAt: string };

const SAVED_KEY = 'saved_nuggets';

const todayLocal = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function LearningScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dateKey = useMemo(() => todayLocal(), []);

  const [current, setCurrent] = useState<Nugget | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedNugget[]>([]);
  const [showSaved, setShowSaved] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(SAVED_KEY);
        if (raw) setSaved(JSON.parse(raw));
      } catch {
        // ignore
      }
      try {
        const tzOffset = new Date().getTimezoneOffset();
        const data = await api.learningToday({ date: dateKey, tz_offset_minutes: tzOffset });
        setCurrent({ title: data.title, body: data.body });
      } catch (e: any) {
        setError(e?.message ?? 'Could not load');
      }
    })();
  }, [dateKey]);

  const onAnother = useCallback(async () => {
    try {
      const r = await api.learningRandom();
      setCurrent({ title: r.title, body: r.body });
    } catch {
      // ignore
    }
  }, []);

  const persistSaved = useCallback(async (next: SavedNugget[]) => {
    setSaved(next);
    try {
      await AsyncStorage.setItem(SAVED_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const onSave = useCallback(async () => {
    if (!current) return;
    if (saved.some((s) => s.title === current.title && s.body === current.body)) return;
    const next: SavedNugget[] = [
      { ...current, savedAt: new Date().toISOString() },
      ...saved,
    ];
    await persistSaved(next);
  }, [current, saved, persistSaved]);

  const onRemove = useCallback(
    async (title: string, savedAt: string) => {
      const next = saved.filter((s) => !(s.title === title && s.savedAt === savedAt));
      await persistSaved(next);
    },
    [saved, persistSaved],
  );

  const t = tones.mint;
  const alreadySaved =
    !!current && saved.some((s) => s.title === current.title && s.body === current.body);

  return (
    <View style={[styles.container, { backgroundColor: t.wash, paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.headerRow}>
        <Pressable
          testID="learning-back"
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: t.base, borderColor: t.deep }]}
        >
          <Ionicons name="arrow-back" size={20} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>LEARNING NUGGETS</Text>
          <Text style={styles.title}>A bite of insight 📚</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 140 }}
        showsVerticalScrollIndicator={false}
      >
        <View testID="learning-card" style={[styles.card, { backgroundColor: t.base, borderColor: t.deep }]}>
          <Text style={[styles.cardEyebrow, { color: t.onBase }]}>TODAY'S LEARNING NUGGET</Text>
          {current ? (
            <>
              <Text style={styles.cardTitle} testID="learning-title">
                {current.title}
              </Text>
              <Text style={styles.cardBody} testID="learning-body">
                {current.body}
              </Text>
            </>
          ) : error ? (
            <Text style={styles.errorText}>Couldn't load today's nugget.</Text>
          ) : (
            <ActivityIndicator style={{ marginTop: spacing.md }} color={colors.mist} />
          )}
        </View>

        <Pressable testID="learning-another" onPress={onAnother} style={styles.ghostBtn}>
          <Text style={styles.ghostText}>Show me another</Text>
        </Pressable>

        <View style={styles.saveRow}>
          <Text style={styles.saveHint}>Want to save this?</Text>
          <Pressable
            testID="learning-save"
            onPress={onSave}
            disabled={!current || alreadySaved}
            style={[
              styles.saveBtn,
              {
                backgroundColor: alreadySaved ? tones.sage.base : t.deep,
                borderColor: alreadySaved ? tones.sage.deep : t.deep,
                opacity: !current ? 0.5 : 1,
              },
            ]}
          >
            <Text style={styles.saveText}>{alreadySaved ? '⭐ Saved' : '⭐ Save'}</Text>
          </Pressable>
        </View>

        {/* Saved nuggets */}
        <Pressable
          onPress={() => setShowSaved((v) => !v)}
          style={styles.savedHeader}
          testID="learning-toggle-saved"
        >
          <Text style={styles.savedTitle}>
            Your saved nuggets {saved.length ? `(${saved.length})` : ''}
          </Text>
          <Ionicons
            name={showSaved ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.ink}
          />
        </Pressable>

        {showSaved ? (
          saved.length === 0 ? (
            <Text style={styles.emptyText}>You haven't saved any yet.</Text>
          ) : (
            saved.map((s) => (
              <View
                key={`${s.title}-${s.savedAt}`}
                style={[styles.savedItem, { borderColor: t.border }]}
                testID={`learning-saved-${s.title}`}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.savedItemTitle}>{s.title}</Text>
                  <Text style={styles.savedItemBody}>{s.body}</Text>
                </View>
                <Pressable
                  testID={`learning-remove-${s.title}`}
                  onPress={() => onRemove(s.title, s.savedAt)}
                  hitSlop={8}
                >
                  <Ionicons name="close" size={18} color={colors.mist} />
                </Pressable>
              </View>
            ))
          )
        ) : null}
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
  cardTitle: { fontFamily: font.extrabold, fontSize: 20, lineHeight: 26, color: colors.ink },
  cardBody: {
    fontFamily: font.semibold,
    fontStyle: 'italic',
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
    marginTop: spacing.sm,
  },
  errorText: { fontFamily: font.regular, fontSize: 13, color: colors.mist },

  ghostBtn: {
    marginTop: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.pill,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#B7DEA9',
  },
  ghostText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },

  saveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    paddingHorizontal: 4,
  },
  saveHint: { fontFamily: font.semibold, fontSize: 13, color: colors.mist },
  saveBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1 },
  saveText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },

  savedHeader: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  savedTitle: { fontFamily: font.bold, fontSize: 13, letterSpacing: 1.2, color: colors.ink },
  emptyText: { fontFamily: font.regular, fontSize: 13, color: colors.mist, marginTop: 4 },
  savedItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  savedItemTitle: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  savedItemBody: {
    fontFamily: font.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.ink,
    marginTop: 2,
    opacity: 0.85,
  },
});
