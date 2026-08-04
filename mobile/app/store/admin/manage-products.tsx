import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, API_BASE, StoreProduct } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

function fullImageUrl(u?: string | null) {
  if (!u) return undefined;
  return u.startsWith('http') ? u : `${API_BASE}${u}`;
}

export default function ManageProductsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, hydrated } = useAuth();
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // list ALL (including inactive) via active_only=false
      const r = await api.storeAdminList(false);
      setProducts(r.products);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load products.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    load();
  }, [load, hydrated]);

  useFocusEffect(
    useCallback(() => {
      if (hydrated) load();
    }, [load, hydrated]),
  );

  const onToggleActive = useCallback(
    async (p: StoreProduct) => {
      try {
        await api.storeAdminUpdate(p.id, { is_active: !p.is_active });
        load();
      } catch (e: any) {
        Alert.alert('Update failed', e?.message ?? 'Try again');
      }
    },
    [load],
  );

  const onDelete = useCallback(
    (p: StoreProduct) => {
      Alert.alert(
        'Deactivate product?',
        `${p.title} will be hidden from the store. You can reactivate it later.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Deactivate',
            style: 'destructive',
            onPress: async () => {
              try {
                await api.storeAdminDelete(p.id);
                load();
              } catch (e: any) {
                Alert.alert('Delete failed', e?.message ?? 'Try again');
              }
            },
          },
        ],
      );
    },
    [load],
  );

  if (!hydrated) return null;

  const isOwnerAdmin = (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';
  if (!isOwnerAdmin) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.cream.wash }]}>
        <Stack.Screen options={{ title: 'Store Admin' }} />
        <View style={{ padding: spacing.lg }}>
          <Text style={styles.err}>Admin access only.</Text>
          <PastelButton
            tone="peach"
            label="Back"
            onPress={() => router.back()}
            testID="admin-back-blocked"
            style={{ marginTop: spacing.md }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.butter.wash }]} testID="admin-manage-products">
      <Stack.Screen options={{ title: 'Store Admin' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="admin-back">
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.h1}>STORE ADMIN</Text>
            <Text style={styles.sub}>{products.length} product{products.length === 1 ? '' : 's'}</Text>
          </View>
          <Pressable
            testID="admin-add-product"
            onPress={() => router.push('/store/admin/edit-product?mode=new' as any)}
            style={styles.addBtn}
          >
            <Ionicons name="add" size={16} color={colors.ink} />
            <Text style={styles.addText}>Add product</Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={styles.err}>{error}</Text>
        ) : (
          <View style={{ gap: spacing.md, marginTop: spacing.md }}>
            {products.map((p) => (
              <View key={p.id} style={styles.row} testID={`admin-product-${p.id}`}>
                <View style={styles.thumb}>
                  {p.thumbnail_image_url ? (
                    <Image source={{ uri: fullImageUrl(p.thumbnail_image_url) }} style={styles.thumbImg} />
                  ) : (
                    <Text style={styles.thumbEmoji}>{p.emoji || '📦'}</Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{p.title}</Text>
                  <Text style={styles.rowMeta}>{p.price_display} · {p.is_active ? '🟢 Active' : '⚫ Hidden'}</Text>
                </View>
                <View style={styles.actionsCol}>
                  <Pressable
                    testID={`admin-edit-${p.id}`}
                    onPress={() =>
                      router.push(`/store/admin/edit-product?id=${encodeURIComponent(p.id)}` as any)
                    }
                    style={styles.iconBtn}
                  >
                    <Ionicons name="pencil" size={14} color={colors.ink} />
                  </Pressable>
                  <Pressable
                    testID={`admin-toggle-${p.id}`}
                    onPress={() => onToggleActive(p)}
                    style={styles.iconBtn}
                  >
                    <Ionicons name={p.is_active ? 'eye-off-outline' : 'eye-outline'} size={14} color={colors.ink} />
                  </Pressable>
                  {p.is_active ? (
                    <Pressable
                      testID={`admin-delete-${p.id}`}
                      onPress={() => onDelete(p)}
                      style={[styles.iconBtn, styles.dangerBtn]}
                    >
                      <Ionicons name="trash-outline" size={14} color="#B04747" />
                    </Pressable>
                  ) : null}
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
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: 20 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  h1: { fontFamily: font.extrabold, fontSize: 24, letterSpacing: 1, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 12, color: colors.mist, marginTop: 2 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tones.butter.deep,
    backgroundColor: '#FFFFFF',
  },
  addText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.butter.border,
    ...shadow.soft,
  },
  thumb: { width: 44, height: 44, borderRadius: 10, backgroundColor: tones.butter.wash, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbEmoji: { fontSize: 22 },
  thumbImg: { width: '100%', height: '100%' },
  rowTitle: { fontFamily: font.extrabold, fontSize: 13, color: colors.ink },
  rowMeta: { fontFamily: font.semibold, fontSize: 11, color: colors.mist, marginTop: 2 },
  actionsCol: { flexDirection: 'row', gap: 6 },
  iconBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tones.butter.wash,
    borderWidth: 1,
    borderColor: tones.butter.border,
  },
  dangerBtn: { backgroundColor: '#FDECEC', borderColor: '#F0BFBF' },
});
