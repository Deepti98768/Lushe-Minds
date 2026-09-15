import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { API_BASE } from '@/src/api';
import { useAuth } from '@/src/auth';
import PastelButton from '@/components/PastelButton';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { LmPlusCategory, LmPlusContent } from '@/src/lmPlus';

const TYPE_META: Record<string, { emoji: string; label: string }> = {
  text: { emoji: '📄', label: 'Article' },
  video: { emoji: '🎥', label: 'Video' },
  audio: { emoji: '🎧', label: 'Audio' },
  pdf: { emoji: '📑', label: 'PDF' },
};

type ProgressItem = { progress: { content_id: string; progress_value: number; progress_total: number }, content: LmPlusContent };
type DownloadItem = { download: { content_id: string }, content: LmPlusContent };

export default function LmPlusHomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { token, signedIn, hydrated, user } = useAuth();
  const [categories, setCategories] = useState<LmPlusCategory[] | null>(null);
  const [hasSub, setHasSub] = useState(false);
  const [continueItems, setContinueItems] = useState<ProgressItem[]>([]);
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Categories (public).
      const cr = await fetch(`${API_BASE}/api/lm-plus/categories`);
      const cd = await cr.json();
      setCategories(cd.categories || []);

      // Subscription check via content endpoint's has_active_lm_plus flag.
      if (token) {
        const ctr = await fetch(`${API_BASE}/api/lm-plus/content`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const ctd = await ctr.json();
        setHasSub(Boolean(ctd.has_active_lm_plus));

        // Continue watching + downloads.
        const [pr, dr] = await Promise.all([
          fetch(`${API_BASE}/api/lm-plus/progress/mine`, { headers: { Authorization: `Bearer ${token}` } }),
          fetch(`${API_BASE}/api/lm-plus/downloads/mine`, { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        if (pr.ok) {
          const pd = await pr.json();
          setContinueItems(pd.items || []);
        }
        if (dr.ok) {
          const dd = await dr.json();
          setDownloads(dd.items || []);
        }
      } else {
        setHasSub(false);
        setContinueItems([]);
        setDownloads([]);
      }
    } catch {
      // ignore, show empty state
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { if (hydrated) load(); }, [hydrated, load]);
  useFocusEffect(useCallback(() => { if (hydrated) load(); }, [hydrated, load]));

  if (!hydrated) return null;

  const isOwnerAdmin = (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';
  const rootCats = (categories || []).filter((c) => !c.parent_id && c.is_active);

  const renderMiniCard = (it: LmPlusContent) => {
    const meta = TYPE_META[it.content_type] || TYPE_META.text;
    return (
      <Pressable
        key={it.id}
        testID={`lmplus-mini-${it.id}`}
        onPress={() => router.push(`/plus/play/${it.id}` as any)}
        style={styles.miniCard}
      >
        <View style={styles.miniEmoji}>
          <Text style={{ fontSize: 22 }}>{meta.emoji}</Text>
        </View>
        <Text style={styles.miniTitle} numberOfLines={2}>{it.title}</Text>
        <Text style={styles.miniType}>{meta.label}</Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.dustyLilac.wash }]} testID="lm-plus-home">
      <Stack.Screen options={{ title: 'LM Plus' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.h1}>🌸 LM PLUS</Text>
            <Text style={styles.sub}>Exclusive library of guides, meditations, videos & tools.</Text>
          </View>
          {isOwnerAdmin ? (
            <Pressable
              testID="lmplus-admin-shortcut"
              onPress={() => router.push('/plus/admin/manage-categories' as any)}
              style={styles.adminBtn}
            >
              <Ionicons name="settings-outline" size={16} color={colors.ink} />
              <Text style={styles.adminBtnText}>Manage</Text>
            </Pressable>
          ) : null}
        </View>

        {signedIn ? (
          <View style={[styles.statusChip, { backgroundColor: hasSub ? tones.sage.base : tones.apricot.base, borderColor: hasSub ? tones.sage.deep : tones.apricot.deep }]}>
            <Text style={styles.statusChipText}>
              {hasSub ? '✨ LM Plus active' : '🔒 Not subscribed'}
            </Text>
          </View>
        ) : null}

        {!signedIn ? (
          <View style={styles.lockedCard}>
            <Text style={styles.lockedTitle}>Sign in to access LM Plus</Text>
            <PastelButton
              tone="dustyLilac"
              label="Sign in"
              onPress={() => router.push('/auth/signin' as any)}
              testID="lmplus-signin"
              style={{ marginTop: spacing.sm }}
            />
          </View>
        ) : null}

        {loading ? <ActivityIndicator color={colors.mist} style={{ marginTop: 30 }} /> : null}

        {signedIn && continueItems.length > 0 ? (
          <>
            <Text style={styles.sectionH}>▶️ CONTINUE WATCHING</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: spacing.lg }}>
              {continueItems.slice(0, 5).map((p) => renderMiniCard(p.content))}
            </ScrollView>
          </>
        ) : null}

        {signedIn && downloads.length > 0 ? (
          <>
            <Text style={styles.sectionH}>⬇️ DOWNLOADED</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: spacing.lg }}>
              {downloads.slice(0, 10).map((d) => renderMiniCard(d.content))}
            </ScrollView>
          </>
        ) : null}

        <Text style={styles.sectionH}>📚 CATEGORIES</Text>
        {!loading && rootCats.length === 0 ? (
          <Text style={styles.empty}>Library is being curated. Check back soon ✨</Text>
        ) : (
          <View style={styles.grid}>
            {rootCats.map((cat) => (
              <Pressable
                key={cat.id}
                testID={`lmplus-cat-${cat.id}`}
                onPress={() => router.push(`/plus/category/${cat.id}` as any)}
                style={({ pressed }) => [styles.catTile, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}
              >
                <Text style={styles.catEmoji}>{cat.icon_emoji}</Text>
                <Text style={styles.catName} numberOfLines={2}>{cat.name}</Text>
                <Text style={styles.catCount}>{cat.item_count ?? 0} items</Text>
              </Pressable>
            ))}
          </View>
        )}

        {signedIn && !hasSub ? (
          <View style={styles.lockedCard}>
            <Text style={styles.lockedEmoji}>🔒</Text>
            <Text style={styles.lockedTitle}>Unlock the full library</Text>
            <Text style={styles.lockedSub}>Subscribe to LM Plus for full access to premium content.</Text>
            <PastelButton
              tone="dustyLilac"
              label="Get LM Plus"
              onPress={() => router.push('/subscription/plan' as any)}
              testID="lmplus-subscribe-cta"
              style={{ marginTop: spacing.sm }}
            />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.sm },
  h1: { fontFamily: font.extrabold, fontSize: 24, letterSpacing: 1, color: colors.ink },
  sub: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 4 },
  adminBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999,
    borderWidth: 1, borderColor: tones.dustyLilac.deep, backgroundColor: tones.dustyLilac.base,
  },
  adminBtnText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  statusChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999,
    borderWidth: 1, marginTop: spacing.sm,
  },
  statusChipText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  sectionH: {
    marginTop: spacing.lg, marginBottom: spacing.sm,
    fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  catTile: {
    width: '48%', backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.dustyLilac.border, padding: spacing.md, ...shadow.soft,
    minHeight: 120,
  },
  catEmoji: { fontSize: 30 },
  catName: { fontFamily: font.extrabold, fontSize: 14, color: colors.ink, marginTop: 8 },
  catCount: { fontFamily: font.semibold, fontSize: 11, color: colors.mist, marginTop: 4 },
  miniCard: {
    width: 140, backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.dustyLilac.border, padding: spacing.sm, ...shadow.soft,
  },
  miniEmoji: {
    height: 60, borderRadius: radius.md, backgroundColor: tones.dustyLilac.wash,
    alignItems: 'center', justifyContent: 'center', marginBottom: 6,
  },
  miniTitle: { fontFamily: font.bold, fontSize: 12, color: colors.ink, minHeight: 32 },
  miniType: { fontFamily: font.semibold, fontSize: 10, color: colors.mist, marginTop: 2 },
  empty: { fontFamily: font.regular, fontSize: 13, color: colors.mist, marginTop: 8, fontStyle: 'italic', textAlign: 'center' },
  lockedCard: {
    marginTop: spacing.lg, padding: spacing.lg,
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.dustyLilac.deep, alignItems: 'center', ...shadow.card,
  },
  lockedEmoji: { fontSize: 36 },
  lockedTitle: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink, marginTop: 6, textAlign: 'center' },
  lockedSub: { fontFamily: font.regular, fontSize: 12, color: colors.mist, textAlign: 'center', marginTop: 4 },
});
