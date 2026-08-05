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

function scoreColor(score: number | null): string {
  if (score == null) return '#EDEBF2';
  if (score >= 5) return tones.sage.deep;
  if (score === 4) return tones.mint.deep;
  if (score === 3) return tones.butter.deep;
  if (score === 2) return tones.apricot.deep;
  return tones.blush.deep;
}

function dayLetter(iso: string): string {
  try {
    const d = new Date(`${iso}T00:00:00`);
    return d.toLocaleDateString(undefined, { weekday: 'short' }).charAt(0);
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
        // silent
      } finally {
        if (mounted) setLoaded(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [deviceId, refreshNonce]);

  const showEmpty = loaded && entries === 0;

  const bars = useMemo(() => {
    if (!days.length) return [];
    return days.map((d) => ({
      ...d,
      // 1..5 → 30..100% of track height
      heightPct: d.score ? 30 + ((d.score - 1) / 4) * 70 : 12,
    }));
  }, [days]);

  return (
    <View style={styles.card} testID="weekly-mood-chart">
      <View style={styles.headerRow}>
        <Text style={styles.eyebrow}>YOUR WEEK · LAST 7 DAYS</Text>
        {!showEmpty ? (
          <Text style={styles.entriesText}>
            {entries} check-in{entries === 1 ? '' : 's'}
          </Text>
        ) : null}
      </View>

      {bars.length === 0 ? (
        <View style={styles.strip}>
          {Array.from({ length: 7 }).map((_, i) => (
            <View key={i} style={styles.slot}>
              <View style={styles.trackDim}>
                <View style={[styles.bar, { height: '12%', backgroundColor: '#EDEBF2' }]} />
              </View>
              <Text style={styles.dayLetter}>—</Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.strip}>
          {bars.map((b) => (
            <View key={b.date} style={styles.slot} testID={`weekly-bar-${b.date}`}>
              <View style={styles.track}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: `${b.heightPct}%`,
                      backgroundColor: scoreColor(b.score),
                    },
                  ]}
                />
              </View>
              <Text style={styles.dayLetter}>{dayLetter(b.date)}</Text>
              {b.mood ? <Text style={styles.moodDot}>{MOOD_EMOJI[b.mood]}</Text> : null}
            </View>
          ))}
        </View>
      )}

      {showEmpty ? (
        <Text style={styles.emptyMsg} testID="weekly-mood-empty">
          Log your mood for 7 days to see your emotional trend.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.lavender.border,
    backgroundColor: tones.lavender.wash,
    ...shadow.soft,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  eyebrow: {
    fontFamily: font.bold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: tones.lavender.deep,
  },
  entriesText: { fontFamily: font.semibold, fontSize: 10, color: colors.mist },
  strip: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 60 },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  track: {
    width: '80%',
    height: 40,
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: tones.lavender.border,
  },
  trackDim: {
    width: '80%',
    height: 40,
    backgroundColor: '#FAF9FE',
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  bar: {
    width: '100%',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  dayLetter: {
    marginTop: 4,
    fontFamily: font.bold,
    fontSize: 10,
    color: colors.ink,
    opacity: 0.7,
  },
  moodDot: { fontSize: 10, marginTop: 1 },
  emptyMsg: {
    marginTop: 8,
    fontFamily: font.regular,
    fontStyle: 'italic',
    fontSize: 11,
    color: colors.mist,
    textAlign: 'center',
  },
});
