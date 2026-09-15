import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as DocumentPicker from 'expo-document-picker';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { API_BASE } from '@/src/api';
import { useAuth } from '@/src/auth';
import { ContentType, LmPlusCategory, LmPlusContent, SourceType } from '@/src/lmPlus';

const CONTENT_TYPES: { key: ContentType; emoji: string; label: string }[] = [
  { key: 'text', emoji: '📄', label: 'Text' },
  { key: 'video', emoji: '🎥', label: 'Video' },
  { key: 'audio', emoji: '🎧', label: 'Audio' },
  { key: 'pdf', emoji: '📑', label: 'PDF' },
];

type Editing = Partial<LmPlusContent> & { editingId?: string };

export default function ManageLmPlusContentScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { token } = useAuth();
  const [items, setItems] = useState<LmPlusContent[] | null>(null);
  const [cats, setCats] = useState<LmPlusCategory[]>([]);
  const [filterCat, setFilterCat] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Editing>({});
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);

  const authHeaders = { Authorization: `Bearer ${token ?? ''}`, 'Content-Type': 'application/json' };

  const load = useCallback(async () => {
    try {
      // Load categories.
      const catR = await fetch(`${API_BASE}/api/lm-plus/admin/categories`, { headers: authHeaders });
      const catD = await catR.json();
      setCats((catD.categories || []).filter((c: LmPlusCategory) => c.is_active));

      // Load content (admin sees all, using content endpoint with token so has_active_lm_plus flag).
      const q = filterCat ? `?category_id=${encodeURIComponent(filterCat)}` : '';
      const r = await fetch(`${API_BASE}/api/lm-plus/content${q}`, { headers: authHeaders });
      const d = await r.json();
      setItems(d.items || []);
    } catch (e: any) {
      Alert.alert('Load failed', String(e?.message ?? e));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, filterCat]);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setForm({
      title: '', description: '',
      category_id: filterCat || (cats[0]?.id ?? ''),
      content_type: 'text',
      source_type: 'external',
      is_premium: true,
      order: 100,
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (it: LmPlusContent) => {
    setForm({ ...it, editingId: it.id });
    setModalOpen(true);
  };

  const pickFile = useCallback(async () => {
    if (!form.content_type || form.content_type === 'text') return;
    try {
      const type = form.content_type === 'video' ? 'video/*'
        : form.content_type === 'audio' ? 'audio/*'
        : 'application/pdf';
      const res = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      if (asset.size && asset.size > 50 * 1024 * 1024) {
        return Alert.alert('File too large', 'Uploads must be ≤ 50 MB. Use External URL for larger files.');
      }
      setUploading(true);
      const fd = new FormData();
      // @ts-ignore RN FormData accepts this shape.
      fd.append('file', {
        uri: asset.uri,
        name: asset.name || `upload_${Date.now()}`,
        type: asset.mimeType || 'application/octet-stream',
      });
      fd.append('content_type', form.content_type);
      const r = await fetch(`${API_BASE}/api/lm-plus/admin/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token ?? ''}` },
        body: fd,
      });
      if (!r.ok) throw new Error(await r.text());
      const d = await r.json();
      setForm((f) => ({ ...f, file_url: d.file_url, file_size_bytes: d.file_size_bytes }));
      Alert.alert('Uploaded', `${Math.round((d.file_size_bytes || 0) / 1024)} KB`);
    } catch (e: any) {
      Alert.alert('Upload failed', String(e?.message ?? e));
    } finally {
      setUploading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.content_type, token]);

  const save = useCallback(async () => {
    if (!(form.title || '').trim()) return Alert.alert('Title is required');
    if (!form.category_id) return Alert.alert('Category is required');
    if (form.content_type === 'text') {
      if (!(form.body_text || '').trim()) return Alert.alert('Body text is required for text content');
    } else if (form.source_type === 'upload') {
      if (!form.file_url) return Alert.alert('Please upload a file first');
    } else {
      if (!(form.external_url || '').trim()) return Alert.alert('External URL is required');
    }
    setBusy(true);
    try {
      const body: any = {
        title: (form.title || '').trim(),
        description: (form.description || '').trim(),
        category_id: form.category_id,
        content_type: form.content_type,
        source_type: form.content_type === 'text' ? 'external' : form.source_type,
        file_url: form.file_url || null,
        external_url: form.external_url || null,
        body_text: form.body_text || null,
        thumbnail_url: form.thumbnail_url || null,
        duration_seconds: form.duration_seconds ?? null,
        file_size_bytes: form.file_size_bytes ?? null,
        is_premium: form.is_premium ?? true,
        order: form.order ?? 100,
        is_active: form.is_active ?? true,
      };
      if (form.editingId) {
        const r = await fetch(`${API_BASE}/api/lm-plus/admin/content/${form.editingId}`, {
          method: 'PATCH', headers: authHeaders, body: JSON.stringify(body),
        });
        if (!r.ok) throw new Error(await r.text());
      } else {
        const r = await fetch(`${API_BASE}/api/lm-plus/admin/content`, {
          method: 'POST', headers: authHeaders, body: JSON.stringify(body),
        });
        if (!r.ok) throw new Error(await r.text());
      }
      setModalOpen(false);
      await load();
    } catch (e: any) {
      Alert.alert('Save failed', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, load]);

  const remove = useCallback((it: LmPlusContent) => {
    Alert.alert('Delete content?', it.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await fetch(`${API_BASE}/api/lm-plus/admin/content/${it.id}`, { method: 'DELETE', headers: authHeaders });
            await load();
          } catch (e: any) {
            Alert.alert('Delete failed', String(e?.message ?? e));
          }
        },
      },
    ]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const catName = (id: string) => cats.find((c) => c.id === id)?.name || 'Unknown';

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.dustyLilac.wash, tones.blush.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      <ScrollView
        testID="manage-lmplus-content"
        contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: 120 }}
      >
        <View style={styles.headerRow}>
          <Pressable
            testID="lmplus-content-admin-back"
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>ADMIN · DEEPTHI</Text>
            <Text style={styles.title}>LM Plus Content</Text>
          </View>
          <Pressable
            testID="lmplus-content-add"
            onPress={openCreate}
            disabled={cats.length === 0}
            style={[styles.iconBtn, { backgroundColor: tones.dustyLilac.deep, borderColor: tones.dustyLilac.deep, opacity: cats.length === 0 ? 0.4 : 1 }]}
          >
            <Ionicons name="add" size={20} color={colors.ink} />
          </Pressable>
        </View>

        {cats.length === 0 ? (
          <Pressable
            testID="lmplus-goto-cats"
            onPress={() => router.push('/plus/admin/manage-categories' as any)}
            style={styles.jumpCard}
          >
            <Text style={styles.jumpText}>⚠️ Create a category first →</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => router.push('/plus/admin/manage-categories' as any)}
            style={styles.jumpCard}
            testID="lmplus-jump-cats"
          >
            <Text style={styles.jumpText}>🗂️ Manage Categories →</Text>
          </Pressable>
        )}

        <Text style={styles.label}>Filter by category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 6 }}>
          <Pressable
            onPress={() => setFilterCat(null)}
            style={[styles.chip, filterCat === null && { backgroundColor: tones.dustyLilac.deep }]}
          >
            <Text style={styles.chipText}>All</Text>
          </Pressable>
          {cats.map((c) => (
            <Pressable
              key={c.id}
              testID={`filter-cat-${c.id}`}
              onPress={() => setFilterCat(c.id)}
              style={[styles.chip, filterCat === c.id && { backgroundColor: tones.dustyLilac.deep }]}
            >
              <Text style={styles.chipText}>{c.icon_emoji} {c.name}</Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.subheading}>Content ({items?.length ?? 0})</Text>
        {!items ? (
          <ActivityIndicator color={colors.ink} />
        ) : items.length === 0 ? (
          <Text style={styles.emptyText}>No content yet. Tap + to add.</Text>
        ) : (
          items.map((it) => {
            const meta = CONTENT_TYPES.find((t) => t.key === it.content_type);
            return (
              <View key={it.id} testID={`content-row-${it.id}`} style={[styles.rowCard, !it.is_active && { opacity: 0.5 }]}>
                <View style={styles.rowEmojiBox}>
                  <Text style={{ fontSize: 22 }}>{meta?.emoji || '📄'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.rowInline}>
                    <View style={styles.pill}><Text style={styles.pillText}>{meta?.label}</Text></View>
                    {it.is_premium ? <Text style={styles.premBadge}>🔒 Premium</Text> : <Text style={styles.freeBadge}>🌸 Free</Text>}
                  </View>
                  <Text style={styles.rowTitle} numberOfLines={2}>{it.title}</Text>
                  <Text style={styles.rowMeta}>{catName(it.category_id)}</Text>
                </View>
                {it.is_active ? (
                  <>
                    <Pressable testID={`content-edit-${it.id}`} onPress={() => openEdit(it)} style={styles.iconBtn}>
                      <Ionicons name="pencil" size={14} color={colors.ink} />
                    </Pressable>
                    <Pressable testID={`content-delete-${it.id}`} onPress={() => remove(it)} style={[styles.iconBtn, { backgroundColor: '#F6C8D0' }]}>
                      <Ionicons name="trash-outline" size={14} color={colors.ink} />
                    </Pressable>
                  </>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={styles.modalCard}>
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Text style={styles.modalTitle}>{form.editingId ? 'Edit content' : 'New content'}</Text>

                <Text style={styles.label}>Title</Text>
                <TextInput
                  testID="ct-form-title"
                  value={form.title || ''}
                  onChangeText={(t) => setForm((f) => ({ ...f, title: t }))}
                  placeholder="e.g. 5-Minute Calm Breath"
                  placeholderTextColor={colors.mist}
                  style={styles.input}
                />

                <Text style={styles.label}>Description</Text>
                <TextInput
                  testID="ct-form-desc"
                  value={form.description || ''}
                  onChangeText={(t) => setForm((f) => ({ ...f, description: t }))}
                  placeholder="Short summary"
                  placeholderTextColor={colors.mist}
                  multiline
                  style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]}
                />

                <Text style={styles.label}>Category</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {cats.map((c) => (
                    <Pressable
                      key={c.id}
                      testID={`ct-form-cat-${c.id}`}
                      onPress={() => setForm((f) => ({ ...f, category_id: c.id }))}
                      style={[styles.chip, form.category_id === c.id && { backgroundColor: tones.dustyLilac.deep }]}
                    >
                      <Text style={styles.chipText}>{c.icon_emoji} {c.name}</Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <Text style={styles.label}>Content type</Text>
                <View style={styles.chipRow}>
                  {CONTENT_TYPES.map((t) => (
                    <Pressable
                      key={t.key}
                      testID={`ct-form-type-${t.key}`}
                      onPress={() => setForm((f) => ({ ...f, content_type: t.key, source_type: t.key === 'text' ? 'external' : (f.source_type || 'external') }))}
                      style={[styles.chip, form.content_type === t.key && { backgroundColor: tones.dustyLilac.deep }]}
                    >
                      <Text style={styles.chipText}>{t.emoji} {t.label}</Text>
                    </Pressable>
                  ))}
                </View>

                {form.content_type === 'text' ? (
                  <>
                    <Text style={styles.label}>Body text (markdown-ish, use blank lines for paragraphs)</Text>
                    <TextInput
                      testID="ct-form-body"
                      value={form.body_text || ''}
                      onChangeText={(t) => setForm((f) => ({ ...f, body_text: t }))}
                      placeholder="Paste article body here…"
                      placeholderTextColor={colors.mist}
                      multiline
                      style={[styles.input, { minHeight: 180, textAlignVertical: 'top' }]}
                    />
                  </>
                ) : (
                  <>
                    <Text style={styles.label}>Source</Text>
                    <View style={styles.chipRow}>
                      {(['upload', 'external'] as SourceType[]).map((s) => (
                        <Pressable
                          key={s}
                          testID={`ct-form-source-${s}`}
                          onPress={() => setForm((f) => ({ ...f, source_type: s }))}
                          style={[styles.chip, form.source_type === s && { backgroundColor: tones.dustyLilac.deep }]}
                        >
                          <Text style={styles.chipText}>{s === 'upload' ? '📤 Upload (≤50MB)' : '🔗 External URL'}</Text>
                        </Pressable>
                      ))}
                    </View>

                    {form.source_type === 'upload' ? (
                      <View style={{ marginTop: 6 }}>
                        <Pressable testID="ct-form-pick" onPress={pickFile} disabled={uploading} style={[styles.primaryBtn, { opacity: uploading ? 0.6 : 1 }]}>
                          {uploading ? <ActivityIndicator color={colors.ink} /> : (
                            <Text style={styles.primaryText}>{form.file_url ? '✓ Uploaded · Re-pick' : `Pick ${form.content_type}`}</Text>
                          )}
                        </Pressable>
                        {form.file_url ? <Text style={styles.helperText}>{form.file_url}</Text> : null}
                      </View>
                    ) : (
                      <TextInput
                        testID="ct-form-external"
                        value={form.external_url || ''}
                        onChangeText={(t) => setForm((f) => ({ ...f, external_url: t }))}
                        placeholder={
                          form.content_type === 'video' ? 'Paste YouTube/Vimeo/direct MP4 URL'
                          : form.content_type === 'audio' ? 'Paste SoundCloud/direct MP3 URL'
                          : 'Paste PDF URL'
                        }
                        placeholderTextColor={colors.mist}
                        autoCapitalize="none"
                        style={styles.input}
                      />
                    )}
                  </>
                )}

                <Text style={styles.label}>Thumbnail URL (optional)</Text>
                <TextInput
                  testID="ct-form-thumb"
                  value={form.thumbnail_url || ''}
                  onChangeText={(t) => setForm((f) => ({ ...f, thumbnail_url: t }))}
                  placeholder="https://…"
                  placeholderTextColor={colors.mist}
                  autoCapitalize="none"
                  style={styles.input}
                />

                <View style={styles.switchRow}>
                  <Text style={styles.label}>Premium (LM Plus only)</Text>
                  <Switch
                    testID="ct-form-premium"
                    value={form.is_premium ?? true}
                    onValueChange={(v) => setForm((f) => ({ ...f, is_premium: v }))}
                    trackColor={{ true: tones.dustyLilac.deep, false: '#D6D3E1' }}
                  />
                </View>

                <View style={styles.switchRow}>
                  <Text style={styles.label}>Active</Text>
                  <Switch
                    testID="ct-form-active"
                    value={form.is_active ?? true}
                    onValueChange={(v) => setForm((f) => ({ ...f, is_active: v }))}
                    trackColor={{ true: tones.dustyLilac.deep, false: '#D6D3E1' }}
                  />
                </View>

                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
                  <Pressable testID="ct-form-cancel" onPress={() => setModalOpen(false)} style={styles.ghostBtn}>
                    <Text style={styles.ghostText}>Cancel</Text>
                  </Pressable>
                  <Pressable testID="ct-form-save" onPress={save} disabled={busy} style={[styles.primaryBtn, { flex: 1, opacity: busy ? 0.6 : 1 }]}>
                    {busy ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.primaryText}>{form.editingId ? 'Save' : 'Create'}</Text>}
                  </Pressable>
                </View>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.md },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  eyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.4, color: colors.ink, opacity: 0.75 },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, marginTop: 4 },
  subheading: { fontFamily: font.bold, fontSize: 13, color: colors.ink, marginBottom: spacing.sm, marginTop: spacing.md },
  jumpCard: {
    backgroundColor: '#FFFFFF', padding: spacing.md, borderRadius: radius.lg,
    borderWidth: 1, borderColor: tones.dustyLilac.border, ...shadow.soft,
    marginBottom: spacing.md,
  },
  jumpText: { fontFamily: font.extrabold, fontSize: 14, color: colors.ink },
  label: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist, textTransform: 'uppercase', marginTop: 10 },
  input: {
    backgroundColor: tones.cream.wash, borderRadius: radius.lg, borderWidth: 1,
    borderColor: '#F0DFB7', paddingHorizontal: 14, paddingVertical: 10,
    fontFamily: font.semibold, fontSize: 14, color: colors.ink, marginTop: 4,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  chip: {
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1,
    borderColor: tones.dustyLilac.border, backgroundColor: '#FFFFFF',
  },
  chipText: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
  emptyText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textAlign: 'center', marginTop: spacing.md },
  rowCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.dustyLilac.border, padding: spacing.sm, marginBottom: 8,
  },
  rowEmojiBox: {
    width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
    backgroundColor: tones.dustyLilac.wash, borderWidth: 1, borderColor: tones.dustyLilac.border,
  },
  rowInline: { flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap' },
  pill: {
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999,
    backgroundColor: tones.dustyLilac.base, borderWidth: 1, borderColor: tones.dustyLilac.deep,
  },
  pillText: { fontFamily: font.bold, fontSize: 10, color: colors.ink },
  premBadge: { fontFamily: font.bold, fontSize: 10, color: '#7A3E52' },
  freeBadge: { fontFamily: font.bold, fontSize: 10, color: '#5A7A3E' },
  rowTitle: { fontFamily: font.extrabold, fontSize: 13, color: colors.ink, marginTop: 3 },
  rowMeta: { fontFamily: font.regular, fontSize: 11, color: colors.mist, marginTop: 2 },
  iconBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: tones.dustyLilac.border,
    alignItems: 'center', justifyContent: 'center',
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: spacing.lg, paddingBottom: spacing.xl, gap: 4, maxHeight: '92%',
  },
  modalTitle: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink, marginBottom: spacing.sm },
  helperText: { fontFamily: font.regular, fontSize: 10, color: colors.mist, marginTop: 6, fontStyle: 'italic' },
  primaryBtn: {
    paddingVertical: 12, borderRadius: radius.pill,
    backgroundColor: tones.dustyLilac.deep, borderWidth: 1, borderColor: tones.dustyLilac.deep,
    alignItems: 'center', paddingHorizontal: 16,
  },
  primaryText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  ghostBtn: {
    paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1,
    borderColor: colors.mist, backgroundColor: '#FFFFFF',
  },
  ghostText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
});
