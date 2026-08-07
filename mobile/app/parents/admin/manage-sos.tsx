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
import { api, SosScript } from '@/src/api';

export default function ManageSosScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [scripts, setScripts] = useState<SosScript[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.sosScriptsAdminList();
      setScripts(res.scripts);
    } catch (e: any) {
      setError(String(e?.message ?? 'Could not load.'));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const reset = () => {
    setTitle('');
    setText('');
    setEditingId(null);
  };

  const save = useCallback(async () => {
    if (!title.trim() || !text.trim()) {
      Alert.alert('Missing fields', 'Please add both a title and the script text.');
      return;
    }
    setBusy(true);
    try {
      if (editingId) {
        await api.sosScriptUpdate(editingId, { title: title.trim(), script_text: text.trim() });
      } else {
        await api.sosScriptCreate({
          title: title.trim(),
          script_text: text.trim(),
          order: ((scripts?.length ?? 0) + 1) * 10,
        });
      }
      reset();
      await load();
    } catch (e: any) {
      Alert.alert('Save failed', String(e?.message ?? 'Try again'));
    } finally {
      setBusy(false);
    }
  }, [editingId, load, scripts, text, title]);

  const startEdit = (s: SosScript) => {
    setEditingId(s.id);
    setTitle(s.title);
    setText(s.script_text);
  };

  const remove = useCallback(async (s: SosScript) => {
    Alert.alert('Delete script?', s.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await api.sosScriptDelete(s.id);
            await load();
          } catch (e: any) {
            Alert.alert('Delete failed', String(e?.message ?? 'Try again'));
          }
        },
      },
    ]);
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
          testID="manage-sos-screen"
          contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerRow}>
            <Pressable
              testID="sos-admin-back"
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
            >
              <Ionicons name="arrow-back" size={20} color={colors.ink} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>ADMIN · DEEPTHI</Text>
              <Text style={styles.title}>Manage SOS Scripts</Text>
            </View>
          </View>

          <View style={styles.form}>
            <Text style={styles.label}>{editingId ? 'Edit script' : 'Add new script'}</Text>
            <TextInput
              testID="sos-title"
              value={title}
              onChangeText={setTitle}
              placeholder="Script title (e.g. '10-Second Reset')"
              placeholderTextColor={colors.mist}
              style={styles.input}
            />
            <TextInput
              testID="sos-text"
              value={text}
              onChangeText={setText}
              placeholder="Full script text — what to say/do in the moment…"
              placeholderTextColor={colors.mist}
              multiline
              numberOfLines={4}
              style={[styles.input, { minHeight: 100, textAlignVertical: 'top' }]}
            />
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Pressable
                testID="sos-save"
                onPress={save}
                disabled={busy}
                style={[styles.primaryBtn, { backgroundColor: tones.blush.deep, borderColor: tones.blush.deep, opacity: busy ? 0.6 : 1 }]}
              >
                {busy ? <ActivityIndicator color={colors.ink} /> : (
                  <Text style={styles.primaryText}>{editingId ? 'Save changes' : 'Add script'}</Text>
                )}
              </Pressable>
              {editingId ? (
                <Pressable testID="sos-cancel-edit" onPress={reset} style={styles.ghostBtn}>
                  <Text style={styles.ghostText}>Cancel</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <Text style={styles.subheading}>All scripts ({scripts?.length ?? 0})</Text>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          {!scripts ? (
            <ActivityIndicator color={colors.ink} />
          ) : scripts.length === 0 ? (
            <Text style={styles.emptyText}>No scripts yet.</Text>
          ) : (
            scripts.map((s) => (
              <View key={s.id} testID={`sos-admin-row-${s.id}`} style={[styles.rowCard, !s.is_active && { opacity: 0.5 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{s.title}{!s.is_active ? ' · (deleted)' : ''}</Text>
                  <Text style={styles.rowBody} numberOfLines={2}>{s.script_text}</Text>
                </View>
                <View style={{ gap: 6 }}>
                  <Pressable testID={`sos-edit-${s.id}`} onPress={() => startEdit(s)} style={styles.iconBtn}>
                    <Ionicons name="pencil" size={14} color={colors.ink} />
                  </Pressable>
                  {s.is_active ? (
                    <Pressable testID={`sos-delete-${s.id}`} onPress={() => remove(s)} style={[styles.iconBtn, { backgroundColor: '#F6C8D0' }]}>
                      <Ionicons name="trash-outline" size={14} color={colors.ink} />
                    </Pressable>
                  ) : null}
                </View>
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
  },
  primaryBtn: { flex: 1, paddingVertical: 12, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center' },
  primaryText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  ghostBtn: {
    paddingVertical: 12, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1,
    borderColor: tones.mist ?? colors.mist, backgroundColor: '#FFFFFF',
  },
  ghostText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  subheading: { fontFamily: font.bold, fontSize: 13, color: colors.ink, marginTop: spacing.md, marginBottom: spacing.sm },
  errorText: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', textAlign: 'center', marginVertical: 6 },
  emptyText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textAlign: 'center', marginTop: spacing.md },
  rowCard: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.blush.border, padding: spacing.sm, marginBottom: 8,
  },
  rowTitle: { fontFamily: font.extrabold, fontSize: 14, color: colors.ink },
  rowBody: { fontFamily: font.regular, fontSize: 12, color: colors.ink, opacity: 0.75, marginTop: 2 },
  iconBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: tones.blush.wash, borderWidth: 1, borderColor: tones.blush.border,
    alignItems: 'center', justifyContent: 'center',
  },
});
