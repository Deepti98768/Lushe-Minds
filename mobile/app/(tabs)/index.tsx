import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import PastelCard from '@/components/PastelCard';
import { tones, colors, spacing, type as typography, font, radius, shadow } from '@/src/theme';
import { api, MoodKey } from '@/src/api';

const MOOD_OPTIONS: { key: MoodKey; emoji: string; label: string }[] = [
  { key: 'happy', emoji: '😄', label: 'Happy' },
  { key: 'calm', emoji: '😌', label: 'Calm' },
  { key: 'okay', emoji: '😐', label: 'Okay' },
  { key: 'anxious', emoji: '😟', label: 'Anxious' },
  { key: 'sad', emoji: '😢', label: 'Sad' },
];

const DEVICE_ID_KEY = 'lm_device_id';

const todayLocal = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const generateDeviceId = () =>
  `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

type LocalEntry = { mood: MoodKey; note: string; savedAt: string };

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  // Mood tracker state
  const dateKey = useMemo(() => todayLocal(), []);
  const storageKey = `mood_${dateKey}`;
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Hydrate device id + today's entry
  useEffect(() => {
    (async () => {
      try {
        let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
        if (!id) {
          id = generateDeviceId();
          await AsyncStorage.setItem(DEVICE_ID_KEY, id);
        }
        setDeviceId(id);

        const raw = await AsyncStorage.getItem(storageKey);
        if (raw) {
          const entry: LocalEntry = JSON.parse(raw);
          setMood(entry.mood);
          setNote(entry.note ?? '');
          setSaved(true);
        }
      } catch {
        // ignore — user can still interact
      } finally {
        setHydrated(true);
      }
    })();
  }, [storageKey]);

  const onSave = useCallback(async () => {
    if (!mood || !deviceId) return;
    setSaving(true);
    setError(null);
    Keyboard.dismiss();
    try {
      await api.saveMoodLog({
        device_id: deviceId,
        mood,
        note: note.trim(),
        client_local_date: dateKey,
      });
      const entry: LocalEntry = { mood, note: note.trim(), savedAt: new Date().toISOString() };
      await AsyncStorage.setItem(storageKey, JSON.stringify(entry));
      setSaved(true);
    } catch (e: any) {
      setError(e?.message ?? 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  }, [mood, note, deviceId, dateKey, storageKey]);

  const buttonLabel = saved ? "Update today's check-in" : "Save today's check-in";

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.blush.wash, tones.lavender.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.gradient}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          testID="home-screen"
          contentContainerStyle={[styles.container, { paddingTop: insets.top + spacing.lg }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Brand wordmark — single line */}
          <View style={styles.brandRow} testID="home-brand">
            <View style={[styles.brandDot, { backgroundColor: tones.blush.deep }]} />
            <Text style={styles.wordmark} numberOfLines={1} adjustsFontSizeToFit>
              LUSHE MINDS
            </Text>
          </View>

          {/* Slogan */}
          <Text style={styles.slogan} testID="home-slogan">
            Nurturing Minds, Strengthening Human Connections
          </Text>

          {/* Mood Tracker */}
          <View style={styles.moodCard} testID="mood-tracker">
            <Text style={styles.moodHeading}>How are you feeling today?</Text>
            <Text style={styles.moodSub}>Take a moment to check in with yourself.</Text>

            <View style={styles.moodRow} testID="mood-options">
              {MOOD_OPTIONS.map((m) => {
                const active = mood === m.key;
                return (
                  <Pressable
                    key={m.key}
                    testID={`mood-option-${m.key}`}
                    onPress={() => setMood(m.key)}
                    style={({ pressed }) => [
                      styles.moodChip,
                      {
                        backgroundColor: active ? tones.apricot.deep : '#FFFFFF',
                        borderColor: active ? tones.apricot.deep : tones.apricot.border,
                        transform: [{ scale: pressed ? 0.96 : active ? 1.04 : 1 }],
                      },
                    ]}
                  >
                    <Text style={styles.moodEmoji}>{m.emoji}</Text>
                    <Text
                      style={[
                        styles.moodLabel,
                        { color: active ? colors.ink : colors.ink, opacity: active ? 1 : 0.75 },
                      ]}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
              <View>
                <TextInput
                  testID="mood-note-input"
                  value={note}
                  onChangeText={setNote}
                  placeholder="What's on your mind today? (optional)"
                  placeholderTextColor={colors.mist}
                  multiline
                  numberOfLines={3}
                  style={styles.noteInput}
                  editable={hydrated}
                />
              </View>
            </TouchableWithoutFeedback>

            <Pressable
              testID="mood-save-btn"
              onPress={onSave}
              disabled={!mood || saving}
              style={({ pressed }) => [
                styles.saveBtn,
                {
                  backgroundColor: mood ? tones.apricot.deep : tones.apricot.wash,
                  borderColor: mood ? tones.apricot.deep : tones.apricot.border,
                  opacity: !mood ? 0.6 : pressed ? 0.9 : 1,
                  transform: [{ scale: pressed ? 0.98 : 1 }],
                },
              ]}
            >
              {saving ? (
                <ActivityIndicator color={colors.ink} />
              ) : (
                <Text style={styles.saveBtnText}>{buttonLabel}</Text>
              )}
            </Pressable>

            {error ? (
              <Text style={styles.errorText} testID="mood-error">
                {error}
              </Text>
            ) : null}

            {saved && !error ? (
              <View style={styles.confirmRow} testID="mood-confirm">
                <View style={[styles.confirmPill, { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.ink} />
                  <Text style={styles.confirmText}>
                    You've checked in today. Come back tomorrow 🌸
                  </Text>
                </View>
              </View>
            ) : null}

            <Text style={styles.streakLine}>
              Small daily check-ins build big self-awareness.
            </Text>
          </View>

          {/* Two main entry cards */}
          <View style={styles.grid}>
            <PastelCard
              tone="mint"
              onPress={() => router.push('/(tabs)/services')}
              padding="lg"
              style={styles.entry}
              testID="home-card-services"
            >
              <View style={styles.entryHeader}>
                <View style={[styles.emojiBubble, { backgroundColor: tones.mint.deep }]}>
                  <Text style={styles.emojiBubbleText}>🌿</Text>
                </View>
                <Ionicons name="arrow-forward" size={18} color={colors.ink} />
              </View>
              <Text style={styles.entryTitle}>LM Services</Text>
              <Text style={styles.entrySub}>
                Supporting emotional wellness through child psychology, parenting guidance, and
                individual and relationship counselling.
              </Text>
            </PastelCard>

            <PastelCard
              tone="blush"
              onPress={() => router.push('/(tabs)/specialists')}
              padding="lg"
              style={styles.entry}
              testID="home-card-specialists"
            >
              <View style={styles.entryHeader}>
                <View style={[styles.emojiBubble, { backgroundColor: tones.blush.deep }]}>
                  <Text style={styles.emojiBubbleText}>💗</Text>
                </View>
                <Ionicons name="arrow-forward" size={18} color={colors.ink} />
              </View>
              <Text style={styles.entryTitle}>LM Specialists</Text>
              <Text style={styles.entrySub}>
                Meet our experienced specialists, dedicated to supporting your mental and emotional
                well-being.
              </Text>
            </PastelCard>
          </View>

          <View style={{ height: spacing.xxl }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradient: { flex: 1 },
  container: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },

  // Brand
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: 6,
  },
  brandDot: { width: 16, height: 16, borderRadius: 999 },
  wordmark: {
    fontFamily: font.extrabold,
    fontSize: 26,
    letterSpacing: 3,
    color: colors.ink,
    lineHeight: 30,
    flexShrink: 1,
  },
  slogan: {
    fontFamily: font.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.mist,
    marginLeft: spacing.md + 8, // aligns nicely under wordmark start
    marginBottom: spacing.lg,
  },

  // Mood card
  moodCard: {
    backgroundColor: tones.apricot.wash,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.apricot.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadow.soft,
  },
  moodHeading: {
    fontFamily: font.extrabold,
    fontSize: 20,
    lineHeight: 26,
    color: colors.ink,
  },
  moodSub: {
    fontFamily: font.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
    opacity: 0.7,
    marginTop: 4,
    marginBottom: spacing.md,
  },
  moodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  moodChip: {
    minWidth: 62,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
  },
  moodEmoji: { fontSize: 26, lineHeight: 32 },
  moodLabel: { fontFamily: font.semibold, fontSize: 12, marginTop: 4 },

  noteInput: {
    minHeight: 84,
    backgroundColor: tones.cream.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.apricot.border,
    padding: spacing.md,
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    textAlignVertical: 'top',
  },

  saveBtn: {
    marginTop: spacing.md,
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: font.bold,
    fontSize: 15,
    color: colors.ink,
  },

  errorText: {
    marginTop: spacing.sm,
    fontFamily: font.semibold,
    fontSize: 12,
    color: '#B04747',
    textAlign: 'center',
  },
  confirmRow: { alignItems: 'center', marginTop: spacing.md },
  confirmPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  confirmText: {
    fontFamily: font.semibold,
    fontSize: 12,
    color: colors.ink,
  },
  streakLine: {
    marginTop: spacing.md,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
  },

  // Entry cards
  grid: { gap: spacing.md, marginBottom: spacing.xl },
  entry: { minHeight: 168 },
  entryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  emojiBubble: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiBubbleText: { fontSize: 22 },
  entryTitle: {
    fontFamily: font.extrabold,
    fontSize: 22,
    color: colors.ink,
    marginTop: spacing.md,
  },
  entrySub: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    marginTop: spacing.xs,
    opacity: 0.8,
  },
});
