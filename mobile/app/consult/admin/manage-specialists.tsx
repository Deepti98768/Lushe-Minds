import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, Therapist } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

export default function ManageSpecialistsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, hydrated } = useAuth();
  const [rows, setRows] = useState<Therapist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.specialistsAdminList();
      setRows(r.specialists);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load specialists.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    load();
  }, [load, hydrated]);

  useFocusEffect(useCallback(() => { if (hydrated) load(); }, [load, hydrated]));

  const onToggle = useCallback(async (t: Therapist) => {
    try {
      await api.specialistUpdate(t.id, { is_active: !(t.is_active !== false) });
      load();
    } catch (e: any) {
      Alert.alert('Update failed', e?.message ?? 'Try again');
    }
  }, [load]);

  const onDelete = useCallback((t: Therapist) => {
    Alert.alert(
      'Hide specialist?',
      `${t.name} will no longer appear in LM Consult. You can reactivate later.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Hide',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.specialistDelete(t.id);
              load();
            } catch (e: any) {
              Alert.alert('Delete failed', e?.message ?? 'Try again');
            }
          },
        },
      ],
    );
  }, [load]);

  if (!hydrated) return null;
  const isOwnerAdmin = (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';
  if (!isOwnerAdmin) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.cream.wash }]}>
        <Stack.Screen options={{ title: 'LM Consult Admin' }} />
        <View style={{ padding: spacing.lg }}>
          <Text style={styles.err}>Owner admin only.</Text>
          <PastelButton tone="peach" label="Back" onPress={() => router.back()} testID="consult-admin-blocked-back" style={{ marginTop: spacing.md }} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.blush.wash }]} testID="admin-manage-specialists">
      <Stack.Screen options={{ title: 'LM Consult Admin' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="consult-admin-back">
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.h1}>LM CONSULT ADMIN</Text>
            <Text style={styles.sub}>{rows.length} specialist{rows.length === 1 ? '' : 's'}</Text>
          </View>
          <Pressable
            testID="consult-admin-add"
            onPress={() => router.push('/consult/admin/edit-specialist?mode=new' as any)}
            style={styles.addBtn}
          >
            <Ionicons name="add" size={16} color={colors.ink} />
            <Text style={styles.addText}>Add specialist</Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={styles.err}>{error}</Text>
        ) : (
          <View style={{ gap: spacing.md, marginTop: spacing.md }}>
            {rows.map((t) => {
              const isActive = t.is_active !== false;
              return (
                <View key={t.id} style={styles.row} testID={`consult-row-${t.id}`}>
                  <View style={styles.avatarWrap}>
                    <Text style={styles.avatarEmoji}>{t.emoji_avatar || '🌸'}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle} numberOfLines={1}>{t.name}</Text>
                    <Text style={styles.rowMeta} numberOfLines={1}>{t.experience} · {isActive ? '🟢 Active' : '⚫ Hidden'}</Text>
                    <Text style={styles.rowSub} numberOfLines={1}>{t.title}</Text>
                  </View>
                  <View style={styles.actionsCol}>
                    <Pressable
                      testID={`consult-edit-${t.id}`}
                      onPress={() => router.push(`/consult/admin/edit-specialist?id=${encodeURIComponent(t.id)}` as any)}
                      style={styles.iconBtn}
                    >
                      <Ionicons name="pencil" size={14} color={colors.ink} />
                    </Pressable>
                    <Pressable
                      testID={`consult-toggle-${t.id}`}
                      onPress={() => onToggle(t)}
                      style={styles.iconBtn}
                    >
                      <Ionicons name={isActive ? 'eye-off-outline' : 'eye-outline'} size={14} color={colors.ink} />
                    </Pressable>
                    {isActive ? (
                      <Pressable
                        testID={`consult-delete-${t.id}`}
                        onPress={() => onDelete(t)}
                        style={[styles.iconBtn, styles.dangerBtn]}
                      >
                        <Ionicons name="trash-outline" size={14} color="#B04747" />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: 20 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  h1: { fontFamily: font.extrabold, fontSize: 22, letterSpacing: 1, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 12, color: colors.mist, marginTop: 2 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1, borderColor: tones.blush.deep, backgroundColor: '#FFFFFF',
  },
  addText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: spacing.sm,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1, borderColor: tones.blush.border,
    ...shadow.soft,
  },
  avatarWrap: {
    width: 46, height: 46, borderRadius: 999,
    backgroundColor: tones.blush.wash, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: tones.blush.border,
  },
  avatarEmoji: { fontSize: 22 },
  rowTitle: { fontFamily: font.extrabold, fontSize: 13, color: colors.ink },
  rowMeta: { fontFamily: font.semibold, fontSize: 11, color: colors.mist, marginTop: 2 },
  rowSub: { fontFamily: font.regular, fontSize: 10, color: colors.ink, opacity: 0.6, marginTop: 1 },
  actionsCol: { flexDirection: 'row', gap: 6 },
  iconBtn: {
    width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
    backgroundColor: tones.blush.wash, borderWidth: 1, borderColor: tones.blush.border,
  },
  dangerBtn: { backgroundColor: '#FDECEC', borderColor: '#F0BFBF' },
});
