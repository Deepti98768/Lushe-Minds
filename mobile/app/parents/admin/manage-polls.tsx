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

type PollDoc = {
  id: string;
  question: string;
  options: { key: string; label: string }[];
  is_active: boolean;
  is_manual_override: boolean;
  active_date?: string | null;
  sort_order?: number;
};

export default function ManagePollsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { token } = useAuth();
  const [polls, setPolls] = useState<PollDoc[] | null>(null);
  const [q, setQ] = useState('');
  const [opts, setOpts] = useState('');
  const [activeDate, setActiveDate] = useState('');
  const [busy, setBusy] = useState(false);

  const authHeaders = { Authorization: `Bearer ${token ?? ''}`, 'Content-Type': 'application/json' };

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/api/polls/admin/list`, { headers: authHeaders });
      const d = await r.json();
      setPolls(d.polls || []);
    } catch (e: any) {
      Alert.alert('Load failed', String(e?.message ?? e));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const add = useCallback(async () => {
    const labels = opts.split(/[|\n]/).map((s) => s.trim()).filter(Boolean);
    if (!q.trim()) return Alert.alert('Add a question first');
    if (labels.length < 2) return Alert.alert('Add at least 2 options', 'Separate with | or newlines.');
    if (labels.length > 6) return Alert.alert('Max 6 options allowed.');
    setBusy(true);
    try {
      const body = {
        question: q.trim(),
        options: labels.map((label) => ({ label })),
        is_manual_override: !!activeDate.trim(),
        active_date: activeDate.trim() || null,
        sort_order: ((polls?.length ?? 0) + 1) * 10,
        is_active: true,
      };
      const r = await fetch(`${API_BASE}/api/polls`, {
        method: 'POST', headers: authHeaders, body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(await r.text());
      setQ(''); setOpts(''); setActiveDate('');
      await load();
    } catch (e: any) {
      Alert.alert('Save failed', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, opts, activeDate, polls, load]);

  const remove = useCallback(async (p: PollDoc) => {
    Alert.alert('Delete poll?', p.question, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await fetch(`${API_BASE}/api/polls/${p.id}`, { method: 'DELETE', headers: authHeaders });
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
      colors={[tones.cream.base, tones.dustyLilac.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          testID="manage-polls-screen"
          contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerRow}>
            <Pressable
              testID="poll-admin-back"
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>ADMIN · DEEPTHI</Text>
              <Text style={styles.title}>Manage Polls</Text>
            </View>
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>Question</Text>
            <TextInput
              testID="poll-question"
              value={q}
              onChangeText={setQ}
              placeholder="e.g. What was your biggest struggle today?"
              placeholderTextColor={colors.mist}
              style={styles.input}
            />
            <Text style={styles.label}>Options (2-6, separated by | or newlines)</Text>
            <TextInput
              testID="poll-options"
              value={opts}
              onChangeText={setOpts}
              placeholder="Screen Time | Tantrums | Bedtime | Meals"
              placeholderTextColor={colors.mist}
              multiline
              numberOfLines={3}
              style={[styles.input, { minHeight: 70, textAlignVertical: 'top' }]}
            />
            <Text style={styles.label}>Manual override date (YYYY-MM-DD, optional)</Text>
            <TextInput
              testID="poll-active-date"
              value={activeDate}
              onChangeText={setActiveDate}
              placeholder="Leave empty to add to preset pool"
              placeholderTextColor={colors.mist}
              autoCapitalize="none"
              style={styles.input}
            />
            <Pressable
              testID="poll-add"
              onPress={add}
              disabled={busy}
              style={[styles.primaryBtn, { backgroundColor: tones.dustyLilac.deep, borderColor: tones.dustyLilac.deep, opacity: busy ? 0.6 : 1 }]}
            >
              {busy ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.primaryText}>Add poll</Text>}
            </Pressable>
          </View>

          <Text style={styles.subheading}>All polls ({polls?.length ?? 0})</Text>
          {!polls ? (
            <ActivityIndicator color={colors.ink} />
          ) : polls.length === 0 ? (
            <Text style={styles.emptyText}>No polls yet.</Text>
          ) : (
            polls.map((p) => (
              <View key={p.id} testID={`poll-row-${p.id}`} style={[styles.rowCard, !p.is_active && { opacity: 0.5 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{p.question}{!p.is_active ? ' · (deleted)' : ''}</Text>
                  <Text style={styles.rowMeta} numberOfLines={2}>
                    {p.options.map((o) => o.label).join(' · ')}
                    {p.is_manual_override && p.active_date ? ` · 📌 ${p.active_date}` : ''}
                  </Text>
                </View>
                {p.is_active ? (
                  <Pressable testID={`poll-delete-${p.id}`} onPress={() => remove(p)} style={[styles.iconBtn, { backgroundColor: '#F6C8D0' }]}>
                    <Ionicons name="trash-outline" size={14} color={colors.ink} />
                  </Pressable>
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
    borderColor: tones.dustyLilac.border, padding: spacing.lg, gap: spacing.sm,
    ...shadow.soft, marginBottom: spacing.lg,
  },
  label: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist, textTransform: 'uppercase' },
  input: {
    backgroundColor: tones.cream.wash, borderRadius: radius.lg, borderWidth: 1,
    borderColor: '#F0DFB7', paddingHorizontal: 14, paddingVertical: 10,
    fontFamily: font.semibold, fontSize: 14, color: colors.ink,
  },
  primaryBtn: { paddingVertical: 12, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center' },
  primaryText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  subheading: { fontFamily: font.bold, fontSize: 13, color: colors.ink, marginBottom: spacing.sm },
  emptyText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textAlign: 'center', marginTop: spacing.md },
  rowCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.dustyLilac.border, padding: spacing.sm, marginBottom: 8,
  },
  rowTitle: { fontFamily: font.extrabold, fontSize: 13, color: colors.ink },
  rowMeta: { fontFamily: font.regular, fontSize: 11, color: colors.ink, opacity: 0.7, marginTop: 3 },
  iconBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: tones.dustyLilac.wash, borderWidth: 1, borderColor: tones.dustyLilac.border,
    alignItems: 'center', justifyContent: 'center',
  },
});
