import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, PlusContentItem } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

const TYPE_LABEL: Record<string, { emoji: string; label: string }> = {
  meditation: { emoji: '🎧', label: 'Guided meditation' },
  worksheet: { emoji: '📄', label: 'Worksheet' },
  guide: { emoji: '📘', label: 'Guide' },
  video: { emoji: '🎥', label: 'Video' },
};

export default function ContentLibraryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signedIn, hydrated } = useAuth();
  const [items, setItems] = useState<PlusContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.plusContentList();
      setItems(r.items);
      setLocked(false);
      setError(null);
    } catch (e: any) {
      const msg = e?.message || '';
      if (/403|LM Plus/i.test(msg)) {
        setLocked(true);
      } else {
        setError(msg || 'Could not load library.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (hydrated) load(); }, [hydrated, load]);

  if (!hydrated) return null;

  if (!signedIn) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.dustyLilac.wash }]}>
        <Stack.Screen options={{ title: 'LM Plus Library' }} />
        <View style={{ padding: spacing.lg }}>
          <Text style={styles.err}>Please sign in to access the LM Plus content library.</Text>
          <PastelButton tone="dustyLilac" label="Sign in" onPress={() => router.push('/auth/signin' as any)} testID="library-signin" style={{ marginTop: spacing.md }} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.dustyLilac.wash }]} testID="plus-content-library">
      <Stack.Screen options={{ title: 'LM Plus Library' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>LM PLUS LIBRARY</Text>
        <Text style={styles.sub}>Exclusive meditations, worksheets & guides for members.</Text>

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : locked ? (
          <View style={styles.lockedCard} testID="library-locked">
            <Text style={styles.lockedEmoji}>🔒</Text>
            <Text style={styles.lockedTitle}>Members-only content</Text>
            <Text style={styles.lockedSub}>
              Subscribe to LM Plus (₹399/mo) to unlock guided meditations, printables and Deepthi&apos;s expert guides.
            </Text>
            <PastelButton
              tone="dustyLilac"
              label="Get LM Plus"
              onPress={() => router.push('/subscription/plan' as any)}
              testID="library-subscribe"
              style={{ marginTop: spacing.md }}
            />
          </View>
        ) : error ? (
          <Text style={styles.err}>{error}</Text>
        ) : items.length === 0 ? (
          <Text style={styles.empty}>New content coming soon ✨</Text>
        ) : (
          <View style={{ gap: spacing.md, marginTop: spacing.md }}>
            {items.map((it) => {
              const meta = TYPE_LABEL[it.type] || TYPE_LABEL.guide;
              return (
                <Pressable
                  key={it.id}
                  testID={`library-item-${it.id}`}
                  onPress={() => Linking.openURL(it.url).catch(() => {})}
                  style={({ pressed }) => [
                    styles.card,
                    { transform: [{ scale: pressed ? 0.99 : 1 }] },
                  ]}
                >
                  <View style={styles.emojiBox}>
                    <Text style={{ fontSize: 28 }}>{meta.emoji}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.rowInline}>
                      <View style={styles.typePill}>
                        <Text style={styles.typePillText}>{meta.label}</Text>
                      </View>
                      {it.is_featured ? (
                        <View style={styles.featuredPill}>
                          <Text style={styles.featuredText}>★ Featured</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.itemTitle} numberOfLines={2}>{it.title}</Text>
                    <Text style={styles.itemDesc} numberOfLines={2}>{it.description}</Text>
                    <View style={styles.openRow}>
                      <Text style={styles.openText}>Open</Text>
                      <Ionicons name="arrow-forward" size={12} color={colors.ink} />
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  h1: { fontFamily: font.extrabold, fontSize: 24, letterSpacing: 1, color: colors.ink },
  sub: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 4 },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: 20 },
  empty: { fontFamily: font.regular, fontSize: 13, color: colors.mist, marginTop: 20, fontStyle: 'italic' },
  lockedCard: {
    marginTop: spacing.lg, padding: spacing.lg,
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.dustyLilac.deep, alignItems: 'center', ...shadow.card,
  },
  lockedEmoji: { fontSize: 46 },
  lockedTitle: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink, marginTop: 8 },
  lockedSub: { fontFamily: font.regular, fontSize: 13, color: colors.ink, opacity: 0.75, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  card: {
    flexDirection: 'row', gap: spacing.md, padding: spacing.md,
    borderRadius: radius.xl, borderWidth: 1, borderColor: tones.dustyLilac.border,
    backgroundColor: '#FFFFFF', ...shadow.soft,
  },
  emojiBox: {
    width: 56, height: 56, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
    backgroundColor: tones.dustyLilac.wash, borderWidth: 1, borderColor: tones.dustyLilac.border,
  },
  rowInline: { flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' },
  typePill: {
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999,
    backgroundColor: tones.dustyLilac.base, borderWidth: 1, borderColor: tones.dustyLilac.deep,
  },
  typePillText: { fontFamily: font.bold, fontSize: 10, color: '#4B3D6B', letterSpacing: 0.4 },
  featuredPill: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999,
    backgroundColor: '#FFF6D6', borderWidth: 1, borderColor: '#E6C879',
  },
  featuredText: { fontFamily: font.extrabold, fontSize: 9, color: '#6B4E00', letterSpacing: 0.5 },
  itemTitle: { fontFamily: font.extrabold, fontSize: 15, color: colors.ink, marginTop: 4 },
  itemDesc: { fontFamily: font.regular, fontSize: 12, color: colors.ink, opacity: 0.72, marginTop: 2, lineHeight: 17 },
  openRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  openText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
});
