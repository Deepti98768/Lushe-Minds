import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, StoreCategory } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

export default function ManageCategoriesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, hydrated } = useAuth();
  const [rows, setRows] = useState<StoreCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.storeCategoriesList(true);
      setRows(r.categories);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { if (hydrated) load(); }, [load, hydrated]);
  useFocusEffect(useCallback(() => { if (hydrated) load(); }, [load, hydrated]));

  const move = useCallback(async (cat: StoreCategory, dir: -1 | 1) => {
    try {
      await api.storeCategoryUpdate(cat.id, { sort_order: (cat.sort_order || 0) + dir * 10 });
      await load();
    } catch (e: any) {
      Alert.alert('Reorder failed', e?.message ?? 'Try again.');
    }
  }, [load]);

  const toggleActive = useCallback(async (cat: StoreCategory) => {
    try {
      await api.storeCategoryUpdate(cat.id, { is_active: !cat.is_active });
      await load();
    } catch (e: any) {
      Alert.alert('Update failed', e?.message ?? 'Try again.');
    }
  }, [load]);

  const del = useCallback((cat: StoreCategory) => {
    Alert.alert('Delete category?', `"${cat.name}" — if products exist under it, it will be deactivated instead.`, [
      { text: 'Cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            await api.storeCategoryDelete(cat.id);
            await load();
          } catch (e: any) {
            Alert.alert('Delete failed', e?.message ?? 'Try again.');
          }
        } },
    ]);
  }, [load]);

  if (!hydrated) return null;
  const isOwnerAdmin = (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';
  if (!isOwnerAdmin) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.cream.wash }]}>
        <Stack.Screen options={{ title: 'Store Categories' }} />
        <View style={{ padding: spacing.lg }}>
          <Text style={styles.err}>Owner admin only.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.butter.wash }]} testID="admin-manage-categories">
      <Stack.Screen options={{ title: 'Store Categories' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>STORE CATEGORIES</Text>
        <Text style={styles.sub}>Organize LM Store products into shoppable groups.</Text>

        <PastelButton
          tone="butter"
          label="+ New Category"
          onPress={() => router.push('/store/admin/edit-category' as any)}
          testID="cat-new"
          style={{ marginTop: spacing.md }}
        />

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 30 }} />
        ) : error ? (
          <Text style={styles.err}>{error}</Text>
        ) : (
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            {rows.map((c, idx) => (
              <View key={c.id} style={[styles.row, !c.is_active && { opacity: 0.55 }]} testID={`cat-row-${c.id}`}>
                <View style={styles.emojiBox}>
                  <Text style={{ fontSize: 20 }}>{c.icon_emoji || '🏷️'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{c.name}</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    /{c.slug} · order {c.sort_order}{!c.is_active ? ' · hidden' : ''}
                  </Text>
                </View>
                <View style={styles.actionCol}>
                  <Pressable testID={`cat-up-${c.id}`} onPress={() => move(c, -1)} disabled={idx === 0} style={[styles.iconBtn, idx === 0 && { opacity: 0.35 }]}>
                    <Ionicons name="arrow-up" size={12} color={colors.ink} />
                  </Pressable>
                  <Pressable testID={`cat-down-${c.id}`} onPress={() => move(c, 1)} disabled={idx === rows.length - 1} style={[styles.iconBtn, idx === rows.length - 1 && { opacity: 0.35 }]}>
                    <Ionicons name="arrow-down" size={12} color={colors.ink} />
                  </Pressable>
                </View>
                <View style={styles.rowActions}>
                  <Pressable testID={`cat-toggle-${c.id}`} onPress={() => toggleActive(c)} style={styles.smallBtn}>
                    <Ionicons name={c.is_active ? 'eye-off-outline' : 'eye-outline'} size={13} color={colors.ink} />
                  </Pressable>
                  <Pressable testID={`cat-edit-${c.id}`} onPress={() => router.push(`/store/admin/edit-category?id=${c.id}` as any)} style={styles.smallBtn}>
                    <Ionicons name="create-outline" size={13} color={colors.ink} />
                  </Pressable>
                  <Pressable testID={`cat-delete-${c.id}`} onPress={() => del(c)} style={[styles.smallBtn, styles.deleteBtn]}>
                    <Ionicons name="trash-outline" size={13} color="#B04747" />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 13, color: colors.ink },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747' },
  h1: { fontFamily: font.extrabold, fontSize: 22, letterSpacing: 1, color: colors.ink },
  sub: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 4 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 8, padding: spacing.sm,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.butter.border, ...shadow.soft,
  },
  emojiBox: {
    width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
    backgroundColor: tones.butter.wash, borderWidth: 1, borderColor: tones.butter.border,
  },
  rowTitle: { fontFamily: font.extrabold, fontSize: 14, color: colors.ink },
  rowSub: { fontFamily: font.sansRegular, fontSize: 11, color: colors.mist, marginTop: 2 },
  actionCol: { gap: 3 },
  iconBtn: {
    width: 22, height: 20, borderRadius: 6, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: tones.butter.border, backgroundColor: '#FFFFFF',
  },
  rowActions: { flexDirection: 'row', gap: 4 },
  smallBtn: {
    width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: tones.butter.border, backgroundColor: '#FFFFFF',
  },
  deleteBtn: { backgroundColor: '#FDECEC', borderColor: '#F0BFBF' },
});
