import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, ForumPost, ForumReply, FORUM_CATEGORIES } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

const OWNER_EMAIL = 'deepthi@lushemindsapp.com';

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

function categoryLabel(cat: string): string {
  const m = FORUM_CATEGORIES.find((c) => c.key === cat);
  return m ? m.label : 'General';
}

function ExpertBadge() {
  return (
    <View style={styles.expertChip} testID="expert-badge">
      <Text style={styles.expertText}>✨ EXPERT</Text>
    </View>
  );
}

function LmPlusBadge() {
  return (
    <View style={styles.plusChip} testID="lm-plus-badge">
      <Text style={styles.plusText}>LM+</Text>
    </View>
  );
}

function AuthorLine({
  display, isAnonymous, childAge, isExpert, isLmPlus, createdAt,
}: {
  display: string; isAnonymous: boolean; childAge?: number | null; isExpert: boolean; isLmPlus?: boolean; createdAt: string;
}) {
  return (
    <View style={styles.authorRow}>
      <View style={styles.authorInner}>
        <Text style={[styles.authorName, isExpert && { color: '#7C5A00' }]}>
          {isAnonymous ? '🎭 ' : ''}{display}
        </Text>
        {isExpert ? <ExpertBadge /> : (isLmPlus ? <LmPlusBadge /> : null)}
        {isAnonymous && childAge != null ? (
          <View style={styles.ageChip}>
            <Text style={styles.ageText}>child · {childAge}y</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.timeText}>{timeAgo(createdAt)}</Text>
    </View>
  );
}

export default function ForumPostDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signedIn, hydrated } = useAuth();
  const { postId: rawId } = useLocalSearchParams<{ postId: string }>();
  const postId = typeof rawId === 'string' ? rawId : '';

  const [post, setPost] = useState<ForumPost | null>(null);
  const [replies, setReplies] = useState<ForumReply[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyAnon, setReplyAnon] = useState(false);
  const [replyChildAge, setReplyChildAge] = useState('');
  const [posting, setPosting] = useState(false);

  const load = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    try {
      const r = await api.forumGet(postId);
      setPost(r.post);
      setReplies(r.replies);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load this post.');
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => { load(); }, [load]);

  const onSubmitReply = useCallback(async () => {
    if (!signedIn) {
      Alert.alert('Sign in required', 'Please sign in to reply.', [
        { text: 'Cancel' }, { text: 'Sign in', onPress: () => router.push('/auth/signin' as any) },
      ]);
      return;
    }
    if (!replyText.trim()) return;
    setPosting(true);
    try {
      const age = replyChildAge ? parseInt(replyChildAge, 10) : null;
      await api.forumCreateReply(postId, {
        body: replyText.trim(),
        is_anonymous: replyAnon,
        child_age: age && !Number.isNaN(age) ? age : null,
      });
      setReplyText('');
      setReplyAnon(false);
      setReplyChildAge('');
      await load();
    } catch (e: any) {
      Alert.alert('Reply failed', e?.message ?? 'Please try again.');
    } finally {
      setPosting(false);
    }
  }, [load, postId, replyAnon, replyChildAge, replyText, router, signedIn]);

  const onDeletePost = useCallback(async () => {
    if (!post) return;
    Alert.alert('Delete post?', 'This cannot be undone.', [
      { text: 'Cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await api.forumDeletePost(post.id);
            router.back();
          } catch (e: any) {
            Alert.alert('Delete failed', e?.message ?? 'Please try again.');
          }
        } },
    ]);
  }, [post, router]);

  const onDeleteReply = useCallback(async (replyId: string) => {
    Alert.alert('Delete reply?', 'This cannot be undone.', [
      { text: 'Cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await api.forumDeleteReply(replyId);
            await load();
          } catch (e: any) {
            Alert.alert('Delete failed', e?.message ?? 'Please try again.');
          }
        } },
    ]);
  }, [load]);

  // ----- Edit state (post OR reply) -----
  const [editing, setEditing] = useState<
    | { kind: 'post'; id: string; title: string; body: string }
    | { kind: 'reply'; id: string; title: string; body: string }
    | null
  >(null);
  const [saving, setSaving] = useState(false);

  const openEditPost = useCallback(() => {
    if (!post) return;
    setEditing({ kind: 'post', id: post.id, title: post.title, body: post.body });
  }, [post]);

  const openEditReply = useCallback((r: ForumReply) => {
    setEditing({ kind: 'reply', id: r.id, title: '', body: r.body });
  }, []);

  const saveEdit = useCallback(async () => {
    if (!editing) return;
    setSaving(true);
    try {
      if (editing.kind === 'post') {
        await api.forumEditPost(editing.id, { title: editing.title, body: editing.body });
      } else {
        await api.forumEditReply(editing.id, { body: editing.body });
      }
      setEditing(null);
      await load();
    } catch (e: any) {
      Alert.alert('Edit failed', e?.message ?? 'Please try again.');
    } finally {
      setSaving(false);
    }
  }, [editing, load]);

  if (!hydrated) return null;
  const isOwnerAdmin = (user?.email || '').toLowerCase() === OWNER_EMAIL;
  const canDeletePost = post && (isOwnerAdmin || post.author_id === user?.id);

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: tones.sky.wash }]} testID="forum-post-detail">
      <Stack.Screen options={{ title: 'Post' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="post-back">
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
            <Text style={styles.backText}>Back to forum</Text>
          </Pressable>

          {loading || !post ? (
            <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
          ) : error ? (
            <Text style={styles.err}>{error}</Text>
          ) : (
            <>
              <View style={styles.postCard} testID="post-card">
                <View style={styles.catBadge}>
                  <Text style={styles.catBadgeText}>{categoryLabel(post.category)}</Text>
                </View>
                <Text style={styles.postTitle}>{post.title}</Text>
                <AuthorLine
                  display={post.author_display}
                  isAnonymous={post.is_anonymous}
                  childAge={post.child_age}
                  isExpert={post.is_expert}
                  isLmPlus={post.is_lm_plus}
                  createdAt={post.created_at}
                />
                <Text style={styles.postBody}>{post.body}</Text>
                {canDeletePost ? (
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <Pressable testID="edit-post" onPress={openEditPost} style={styles.deleteBtn}>
                      <Ionicons name="create-outline" size={13} color={colors.ink} />
                      <Text style={[styles.deleteText, { color: colors.ink }]}>Edit</Text>
                    </Pressable>
                    <Pressable testID="delete-post" onPress={onDeletePost} style={styles.deleteBtn}>
                      <Ionicons name="trash-outline" size={13} color="#B04747" />
                      <Text style={styles.deleteText}>Delete</Text>
                    </Pressable>
                  </View>
                ) : null}
                {(post as any).edited_at ? (
                  <Text style={{ fontSize: 10, color: colors.mist, marginTop: 4, fontStyle: 'italic' }}>
                    edited {new Date((post as any).edited_at).toLocaleString()}
                  </Text>
                ) : null}
              </View>

              <Text style={styles.repliesHeader}>
                {replies.length} {replies.length === 1 ? 'REPLY' : 'REPLIES'}
              </Text>

              {replies.length === 0 ? (
                <Text style={styles.emptyReplies}>Be the first to reply. 💗</Text>
              ) : (
                <View style={{ gap: spacing.sm }}>
                  {replies.map((r) => {
                    const canDeleteReply = isOwnerAdmin || r.author_id === user?.id;
                    return (
                    <View
                      key={r.id}
                      style={[
                        styles.replyCard,
                        r.is_expert && { borderColor: '#E6C879', backgroundColor: '#FFFBEC' },
                      ]}
                      testID={`reply-${r.id}`}
                    >
                      <AuthorLine
                        display={r.author_display}
                        isAnonymous={r.is_anonymous}
                        childAge={r.child_age}
                        isExpert={r.is_expert}
                        isLmPlus={r.is_lm_plus}
                        createdAt={r.created_at}
                      />
                      <Text style={styles.replyBody}>{r.body}</Text>
                      {canDeleteReply ? (
                        <View style={{ flexDirection: 'row', gap: 12 }}>
                          <Pressable
                            testID={`edit-reply-${r.id}`}
                            onPress={() => openEditReply(r)}
                            style={styles.deleteBtn}
                            hitSlop={6}
                          >
                            <Ionicons name="create-outline" size={13} color={colors.ink} />
                            <Text style={[styles.deleteText, { color: colors.ink }]}>Edit</Text>
                          </Pressable>
                          <Pressable
                            testID={`delete-reply-${r.id}`}
                            onPress={() => onDeleteReply(r.id)}
                            style={styles.deleteBtn}
                            hitSlop={6}
                          >
                            <Ionicons name="trash-outline" size={13} color="#B04747" />
                            <Text style={styles.deleteText}>Delete</Text>
                          </Pressable>
                        </View>
                      ) : null}
                      {(r as any).edited_at ? (
                        <Text style={{ fontSize: 10, color: colors.mist, marginTop: 4, fontStyle: 'italic' }}>
                          edited {new Date((r as any).edited_at).toLocaleString()}
                        </Text>
                      ) : null}
                    </View>
                    );
                  })}
                </View>
              )}

              {/* Reply composer */}
              <View style={styles.composer} testID="reply-composer">
                <Text style={styles.composerH}>WRITE A REPLY</Text>
                <TextInput
                  testID="reply-input"
                  value={replyText}
                  onChangeText={setReplyText}
                  placeholder="Share your thoughts, offer support…"
                  placeholderTextColor={colors.mist}
                  multiline
                  style={styles.replyInput}
                  textAlignVertical="top"
                />
                <View style={styles.replyOptionsRow}>
                  <View style={styles.anonToggle}>
                    <Text style={styles.anonLabel}>Post anonymously</Text>
                    <Switch
                      testID="reply-anon-toggle"
                      value={replyAnon}
                      onValueChange={setReplyAnon}
                      trackColor={{ true: tones.sky.deep, false: '#D6D3E1' }}
                    />
                  </View>
                  {replyAnon ? (
                    <TextInput
                      testID="reply-child-age"
                      value={replyChildAge}
                      onChangeText={setReplyChildAge}
                      placeholder="child age"
                      placeholderTextColor={colors.mist}
                      keyboardType="number-pad"
                      style={styles.smallInput}
                    />
                  ) : null}
                </View>
                <PastelButton
                  tone="sky"
                  label={posting ? 'Posting…' : 'Post reply'}
                  onPress={onSubmitReply}
                  disabled={posting || !replyText.trim()}
                  testID="reply-submit"
                  style={{ marginTop: spacing.sm }}
                />
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Edit modal — post or reply */}
      <Modal
        visible={!!editing}
        animationType="slide"
        transparent
        onRequestClose={() => setEditing(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(61,59,75,0.35)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: tones.cream.wash, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, gap: spacing.md }}>
            <Text style={{ fontFamily: font.extrabold, fontSize: 18, color: colors.ink }}>
              {editing?.kind === 'post' ? 'Edit post' : 'Edit reply'}
            </Text>
            {editing?.kind === 'post' ? (
              <TextInput
                testID="edit-title-input"
                value={editing.title}
                onChangeText={(t) => setEditing({ ...editing, title: t })}
                placeholder="Title"
                placeholderTextColor={colors.mist}
                style={{ backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1, borderColor: tones.blush.border, padding: 12, fontFamily: font.semibold, fontSize: 15, color: colors.ink }}
              />
            ) : null}
            <TextInput
              testID="edit-body-input"
              value={editing?.body ?? ''}
              onChangeText={(t) => editing && setEditing({ ...editing, body: t })}
              placeholder="Write..."
              placeholderTextColor={colors.mist}
              multiline
              style={{ minHeight: 120, backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1, borderColor: tones.blush.border, padding: 12, fontFamily: font.regular, fontSize: 14, color: colors.ink, textAlignVertical: 'top' }}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' }}>
              <Pressable
                testID="edit-cancel"
                onPress={() => setEditing(null)}
                style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 }}
              >
                <Text style={{ fontFamily: font.bold, fontSize: 14, color: colors.mist }}>Cancel</Text>
              </Pressable>
              <Pressable
                testID="edit-save"
                onPress={saveEdit}
                disabled={saving || !editing?.body?.trim()}
                style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 999, backgroundColor: tones.sage.deep, opacity: saving || !editing?.body?.trim() ? 0.6 : 1 }}
              >
                <Text style={{ fontFamily: font.bold, fontSize: 14, color: colors.ink }}>{saving ? 'Saving…' : 'Save'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  err: { marginTop: 20, fontFamily: font.semibold, fontSize: 13, color: '#B04747' },
  postCard: {
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.sky.border, padding: spacing.lg, gap: 8, ...shadow.card,
  },
  catBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999,
    borderWidth: 1, borderColor: tones.sky.deep, backgroundColor: tones.sky.base,
  },
  catBadgeText: { fontFamily: font.bold, fontSize: 10, color: colors.ink, letterSpacing: 0.5 },
  postTitle: { fontFamily: font.extrabold, fontSize: 20, color: colors.ink, marginTop: 6 },
  postBody: { fontFamily: font.regular, fontSize: 14, color: colors.ink, lineHeight: 21, marginTop: 8 },
  authorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  authorInner: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, flexWrap: 'wrap' },
  authorName: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  timeText: { fontFamily: font.sansRegular, fontSize: 11, color: colors.mist, marginLeft: 8 },
  expertChip: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
    backgroundColor: '#F7E4A6', borderWidth: 1, borderColor: '#E6C879',
  },
  expertText: { fontFamily: font.extrabold, fontSize: 9, color: '#6B4E00', letterSpacing: 0.6 },
  plusChip: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
    backgroundColor: tones.dustyLilac.base, borderWidth: 1, borderColor: tones.dustyLilac.deep,
  },
  plusText: { fontFamily: font.extrabold, fontSize: 9, color: '#4B3D6B', letterSpacing: 0.8 },
  ageChip: {
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
    backgroundColor: tones.sky.wash, borderWidth: 1, borderColor: tones.sky.border,
  },
  ageText: { fontFamily: font.sansBold, fontSize: 9, color: colors.ink },
  repliesHeader: {
    marginTop: spacing.lg, marginBottom: spacing.sm,
    fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist,
  },
  emptyReplies: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, fontStyle: 'italic' },
  replyCard: {
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.sky.border, padding: spacing.md, gap: 6, ...shadow.soft,
  },
  replyBody: { fontFamily: font.regular, fontSize: 13, color: colors.ink, lineHeight: 19, marginTop: 4 },
  deleteBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-end',
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999,
    backgroundColor: '#FDECEC', borderWidth: 1, borderColor: '#F0BFBF',
  },
  deleteText: { fontFamily: font.bold, fontSize: 11, color: '#B04747' },
  composer: {
    marginTop: spacing.lg,
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.sky.border, padding: spacing.md, ...shadow.soft,
  },
  composerH: {
    fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2,
    color: colors.mist, marginBottom: spacing.sm,
  },
  replyInput: {
    minHeight: 80, borderRadius: radius.md, borderWidth: 1,
    borderColor: tones.sky.border, backgroundColor: tones.cream.wash,
    padding: spacing.sm, fontFamily: font.regular, fontSize: 13, color: colors.ink,
  },
  replyOptionsRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: spacing.sm, gap: 10,
  },
  anonToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  anonLabel: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  smallInput: {
    minWidth: 80, borderRadius: radius.md, borderWidth: 1,
    borderColor: tones.sky.border, backgroundColor: tones.cream.wash,
    paddingHorizontal: 8, paddingVertical: 6, fontFamily: font.sans, fontSize: 12, color: colors.ink,
    textAlign: 'center',
  },
});
