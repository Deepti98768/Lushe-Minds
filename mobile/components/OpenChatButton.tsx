/**
 * Open Chat pastel button — used on booking cards (My Bookings, Home upcoming,
 * Therapist dashboard) for chat-mode bookings. Shows a live countdown subtitle
 * while the chat window has not yet opened.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, font } from '@/src/theme';
import { computeWindow, formatCountdownCompact } from '@/src/chatUtils';

type Props = {
  bookingId: string;
  scheduledAtIso: string;
  durationMin: number;
  testID?: string;
};

export default function OpenChatButton({
  bookingId,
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

  const subtitle =
    snap.status === 'not_yet'
      ? `Opens in ${formatCountdownCompact(snap.secondsUntilOpen)}`
      : `Live · Ends in ${formatCountdownCompact(snap.secondsUntilClose ?? 0)}`;

  return (
    <Pressable
      testID={testID ?? `open-chat-${bookingId}`}
      onPress={() => router.push(`/chat/${encodeURIComponent(bookingId)}` as any)}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: snap.status === 'open' ? tones.sky.deep : tones.sky.base,
          borderColor: tones.sky.deep,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
    >
      <View style={styles.row}>
        <Ionicons name="chatbubble-ellipses" size={14} color={colors.ink} />
        <Text style={styles.label}>Open Chat</Text>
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
  label: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  sub: {
    fontFamily: font.semibold,
    fontSize: 10,
    color: colors.ink,
    opacity: 0.75,
    marginTop: 1,
  },
});
