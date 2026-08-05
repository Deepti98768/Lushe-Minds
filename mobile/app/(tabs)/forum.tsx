import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api, ForumPost, FORUM_CATEGORIES, ForumCategory } from '@/src/api';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

type SortKey = 'recent' | 'popular';

function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  const diff = (Date.now() - t) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  const days = Math.floor(diff / 86400);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function categoryTone(cat: string): keyof typeof tones {
  switch (cat) {
    case 'parenting': return 'peach';
    case 'self_care': return 'dustyLilac';
    case 'relationships': return 'lavender';
    case 'kids_behavior': return 'mint';
    default: return 'sky';
  }
}
function categoryLabel(cat: string): string {
  const m = FORUM_CATEGORIES.find((c) => c.key === cat);
  return m ? m.label : 'General';
}

export default function ForumListScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [category, setCategory] = useState<ForumCategory | null>(null);
  const [sort, setSort] = useState<SortKey>('recent');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (soft = false) => {
    if (!soft) setLoading(true);
    try {
      const r = await api.forumList(category || undefined, sort);
      setPosts(r.posts);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load forum posts.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [category, sort]);

  useEffect(() => { load(); }, [load]);
  useFocusEffect(useCallback(() => { load(true); }, [load]));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load(true);
  }, [load]);

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: tones.sky.wash }]} testID="forum-list-screen">
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.mist} />}
      >
        <Text style={styles.h1} testID="forum-title">LM FORUM</Text>
        <Text style={styles.sub}>A safe space to share, ask, and support each other.</Text>

        {/* Sort toggle */}
        <View style={styles.sortRow} testID="forum-sort-row">
          {(['recent', 'popular'] as SortKey[]).map((s) => {
            const active = sort === s;
            return (
              <Pressable
                key={s}
                testID={`sort-${s}`}
                onPress={() => setSort(s)}
                style={[
                  styles.sortPill,
                  { backgroundColor: active ? tones.sky.deep : '#FFFFFF', borderColor: active ? tones.sky.deep : tones.sky.border },
                ]}
              >
                <Text style={[styles.sortText, active && { fontFamily: font.extrabold }]}>
                  {s === 'recent' ? 'Recent' : 'Popular'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Category chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
          <Pressable
            testID="cat-all"
            onPress={() => setCategory(null)}
            style={[
              styles.catChip,
              { backgroundColor: !category ? tones.sky.deep : '#FFFFFF', borderColor: !category ? tones.sky.deep : tones.sky.border },
            ]}
          >
            <Text style={[styles.catText, !category && { fontFamily: font.extrabold }]}>All</Text>
          </Pressable>
          {FORUM_CATEGORIES.map((c) => {
            const active = category === c.key;
            const t = tones[categoryTone(c.key)];
            return (
              <Pressable
                key={c.key}
                testID={`cat-${c.key}`}
                onPress={() => setCategory(active ? null : c.key)}
                style={[
                  styles.catChip,
                  { backgroundColor: active ? t.deep : '#FFFFFF', borderColor: active ? t.deep : t.border },
                ]}
              >
                <Text style={[styles.catText, active && { fontFamily: font.extrabold }]}>{c.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 30 }} />
        ) : error ? (
          <Text style={styles.err}>{error}</Text>
        ) : posts.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyEmoji}>💬</Text>
            <Text style={styles.emptyText}>No posts yet in this category.</Text>
            <Text style={styles.emptySub}>Be the first to share.</Text>
          </View>
        ) : (
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            {posts.map((p) => {
              const t = tones[categoryTone(p.category)];
              return (
                <Pressable
                  key={p.id}
                  testID={`post-${p.id}`}
                  onPress={() => router.push(`/forum/${encodeURIComponent(p.id)}` as any)}
                  style={({ pressed }) => [
                    styles.postCard,
                    { borderColor: t.border, transform: [{ scale: pressed ? 0.995 : 1 }] },
                  ]}
                >
                  <View style={styles.postCatRow}>
                    <View style={[styles.catBadge, { backgroundColor: t.base, borderColor: t.deep }]}>
                      <Text style={styles.catBadgeText}>{categoryLabel(p.category)}</Text>
                    </View>
                    <Text style={styles.postTime}>{timeAgo(p.created_at)}</Text>
                  </View>
                  <Text style={styles.postTitle} numberOfLines={2}>{p.title}</Text>
                  <Text style={styles.postBody} numberOfLines={2}>{p.body}</Text>
                  <View style={styles.postMetaRow}>
                    <Text style={styles.postAuthor}>
                      {p.is_anonymous ? '🎭 ' : ''}
                      {p.author_display}
                      {p.is_anonymous && p.child_age != null ? `  ·  child age ${p.child_age}` : ''}
                    </Text>
                    <View style={styles.repliesChip}>
                      <Ionicons name="chatbubble-outline" size={11} color={colors.mist} />
                      <Text style={styles.repliesText}>{p.reply_count}</Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* FAB */}
      <Pressable
        testID="new-post-fab"
        onPress={() => router.push('/forum/new-post' as any)}
        style={[styles.fab, { bottom: insets.bottom + 88 }]}
      >
        <Ionicons name="add" size={22} color={colors.ink} />
        <Text style={styles.fabText}>New Post</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  h1: { fontFamily: font.extrabold, fontSize: 26, letterSpacing: 1.5, color: colors.ink },
  sub: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 4 },
  sortRow: { flexDirection: 'row', gap: 6, marginTop: spacing.md },
  sortPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  sortText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  catRow: { flexDirection: 'row', gap: 6, marginTop: 10, paddingRight: 8 },
  catChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  catText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  postCard: {
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    padding: spacing.md, gap: 4, ...shadow.soft,
  },
  postCatRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  catBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  catBadgeText: { fontFamily: font.bold, fontSize: 10, color: colors.ink, letterSpacing: 0.5 },
  postTime: { fontFamily: font.sansRegular, fontSize: 11, color: colors.mist },
  postTitle: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink, marginTop: 4 },
  postBody: { fontFamily: font.regular, fontSize: 13, color: colors.ink, opacity: 0.75, lineHeight: 18 },
  postMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  postAuthor: { fontFamily: font.sans, fontSize: 12, color: colors.ink, opacity: 0.7, flex: 1 },
  repliesChip: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  repliesText: { fontFamily: font.sansBold, fontSize: 11, color: colors.mist },
  err: { marginTop: 20, fontFamily: font.semibold, fontSize: 13, color: '#B04747' },
  emptyBox: { marginTop: 40, alignItems: 'center' },
  emptyEmoji: { fontSize: 40 },
  emptyText: { fontFamily: font.bold, fontSize: 14, color: colors.ink, marginTop: 8 },
  emptySub: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 4 },
  fab: {
    position: 'absolute', right: 20,
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 12, borderRadius: 999,
    backgroundColor: tones.sky.base, borderWidth: 1, borderColor: tones.sky.deep,
    ...shadow.card,
  },
  fabText: { fontFamily: font.extrabold, fontSize: 13, color: colors.ink },
});
