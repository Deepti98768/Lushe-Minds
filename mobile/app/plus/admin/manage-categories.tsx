import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { API_BASE } from '@/src/api';
import { useAuth } from '@/src/auth';
import { LmPlusCategory } from '@/src/lmPlus';

type Editing = Partial<LmPlusCategory> & { editingId?: string };

export default function ManageLmPlusCategoriesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { token } = useAuth();
  const [cats, setCats] = useState<LmPlusCategory[] | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<Editing>({});

  const authHeaders = { Authorization: `Bearer ${token ?? ''}`, 'Content-Type': 'application/json' };

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/api/lm-plus/admin/categories`, { headers: authHeaders });
      const d = await r.json();
      setCats(d.categories || []);
    } catch (e: any) {
      Alert.alert('Load failed', String(e?.message ?? e));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const openCreate = (parentId?: string | null) => {
    setForm({
      name: '',
      description: '',
      icon_emoji: '🌸',
      parent_id: parentId || null,
      order: (cats?.length ?? 0) * 10 + 10,
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (c: LmPlusCategory) => {
    setForm({ ...c, editingId: c.id });
    setModalOpen(true);
  };

  const save = useCallback(async () => {
    if (!(form.name || '').trim()) return Alert.alert('Name is required');
    setBusy(true);
    try {
      const body = {
        name: (form.name || '').trim(),
        description: (form.description || '').trim(),
        icon_emoji: (form.icon_emoji || '🌸').trim(),
        parent_id: form.parent_id || null,
        order: form.order ?? 100,
        is_active: form.is_active ?? true,
      };
      if (form.editingId) {
        const r = await fetch(`${API_BASE}/api/lm-plus/admin/categories/${form.editingId}`, {
          method: 'PATCH', headers: authHeaders, body: JSON.stringify(body),
        });
        if (!r.ok) throw new Error(await r.text());
      } else {
        const r = await fetch(`${API_BASE}/api/lm-plus/admin/categories`, {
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

  const remove = useCallback(async (c: LmPlusCategory) => {
    Alert.alert('Delete category?', `${c.name}\n\nSub-categories will also be deactivated. Content items stay but will be orphaned until you re-assign.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await fetch(`${API_BASE}/api/lm-plus/admin/categories/${c.id}`, { method: 'DELETE', headers: authHeaders });
            await load();
          } catch (e: any) {
            Alert.alert('Delete failed', String(e?.message ?? e));
          }
        },
      },
    ]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const rootCats = (cats || []).filter((c) => !c.parent_id);
  const childrenOf = (pid: string) => (cats || []).filter((c) => c.parent_id === pid);

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.dustyLilac.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      <ScrollView
        testID="manage-lmplus-categories"
        contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: 120 }}
      >
        <View style={styles.headerRow}>
          <Pressable
            testID="lmplus-cat-admin-back"
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>ADMIN · DEEPTHI</Text>
            <Text style={styles.title}>LM Plus Categories</Text>
          </View>
          <Pressable
            testID="lmplus-cat-add-root"
            onPress={() => openCreate(null)}
            style={[styles.iconBtn, { backgroundColor: tones.dustyLilac.deep, borderColor: tones.dustyLilac.deep }]}
          >
            <Ionicons name="add" size={20} color={colors.ink} />
          </Pressable>
        </View>

        <Pressable
          testID="lmplus-jump-content"
          onPress={() => router.push('/plus/admin/manage-content' as any)}
          style={styles.jumpCard}
        >
          <Text style={styles.jumpText}>📚 Manage Content →</Text>
        </Pressable>

        <Text style={styles.subheading}>All categories ({cats?.length ?? 0})</Text>

        {!cats ? (
          <ActivityIndicator color={colors.ink} />
        ) : rootCats.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No categories yet.</Text>
            <Pressable
              testID="lmplus-cat-add-first"
              onPress={() => openCreate(null)}
              style={styles.primaryBtn}
            >
              <Text style={styles.primaryText}>+ Add your first category</Text>
            </Pressable>
          </View>
        ) : (
          rootCats.map((c) => (
            <View key={c.id}>
              <CategoryRow c={c} onEdit={openEdit} onDelete={remove} onAddChild={() => openCreate(c.id)} />
              {childrenOf(c.id).map((child) => (
                <View key={child.id} style={{ marginLeft: spacing.lg }}>
                  <CategoryRow c={child} onEdit={openEdit} onDelete={remove} onAddChild={null} childRow />
                </View>
              ))}
            </View>
          ))
        )}
      </ScrollView>

      {/* Edit / Create Modal */}
      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>{form.editingId ? 'Edit category' : 'New category'}</Text>

              <Text style={styles.label}>Name</Text>
              <TextInput
                testID="cat-form-name"
                value={form.name || ''}
                onChangeText={(t) => setForm((f) => ({ ...f, name: t }))}
                placeholder="e.g. Meditations"
                placeholderTextColor={colors.mist}
                style={styles.input}
              />

              <Text style={styles.label}>Icon emoji</Text>
              <TextInput
                testID="cat-form-emoji"
                value={form.icon_emoji || ''}
                onChangeText={(t) => setForm((f) => ({ ...f, icon_emoji: t }))}
                placeholder="🌸"
                placeholderTextColor={colors.mist}
                style={[styles.input, { fontSize: 20 }]}
                maxLength={4}
              />

              <Text style={styles.label}>Description</Text>
              <TextInput
                testID="cat-form-desc"
                value={form.description || ''}
                onChangeText={(t) => setForm((f) => ({ ...f, description: t }))}
                placeholder="Short description"
                placeholderTextColor={colors.mist}
                multiline
                style={[styles.input, { minHeight: 60, textAlignVertical: 'top' }]}
              />

              <Text style={styles.label}>Order (lower = higher up)</Text>
              <TextInput
                testID="cat-form-order"
                value={String(form.order ?? 100)}
                onChangeText={(t) => setForm((f) => ({ ...f, order: parseInt(t, 10) || 0 }))}
                keyboardType="number-pad"
                style={styles.input}
              />

              <View style={styles.switchRow}>
                <Text style={styles.label}>Active</Text>
                <Switch
                  testID="cat-form-active"
                  value={form.is_active ?? true}
                  onValueChange={(v) => setForm((f) => ({ ...f, is_active: v }))}
                  trackColor={{ true: tones.dustyLilac.deep, false: '#D6D3E1' }}
                />
              </View>

              {form.parent_id ? (
                <Text style={styles.helperText}>Sub-category of parent category.</Text>
              ) : (
                <Text style={styles.helperText}>Top-level category.</Text>
              )}

              <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
                <Pressable testID="cat-form-cancel" onPress={() => setModalOpen(false)} style={styles.ghostBtn}>
                  <Text style={styles.ghostText}>Cancel</Text>
                </Pressable>
                <Pressable testID="cat-form-save" onPress={save} disabled={busy} style={[styles.primaryBtn, { flex: 1, opacity: busy ? 0.6 : 1 }]}>
                  {busy ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.primaryText}>{form.editingId ? 'Save' : 'Create'}</Text>}
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </LinearGradient>
  );
}

function CategoryRow({
  c, onEdit, onDelete, onAddChild, childRow,
}: {
  c: LmPlusCategory;
  onEdit: (c: LmPlusCategory) => void;
  onDelete: (c: LmPlusCategory) => void;
  onAddChild: null | (() => void);
  childRow?: boolean;
}) {
  return (
    <View style={[styles.rowCard, !c.is_active && { opacity: 0.5 }, childRow && { borderColor: tones.lavender.border, backgroundColor: tones.lavender.wash }]} testID={`cat-row-${c.id}`}>
      <Text style={{ fontSize: 24 }}>{c.icon_emoji}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{c.name}{!c.is_active ? ' · (deleted)' : ''}</Text>
        <Text style={styles.rowMeta} numberOfLines={1}>{c.description || `${c.item_count ?? 0} items · order ${c.order}`}</Text>
      </View>
      {c.is_active ? (
        <>
          {onAddChild ? (
            <Pressable testID={`cat-add-child-${c.id}`} onPress={onAddChild} style={[styles.iconBtn, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}>
              <Ionicons name="add" size={14} color={colors.ink} />
            </Pressable>
          ) : null}
          <Pressable testID={`cat-edit-${c.id}`} onPress={() => onEdit(c)} style={styles.iconBtn}>
            <Ionicons name="pencil" size={14} color={colors.ink} />
          </Pressable>
          <Pressable testID={`cat-delete-${c.id}`} onPress={() => onDelete(c)} style={[styles.iconBtn, { backgroundColor: '#F6C8D0' }]}>
            <Ionicons name="trash-outline" size={14} color={colors.ink} />
          </Pressable>
        </>
      ) : null}
    </View>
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
  emptyCard: {
    backgroundColor: '#FFFFFF', padding: spacing.lg, borderRadius: radius.xl,
    borderWidth: 1, borderColor: tones.dustyLilac.border, alignItems: 'center', gap: spacing.md,
  },
  emptyText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist },
  rowCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.dustyLilac.border, padding: spacing.sm, marginBottom: 8,
  },
  rowTitle: { fontFamily: font.extrabold, fontSize: 13, color: colors.ink },
  rowMeta: { fontFamily: font.regular, fontSize: 11, color: colors.mist, marginTop: 2 },
  iconBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: tones.dustyLilac.border,
    alignItems: 'center', justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: spacing.lg, paddingBottom: spacing.xl, gap: 4, maxHeight: '90%',
  },
  modalTitle: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink, marginBottom: spacing.sm },
  label: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist, textTransform: 'uppercase', marginTop: 6 },
  input: {
    backgroundColor: tones.cream.wash, borderRadius: radius.lg, borderWidth: 1,
    borderColor: '#F0DFB7', paddingHorizontal: 14, paddingVertical: 10,
    fontFamily: font.semibold, fontSize: 14, color: colors.ink, marginTop: 4,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm },
  helperText: { fontFamily: font.regular, fontSize: 11, color: colors.mist, marginTop: 6, fontStyle: 'italic' },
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
