import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { api, InterestArea } from '@/src/api';
import { useAuth } from '@/src/auth';

type Option = {
  key: InterestArea;
  emoji: string;
  title: string;
  sub: string;
  tone: 'mint' | 'lavender' | 'dustyLilac';
};

const OPTIONS: Option[] = [
  {
    key: 'parenting',
    emoji: '🌸',
    title: 'Parenting',
    sub: 'Child development, behaviour, and family life.',
    tone: 'mint',
  },
  {
    key: 'relationships',
    emoji: '💞',
    title: 'Relationships',
    sub: 'Partnerships, communication, and connection.',
    tone: 'lavender',
  },
  {
    key: 'personal_wellness',
    emoji: '🪷',
    title: 'Personal wellness',
    sub: 'Anxiety, self-worth, and emotional balance.',
    tone: 'dustyLilac',
  },
];

export default function InterestPickerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, refresh } = useAuth();

  const [pick, setPick] = useState<InterestArea | null>(user?.interest_area ?? null);
  const [busy, setBusy] = useState(false);

  const goHome = useCallback(() => {
    router.replace('/(tabs)');
  }, [router]);

  const savePick = useCallback(async () => {
    if (!pick) return;
    setBusy(true);
    try {
      await api.patchMe({ interest_area: pick });
      await refresh();
    } catch {
      // best-effort — user can still continue
    } finally {
      setBusy(false);
      goHome();
    }
  }, [pick, refresh, goHome]);

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.blush.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>ONE SOFT QUESTION</Text>
        <Text style={styles.title} testID="interest-title">
          WHAT BRINGS YOU TO LUSHE MINDS TODAY?
        </Text>
        <Text style={styles.sub}>
          Pick the area closest to your heart right now. It helps us surface the right resources —
          you can change this anytime in your profile.
        </Text>

        <View style={styles.list}>
          {OPTIONS.map((opt) => {
            const t = tones[opt.tone];
            const active = pick === opt.key;
            return (
              <Pressable
                key={opt.key}
                testID={`interest-option-${opt.key}`}
                onPress={() => setPick(opt.key)}
                style={({ pressed }) => [
                  styles.card,
                  {
                    backgroundColor: active ? t.base : '#FFFFFF',
                    borderColor: active ? t.deep : t.border,
                    transform: [{ scale: pressed ? 0.985 : 1 }],
                  },
                ]}
              >
                <View style={[styles.emojiBubble, { backgroundColor: t.wash, borderColor: t.deep }]}>
                  <Text style={styles.emoji}>{opt.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{opt.title}</Text>
                  <Text style={styles.cardSub}>{opt.sub}</Text>
                </View>
                <View
                  style={[
                    styles.radio,
                    active ? { backgroundColor: t.deep, borderColor: t.deep } : { borderColor: t.border },
                  ]}
                >
                  {active ? <Text style={styles.radioTick}>✓</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          testID="interest-continue"
          onPress={savePick}
          disabled={!pick || busy}
          style={[
            styles.primaryBtn,
            {
              backgroundColor: pick ? tones.blush.deep : '#F1E6E8',
              borderColor: tones.blush.deep,
              opacity: !pick || busy ? 0.6 : 1,
            },
          ]}
        >
          {busy ? (
            <ActivityIndicator color={colors.ink} />
          ) : (
            <Text style={styles.primaryText}>Continue</Text>
          )}
        </Pressable>

        <Pressable testID="interest-skip" onPress={goHome} style={styles.skipBtn}>
          <Text style={styles.skipText}>Skip for now</Text>
        </Pressable>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.lg, flexGrow: 1 },
  eyebrow: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.mist,
    marginBottom: 6,
  },
  title: {
    fontFamily: font.extrabold,
    fontSize: 24,
    lineHeight: 30,
    color: colors.ink,
  },
  sub: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    opacity: 0.75,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  list: { gap: spacing.md },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.md,
    ...shadow.soft,
  },
  emojiBubble: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 24, lineHeight: 28 },
  cardTitle: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink },
  cardSub: {
    fontFamily: font.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
    opacity: 0.7,
    marginTop: 2,
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioTick: { color: colors.ink, fontFamily: font.extrabold, fontSize: 12 },
  primaryBtn: {
    marginTop: spacing.xl,
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  primaryText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },
  skipBtn: {
    marginTop: spacing.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  skipText: {
    fontFamily: font.semibold,
    fontSize: 13,
    color: colors.mist,
    textDecorationLine: 'underline',
  },
});
