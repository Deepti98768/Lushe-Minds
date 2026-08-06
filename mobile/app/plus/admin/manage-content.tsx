import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, PlusContentItem, PlusContentType } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

const TYPES: { key: PlusContentType; label: string; emoji: string }[] = [
  { key: 'meditation', label: 'Meditation', emoji: '🎧' },
  { key: 'worksheet', label: 'Worksheet', emoji: '📄' },
  { key: 'guide', label: 'Guide', emoji: '📘' },
  { key: 'video', label: 'Video', emoji: '🎥' },
];

export default function ManageContentScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, hydrated } = useAuth();
  const [items, setItems] = useState<PlusContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Inline create form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [contentType, setContentType] = useState<PlusContentType>('guide');
  const [url, setUrl] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.plusContentList();
      setItems(r.items);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load library.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (hydrated) load(); }, [load, hydrated]);
  useFocusEffect(useCallback(() => { if (hydrated) load(); }, [load, hydrated]));

  const onCreate = useCallback(async () => {
    if (!title.trim()) return Alert.alert('Title required');
    if (!url.trim()) return Alert.alert('URL required');
    setSaving(true);
    try {
      await api.plusContentCreate({
        title: title.trim(),
        description: description.trim(),
        type: contentType,
        url: url.trim(),
        is_featured: isFeatured,
      });
      setTitle(''); setDescription(''); setUrl(''); setIsFeatured(false); setContentType('guide');
      await load();
    } catch (e: any) {
      Alert.alert('Create failed', e?.message ?? 'Try again.');
    } finally {
      setSaving(false);
    }
  }, [contentType, description, isFeatured, load, title, url]);

  const toggleFeatured = useCallback(async (item: PlusContentItem) => {
    try {
      await api.plusContentUpdate(item.id, { is_featured: !item.is_featured });
      await load();
    } catch (e: any) {
      Alert.alert('Update failed', e?.message ?? 'Try again.');
    }
  }, [load]);

  const del = useCallback((item: PlusContentItem) => {
    Alert.alert('Delete item?', item.title, [
      { text: 'Cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          try { await api.plusContentDelete(item.id); await load(); }
          catch (e: any) { Alert.alert('Delete failed', e?.message ?? 'Try again.'); }
        } },
    ]);
  }, [load]);

  if (!hydrated) return null;
  const isOwnerAdmin = (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';
  if (!isOwnerAdmin) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.cream.wash }]}>
        <Stack.Screen options={{ title: 'Content Library Admin' }} />
        <View style={{ padding: spacing.lg }}><Text style={styles.err}>Owner admin only.</Text></View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.dustyLilac.wash }]} testID="admin-manage-content">
      <Stack.Screen options={{ title: 'Content Library Admin' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.h1}>LM PLUS CONTENT LIBRARY</Text>
          <Text style={styles.sub}>Add meditations, worksheets, guides, and videos for LM Plus members.</Text>

          {/* Create form */}
          <View style={styles.formCard} testID="content-create-form">
            <Text style={styles.formHeader}>+ NEW ITEM</Text>
            <Text style={styles.label}>Title</Text>
            <TextInput testID="content-title" value={title} onChangeText={setTitle} placeholder="5-Minute Calming Breath" placeholderTextColor={colors.mist} style={styles.input} />

            <Text style={styles.label}>Description</Text>
            <TextInput testID="content-desc" value={description} onChangeText={setDescription} placeholder="Short summary" placeholderTextColor={colors.mist} style={[styles.input, { minHeight: 60 }]} multiline textAlignVertical="top" />

            <Text style={styles.label}>Type</Text>
            <View style={styles.typeRow}>
              {TYPES.map((t) => {
                const active = contentType === t.key;
                return (
                  <Pressable
                    key={t.key}
                    testID={`content-type-${t.key}`}
                    onPress={() => setContentType(t.key)}
                    style={[
                      styles.typeChip,
                      { backgroundColor: active ? tones.dustyLilac.deep : '#FFFFFF', borderColor: active ? tones.dustyLilac.deep : tones.dustyLilac.border },
                    ]}
                  >
                    <Text style={[styles.typeText, active && { fontFamily: font.extrabold }]}>{t.emoji} {t.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>URL</Text>
            <TextInput
              testID="content-url"
              value={url}
              onChangeText={setUrl}
              placeholder="https://example.com/lm-plus/..."
              placeholderTextColor={colors.mist}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />

            <View style={styles.featuredRow}>
              <Text style={styles.featuredLabel}>Featured (pinned to top)</Text>
              <Switch testID="content-featured" value={isFeatured} onValueChange={setIsFeatured} trackColor={{ true: tones.dustyLilac.deep, false: '#D6D3E1' }} />
            </View>

            <PastelButton
              tone="dustyLilac"
              label={saving ? 'Adding…' : 'Add to library'}
              onPress={onCreate}
              disabled={saving}
              testID="content-create"
              style={{ marginTop: spacing.sm }}
            />
          </View>

          <Text style={styles.listH}>EXISTING ITEMS ({items.length})</Text>

          {loading ? (
            <ActivityIndicator color={colors.mist} style={{ marginTop: 20 }} />
          ) : error ? (
            <Text style={styles.err}>{error}</Text>
          ) : items.length === 0 ? (
            <Text style={styles.empty}>No content yet.</Text>
          ) : (
            <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
              {items.map((it) => {
                const t = TYPES.find((x) => x.key === it.type) || TYPES[2];
                return (
                  <View key={it.id} style={styles.itemCard} testID={`content-row-${it.id}`}>
                    <View style={styles.itemEmoji}>
                      <Text style={{ fontSize: 20 }}>{t.emoji}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.itemHeadRow}>
                        <Text style={styles.itemTitle} numberOfLines={1}>{it.title}</Text>
                        {it.is_featured ? (
                          <View style={styles.featuredChip}><Text style={styles.featuredChipText}>★</Text></View>
                        ) : null}
                      </View>
                      <Text style={styles.itemMeta} numberOfLines={1}>{t.label} · {it.url}</Text>
                    </View>
                    <View style={styles.actions}>
                      <Pressable testID={`content-feat-${it.id}`} onPress={() => toggleFeatured(it)} style={styles.smallBtn}>
                        <Ionicons name={it.is_featured ? 'star' : 'star-outline'} size={13} color={colors.ink} />
                      </Pressable>
                      <Pressable testID={`content-del-${it.id}`} onPress={() => del(it)} style={[styles.smallBtn, styles.delBtn]}>
                        <Ionicons name="trash-outline" size={13} color="#B04747" />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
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
  h1: { fontFamily: font.extrabold, fontSize: 22, letterSpacing: 1, color: colors.ink },
  sub: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 4 },
  formCard: {
    marginTop: spacing.md, padding: spacing.md,
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.dustyLilac.border, ...shadow.soft,
  },
  formHeader: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.4, color: colors.mist },
  label: { marginTop: spacing.md, fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist, textTransform: 'uppercase' },
  input: {
    marginTop: 4, backgroundColor: tones.cream.wash, borderRadius: radius.md,
    borderWidth: 1, borderColor: tones.dustyLilac.border, padding: spacing.sm,
    fontFamily: font.regular, fontSize: 13, color: colors.ink,
  },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  typeChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  typeText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  featuredRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  featuredLabel: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  listH: { marginTop: spacing.lg, fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist },
  empty: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 10, fontStyle: 'italic' },
  itemCard: {
    flexDirection: 'row', alignItems: 'center', gap: 8, padding: spacing.sm,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.dustyLilac.border, ...shadow.soft,
  },
  itemEmoji: {
    width: 40, height: 40, borderRadius: 999,
    backgroundColor: tones.dustyLilac.wash, borderWidth: 1, borderColor: tones.dustyLilac.border,
    alignItems: 'center', justifyContent: 'center',
  },
  itemHeadRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  itemTitle: { fontFamily: font.extrabold, fontSize: 13, color: colors.ink, flex: 1 },
  itemMeta: { fontFamily: font.sansRegular, fontSize: 11, color: colors.mist, marginTop: 2 },
  featuredChip: {
    paddingHorizontal: 5, paddingVertical: 1, borderRadius: 999,
    backgroundColor: '#FFF6D6', borderWidth: 1, borderColor: '#E6C879',
  },
  featuredChipText: { fontFamily: font.extrabold, fontSize: 9, color: '#6B4E00' },
  actions: { flexDirection: 'row', gap: 4 },
  smallBtn: {
    width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: tones.dustyLilac.border, backgroundColor: '#FFFFFF',
  },
  delBtn: { backgroundColor: '#FDECEC', borderColor: '#F0BFBF' },
});
