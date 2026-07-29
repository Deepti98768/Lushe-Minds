import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

const DURATIONS: { key: '1' | '3' | '5'; minutes: number }[] = [
  { key: '1', minutes: 1 },
  { key: '3', minutes: 3 },
  { key: '5', minutes: 5 },
];

type Phase = 'inhale' | 'hold1' | 'exhale' | 'hold2';
const PHASE_LABEL: Record<Phase, string> = {
  inhale: 'Inhale',
  hold1: 'Hold',
  exhale: 'Exhale',
  hold2: 'Hold',
};
const PHASE_SEQ: Phase[] = ['inhale', 'hold1', 'exhale', 'hold2'];
const PHASE_SECS = 4;

export default function BreathingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { duration } = useLocalSearchParams<{ duration?: string }>();

  const initialKey: '1' | '3' | '5' =
    duration === '1' || duration === '5' ? (duration as any) : '3';

  const [minutes, setMinutes] = useState<number>(
    DURATIONS.find((d) => d.key === initialKey)!.minutes,
  );
  const [running, setRunning] = useState(false);
  const [phase, setPhase] = useState<Phase>('inhale');
  const [remainingSecs, setRemainingSecs] = useState<number>(minutes * 60);
  const [completed, setCompleted] = useState(false);

  const scale = useRef(new Animated.Value(0.65)).current;
  const tickRef = useRef<any>(null);
  const phaseRef = useRef<any>(null);

  const totalSecs = minutes * 60;
  const t = tones.sky;

  // Reset when minutes change (but only when not running)
  useEffect(() => {
    if (!running) {
      setRemainingSecs(minutes * 60);
      setCompleted(false);
    }
  }, [minutes, running]);

  const runPhase = useCallback(
    (idx: number) => {
      const p = PHASE_SEQ[idx];
      setPhase(p);
      const toValue = p === 'inhale' ? 1 : p === 'exhale' ? 0.65 : undefined;
      if (toValue !== undefined) {
        Animated.timing(scale, {
          toValue,
          duration: PHASE_SECS * 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }).start();
      }
    },
    [scale],
  );

  const start = useCallback(async () => {
    if (running) return;
    if (Platform.OS !== 'web') {
      try {
        await activateKeepAwakeAsync('lm-breathing');
      } catch {
        // ignore
      }
    }
    setRunning(true);
    setCompleted(false);

    let phaseIdx = 0;
    runPhase(phaseIdx);

    phaseRef.current = setInterval(() => {
      phaseIdx = (phaseIdx + 1) % PHASE_SEQ.length;
      runPhase(phaseIdx);
    }, PHASE_SECS * 1000);

    tickRef.current = setInterval(() => {
      setRemainingSecs((s) => {
        if (s <= 1) return 0;
        return s - 1;
      });
    }, 1000);
  }, [running, runPhase]);

  const stopTimers = useCallback(() => {
    if (tickRef.current) clearInterval(tickRef.current);
    if (phaseRef.current) clearInterval(phaseRef.current);
    tickRef.current = null;
    phaseRef.current = null;
    if (Platform.OS !== 'web') {
      try {
        deactivateKeepAwake('lm-breathing');
      } catch {
        // ignore
      }
    }
  }, []);

  const pause = useCallback(() => {
    stopTimers();
    setRunning(false);
    // freeze the circle at current size
    scale.stopAnimation();
  }, [scale, stopTimers]);

  const reset = useCallback(() => {
    stopTimers();
    setRunning(false);
    setCompleted(false);
    setRemainingSecs(minutes * 60);
    setPhase('inhale');
    Animated.timing(scale, { toValue: 0.65, duration: 400, useNativeDriver: true }).start();
  }, [minutes, scale, stopTimers]);

  // Handle completion
  useEffect(() => {
    if (running && remainingSecs === 0) {
      stopTimers();
      setRunning(false);
      setCompleted(true);
      Animated.timing(scale, { toValue: 0.85, duration: 800, useNativeDriver: true }).start();
    }
  }, [remainingSecs, running, scale, stopTimers]);

  // Cleanup on unmount
  useEffect(
    () => () => {
      stopTimers();
    },
    [stopTimers],
  );

  const mm = Math.floor(remainingSecs / 60);
  const ss = remainingSecs % 60;
  const clock = `${mm}:${ss.toString().padStart(2, '0')}`;

  const progress = useMemo(() => {
    return 1 - remainingSecs / totalSecs;
  }, [remainingSecs, totalSecs]);

  return (
    <LinearGradient
      colors={[tones.sky.wash, tones.sage.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <View style={[styles.container, { paddingTop: insets.top + spacing.sm }]}>
        <View style={styles.headerRow}>
          <Pressable
            testID="breathing-back"
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: t.base, borderColor: t.deep }]}
          >
            <Ionicons name="arrow-back" size={20} color={colors.ink} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>GUIDED BREATHING</Text>
            <Text style={styles.title}>Box Breathing 4-4-4-4</Text>
          </View>
        </View>

        {/* Duration chips */}
        <View style={styles.chipsRow} testID="breathing-duration-chips">
          {DURATIONS.map((d) => {
            const active = d.minutes === minutes;
            return (
              <Pressable
                key={d.key}
                testID={`breathing-duration-${d.key}`}
                onPress={() => !running && setMinutes(d.minutes)}
                disabled={running}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? tones.sky.deep : '#FFFFFF',
                    borderColor: active ? tones.sky.deep : tones.sky.border,
                    opacity: running ? 0.5 : 1,
                  },
                ]}
              >
                <Text style={styles.chipText}>{d.minutes} min</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Breathing circle */}
        <View style={styles.circleWrap}>
          <Animated.View
            testID="breathing-circle"
            style={[
              styles.circle,
              {
                transform: [{ scale }],
                backgroundColor: tones.sky.base,
                borderColor: tones.sky.deep,
              },
            ]}
          >
            <Text style={styles.phaseText}>
              {completed ? 'Done' : PHASE_LABEL[phase]}
            </Text>
            <Text style={styles.clockText}>{clock}</Text>
          </Animated.View>
        </View>

        {/* Progress bar */}
        <View style={[styles.progressTrack, { backgroundColor: tones.sky.wash }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.min(100, Math.max(0, progress * 100))}%`, backgroundColor: tones.sky.deep },
            ]}
          />
        </View>

        {/* Controls */}
        <View style={styles.controls}>
          {!running && !completed ? (
            <Pressable
              testID="breathing-start"
              onPress={start}
              style={[styles.primaryBtn, { backgroundColor: tones.sky.deep, borderColor: tones.sky.deep }]}
            >
              <Ionicons name="play" size={16} color={colors.ink} />
              <Text style={styles.primaryText}>{remainingSecs < minutes * 60 ? 'Resume' : 'Start'}</Text>
            </Pressable>
          ) : null}
          {running ? (
            <Pressable
              testID="breathing-pause"
              onPress={pause}
              style={[styles.primaryBtn, { backgroundColor: tones.butter.deep, borderColor: tones.butter.deep }]}
            >
              <Ionicons name="pause" size={16} color={colors.ink} />
              <Text style={styles.primaryText}>Pause</Text>
            </Pressable>
          ) : null}
          <Pressable
            testID="breathing-reset"
            onPress={reset}
            style={[styles.secondaryBtn, { borderColor: tones.sky.deep }]}
          >
            <Ionicons name="refresh" size={16} color={colors.ink} />
            <Text style={styles.secondaryText}>Reset</Text>
          </Pressable>
        </View>

        {completed ? (
          <View style={[styles.completeCard, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}>
            <Text style={styles.completeText} testID="breathing-complete">
              Well done. You just gave yourself {minutes} minute{minutes === 1 ? '' : 's'} ☁️
            </Text>
            <Pressable
              testID="breathing-again"
              onPress={reset}
              style={[styles.againBtn, { backgroundColor: tones.sage.deep, borderColor: tones.sage.deep }]}
            >
              <Text style={styles.againText}>Do another round</Text>
            </Pressable>
          </View>
        ) : (
          <Text style={styles.hint}>
            {running ? 'Follow the circle. Breathe with it.' : 'Sit comfortably. Then press Start.'}
          </Text>
        )}
      </View>
    </LinearGradient>
  );
}

const CIRCLE_SIZE = 240;

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  eyebrow: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.mist,
  },
  title: { fontFamily: font.extrabold, fontSize: 22, color: colors.ink, marginTop: 2 },
  chipsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },

  circleWrap: {
    height: CIRCLE_SIZE + 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.md,
  },
  circle: {
    width: CIRCLE_SIZE,
    height: CIRCLE_SIZE,
    borderRadius: CIRCLE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    ...shadow.card,
  },
  phaseText: {
    fontFamily: font.extrabold,
    fontSize: 30,
    letterSpacing: 1.5,
    color: colors.ink,
  },
  clockText: {
    fontFamily: font.semibold,
    fontSize: 15,
    color: colors.ink,
    opacity: 0.7,
    marginTop: 8,
  },

  progressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  progressFill: { height: '100%', borderRadius: 999 },

  controls: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.lg,
    justifyContent: 'center',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  primaryText: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
    backgroundColor: '#FFFFFF',
  },
  secondaryText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },

  hint: {
    marginTop: spacing.lg,
    fontFamily: font.regular,
    fontSize: 13,
    color: colors.mist,
    textAlign: 'center',
  },
  completeCard: {
    marginTop: spacing.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
  },
  completeText: { fontFamily: font.bold, fontSize: 15, color: colors.ink, textAlign: 'center' },
  againBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  againText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
});

// keep ActivityIndicator import used (may be unused in some builds)
export const _keepActivityIndicator = ActivityIndicator;
