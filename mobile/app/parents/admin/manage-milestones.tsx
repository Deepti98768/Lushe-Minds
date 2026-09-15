import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { API_BASE } from '@/src/api';
import { useAuth } from '@/src/auth';

type Bracket = 'toddlers' | 'early' | 'preteens' | 'teens';
type Category = 'motor' | 'language' | 'social' | 'emotional' | 'cognitive' | 'independence';

const BRACKETS: { key: Bracket; label: string }[] = [
  { key: 'toddlers', label: 'Toddlers 2-5' },
  { key: 'early', label: 'Early 6-9' },
  { key: 'preteens', label: 'Pre-Teens 10-13' },
  { key: 'teens', label: 'Teens 14+' },
];
const CATEGORIES: Category[] = ['motor', 'language', 'social', 'emotional', 'cognitive', 'independence'];

type Milestone = {
  id: string;
  bracket_key: string;
  text: string;
  category: Category;
  order: number;
  is_active: boolean;
};

export default function ManageMilestonesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { token } = useAuth();
  const [items, setItems] = useState<Milestone[] | null>(null);
  const [bracket, setBracket] = useState<Bracket>('toddlers');
  const [category, setCategory] = useState<Category>('emotional');
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [filterBracket, setFilterBracket] = useState<Bracket>('toddlers');

  const authHeaders = { Authorization: `Bearer ${token ?? ''}`, 'Content-Type': 'application/json' };

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/api/milestones/admin`, { headers: authHeaders });
      const d = await r.json();
      setItems(d.milestones || []);
    } catch (e: any) {
      Alert.alert('Load failed', String(e?.message ?? e));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const reset = () => {
    setEditingId(null);
    setText('');
    setCategory('emotional');
  };

  const save = useCallback(async () => {
    if (!text.trim()) return Alert.alert('Add the milestone text first');
    setBusy(true);
    try {
      if (editingId) {
        const r = await fetch(`${API_BASE}/api/milestones/${editingId}`, {
          method: 'PATCH', headers: authHeaders,
          body: JSON.stringify({ text: text.trim(), bracket_key: bracket, category }),
        });
        if (!r.ok) throw new Error(await r.text());
      } else {
        const sameBracketCount = (items || []).filter((m) => m.bracket_key === bracket).length;
        const r = await fetch(`${API_BASE}/api/milestones`, {
          method: 'POST', headers: authHeaders,
          body: JSON.stringify({
            bracket_key: bracket,
            text: text.trim(),
            category,
            order: (sameBracketCount + 1) * 10,
            is_active: true,
          }),
        });
        if (!r.ok) throw new Error(await r.text());
      }
      reset();
      await load();
    } catch (e: any) {
      Alert.alert('Save failed', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, bracket, category, editingId, items, load]);

  const startEdit = (m: Milestone) => {
    setEditingId(m.id);
    setBracket(m.bracket_key as Bracket);
    setCategory(m.category);
    setText(m.text);
  };

  const remove = useCallback(async (m: Milestone) => {
    Alert.alert('Delete milestone?', m.text.slice(0, 80), [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await fetch(`${API_BASE}/api/milestones/${m.id}`, { method: 'DELETE', headers: authHeaders });
            await load();
          } catch (e: any) {
            Alert.alert('Delete failed', String(e?.message ?? e));
          }
        },
      },
    ]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const visibleItems = (items || []).filter((m) => m.bracket_key === filterBracket);

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.sage.wash, tones.mint.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          testID="manage-milestones-screen"
          contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerRow}>
            <Pressable
              testID="milestone-admin-back"
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>ADMIN · DEEPTHI</Text>
              <Text style={styles.title}>Manage Milestones</Text>
            </View>
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>Age bracket</Text>
            <View style={styles.chipRow}>
              {BRACKETS.map((b) => {
                const selected = bracket === b.key;
                return (
                  <Pressable
                    key={b.key}
                    testID={`milestone-bracket-${b.key}`}
                    onPress={() => setBracket(b.key)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? tones.sage.deep : '#FFFFFF',
                        borderColor: selected ? tones.sage.deep : tones.sage.border,
                      },
                    ]}
                  >
                    <Text style={styles.chipText}>{b.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Category</Text>
            <View style={styles.chipRow}>
              {CATEGORIES.map((c) => {
                const selected = category === c;
                return (
                  <Pressable
                    key={c}
                    testID={`milestone-category-${c}`}
                    onPress={() => setCategory(c)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? tones.mint.deep : '#FFFFFF',
                        borderColor: selected ? tones.mint.deep : tones.mint.border,
                      },
                    ]}
                  >
                    <Text style={styles.chipText}>{c}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Milestone text</Text>
            <TextInput
              testID="milestone-text-input"
              value={text}
              onChangeText={setText}
              placeholder="e.g. Can name basic emotions (happy, sad, angry)"
              placeholderTextColor={colors.mist}
              multiline
              numberOfLines={3}
              style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
            />

            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Pressable
                testID="milestone-save"
                onPress={save}
                disabled={busy}
                style={[styles.primaryBtn, { backgroundColor: tones.sage.deep, borderColor: tones.sage.deep, opacity: busy ? 0.6 : 1 }]}
              >
                {busy ? <ActivityIndicator color={colors.ink} /> : (
                  <Text style={styles.primaryText}>{editingId ? 'Save changes' : 'Add milestone'}</Text>
                )}
              </Pressable>
              {editingId ? (
                <Pressable testID="milestone-cancel-edit" onPress={reset} style={styles.ghostBtn}>
                  <Text style={styles.ghostText}>Cancel</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <Text style={styles.subheading}>Filter list by bracket</Text>
          <View style={[styles.chipRow, { marginBottom: spacing.sm }]}>
            {BRACKETS.map((b) => {
              const selected = filterBracket === b.key;
              return (
                <Pressable
                  key={b.key}
                  testID={`milestone-filter-${b.key}`}
                  onPress={() => setFilterBracket(b.key)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? tones.sage.deep : '#FFFFFF',
                      borderColor: selected ? tones.sage.deep : tones.sage.border,
                    },
                  ]}
                >
                  <Text style={styles.chipText}>{b.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.subheading}>Milestones ({visibleItems.length})</Text>
          {!items ? (
            <ActivityIndicator color={colors.ink} />
          ) : visibleItems.length === 0 ? (
            <Text style={styles.emptyText}>No milestones in this bracket.</Text>
          ) : (
            visibleItems.map((m) => (
              <View key={m.id} testID={`milestone-row-${m.id}`} style={[styles.rowCard, !m.is_active && { opacity: 0.5 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowMeta}>{m.category.toUpperCase()}{!m.is_active ? ' · (deleted)' : ''}</Text>
                  <Text style={styles.rowTitle} numberOfLines={3}>{m.text}</Text>
                </View>
                {m.is_active ? (
                  <>
                    <Pressable testID={`milestone-edit-${m.id}`} onPress={() => startEdit(m)} style={[styles.iconBtn, { backgroundColor: tones.sage.wash }]}>
                      <Ionicons name="pencil" size={14} color={colors.ink} />
                    </Pressable>
                    <Pressable testID={`milestone-delete-${m.id}`} onPress={() => remove(m)} style={[styles.iconBtn, { backgroundColor: '#F6C8D0' }]}>
                      <Ionicons name="trash-outline" size={14} color={colors.ink} />
                    </Pressable>
                  </>
                ) : null}
              </View>
            ))
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.md },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  eyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.4, color: colors.ink, opacity: 0.75 },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, marginTop: 4 },
  form: {
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.sage.border, padding: spacing.lg, gap: spacing.sm,
    ...shadow.soft, marginBottom: spacing.lg,
  },
  label: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist, textTransform: 'uppercase' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1,
  },
  chipText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  input: {
    backgroundColor: tones.cream.wash, borderRadius: radius.lg, borderWidth: 1,
    borderColor: '#F0DFB7', paddingHorizontal: 14, paddingVertical: 10,
    fontFamily: font.semibold, fontSize: 14, color: colors.ink,
  },
  primaryBtn: { flex: 1, paddingVertical: 12, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center' },
  primaryText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  ghostBtn: {
    paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1,
    borderColor: colors.mist, backgroundColor: '#FFFFFF',
  },
  ghostText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  subheading: { fontFamily: font.bold, fontSize: 13, color: colors.ink, marginBottom: spacing.sm },
  emptyText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textAlign: 'center', marginTop: spacing.md },
  rowCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.sage.border, padding: spacing.sm, marginBottom: 8,
  },
  rowTitle: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, marginTop: 3 },
  rowMeta: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1.1, color: colors.mist },
  iconBtn: {
    width: 32, height: 32, borderRadius: 16,
    borderWidth: 1, borderColor: tones.sage.border,
    alignItems: 'center', justifyContent: 'center',
  },
});
