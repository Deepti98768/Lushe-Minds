/**
 * Open Session (voice/video call) pastel pill button.
 * - Voice → butter tone, `🎧 Join Voice Call`
 * - Video → rose tone,   `📹 Join Video Call`
 * Shows a live-countdown subtitle when the window hasn't opened yet.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, font } from '@/src/theme';
import { computeWindow, formatCountdownCompact } from '@/src/chatUtils';
import { BookingMode } from '@/src/api';

type Props = {
  bookingId: string;
  mode: Extract<BookingMode, 'voice' | 'video'>;
  scheduledAtIso: string;
  durationMin: number;
  testID?: string;
};

export default function OpenSessionButton({
  bookingId,
  mode,
  scheduledAtIso,
  durationMin,
  testID,
}: Props) {
  const router = useRouter();
  const [snap, setSnap] = useState(() => computeWindow(scheduledAtIso, durationMin));

  useEffect(() => {
    setSnap(computeWindow(scheduledAtIso, durationMin));
    const id = setInterval(() => {
      setSnap(computeWindow(scheduledAtIso, durationMin));
    }, 30_000);
    return () => clearInterval(id);
  }, [scheduledAtIso, durationMin]);

  if (snap.status === 'closed') return null;

  const tone = mode === 'voice' ? tones.butter : tones.rose;
  const emoji = mode === 'voice' ? '🎧' : '📹';
  const label = mode === 'voice' ? 'Join Voice Call' : 'Join Video Call';
  const subtitle =
    snap.status === 'not_yet'
      ? `Opens in ${formatCountdownCompact(snap.secondsUntilOpen)}`
      : `Live · Ends in ${formatCountdownCompact(snap.secondsUntilClose ?? 0)}`;

  return (
    <Pressable
      testID={testID ?? `open-session-${bookingId}`}
      onPress={() => router.push(`/call/${encodeURIComponent(bookingId)}` as any)}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: snap.status === 'open' ? tone.deep : tone.base,
          borderColor: tone.deep,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
    >
      <View style={styles.row}>
        <Text style={styles.emoji}>{emoji}</Text>
        <Text style={styles.label}>{label}</Text>
        <Ionicons name="chevron-forward" size={12} color={colors.ink} />
      </View>
      <Text style={styles.sub}>{subtitle}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  emoji: { fontSize: 14 },
  label: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  sub: {
    fontFamily: font.semibold,
    fontSize: 10,
    color: colors.ink,
    opacity: 0.75,
    marginTop: 1,
  },
});
