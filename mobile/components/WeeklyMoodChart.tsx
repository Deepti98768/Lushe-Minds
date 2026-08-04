import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { api, MoodKey } from '@/src/api';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

type Day = { date: string; mood: MoodKey | null; score: number | null };

type Props = {
  deviceId: string | null;
  refreshNonce?: number;
};

const MOOD_EMOJI: Record<MoodKey, string> = {
  happy: '😊',
  calm: '😌',
  okay: '🙂',
  overwhelmed: '😵\u200d💫',
  anxious: '😟',
  sad: '😢',
};

// Bar colours per score band (1..5) — pastel families.
function scoreTone(score: number | null): { bar: string; wash: string } {
  if (score == null) return { bar: '#C7C4D0', wash: '#EDEBF2' };
  if (score >= 5) return { bar: tones.sage.deep, wash: tones.sage.wash };
  if (score === 4) return { bar: tones.mint.deep, wash: tones.mint.wash };
  if (score === 3) return { bar: tones.butter.deep, wash: tones.butter.wash };
  if (score === 2) return { bar: tones.apricot.deep, wash: tones.apricot.wash };
  return { bar: tones.blush.deep, wash: tones.blush.wash };
}

function dayShort(iso: string): string {
  try {
    const d = new Date(`${iso}T00:00:00`);
    return d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3);
  } catch {
    return '';
  }
}

export default function WeeklyMoodChart({ deviceId, refreshNonce }: Props) {
  const [days, setDays] = useState<Day[]>([]);
  const [entries, setEntries] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!deviceId) {
        setLoaded(true);
        return;
      }
      try {
        const r = await api.moodWeekly(deviceId);
        if (!mounted) return;
        setDays(r.days ?? []);
        setEntries(r.entries_count ?? 0);
      } catch {
        // silent — chart just stays empty
      } finally {
        if (mounted) setLoaded(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [deviceId, refreshNonce]);

  const maxScore = 5;
  const showEmpty = loaded && entries === 0;

  const bars = useMemo(() => {
    if (!days.length) return [];
    return days.map((d) => {
      const heightPct = d.score ? (d.score / maxScore) * 100 : 6;
      return { ...d, heightPct };
    });
  }, [days]);

  return (
    <View style={styles.card} testID="weekly-mood-chart">
      <Text style={styles.eyebrow}>YOUR WEEK OF MOODS</Text>
      <Text style={styles.title}>Last 7 days</Text>

      <View style={styles.chartWrap}>
        {bars.length === 0 ? (
          <View style={styles.placeholderRow}>
            {Array.from({ length: 7 }).map((_, i) => (
              <View key={i} style={[styles.barSlot]}>
                <View style={[styles.bar, { height: '6%', backgroundColor: '#EDEBF2' }]} />
                <Text style={styles.dayLabel}>—</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.barRow}>
            {bars.map((b) => {
              const t = scoreTone(b.score);
              return (
                <View key={b.date} style={styles.barSlot} testID={`weekly-bar-${b.date}`}>
                  <Text style={styles.barEmoji}>{b.mood ? MOOD_EMOJI[b.mood] : ''}</Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[
                        styles.bar,
                        {
                          height: `${b.heightPct}%`,
                          backgroundColor: b.score ? t.bar : '#EDEBF2',
                          borderColor: b.score ? t.bar : 'transparent',
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.dayLabel}>{dayShort(b.date)}</Text>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {showEmpty ? (
        <Text style={styles.emptyMsg} testID="weekly-mood-empty">
          Log your mood for 7 days to see your emotional trend.
        </Text>
      ) : (
        <Text style={styles.footNote}>
          {entries} check-in{entries === 1 ? '' : 's'} this week · keep the streak alive 🌱
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.lavender.border,
    backgroundColor: tones.lavender.wash,
    ...shadow.soft,
  },
  eyebrow: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: tones.lavender.deep,
  },
  title: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink, marginTop: 2 },
  chartWrap: { marginTop: spacing.md, height: 160 },
  barRow: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  placeholderRow: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: 8, opacity: 0.5 },
  barSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  barEmoji: { fontSize: 14, marginBottom: 4, height: 18 },
  barTrack: {
    width: '80%',
    height: 110,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: tones.lavender.border,
  },
  bar: {
    width: '100%',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderWidth: 1,
  },
  dayLabel: { marginTop: 6, fontFamily: font.semibold, fontSize: 10, color: colors.ink, opacity: 0.7 },
  emptyMsg: {
    marginTop: spacing.md,
    fontFamily: font.regular,
    fontStyle: 'italic',
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
  },
  footNote: {
    marginTop: spacing.md,
    fontFamily: font.semibold,
    fontSize: 11,
    color: colors.ink,
    opacity: 0.7,
    textAlign: 'center',
  },
});
