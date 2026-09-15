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
const BRACKETS: { key: Bracket; label: string }[] = [
  { key: 'toddlers', label: 'Toddlers 2-5' },
  { key: 'early', label: 'Early 6-9' },
  { key: 'preteens', label: 'Pre-Teens 10-13' },
  { key: 'teens', label: 'Teens 14+' },
];

type AgeGuide = {
  id: string;
  bracket_key: string;
  text: string;
  order: number;
  is_active: boolean;
};

export default function ManageAgeGuidesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { token } = useAuth();
  const [guides, setGuides] = useState<AgeGuide[] | null>(null);
  const [bracket, setBracket] = useState<Bracket>('toddlers');
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const authHeaders = { Authorization: `Bearer ${token ?? ''}`, 'Content-Type': 'application/json' };

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/api/age-guides/admin`, { headers: authHeaders });
      const d = await r.json();
      setGuides(d.guides || []);
    } catch (e: any) {
      Alert.alert('Load failed', String(e?.message ?? e));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const reset = () => {
    setEditingId(null);
    setText('');
  };

  const save = useCallback(async () => {
    if (!text.trim()) return Alert.alert('Add the tip text first');
    setBusy(true);
    try {
      if (editingId) {
        const r = await fetch(`${API_BASE}/api/age-guides/${editingId}`, {
          method: 'PATCH', headers: authHeaders,
          body: JSON.stringify({ text: text.trim(), bracket_key: bracket }),
        });
        if (!r.ok) throw new Error(await r.text());
      } else {
        const sameBracketCount = (guides || []).filter((g) => g.bracket_key === bracket).length;
        const r = await fetch(`${API_BASE}/api/age-guides`, {
          method: 'POST', headers: authHeaders,
          body: JSON.stringify({
            bracket_key: bracket,
            text: text.trim(),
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
  }, [text, bracket, editingId, guides, load]);

  const startEdit = (g: AgeGuide) => {
    setEditingId(g.id);
    setBracket(g.bracket_key as Bracket);
    setText(g.text);
  };

  const remove = useCallback(async (g: AgeGuide) => {
    Alert.alert('Delete tip?', g.text.slice(0, 80), [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await fetch(`${API_BASE}/api/age-guides/${g.id}`, { method: 'DELETE', headers: authHeaders });
            await load();
          } catch (e: any) {
            Alert.alert('Delete failed', String(e?.message ?? e));
          }
        },
      },
    ]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.sky.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          testID="manage-age-guides-screen"
          contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerRow}>
            <Pressable
              testID="age-admin-back"
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: tones.sky.base, borderColor: tones.sky.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>ADMIN · DEEPTHI</Text>
              <Text style={styles.title}>Manage Age Guides</Text>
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
                    testID={`age-bracket-${b.key}`}
                    onPress={() => setBracket(b.key)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? tones.sky.deep : '#FFFFFF',
                        borderColor: selected ? tones.sky.deep : tones.sky.border,
                      },
                    ]}
                  >
                    <Text style={styles.chipText}>{b.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.label}>Tip text (include emoji if you like)</Text>
            <TextInput
              testID="age-tip-input"
              value={text}
              onChangeText={setText}
              placeholder="🧠 Big feelings, small brain: tantrums are their nervous system."
              placeholderTextColor={colors.mist}
              multiline
              numberOfLines={3}
              style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
            />

            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Pressable
                testID="age-save"
                onPress={save}
                disabled={busy}
                style={[styles.primaryBtn, { backgroundColor: tones.sky.deep, borderColor: tones.sky.deep, opacity: busy ? 0.6 : 1 }]}
              >
                {busy ? <ActivityIndicator color={colors.ink} /> : (
                  <Text style={styles.primaryText}>{editingId ? 'Save changes' : 'Add tip'}</Text>
                )}
              </Pressable>
              {editingId ? (
                <Pressable testID="age-cancel-edit" onPress={reset} style={styles.ghostBtn}>
                  <Text style={styles.ghostText}>Cancel</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <Text style={styles.subheading}>All tips ({guides?.length ?? 0})</Text>
          {!guides ? (
            <ActivityIndicator color={colors.ink} />
          ) : guides.length === 0 ? (
            <Text style={styles.emptyText}>No tips yet.</Text>
          ) : (
            guides.map((g) => (
              <View key={g.id} testID={`age-row-${g.id}`} style={[styles.rowCard, !g.is_active && { opacity: 0.5 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowMeta}>{g.bracket_key.toUpperCase()}{!g.is_active ? ' · (deleted)' : ''}</Text>
                  <Text style={styles.rowTitle} numberOfLines={3}>{g.text}</Text>
                </View>
                {g.is_active ? (
                  <>
                    <Pressable testID={`age-edit-${g.id}`} onPress={() => startEdit(g)} style={[styles.iconBtn, { backgroundColor: tones.sky.wash }]}>
                      <Ionicons name="pencil" size={14} color={colors.ink} />
                    </Pressable>
                    <Pressable testID={`age-delete-${g.id}`} onPress={() => remove(g)} style={[styles.iconBtn, { backgroundColor: '#F6C8D0' }]}>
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
    borderColor: tones.sky.border, padding: spacing.lg, gap: spacing.sm,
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
    borderColor: tones.sky.border, padding: spacing.sm, marginBottom: 8,
  },
  rowTitle: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, marginTop: 3 },
  rowMeta: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1.1, color: colors.mist },
  iconBtn: {
    width: 32, height: 32, borderRadius: 16,
    borderWidth: 1, borderColor: tones.sky.border,
    alignItems: 'center', justifyContent: 'center',
  },
});
