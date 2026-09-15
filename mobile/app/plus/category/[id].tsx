import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { API_BASE } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { LmPlusCategory, LmPlusContent } from '@/src/lmPlus';

const TYPE_META: Record<string, { emoji: string; label: string }> = {
  text: { emoji: '📄', label: 'Article' },
  video: { emoji: '🎥', label: 'Video' },
  audio: { emoji: '🎧', label: 'Audio' },
  pdf: { emoji: '📑', label: 'PDF' },
};

export default function CategoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token } = useAuth();
  const [cat, setCat] = useState<LmPlusCategory | null>(null);
  const [subCats, setSubCats] = useState<LmPlusCategory[]>([]);
  const [items, setItems] = useState<LmPlusContent[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const catRes = await fetch(`${API_BASE}/api/lm-plus/categories/${id}`);
      if (catRes.ok) {
        const cd = await catRes.json();
        setCat(cd.category);
      }
      const allCatsRes = await fetch(`${API_BASE}/api/lm-plus/categories`);
      const allCats = allCatsRes.ok ? (await allCatsRes.json()).categories : [];
      setSubCats((allCats || []).filter((c: LmPlusCategory) => c.parent_id === id));

      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const ctr = await fetch(`${API_BASE}/api/lm-plus/content?category_id=${encodeURIComponent(id)}`, { headers });
      if (ctr.ok) {
        const ctd = await ctr.json();
        setItems(ctd.items || []);
      }
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => { load(); }, [load]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.dustyLilac.wash }]} testID="lm-plus-category">
      <Stack.Screen options={{ title: cat?.name || 'Category' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable testID="lmplus-cat-back" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        {cat ? (
          <>
            <Text style={styles.emojiBig}>{cat.icon_emoji}</Text>
            <Text style={styles.h1}>{cat.name}</Text>
            {cat.description ? <Text style={styles.sub}>{cat.description}</Text> : null}
          </>
        ) : null}

        {loading ? <ActivityIndicator color={colors.mist} style={{ marginTop: spacing.lg }} /> : null}

        {subCats.length > 0 ? (
          <>
            <Text style={styles.sectionH}>SUB-CATEGORIES</Text>
            <View style={styles.grid}>
              {subCats.map((sc) => (
                <Pressable
                  key={sc.id}
                  testID={`lmplus-subcat-${sc.id}`}
                  onPress={() => router.push(`/plus/category/${sc.id}` as any)}
                  style={styles.catTile}
                >
                  <Text style={styles.catEmoji}>{sc.icon_emoji}</Text>
                  <Text style={styles.catName} numberOfLines={2}>{sc.name}</Text>
                  <Text style={styles.catCount}>{sc.item_count ?? 0} items</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        {items.length > 0 ? (
          <>
            <Text style={styles.sectionH}>CONTENT ({items.length})</Text>
            <View style={{ gap: spacing.sm }}>
              {items.map((it) => {
                const meta = TYPE_META[it.content_type] || TYPE_META.text;
                return (
                  <Pressable
                    key={it.id}
                    testID={`lmplus-item-${it.id}`}
                    onPress={() => router.push(`/plus/play/${it.id}` as any)}
                    style={({ pressed }) => [styles.itemCard, { transform: [{ scale: pressed ? 0.99 : 1 }] }]}
                  >
                    <View style={styles.itemEmoji}>
                      <Text style={{ fontSize: 24 }}>{meta.emoji}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.rowInline}>
                        <View style={styles.typePill}><Text style={styles.typePillText}>{meta.label}</Text></View>
                        {it.locked ? (
                          <View style={styles.lockPill}><Text style={styles.lockPillText}>🔒 LM Plus</Text></View>
                        ) : null}
                      </View>
                      <Text style={styles.itemTitle} numberOfLines={2}>{it.title}</Text>
                      {it.description ? <Text style={styles.itemDesc} numberOfLines={2}>{it.description}</Text> : null}
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={colors.ink} />
                  </Pressable>
                );
              })}
            </View>
          </>
        ) : !loading && subCats.length === 0 ? (
          <Text style={styles.empty}>No content yet in this category.</Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  emojiBig: { fontSize: 40, marginTop: 4 },
  h1: { fontFamily: font.extrabold, fontSize: 24, color: colors.ink, marginTop: 4 },
  sub: { fontFamily: font.regular, fontSize: 13, color: colors.mist, marginTop: 4, lineHeight: 19 },
  sectionH: { marginTop: spacing.lg, marginBottom: spacing.sm, fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  catTile: {
    width: '48%', backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.dustyLilac.border, padding: spacing.md, ...shadow.soft,
    minHeight: 110,
  },
  catEmoji: { fontSize: 28 },
  catName: { fontFamily: font.extrabold, fontSize: 13, color: colors.ink, marginTop: 6 },
  catCount: { fontFamily: font.semibold, fontSize: 11, color: colors.mist, marginTop: 3 },
  itemCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.dustyLilac.border, padding: spacing.sm, ...shadow.soft,
  },
  itemEmoji: {
    width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: tones.dustyLilac.wash, borderWidth: 1, borderColor: tones.dustyLilac.border,
  },
  rowInline: { flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' },
  typePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: tones.dustyLilac.base, borderWidth: 1, borderColor: tones.dustyLilac.deep },
  typePillText: { fontFamily: font.bold, fontSize: 10, color: colors.ink },
  lockPill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, backgroundColor: tones.blush.base, borderWidth: 1, borderColor: tones.blush.deep },
  lockPillText: { fontFamily: font.bold, fontSize: 9, color: colors.ink },
  itemTitle: { fontFamily: font.extrabold, fontSize: 14, color: colors.ink, marginTop: 4 },
  itemDesc: { fontFamily: font.regular, fontSize: 12, color: colors.ink, opacity: 0.7, marginTop: 2, lineHeight: 17 },
  empty: { fontFamily: font.regular, fontSize: 13, color: colors.mist, marginTop: spacing.lg, textAlign: 'center', fontStyle: 'italic' },
});
