import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

function slugify(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
}

export default function EditCategoryScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, hydrated } = useAuth();
  const params = useLocalSearchParams<{ id?: string }>();
  const categoryId = typeof params.id === 'string' ? params.id : '';
  const isNew = !categoryId;

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [emoji, setEmoji] = useState('');
  const [sortOrder, setSortOrder] = useState('100');
  const [isActive, setIsActive] = useState(true);
  const [contentType, setContentType] = useState<'audio' | 'video' | 'pdf' | 'image' | 'mixed'>('mixed');
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!categoryId) return;
    try {
      const list = await api.storeCategoriesList(true);
      const cat = list.categories.find((c) => c.id === categoryId);
      if (!cat) throw new Error('Category not found');
      setName(cat.name);
      setSlug(cat.slug);
      setEmoji(cat.icon_emoji || '');
      setSortOrder(String(cat.sort_order));
      setIsActive(cat.is_active);
      setContentType(((cat as any).content_type as any) || 'mixed');
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load category.');
    } finally {
      setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => { if (hydrated) load(); }, [hydrated, load]);

  const onSave = useCallback(async () => {
    if (!name.trim()) return Alert.alert('Name is required');
    const so = parseInt(sortOrder, 10);
    if (Number.isNaN(so)) return Alert.alert('Sort order must be a number');
    setSaving(true);
    setError(null);
    try {
      const payload: any = {
        name: name.trim(),
        slug: (slug || slugify(name)).trim(),
        icon_emoji: emoji.trim() || null,
        sort_order: so,
        is_active: isActive,
        content_type: contentType,
      };
      if (isNew) await api.storeCategoryCreate(payload);
      else await api.storeCategoryUpdate(categoryId, payload);
      router.back();
    } catch (e: any) {
      setError(e?.message ?? 'Save failed.');
    } finally {
      setSaving(false);
    }
  }, [categoryId, contentType, emoji, isActive, isNew, name, router, slug, sortOrder]);

  if (!hydrated) return null;
  const isOwnerAdmin = (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';
  if (!isOwnerAdmin) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.cream.wash }]}>
        <View style={{ padding: spacing.lg }}>
          <Text style={styles.err}>Owner admin only.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.butter.wash }]} testID="admin-edit-category">
      <Stack.Screen options={{ title: isNew ? 'New Category' : 'Edit Category' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 80 }} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <Text style={styles.h1}>{isNew ? 'NEW CATEGORY' : 'EDIT CATEGORY'}</Text>

          {loading ? (
            <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
          ) : (
            <>
              <Text style={styles.label}>Name</Text>
              <TextInput
                testID="cat-name"
                value={name}
                onChangeText={(v) => { setName(v); if (!slug || slug === slugify(name)) setSlug(slugify(v)); }}
                placeholder="Ebooks"
                placeholderTextColor={colors.mist}
                style={styles.input}
                maxLength={80}
              />
              <Text style={styles.label}>Slug (URL-friendly)</Text>
              <TextInput
                testID="cat-slug"
                value={slug}
                onChangeText={setSlug}
                placeholder="ebooks"
                placeholderTextColor={colors.mist}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
              <Text style={styles.label}>Icon emoji</Text>
              <TextInput
                testID="cat-emoji"
                value={emoji}
                onChangeText={setEmoji}
                placeholder="📖"
                placeholderTextColor={colors.mist}
                style={[styles.input, { maxWidth: 100 }]}
                maxLength={6}
              />
              <Text style={styles.label}>Sort order</Text>
              <TextInput
                testID="cat-sort"
                value={sortOrder}
                onChangeText={setSortOrder}
                keyboardType="number-pad"
                style={[styles.input, { maxWidth: 100 }]}
              />
              <Text style={styles.label}>Content type</Text>
              <View style={styles.ctypeRow} testID="cat-content-type-row">
                {(['audio', 'video', 'pdf', 'image', 'mixed'] as const).map((k) => {
                  const active = contentType === k;
                  return (
                    <Pressable
                      key={k}
                      testID={`cat-content-type-${k}`}
                      onPress={() => setContentType(k)}
                      style={[
                        styles.ctypeChip,
                        {
                          backgroundColor: active ? tones.butter.deep : '#FFFFFF',
                          borderColor: active ? tones.butter.deep : tones.butter.border,
                        },
                      ]}
                    >
                      <Text style={[styles.ctypeChipText, active && { fontFamily: font.extrabold }]}>
                        {k === 'audio' ? '🎧 Audio'
                          : k === 'video' ? '🎥 Video'
                          : k === 'pdf' ? '📄 PDF / Ebook'
                          : k === 'image' ? '🖼️ Image'
                          : '🎁 Mixed'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.hint}>
                Determines which file types Deepthi can upload for products in this category.
              </Text>
              <View style={styles.activeRow}>
                <Text style={styles.activeLabel}>Active (visible to shoppers)</Text>
                <Switch
                  testID="cat-active"
                  value={isActive}
                  onValueChange={setIsActive}
                  trackColor={{ true: tones.butter.deep, false: '#D6D3E1' }}
                />
              </View>
              {error ? <Text style={styles.err}>{error}</Text> : null}
              <PastelButton
                tone="butter"
                label={saving ? 'Saving…' : isNew ? 'Create category' : 'Save changes'}
                onPress={onSave}
                disabled={saving}
                testID="cat-save"
                style={{ marginTop: spacing.lg }}
              />
            </>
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
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: 10 },
  h1: { fontFamily: font.extrabold, fontSize: 22, letterSpacing: 1, color: colors.ink },
  label: {
    marginTop: spacing.md, fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2,
    color: colors.mist, textTransform: 'uppercase',
  },
  input: {
    marginTop: 4, backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.butter.border, padding: spacing.md, fontFamily: font.regular,
    fontSize: 14, color: colors.ink, ...shadow.soft,
  },
  activeRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: spacing.md, backgroundColor: '#FFFFFF', borderRadius: radius.lg,
    borderWidth: 1, borderColor: tones.butter.border, padding: spacing.md, ...shadow.soft,
  },
  activeLabel: { fontFamily: font.bold, fontSize: 13, color: colors.ink, flex: 1 },
  ctypeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  ctypeChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  ctypeChipText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  hint: { marginTop: 4, fontFamily: font.regular, fontSize: 11, color: colors.mist, fontStyle: 'italic' },
});
