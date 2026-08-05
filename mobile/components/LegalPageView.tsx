import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { api, LegalDoc } from '@/src/api';
import { tones, colors, spacing, font, radius, shadow, Tone } from '@/src/theme';

type Props = {
  legalKey: 'privacy' | 'terms' | 'refund';
  tone: Tone;
  testID?: string;
};

export default function LegalPageView({ legalKey, tone, testID }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [doc, setDoc] = useState<LegalDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.legalGet(legalKey);
      setDoc(r);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? 'Could not load this page.');
    } finally {
      setLoading(false);
    }
  }, [legalKey]);

  useEffect(() => { load(); }, [load]);

  const t = tones[tone];

  return (
    <View style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: t.wash }]} testID={testID}>
      <Stack.Screen options={{ title: doc?.title || 'Legal' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8} testID="legal-back">
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        {loading ? (
          <ActivityIndicator color={colors.mist} style={{ marginTop: 40 }} />
        ) : error ? (
          <Text style={styles.err}>{error}</Text>
        ) : doc ? (
          <View style={[styles.card, { borderColor: t.border }]}>
            <Text style={styles.title}>{doc.title}</Text>
            <Text style={styles.body}>{doc.content}</Text>
            <Text style={styles.updated}>
              Last updated: {(doc.updated_at || '').slice(0, 10)}
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  err: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', marginTop: 20 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    ...shadow.soft,
  },
  title: {
    fontFamily: font.extrabold,
    fontSize: 22,
    color: colors.ink,
    marginBottom: spacing.md,
  },
  body: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 22,
    color: colors.ink,
  },
  updated: {
    fontFamily: font.sansRegular,
    fontSize: 11,
    color: colors.mist,
    marginTop: spacing.lg,
    fontStyle: 'italic',
  },
});
