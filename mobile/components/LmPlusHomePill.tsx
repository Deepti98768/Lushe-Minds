import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';

import { api, Subscription } from '@/src/api';
import { useAuth } from '@/src/auth';
import { tones, colors, font, radius } from '@/src/theme';

/**
 * Small pastel pill that sits next to the sign-in / avatar on Home.
 * When user has active LM PLUS, shows a golden "LM PLUS ✨" badge instead.
 */
export default function LmPlusHomePill() {
  const router = useRouter();
  const { signedIn, hydrated } = useAuth();
  const [sub, setSub] = useState<Subscription | null>(null);

  const load = React.useCallback(async () => {
    if (!hydrated || !signedIn) {
      setSub(null);
      return;
    }
    try {
      const r = await api.subscriptionMe();
      setSub(r.subscription);
    } catch {
      setSub(null);
    }
  }, [hydrated, signedIn]);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    React.useCallback(() => {
      load();
    }, [load]),
  );

  const isActive = !!sub?.is_active;

  return (
    <Pressable
      testID={isActive ? 'home-lm-plus-active-pill' : 'home-lm-plus-subscribe-pill'}
      onPress={() => router.push('/subscription/plan' as any)}
      style={({ pressed }) => [
        styles.pill,
        isActive ? styles.pillActive : styles.pillSubscribe,
        { opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Text style={styles.sparkle}>{isActive ? '✨' : '👑'}</Text>
      <Text style={styles.text}>
        {isActive ? 'LM PLUS ✨' : 'Subscribe to LM Plus'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  pillSubscribe: {
    backgroundColor: tones.dustyLilac.wash,
    borderColor: tones.dustyLilac.deep,
  },
  pillActive: {
    backgroundColor: '#FFF3B0', // warm gold-ish
    borderColor: '#C9A227',
  },
  sparkle: { fontSize: 13 },
  text: { fontFamily: font.bold, fontSize: 11, color: colors.ink, letterSpacing: 0.3 },
});
