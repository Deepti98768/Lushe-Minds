import React, { useCallback, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch,
  Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, FORUM_CATEGORIES, ForumCategory } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

// TODO(voice-notes): expo-av is not installed on this app, so voice recording
// is deferred to a future batch. Backend already accepts `voice_url`.

export default function NewPostScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { signedIn, hydrated } = useAuth();

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<ForumCategory>('parenting');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [childAge, setChildAge] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = useCallback(async () => {
    if (!title.trim()) return Alert.alert('Title required');
    if (!body.trim()) return Alert.alert('Post body cannot be empty');
    setSubmitting(true);
    try {
      const age = childAge ? parseInt(childAge, 10) : null;
      const post = await api.forumCreatePost({
        title: title.trim(),
        body: body.trim(),
        category,
        is_anonymous: isAnonymous,
        child_age: age && !Number.isNaN(age) ? age : null,
      });
      router.replace(`/forum/${encodeURIComponent(post.post.id)}` as any);
    } catch (e: any) {
      Alert.alert('Could not post', e?.message ?? 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [body, category, childAge, isAnonymous, router, title]);

  if (!hydrated) return null;
  if (!signedIn) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.sky.wash }]}>
        <Stack.Screen options={{ title: 'New Post' }} />
        <View style={{ padding: spacing.lg }}>
          <Text style={styles.err}>Please sign in to post to the forum.</Text>
          <PastelButton tone="sky" label="Sign in" onPress={() => router.push('/auth/signin' as any)} testID="new-post-signin" style={{ marginTop: spacing.md }} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top, backgroundColor: tones.sky.wash }]} testID="forum-new-post">
      <Stack.Screen options={{ title: 'New Post' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <Text style={styles.h1}>NEW POST</Text>
          <Text style={styles.sub}>Ask a question, share a moment, or offer support.</Text>

          <Text style={styles.label}>Title</Text>
          <TextInput
            testID="new-post-title"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. My toddler suddenly hates bath time"
            placeholderTextColor={colors.mist}
            style={styles.input}
            maxLength={200}
          />

          <Text style={styles.label}>Category</Text>
          <View style={styles.catRow} testID="new-post-cats">
            {FORUM_CATEGORIES.map((c) => {
              const active = category === c.key;
              return (
                <Pressable
                  key={c.key}
                  testID={`new-post-cat-${c.key}`}
                  onPress={() => setCategory(c.key)}
                  style={[
                    styles.catChip,
                    { backgroundColor: active ? tones.sky.deep : '#FFFFFF', borderColor: active ? tones.sky.deep : tones.sky.border },
                  ]}
                >
                  <Text style={[styles.catText, active && { fontFamily: font.extrabold }]}>{c.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Your story</Text>
          <TextInput
            testID="new-post-body"
            value={body}
            onChangeText={setBody}
            placeholder="Share what's on your mind…"
            placeholderTextColor={colors.mist}
            multiline
            style={[styles.input, styles.bodyInput]}
            textAlignVertical="top"
            maxLength={6000}
          />

          {/* Anonymous toggle */}
          <View style={styles.anonBlock} testID="anon-block">
            <View style={styles.anonRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.anonTitle}>Post anonymously 🎭</Text>
                <Text style={styles.anonSub}>Your name will be hidden. Only child age will be shown.</Text>
              </View>
              <Switch
                testID="new-post-anon-toggle"
                value={isAnonymous}
                onValueChange={setIsAnonymous}
                trackColor={{ true: tones.sky.deep, false: '#D6D3E1' }}
              />
            </View>
            {isAnonymous ? (
              <View style={styles.ageRow} testID="anon-age-row">
                <Text style={styles.ageLabel}>Child age (years)</Text>
                <TextInput
                  testID="new-post-child-age"
                  value={childAge}
                  onChangeText={setChildAge}
                  placeholder="e.g. 4"
                  placeholderTextColor={colors.mist}
                  keyboardType="number-pad"
                  style={styles.smallInput}
                  maxLength={2}
                />
              </View>
            ) : null}
          </View>

          {/* Voice note placeholder */}
          <View style={styles.voicePlaceholder} testID="voice-note-placeholder">
            <Ionicons name="mic-off-outline" size={14} color={colors.mist} />
            <Text style={styles.voiceText}>Voice notes coming in the next update.</Text>
          </View>

          <PastelButton
            tone="sky"
            label={submitting ? 'Posting…' : 'Post'}
            onPress={onSubmit}
            disabled={submitting}
            testID="new-post-submit"
            style={{ marginTop: spacing.lg }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747' },
  h1: { fontFamily: font.extrabold, fontSize: 24, letterSpacing: 1, color: colors.ink },
  sub: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 4 },
  label: {
    marginTop: spacing.md, fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2,
    color: colors.mist, textTransform: 'uppercase',
  },
  input: {
    marginTop: 4, backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.sky.border, padding: spacing.md, fontFamily: font.regular,
    fontSize: 14, color: colors.ink, ...shadow.soft,
  },
  bodyInput: { minHeight: 160 },
  catRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  catChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  catText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  anonBlock: {
    marginTop: spacing.md, backgroundColor: '#FFFFFF', borderRadius: radius.lg,
    borderWidth: 1, borderColor: tones.sky.border, padding: spacing.md, ...shadow.soft,
  },
  anonRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  anonTitle: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  anonSub: { fontFamily: font.sansRegular, fontSize: 11, color: colors.mist, marginTop: 2 },
  ageRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: spacing.sm,
    paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: tones.sky.border,
  },
  ageLabel: { flex: 1, fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  smallInput: {
    minWidth: 74, borderRadius: radius.md, borderWidth: 1,
    borderColor: tones.sky.border, backgroundColor: tones.cream.wash,
    paddingHorizontal: 10, paddingVertical: 6,
    fontFamily: font.sans, fontSize: 13, color: colors.ink, textAlign: 'center',
  },
  voicePlaceholder: {
    marginTop: spacing.md,
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: spacing.sm, paddingVertical: 6,
    borderRadius: 999, backgroundColor: tones.cream.wash,
    borderWidth: 1, borderColor: tones.cream.border, alignSelf: 'flex-start',
  },
  voiceText: { fontFamily: font.sansRegular, fontSize: 11, color: colors.mist, fontStyle: 'italic' },
});
