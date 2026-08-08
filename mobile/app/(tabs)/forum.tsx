import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, KeyboardAvoidingView, Modal, Platform,
  Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api, ForumPost, FORUM_CATEGORIES, ForumCategory } from '@/src/api';
import { useAuth } from '@/src/auth';
import AppBackground from '@/components/ui/AppBackground';
import { tones, colors, spacing, font, radius, shadow, Tone } from '@/src/theme';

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

// Pastel palette per category — matches the brief.
const CATEGORY_TONE: Record<string, Tone> = {
  parenting: 'lavender',
  self_care: 'mint',
  relationships: 'butter',
  kids_behavior: 'sky',
  general: 'cream',
};
function categoryLabel(cat: string): string {
  return FORUM_CATEGORIES.find((c) => c.key === cat)?.label ?? 'General';
}

export default function ForumListScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signedIn, hydrated } = useAuth();
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [category, setCategory] = useState<ForumCategory | null>(null);
  const [sort] = useState<SortKey>('recent');
  const [filterOpen, setFilterOpen] = useState(false);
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

  // Composer is always expanded — pill/collapse state removed per V1 UX polish.
  const scrollY = useRef(new Animated.Value(0)).current;

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [postCat, setPostCat] = useState<ForumCategory>('parenting');
  const [parentName, setParentName] = useState('');
  const [childAge, setChildAge] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    // Pre-fill parent name from user profile once available.
    if (!parentName && user) {
      const guess = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
      if (guess) setParentName(guess);
    }
  }, [parentName, user]);

  const submitPost = useCallback(async () => {
    if (!signedIn) {
      router.push('/auth/signin' as any);
      return;
    }
    if (!title.trim() || !body.trim()) return;
    setSubmitting(true);
    try {
      const age = childAge ? parseInt(childAge, 10) : null;
      await api.forumCreatePost({
        title: title.trim(),
        body: body.trim(),
        category: postCat,
        is_anonymous: isAnonymous,
        child_age: age && !Number.isNaN(age) ? age : null,
        parent_name_override: parentName.trim() ? parentName.trim() : null,
      });
      setTitle(''); setBody(''); setChildAge(''); setIsAnonymous(false);
      await load(true);
    } catch (e: any) {
      setError(e?.message ?? 'Could not post.');
    } finally {
      setSubmitting(false);
    }
  }, [body, childAge, isAnonymous, load, parentName, postCat, router, signedIn, title]);

  if (!hydrated) return null;

  return (
    <AppBackground>
    <View
      style={[styles.container, { paddingTop: insets.top }]}
      testID="forum-list-screen"
    >
      {/* Header row */}
      <View style={styles.topRow}>
        <Text style={styles.h1} testID="forum-title">LM FORUM</Text>
        <Pressable
          testID="forum-filter"
          onPress={() => setFilterOpen(true)}
          style={styles.filterBtn}
          hitSlop={10}
        >
          <Ionicons name="filter" size={16} color={colors.ink} />
          <Text style={styles.filterText}>{category ? categoryLabel(category) : 'All'}</Text>
        </Pressable>
      </View>

      {/* Feed (composer sits at top, inside the scroll view — scrolls with content) */}
      <Animated.ScrollView
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false },
        )}
        scrollEventThrottle={16}
        contentContainerStyle={{ padding: spacing.lg, paddingBottom: 140, gap: spacing.sm }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); load(true); }}
            tintColor={colors.mist}
          />
        }
      >
        {/* Always-visible composer */}
        <View style={styles.composerCard} testID="forum-composer">
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <TextInput
              testID="composer-title"
              value={title}
              onChangeText={setTitle}
              placeholder="Title"
              placeholderTextColor={colors.mist}
              style={styles.titleInput}
              maxLength={200}
            />
            <TextInput
              testID="composer-body"
              value={body}
              onChangeText={setBody}
              placeholder="Ask your question here…  (emoji works too 🧡)"
              placeholderTextColor={colors.mist}
              multiline
              style={styles.bodyInput}
              textAlignVertical="top"
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
              {FORUM_CATEGORIES.map((c) => {
                const active = postCat === c.key;
                const t = tones[CATEGORY_TONE[c.key] || 'cream'];
                return (
                  <Pressable
                    key={c.key}
                    testID={`composer-cat-${c.key}`}
                    onPress={() => setPostCat(c.key)}
                    style={[
                      styles.catChip,
                      { backgroundColor: active ? t.deep : '#FFFFFF', borderColor: active ? t.deep : t.border },
                    ]}
                  >
                    <Text style={[styles.catChipText, active && { fontFamily: font.extrabold }]}>{c.label}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.metaRow}>
              <TextInput
                testID="composer-name"
                value={parentName}
                onChangeText={setParentName}
                placeholder="Parent name"
                placeholderTextColor={colors.mist}
                style={[styles.metaInput, { flex: 2 }]}
                editable={!isAnonymous}
              />
              <TextInput
                testID="composer-age"
                value={childAge}
                onChangeText={setChildAge}
                placeholder="Child age"
                placeholderTextColor={colors.mist}
                keyboardType="number-pad"
                style={[styles.metaInput, { flex: 1 }]}
                maxLength={2}
              />
            </View>

            <View style={styles.footerRow}>
              <View style={styles.anonToggleRow}>
                <Text style={styles.anonLabel}>Post anonymously 🔒</Text>
                <Switch
                  testID="composer-anon"
                  value={isAnonymous}
                  onValueChange={setIsAnonymous}
                  trackColor={{ true: tones.sky.deep, false: '#D6D3E1' }}
                />
              </View>
              <Pressable
                testID="composer-post"
                onPress={submitPost}
                disabled={submitting || !title.trim() || !body.trim()}
                style={[
                  styles.postBtn,
                  (submitting || !title.trim() || !body.trim()) && { opacity: 0.55 },
                ]}
              >
                <Text style={styles.postBtnText}>{submitting ? 'Posting…' : 'Post'}</Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 30 }} />
        ) : error ? (
          <Text style={styles.err}>{error}</Text>
        ) : posts.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyEmoji}>💬</Text>
            <Text style={styles.emptyText}>No posts yet.</Text>
            <Text style={styles.emptySub}>Be the first to share.</Text>
          </View>
        ) : (
          posts.map((p) => <PostCard key={p.id} post={p} onOpen={() => router.push(`/forum/${encodeURIComponent(p.id)}` as any)} />)
        )}
      </Animated.ScrollView>

      {/* Filter bottom sheet */}
      <Modal visible={filterOpen} transparent animationType="fade" onRequestClose={() => setFilterOpen(false)}>
        <Pressable style={styles.modalScrim} onPress={() => setFilterOpen(false)}>
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <Text style={styles.modalH}>FILTER BY CATEGORY</Text>
            <Pressable
              testID="filter-all"
              onPress={() => { setCategory(null); setFilterOpen(false); }}
              style={[styles.filterRow, !category && styles.filterRowActive]}
            >
              <Text style={styles.filterRowText}>All categories</Text>
            </Pressable>
            {FORUM_CATEGORIES.map((c) => (
              <Pressable
                key={c.key}
                testID={`filter-${c.key}`}
                onPress={() => { setCategory(c.key); setFilterOpen(false); }}
                style={[styles.filterRow, category === c.key && styles.filterRowActive]}
              >
                <Text style={styles.filterRowText}>{c.label}</Text>
              </Pressable>
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
    </AppBackground>
  );
}

function PostCard({ post, onOpen }: { post: ForumPost; onOpen: () => void }) {
  const t = tones[CATEGORY_TONE[post.category] || 'cream'];
  return (
    <Pressable
      testID={`post-${post.id}`}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.postCard,
        { borderColor: t.border, transform: [{ scale: pressed ? 0.995 : 1 }] },
      ]}
    >
      <View style={styles.postHeaderRow}>
        <Text style={styles.postAuthor}>
          {post.is_anonymous ? '🎭 ' : ''}{post.author_display}
        </Text>
        {post.is_expert ? (
          <View style={styles.expertChip}><Text style={styles.expertText}>✨ EXPERT</Text></View>
        ) : post.is_lm_plus ? (
          <View style={styles.plusChip}><Text style={styles.plusText}>LM+</Text></View>
        ) : null}
        {post.is_anonymous && post.child_age != null ? (
          <View style={styles.ageChip}><Text style={styles.ageChipText}>child · {post.child_age}y</Text></View>
        ) : null}
        <Text style={styles.postTime}>{timeAgo(post.created_at)}</Text>
      </View>

      <View style={[styles.catBadge, { backgroundColor: t.base, borderColor: t.deep }]}>
        <Text style={styles.catBadgeText}>{categoryLabel(post.category)}</Text>
      </View>

      <Text style={styles.postTitle} numberOfLines={2}>🌷 {post.title}</Text>
      <Text style={styles.postBody} numberOfLines={2}>{post.body}</Text>

      <View style={styles.footRow}>
        <View style={styles.repliesChip}>
          <Ionicons name="chatbubble-outline" size={11} color={colors.mist} />
          <Text style={styles.repliesText}>{post.reply_count}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <Pressable
          testID={`reply-btn-${post.id}`}
          onPress={onOpen}
          style={styles.replyBtn}
        >
          <Ionicons name="return-down-forward-outline" size={12} color={colors.ink} />
          <Text style={styles.replyText}>Reply</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingTop: spacing.md,
  },
  h1: { fontFamily: font.extrabold, fontSize: 26, letterSpacing: 1.5, color: colors.ink },
  filterBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999,
    borderWidth: 1, borderColor: tones.sky.deep, backgroundColor: '#FFFFFF',
  },
  filterText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  composerCard: {
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.sky.border, padding: spacing.sm, marginBottom: spacing.sm,
    ...shadow.soft,
  },
  titleInput: {
    marginTop: 2, backgroundColor: tones.cream.wash, borderRadius: radius.md,
    borderWidth: 1, borderColor: tones.sky.border, paddingHorizontal: 10, paddingVertical: 8,
    fontFamily: font.bold, fontSize: 14, color: colors.ink,
  },
  bodyInput: {
    marginTop: 6, minHeight: 60, backgroundColor: tones.cream.wash, borderRadius: radius.md,
    borderWidth: 1, borderColor: tones.sky.border, paddingHorizontal: 10, paddingVertical: 8,
    fontFamily: font.regular, fontSize: 13, color: colors.ink,
  },
  catRow: { flexDirection: 'row', gap: 6, marginTop: 6, paddingRight: 6 },
  catChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
  catChipText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  metaRow: { flexDirection: 'row', gap: 6, marginTop: 6 },
  metaInput: {
    backgroundColor: tones.cream.wash, borderRadius: radius.md, borderWidth: 1,
    borderColor: tones.sky.border, paddingHorizontal: 10, paddingVertical: 7,
    fontFamily: font.regular, fontSize: 12, color: colors.ink,
  },
  footerRow: {
    marginTop: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  anonToggleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  anonLabel: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
  footerActionRow: { flexDirection: 'row', gap: 6 },
  ghostBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  ghostText: { fontFamily: font.bold, fontSize: 12, color: colors.mist },
  postBtn: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999,
    backgroundColor: tones.sky.deep, borderWidth: 1, borderColor: tones.sky.deep,
  },
  postBtnText: { fontFamily: font.extrabold, fontSize: 12, color: '#1E3D5B' },
  postCard: {
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    padding: spacing.md, gap: 4, ...shadow.soft,
  },
  postHeaderRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap',
  },
  postAuthor: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  postTime: { fontFamily: font.sansRegular, fontSize: 11, color: colors.mist, marginLeft: 'auto' },
  expertChip: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
    backgroundColor: '#F7E4A6', borderWidth: 1, borderColor: '#E6C879',
  },
  expertText: { fontFamily: font.extrabold, fontSize: 9, color: '#6B4E00', letterSpacing: 0.5 },
  plusChip: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
    backgroundColor: tones.dustyLilac.base, borderWidth: 1, borderColor: tones.dustyLilac.deep,
  },
  plusText: { fontFamily: font.extrabold, fontSize: 9, color: '#4B3D6B', letterSpacing: 0.8 },
  ageChip: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
    backgroundColor: tones.sky.wash, borderWidth: 1, borderColor: tones.sky.border,
  },
  ageChipText: { fontFamily: font.sansBold, fontSize: 9, color: colors.ink },
  catBadge: {
    alignSelf: 'flex-start', marginTop: 4,
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1,
  },
  catBadgeText: { fontFamily: font.bold, fontSize: 10, color: colors.ink, letterSpacing: 0.5 },
  postTitle: { fontFamily: font.extrabold, fontSize: 15, color: colors.ink, marginTop: 4 },
  postBody: { fontFamily: font.regular, fontSize: 12, color: colors.ink, opacity: 0.75, lineHeight: 17 },
  footRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  repliesChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  repliesText: { fontFamily: font.sansBold, fontSize: 11, color: colors.mist },
  replyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999,
    borderWidth: 1, borderColor: tones.sky.border, backgroundColor: tones.sky.wash,
  },
  replyText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  err: { marginTop: 20, fontFamily: font.semibold, fontSize: 13, color: '#B04747' },
  emptyBox: { marginTop: 40, alignItems: 'center' },
  emptyEmoji: { fontSize: 40 },
  emptyText: { fontFamily: font.bold, fontSize: 14, color: colors.ink, marginTop: 8 },
  emptySub: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 4 },
  modalScrim: { flex: 1, backgroundColor: 'rgba(61,59,75,0.35)', justifyContent: 'flex-end' },
  modalSheet: {
    backgroundColor: '#FFFFFF', borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl,
    padding: spacing.lg, gap: 4,
  },
  modalH: {
    fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist,
    marginBottom: spacing.sm,
  },
  filterRow: {
    paddingVertical: 10, paddingHorizontal: 12, borderRadius: radius.md,
    borderWidth: 1, borderColor: 'transparent',
  },
  filterRowActive: { backgroundColor: tones.sky.wash, borderColor: tones.sky.border },
  filterRowText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
});
