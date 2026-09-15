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

type Reflection = { id: string; prompt: string; order: number; is_active: boolean };

export default function ManageReflectionsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { token } = useAuth();
  const [items, setItems] = useState<Reflection[] | null>(null);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);

  const authHeaders = { Authorization: `Bearer ${token ?? ''}`, 'Content-Type': 'application/json' };

  const load = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/api/reflections/admin`, { headers: authHeaders });
      const d = await r.json();
      setItems(d.reflections || []);
    } catch (e: any) {
      Alert.alert('Load failed', String(e?.message ?? e));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const add = useCallback(async () => {
    if (!prompt.trim()) return Alert.alert('Add a prompt first');
    setBusy(true);
    try {
      const r = await fetch(`${API_BASE}/api/reflections`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ prompt: prompt.trim(), order: ((items?.length ?? 0) + 1) * 10, is_active: true }),
      });
      if (!r.ok) throw new Error(await r.text());
      setPrompt('');
      await load();
    } catch (e: any) {
      Alert.alert('Save failed', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompt, items, load]);

  const remove = useCallback(async (r: Reflection) => {
    Alert.alert('Delete reflection?', r.prompt, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await fetch(`${API_BASE}/api/reflections/${r.id}`, { method: 'DELETE', headers: authHeaders });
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
      colors={[tones.cream.base, tones.blush.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          testID="manage-reflections-screen"
          contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: 120 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerRow}>
            <Pressable
              testID="refl-admin-back"
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>ADMIN · DEEPTHI</Text>
              <Text style={styles.title}>Manage Reflections</Text>
            </View>
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>Add new prompt</Text>
            <TextInput
              testID="refl-prompt"
              value={prompt}
              onChangeText={setPrompt}
              placeholder="e.g. Name one thing your child did well today."
              placeholderTextColor={colors.mist}
              multiline
              numberOfLines={3}
              style={styles.input}
            />
            <Pressable
              testID="refl-add"
              onPress={add}
              disabled={busy}
              style={[styles.primaryBtn, { backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, opacity: busy ? 0.6 : 1 }]}
            >
              {busy ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.primaryText}>Add reflection</Text>}
            </Pressable>
          </View>

          <Text style={styles.subheading}>All prompts ({items?.length ?? 0})</Text>
          {!items ? (
            <ActivityIndicator color={colors.ink} />
          ) : items.length === 0 ? (
            <Text style={styles.emptyText}>No prompts yet.</Text>
          ) : (
            items.map((r) => (
              <View key={r.id} testID={`refl-row-${r.id}`} style={[styles.rowCard, !r.is_active && { opacity: 0.5 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{r.prompt}{!r.is_active ? ' · (deleted)' : ''}</Text>
                </View>
                {r.is_active ? (
                  <Pressable testID={`refl-delete-${r.id}`} onPress={() => remove(r)} style={[styles.iconBtn, { backgroundColor: '#F6C8D0' }]}>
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
    borderColor: tones.blush.border, padding: spacing.lg, gap: spacing.sm,
    ...shadow.soft, marginBottom: spacing.lg,
  },
  label: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist, textTransform: 'uppercase' },
  input: {
    backgroundColor: tones.cream.wash, borderRadius: radius.lg, borderWidth: 1,
    borderColor: '#F0DFB7', paddingHorizontal: 14, paddingVertical: 10,
    fontFamily: font.semibold, fontSize: 14, color: colors.ink,
    minHeight: 70, textAlignVertical: 'top',
  },
  primaryBtn: { paddingVertical: 12, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center' },
  primaryText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  subheading: { fontFamily: font.bold, fontSize: 13, color: colors.ink, marginBottom: spacing.sm },
  emptyText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textAlign: 'center', marginTop: spacing.md },
  rowCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.blush.border, padding: spacing.sm, marginBottom: 8,
  },
  rowTitle: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  iconBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: tones.blush.wash, borderWidth: 1, borderColor: tones.blush.border,
    alignItems: 'center', justifyContent: 'center',
  },
});
