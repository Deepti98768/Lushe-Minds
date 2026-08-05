import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, LegalKey } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

const TABS: { key: LegalKey; label: string }[] = [
  { key: 'privacy', label: 'Privacy' },
  { key: 'terms', label: 'Terms & Conditions' },
  { key: 'refund', label: 'Refund' },
];

export default function EditLegalScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, hydrated } = useAuth();

  const [activeKey, setActiveKey] = useState<LegalKey>('privacy');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (k: LegalKey) => {
    setLoading(true);
    setError(null);
    try {
      const doc = await api.legalGet(k);
      setTitle(doc.title);
      setContent(doc.content);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load this page.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(activeKey); }, [activeKey, load]);

  const onSave = useCallback(async () => {
    if (!title.trim()) return Alert.alert('Title required');
    if (!content.trim()) return Alert.alert('Content cannot be empty');
    setSaving(true);
    setError(null);
    try {
      await api.legalPut(activeKey, { title: title.trim(), content });
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1600);
    } catch (e: any) {
      setError(e?.message ?? 'Save failed.');
    } finally {
      setSaving(false);
    }
  }, [activeKey, title, content]);

  if (!hydrated) return null;
  const isOwnerAdmin = (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';
  if (!isOwnerAdmin) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.cream.wash }]}>
        <Stack.Screen options={{ title: 'Edit Legal Docs' }} />
        <View style={{ padding: spacing.lg }}>
          <Text style={styles.err}>Owner admin only.</Text>
          <PastelButton tone="peach" label="Back" onPress={() => router.back()} testID="legal-admin-blocked-back" style={{ marginTop: spacing.md }} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.dustyLilac.wash }]} testID="admin-edit-legal">
      <Stack.Screen options={{ title: 'Edit Legal Docs' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="legal-admin-back">
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <Text style={styles.h1}>EDIT LEGAL DOCS</Text>
          <Text style={styles.sub}>Changes go live immediately for all users.</Text>

          {/* Tabs */}
          <View style={styles.tabsRow} testID="legal-tabs">
            {TABS.map((t) => {
              const active = t.key === activeKey;
              return (
                <Pressable
                  key={t.key}
                  testID={`legal-tab-${t.key}`}
                  onPress={() => setActiveKey(t.key)}
                  style={[
                    styles.tab,
                    {
                      backgroundColor: active ? tones.dustyLilac.deep : '#FFFFFF',
                      borderColor: active ? tones.dustyLilac.deep : tones.dustyLilac.border,
                    },
                  ]}
                >
                  <Text style={[styles.tabText, active && { fontFamily: font.extrabold }]}>{t.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {loading ? (
            <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
          ) : (
            <>
              <Text style={styles.label}>Title</Text>
              <TextInput
                testID="legal-title-input"
                value={title}
                onChangeText={setTitle}
                style={styles.input}
                maxLength={200}
              />

              <Text style={styles.label}>Content</Text>
              <TextInput
                testID="legal-content-input"
                value={content}
                onChangeText={setContent}
                multiline
                style={[styles.input, styles.contentInput]}
                textAlignVertical="top"
              />

              {error ? <Text style={styles.err}>{error}</Text> : null}
              {savedFlash ? <Text style={styles.savedText} testID="legal-saved">Saved ✓</Text> : null}

              <PastelButton
                tone="dustyLilac"
                label={saving ? 'Saving…' : 'Save changes'}
                onPress={onSave}
                disabled={saving}
                testID="legal-save-btn"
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
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  h1: { fontFamily: font.extrabold, fontSize: 22, letterSpacing: 1, color: colors.ink },
  sub: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 4, marginBottom: spacing.md },
  tabsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, borderWidth: 1 },
  tabText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  label: {
    marginTop: spacing.md, fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2,
    color: colors.mist, textTransform: 'uppercase',
  },
  input: {
    marginTop: 4, backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.dustyLilac.border, padding: spacing.md, fontFamily: font.sansRegular,
    fontSize: 13, color: colors.ink, ...shadow.soft,
  },
  contentInput: { minHeight: 300 },
  err: { marginTop: spacing.md, fontFamily: font.semibold, fontSize: 13, color: '#B04747' },
  savedText: { marginTop: spacing.sm, fontFamily: font.bold, fontSize: 13, color: '#2E7D5B' },
});
