import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PastelButton from '@/components/PastelButton';
import { api, Therapist } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

export default function ManageAvailabilityScreen() {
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

  useEffect(() => { if (hydrated) load(); }, [load, hydrated]);
  useFocusEffect(useCallback(() => { if (hydrated) load(); }, [load, hydrated]));

  if (!hydrated) return null;
  const isOwnerAdmin = (user?.email || '').toLowerCase() === 'deepthi@lushemindsapp.com';
  if (!isOwnerAdmin) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.cream.wash }]}>
        <Stack.Screen options={{ title: 'Availability Admin' }} />
        <View style={{ padding: spacing.lg }}>
          <Text style={styles.err}>Owner admin only.</Text>
          <PastelButton tone="peach" label="Back" onPress={() => router.back()} testID="avail-admin-blocked-back" style={{ marginTop: spacing.md }} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.lavender.wash }]} testID="admin-manage-availability">
      <Stack.Screen options={{ title: 'Availability Admin' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="avail-admin-back">
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>AVAILABILITY ADMIN</Text>
        <Text style={styles.sub}>Configure weekly schedule, buffer, blackout dates per specialist.</Text>

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={styles.err}>{error}</Text>
        ) : (
          <View style={{ gap: spacing.md, marginTop: spacing.md }}>
            {rows.map((t) => (
              <View key={t.id} style={styles.row} testID={`avail-row-${t.id}`}>
                <View style={styles.avatarWrap}>
                  <Text style={styles.avatarEmoji}>{t.emoji_avatar || '🌸'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle} numberOfLines={1}>{t.name}</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>{t.title}</Text>
                </View>
                <Pressable
                  testID={`avail-configure-${t.id}`}
                  onPress={() => router.push(`/consult/admin/edit-availability?id=${encodeURIComponent(t.id)}` as any)}
                  style={styles.cta}
                >
                  <Ionicons name="calendar-outline" size={14} color={colors.ink} />
                  <Text style={styles.ctaText}>Configure</Text>
                </Pressable>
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
  h1: { fontFamily: font.extrabold, fontSize: 22, letterSpacing: 1, color: colors.ink },
  sub: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, marginTop: 4 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: spacing.sm,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1, borderColor: tones.lavender.border,
    ...shadow.soft,
  },
  avatarWrap: {
    width: 46, height: 46, borderRadius: 999,
    backgroundColor: tones.lavender.wash, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: tones.lavender.border,
  },
  avatarEmoji: { fontSize: 22 },
  rowTitle: { fontFamily: font.extrabold, fontSize: 13, color: colors.ink },
  rowSub: { fontFamily: font.regular, fontSize: 11, color: colors.ink, opacity: 0.6, marginTop: 2 },
  cta: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999,
    borderWidth: 1, borderColor: tones.lavender.deep, backgroundColor: tones.lavender.base,
  },
  ctaText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
});
