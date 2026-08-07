import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { api, SosScript } from '@/src/api';

export default function SosScriptsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [scripts, setScripts] = useState<SosScript[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.sosScripts();
      setScripts(res.scripts);
    } catch (e: any) {
      setError(String(e?.message ?? 'Could not load scripts.'));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <LinearGradient
      colors={['#FFC8A2', tones.blush.wash, tones.cream.base]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={{ flex: 1 }}
    >
      <ScrollView
        testID="sos-scripts-screen"
        contentContainerStyle={{ padding: spacing.lg, paddingTop: insets.top + spacing.md, paddingBottom: 60 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <Pressable
            testID="sos-back"
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>🚨 IN-THE-MOMENT SCRIPTS</Text>
            <Text style={styles.title}>Meltdown SOS</Text>
          </View>
        </View>

        <Text style={styles.intro}>
          Deep breath. You&apos;ve got this. Try any of these gentle, psychology-backed
          scripts to calm the storm — for your child, and for you.
        </Text>

        {error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : null}

        {!scripts ? (
          <View style={{ paddingVertical: spacing.xl }}>
            <ActivityIndicator color={colors.ink} />
          </View>
        ) : scripts.length === 0 ? (
          <Text style={styles.emptyText}>No scripts published yet.</Text>
        ) : (
          scripts.map((s, i) => (
            <View key={s.id} testID={`sos-card-${s.id}`} style={styles.card}>
              <View style={styles.cardHead}>
                <View style={styles.numChip}>
                  <Text style={styles.numText}>{i + 1}</Text>
                </View>
                <Text style={styles.cardTitle}>{s.title}</Text>
              </View>
              <Text style={styles.cardBody}>{s.script_text}</Text>
            </View>
          ))
        )}

        <View style={styles.footNote}>
          <Ionicons name="heart" size={14} color={tones.blush.deep} />
          <Text style={styles.footNoteText}>
            Repair matters more than the meltdown. You&apos;re doing better than you think.
          </Text>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.md },
  backBtn: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  eyebrow: { fontFamily: font.bold, fontSize: 11, letterSpacing: 1.4, color: colors.ink, opacity: 0.75 },
  title: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink, marginTop: 4 },
  intro: {
    fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.ink, opacity: 0.85,
    marginBottom: spacing.lg,
  },
  errorText: { fontFamily: font.semibold, fontSize: 13, color: '#B04747', textAlign: 'center', marginVertical: spacing.md },
  emptyText: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, textAlign: 'center', marginTop: spacing.xl },
  card: {
    backgroundColor: '#FFFFFF', borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.blush.border, padding: spacing.lg, marginBottom: spacing.md,
    ...shadow.soft,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  numChip: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: tones.peach.deep, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: tones.peach.deep,
  },
  numText: { fontFamily: font.extrabold, fontSize: 13, color: colors.ink },
  cardTitle: { flex: 1, fontFamily: font.extrabold, fontSize: 17, color: colors.ink },
  cardBody: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, color: colors.ink },
  footNote: {
    marginTop: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 6, justifyContent: 'center',
  },
  footNoteText: { fontFamily: font.semibold, fontSize: 12, color: colors.mist, fontStyle: 'italic' },
});
