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

type Scoring = 'standard' | 'reversed';
type Question = {
  id: string;
  question_text: string;
  scoring: Scoring;
  order: number;
  is_active: boolean;
};

export default function ManageStressCheckScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { token } = useAuth();
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [text, setText] = useState('');
  const [scoring, setScoring] = useState<Scoring>('standard');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const authHeaders = { Authorization: `Bearer ${token ?? ''}`, 'Content-Type': 'application/json' };

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/api/stress-check/admin/questions`, { headers: authHeaders });
      const d = await r.json();
      setQuestions(d.questions || []);
    } catch (e: any) {
      Alert.alert('Load failed', String(e?.message ?? e));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const reset = () => {
    setEditingId(null);
    setText('');
    setScoring('standard');
  };

  const save = useCallback(async () => {
    if (!text.trim()) return Alert.alert('Add the question text first');
    setBusy(true);
    try {
      if (editingId) {
        const r = await fetch(`${API_BASE}/api/stress-check/questions/${editingId}`, {
          method: 'PATCH', headers: authHeaders,
          body: JSON.stringify({ question_text: text.trim(), scoring }),
        });
        if (!r.ok) throw new Error(await r.text());
      } else {
        const r = await fetch(`${API_BASE}/api/stress-check/questions`, {
          method: 'POST', headers: authHeaders,
          body: JSON.stringify({
            question_text: text.trim(),
            scoring,
            order: ((questions?.length ?? 0) + 1) * 10,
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
  }, [text, scoring, editingId, questions, load]);

  const startEdit = (q: Question) => {
    setEditingId(q.id);
    setText(q.question_text);
    setScoring(q.scoring);
  };

  const remove = useCallback(async (q: Question) => {
    Alert.alert('Delete question?', q.question_text.slice(0, 80), [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await fetch(`${API_BASE}/api/stress-check/questions/${q.id}`, { method: 'DELETE', headers: authHeaders });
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
      colors={[tones.cream.base, tones.apricot.wash, tones.blush.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          testID="manage-stress-check-screen"
          contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerRow}>
            <Pressable
              testID="stress-admin-back"
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: tones.apricot.base, borderColor: tones.apricot.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>ADMIN · DEEPTHI</Text>
              <Text style={styles.title}>Manage Stress Check</Text>
            </View>
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>Question text</Text>
            <TextInput
              testID="stress-question-input"
              value={text}
              onChangeText={setText}
              placeholder="e.g. Did you feel emotionally drained at the end of most days?"
              placeholderTextColor={colors.mist}
              multiline
              numberOfLines={3}
              style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
            />

            <Text style={styles.label}>Scoring</Text>
            <View style={styles.chipRow}>
              {(['standard', 'reversed'] as Scoring[]).map((s) => {
                const selected = scoring === s;
                return (
                  <Pressable
                    key={s}
                    testID={`stress-scoring-${s}`}
                    onPress={() => setScoring(s)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? tones.apricot.deep : '#FFFFFF',
                        borderColor: selected ? tones.apricot.deep : tones.apricot.border,
                      },
                    ]}
                  >
                    <Text style={styles.chipText}>{s === 'standard' ? 'Standard' : 'Reversed'}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={styles.helperText}>
              Standard: higher = more stress. Reversed: higher = less stress. Pick based on how the question is phrased.
            </Text>

            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Pressable
                testID="stress-save"
                onPress={save}
                disabled={busy}
                style={[styles.primaryBtn, { backgroundColor: tones.apricot.deep, borderColor: tones.apricot.deep, opacity: busy ? 0.6 : 1 }]}
              >
                {busy ? <ActivityIndicator color={colors.ink} /> : (
                  <Text style={styles.primaryText}>{editingId ? 'Save changes' : 'Add question'}</Text>
                )}
              </Pressable>
              {editingId ? (
                <Pressable testID="stress-cancel-edit" onPress={reset} style={styles.ghostBtn}>
                  <Text style={styles.ghostText}>Cancel</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <Text style={styles.subheading}>All questions ({questions?.length ?? 0})</Text>
          {!questions ? (
            <ActivityIndicator color={colors.ink} />
          ) : questions.length === 0 ? (
            <Text style={styles.emptyText}>No questions yet.</Text>
          ) : (
            questions.map((q) => (
              <View key={q.id} testID={`stress-row-${q.id}`} style={[styles.rowCard, !q.is_active && { opacity: 0.5 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowMeta}>{q.scoring.toUpperCase()}{!q.is_active ? ' · (deleted)' : ''}</Text>
                  <Text style={styles.rowTitle} numberOfLines={3}>{q.question_text}</Text>
                </View>
                {q.is_active ? (
                  <>
                    <Pressable testID={`stress-edit-${q.id}`} onPress={() => startEdit(q)} style={[styles.iconBtn, { backgroundColor: tones.apricot.wash }]}>
                      <Ionicons name="pencil" size={14} color={colors.ink} />
                    </Pressable>
                    <Pressable testID={`stress-delete-${q.id}`} onPress={() => remove(q)} style={[styles.iconBtn, { backgroundColor: '#F6C8D0' }]}>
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
    borderColor: tones.apricot.border, padding: spacing.lg, gap: spacing.sm,
    ...shadow.soft, marginBottom: spacing.lg,
  },
  label: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist, textTransform: 'uppercase' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1,
  },
  chipText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  helperText: {
    fontFamily: font.regular, fontSize: 11, lineHeight: 16, color: colors.mist,
    fontStyle: 'italic', marginTop: 2,
  },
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
    borderColor: tones.apricot.border, padding: spacing.sm, marginBottom: 8,
  },
  rowTitle: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, marginTop: 3 },
  rowMeta: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1.1, color: colors.mist },
  iconBtn: {
    width: 32, height: 32, borderRadius: 16,
    borderWidth: 1, borderColor: tones.apricot.border,
    alignItems: 'center', justifyContent: 'center',
  },
});
