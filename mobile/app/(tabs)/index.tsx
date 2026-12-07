import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Image,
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import TherapistHome from '@/components/TherapistHome';
import UpcomingBookingCard from '@/components/UpcomingBookingCard';
import EmotionalCardOfDay from '@/components/EmotionalCardOfDay';
import StoreCarouselBanner from '@/components/StoreCarouselBanner';
import LmPlusHomePill from '@/components/LmPlusHomePill';
import LmPlusHeroCard from '@/components/LmPlusHeroCard';
import MarqueeTicker from '@/components/home/MarqueeTicker';
import AppBackground from '@/components/ui/AppBackground';
import { api, DailyContent, DailyItemType, MoodKey, ReactionKind } from '@/src/api';
import {
  MeltdownSosBanner,
  TrendingForumCard,
  DailyPollCard,
  ParentingReflectionCard,
  ParentsCornerPills,
  ParentingJourneyDivider,
} from '@/components/home/HomeParentingSections';
import { tones, Tone, colors, spacing, font, radius, shadow } from '@/src/theme';
import { useAuth } from '@/src/auth';

// ---------- constants ----------
const MOOD_OPTIONS: { key: MoodKey; emoji: string; label: string }[] = [
  { key: 'happy', emoji: '😄', label: 'Happy' },
  { key: 'calm', emoji: '😌', label: 'Calm' },
  { key: 'okay', emoji: '😐', label: 'Okay' },
  { key: 'overwhelmed', emoji: '😵‍💫', label: 'Overwhelmed' },
  { key: 'anxious', emoji: '😟', label: 'Anxious' },
  { key: 'sad', emoji: '😢', label: 'Sad' },
];

const MOOD_LINES: Record<MoodKey, string> = {
  happy: "It's wonderful that you're feeling happy today. Positive moments are worth nurturing.",
  calm: "You're in a calm space today. Let's help you maintain it.",
  okay: "You're feeling okay today. Even small steps can make a big difference.",
  overwhelmed:
    "It sounds like you're carrying a lot right now. Remember, it's okay to ask for support.",
  anxious: "You're feeling anxious today.",
  sad: "Some days are heavier than others, and that's okay.",
};

type Recommendation = {
  key: string;
  emoji: string;
  label: string;
  route?: string;
  action?: 'scrollToDaily' | 'comingSoon';
};

const SPECIALISTS_ROUTE = '/(tabs)/specialists';
const JOURNAL_ROUTE = '/selfcare/journal';
const GROUNDING_ROUTE = '/selfcare/grounding';
const AFFIRMATION_ROUTE = '/selfcare/affirmation';
const KINDNESS_ROUTE = '/selfcare/kindness';
const LEARNING_ROUTE = '/selfcare/learning';
const BREATHING = (mins: 1 | 3 | 5) => `/selfcare/breathing?duration=${mins}`;

const MOOD_RECOMMENDATIONS: Record<MoodKey, Recommendation[]> = {
  happy: [
    { key: 'gratitude', emoji: '💛', label: 'Practice gratitude', route: JOURNAL_ROUTE },
    { key: 'mindfulness', emoji: '🌿', label: 'Mindfulness in 5 minutes', route: BREATHING(5) },
    { key: 'kindness', emoji: '❤️', label: 'Share kindness with someone', route: KINDNESS_ROUTE },
  ],
  calm: [
    { key: 'selfcare', emoji: '🌿', label: 'Self-care break', route: BREATHING(3) },
    { key: 'journal', emoji: '📝', label: 'Reflect in your journal', route: JOURNAL_ROUTE },
    { key: 'learn', emoji: '📚', label: 'Learn something new', route: LEARNING_ROUTE },
  ],
  okay: [
    { key: 'breathing', emoji: '🌬️', label: '3-minute breathing', route: BREATHING(3) },
    { key: 'journal-prompt', emoji: '📝', label: 'Journal prompt', route: JOURNAL_ROUTE },
    { key: 'tip', emoji: '💡', label: 'Daily wellness tip', action: 'scrollToDaily' },
  ],
  overwhelmed: [
    { key: 'relax', emoji: '🧘', label: '5-minute guided relaxation', route: BREATHING(5) },
    { key: 'grounding', emoji: '🌿', label: 'Grounding exercise', route: GROUNDING_ROUTE },
    { key: 'tip', emoji: '📖', label: "Read today's wellness tip", action: 'scrollToDaily' },
  ],
  anxious: [
    { key: 'breathing', emoji: '🌬️', label: '3-minute breathing', route: BREATHING(3) },
    { key: 'journal', emoji: '📝', label: 'Journal', route: JOURNAL_ROUTE },
    { key: 'grounding', emoji: '🌿', label: 'Grounding exercise', route: GROUNDING_ROUTE },
  ],
  sad: [
    { key: 'mindfulness', emoji: '🌿', label: 'Mindfulness practice', route: BREATHING(3) },
    { key: 'affirmation', emoji: '❤️', label: 'Positive affirmation', route: AFFIRMATION_ROUTE },
    { key: 'read-affirmation', emoji: '📖', label: "Read today's affirmation", route: AFFIRMATION_ROUTE },
  ],
};

const REACTIONS: { key: ReactionKind; emoji: string }[] = [
  { key: 'thumbs_up', emoji: '👍' },
  { key: 'heart', emoji: '❤️' },
  { key: 'clap', emoji: '👏' },
  { key: 'excited', emoji: '🤩' },
];

const DEVICE_ID_KEY = 'lm_device_id';
const NAME_KEY = 'lm_display_name';

// ---------- helpers ----------
const todayLocal = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const generateDeviceId = () =>
  `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

const greetingFor = (name: string | null): string => {
  const hr = new Date().getHours();
  let period = 'Evening';
  if (hr >= 5 && hr <= 11) period = 'Morning';
  else if (hr >= 12 && hr <= 16) period = 'Afternoon';
  // 17..4 → Evening
  if (!name) return 'Hello there!';
  return `Good ${period}, ${name}!`;
};

type LocalEntry = { mood: MoodKey; note: string; savedAt: string };

// ============================================================
// Home Screen
// ============================================================
export default function HomeScreen() {
  const { user: authUser, signedIn, hydrated } = useAuth();
  // Wait for hydration so we don't briefly render the client experience
  // before recognising a therapist token from secure-store.
  if (!hydrated) return null;
  if (signedIn && authUser?.role === 'therapist') {
    return <TherapistHome user={authUser} />;
  }
  return <ClientHome />;
}

function ClientHome() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user: authUser, signedIn, refresh } = useAuth();

  // ---------- Mood state ----------
  const dateKey = useMemo(() => todayLocal(), []);
  const storageKey = `mood_${dateKey}`;
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [mood, setMood] = useState<MoodKey | null>(null);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [moodError, setMoodError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // ---------- Name state ----------
  const [name, setName] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [namePromptDismissed, setNamePromptDismissed] = useState(false);
  const [nameEditing, setNameEditing] = useState(false);

  // ---------- Daily content ----------
  const [daily, setDaily] = useState<DailyContent | null>(null);

  // ---------- Recommendation panel animation ----------
  const recAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(recAnim, {
      toValue: mood ? 1 : 0,
      duration: 220,
      useNativeDriver: true,
    }).start();
  }, [mood, recAnim]);

  // ---------- Hydrate device id, name, today's entry ----------
  useEffect(() => {
    (async () => {
      try {
        let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
        if (!id) {
          id = generateDeviceId();
          await AsyncStorage.setItem(DEVICE_ID_KEY, id);
        }
        setDeviceId(id);

        const storedName = await AsyncStorage.getItem(NAME_KEY);
        if (storedName) setName(storedName);

        const raw = await AsyncStorage.getItem(storageKey);
        if (raw) {
          const entry: LocalEntry = JSON.parse(raw);
          setMood(entry.mood);
          setNote(entry.note ?? '');
          setSaved(true);
        }
      } catch {
        // ignore
      } finally {
        setHydrated(true);
      }
    })();
  }, [storageKey]);

  // ---------- Fetch daily content (cached by date) ----------
  useEffect(() => {
    const cacheKey = `daily_${dateKey}`;
    (async () => {
      try {
        const cached = await AsyncStorage.getItem(cacheKey);
        if (cached) setDaily(JSON.parse(cached));
      } catch {
        // ignore
      }
      try {
        const tzOffset = new Date().getTimezoneOffset();
        const fresh = await api.dailyContent({
          date: dateKey,
          tz_offset_minutes: tzOffset,
        });
        setDaily(fresh);
        await AsyncStorage.setItem(cacheKey, JSON.stringify(fresh));
      } catch {
        // keep cached value if offline
      }
    })();
  }, [dateKey]);

  // ---------- Save mood ----------
  const onSave = useCallback(async () => {
    if (!mood || !deviceId) return;
    setSaving(true);
    setMoodError(null);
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
      setMoodError(e?.message ?? 'Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  }, [mood, note, deviceId, dateKey, storageKey]);

  // ---------- Save name ----------
  const submitName = useCallback(async () => {
    const trimmed = nameDraft.trim().slice(0, 40);
    if (!trimmed) return;
    // Optimistic local update — the greeting must change within ~100ms.
    setName(trimmed);
    setNameEditing(false);
    setNameDraft('');
    Keyboard.dismiss();
    // Persist locally (AsyncStorage) so signed-out users keep the name.
    try {
      await AsyncStorage.setItem(NAME_KEY, trimmed);
    } catch {
      // ignore
    }
    // For signed-in users, also persist to the backend + refresh useAuth().user
    // so `authUser.first_name` reflects the new value everywhere immediately.
    if (signedIn) {
      try {
        await api.patchMe({ first_name: trimmed });
        await refresh();
      } catch {
        // Non-fatal — local greeting is already updated.
      }
    }
  }, [nameDraft, signedIn, refresh]);

  // Scroll-to-daily support (triggered by "Daily wellness tip" recommendation buttons)
  const scrollRef = useRef<ScrollView | null>(null);
  const [dailyCardY, setDailyCardY] = useState(0);
  const [pulseNonce, setPulseNonce] = useState(0);
  const params = useLocalSearchParams<{ scrollTo?: string }>();

  const scrollToDailyAndPulse = useCallback(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        y: Math.max(0, dailyCardY - 24),
        animated: true,
      });
    }
    setPulseNonce((n) => n + 1);
  }, [dailyCardY]);

  // React to deep link ?scrollTo=daily
  useEffect(() => {
    if (params?.scrollTo === 'daily' && dailyCardY > 0) {
      // small delay to allow layout to settle
      const timer = setTimeout(() => scrollToDailyAndPulse(), 250);
      return () => clearTimeout(timer);
    }
  }, [params?.scrollTo, dailyCardY, scrollToDailyAndPulse]);

  const onRecommendationPress = useCallback(
    (rec: Recommendation) => {
      if (rec.action === 'scrollToDaily') {
        scrollToDailyAndPulse();
        return;
      }
      if (rec.action === 'comingSoon' || (!rec.route && !rec.action)) {
        // Only "Share kindness with someone" and "Learn something new" hit this branch.
        // TODO(kindness-feature) / TODO(learning-nuggets): route to real screens later.
        Alert.alert(rec.label, "Coming soon, we'll bring this to life in the next update ✨");
        return;
      }
      if (rec.route) {
        router.push(rec.route as any);
      }
    },
    [router, scrollToDailyAndPulse],
  );

  const buttonLabel = saved ? "Update today's check-in" : "Save today's check-in";
  const showNamePrompt = hydrated && !name && !namePromptDismissed;

  return (
    <AppBackground style={styles.gradient}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollRef}
          testID="home-screen"
          contentContainerStyle={[styles.container, { paddingTop: insets.top + spacing.lg }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header row: sign-in / avatar + LM PLUS pill on top-right */}
          <View style={styles.brandRow} testID="home-brand">
            <View style={{ flex: 1 }} />
            <LmPlusHomePill />
            {signedIn && authUser ? (
              <Pressable
                testID="home-avatar-signed-in"
                onPress={() => router.push('/auth/profile' as any)}
                style={[styles.avatarCircle, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
              >
                <Text style={styles.avatarInitials}>
                  {(authUser.first_name?.[0] ?? '').toUpperCase() || '🌸'}
                </Text>
              </Pressable>
            ) : (
              <>
                <Pressable
                  testID="home-signin-pill"
                  onPress={() => router.push('/auth/welcome' as any)}
                  style={[styles.signinPill, { backgroundColor: tones.blush.wash, borderColor: tones.blush.deep }]}
                >
                  <Text style={styles.signinPillText}>🌸 Sign in</Text>
                </Pressable>
                <Pressable
                  testID="home-avatar-guest"
                  onPress={() => router.push('/auth/welcome' as any)}
                  style={[styles.avatarCircle, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
                >
                  <Text style={styles.avatarInitials}>👤</Text>
                </Pressable>
              </>
            )}
          </View>

          {/* Brand header, transparent icon + two-tone wordmark in brand palette.
              No background box or card — icon PNG has transparency so it blends
              with whatever sits behind the header. */}
          <View style={styles.brandLogoWrap} testID="home-brand-logo-wrap">
            <Image
              source={require('@/assets/images/brand-icon-transparent.png')}
              style={styles.brandLogo}
              accessibilityLabel="LUSHE MINDS icon"
            />
            <Text style={styles.brandWordmark} numberOfLines={1} adjustsFontSizeToFit>
              <Text style={{ color: '#4E6B15' }}>Lushe </Text>
              <Text style={{ color: '#FF7A4D' }}>Minds</Text>
            </Text>
          </View>

          {/* Marquee ticker, soft rotating affirmations */}
          <MarqueeTicker />

          {/* LM Plus promotional hero card, prominent, warm brand palette */}
          <LmPlusHeroCard />

          {/* ------------------ App Description Card ------------------ */}
          <View style={styles.appDescCard} testID="home-app-description">
            <Text style={styles.appDescTitle}>WHO ARE WE?</Text>
            <Text style={styles.appDescBody}>
              Lushe Minds is a child development and parenting education platform. We help parents understand what&apos;s happening inside their children&apos;s minds, behaviour, emotions, developmental stages, and the needs underneath. Little Minds, Big Feelings.
            </Text>
          </View>

          {/* Name prompt (only if no name, not dismissed, and not signed in) */}
          {showNamePrompt && !signedIn ? (
            <View style={styles.nameCard} testID="name-prompt">
              <Text style={styles.nameHeading}>What should we call you?</Text>
              <Text style={styles.nameSub}>
                {"We'll personalise your check-ins. You can update this anytime."}
              </Text>
              <View style={styles.nameRow}>
                <TextInput
                  testID="name-input"
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder="Your name"
                  placeholderTextColor={colors.mist}
                  maxLength={40}
                  autoCorrect={false}
                  autoCapitalize="words"
                  style={styles.nameInput}
                  returnKeyType="done"
                  onSubmitEditing={submitName}
                />
                <Pressable
                  testID="name-continue-btn"
                  onPress={submitName}
                  disabled={!nameDraft.trim()}
                  style={({ pressed }) => [
                    styles.nameContinueBtn,
                    {
                      opacity: !nameDraft.trim() ? 0.6 : pressed ? 0.9 : 1,
                    },
                  ]}
                >
                  <Text style={styles.nameContinueText}>Continue</Text>
                </Pressable>
              </View>
              <Pressable
                testID="name-dismiss-btn"
                onPress={() => setNamePromptDismissed(true)}
                style={{ marginTop: spacing.sm }}
              >
                <Text style={styles.nameDismiss}>Skip for now</Text>
              </Pressable>
            </View>
          ) : null}

          {/* ------------------ 1. Mood Card ------------------ */}
          <View style={styles.moodCard} testID="mood-tracker">
            {/* Greeting header */}
            <View style={styles.greetingRow}>
              <View style={{ flex: 1 }}>
                {nameEditing ? (
                  <View style={styles.editNameRow}>
                    <TextInput
                      testID="edit-name-input"
                      value={nameDraft}
                      onChangeText={setNameDraft}
                      placeholder={name ?? 'Your name'}
                      placeholderTextColor={colors.mist}
                      maxLength={40}
                      autoCorrect={false}
                      autoCapitalize="words"
                      style={styles.editNameInput}
                      autoFocus
                      returnKeyType="done"
                      onSubmitEditing={submitName}
                    />
                    <Pressable
                      testID="edit-name-save"
                      onPress={submitName}
                      style={styles.editNameSave}
                    >
                      <Ionicons name="checkmark" size={16} color={colors.ink} />
                    </Pressable>
                    <Pressable
                      testID="edit-name-cancel"
                      onPress={() => {
                        setNameEditing(false);
                        setNameDraft('');
                      }}
                      style={styles.editNameCancel}
                    >
                      <Ionicons name="close" size={16} color={colors.mist} />
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.greetingLineRow}>
                    <Text style={styles.greetingSmall} testID="greeting-line">
                      {greetingFor(name || authUser?.first_name || null)}
                    </Text>
                    <Pressable
                      testID="edit-name-btn"
                      onPress={() => {
                        setNameDraft(name ?? '');
                        setNameEditing(true);
                      }}
                      hitSlop={8}
                      style={{ marginLeft: 6 }}
                    >
                      <Ionicons name="pencil" size={12} color={colors.mist} />
                    </Pressable>
                  </View>
                )}
                <Text style={styles.moodHeading}>How are you feeling today?</Text>
              </View>
            </View>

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
                    <AnimatedMoodEmoji moodId={m.key} emoji={m.emoji} />
                    <Text style={styles.moodLabel}>{m.label}</Text>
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

            {/* Recommendation panel */}
            {mood ? (
              <Animated.View
                testID="mood-recommendations"
                style={{
                  opacity: recAnim,
                  transform: [
                    {
                      translateY: recAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-6, 0],
                      }),
                    },
                  ],
                  marginTop: spacing.md,
                }}
              >
                <Text style={styles.moodLine} testID="mood-empathy-line">
                  {MOOD_LINES[mood]}
                </Text>
                <Text style={styles.recEyebrow}>Recommended for you</Text>
                <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
                  {MOOD_RECOMMENDATIONS[mood].map((r) => (
                    <Pressable
                      key={r.key}
                      testID={`rec-btn-${mood}-${r.key}`}
                      onPress={() => onRecommendationPress(r)}
                      style={({ pressed }) => [
                        styles.recBtn,
                        { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] },
                      ]}
                    >
                      <Text style={styles.recEmoji}>{r.emoji}</Text>
                      <Text style={styles.recLabel} numberOfLines={2}>
                        {r.label}
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color={colors.ink} />
                    </Pressable>
                  ))}
                </View>
              </Animated.View>
            ) : null}

            {/* Save button */}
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

            {moodError ? (
              <Text style={styles.errorText} testID="mood-error">
                {moodError}
              </Text>
            ) : null}

            {saved && !moodError ? (
              <View style={styles.confirmRow} testID="mood-confirm">
                <View
                  style={[
                    styles.confirmPill,
                    { backgroundColor: tones.sage.base, borderColor: tones.sage.deep },
                  ]}
                >
                  <Ionicons name="checkmark-circle" size={14} color={colors.ink} />
                  <Text style={styles.confirmText}>
                    {"You've checked in today. Come back tomorrow 🌸"}
                  </Text>
                </View>
              </View>
            ) : null}

            <Text style={styles.streakLine}>
              Small daily check-ins build big self-awareness.
            </Text>
          </View>

          {/* ------------------ 5. Emotional Card of the Day ------------------ */}
          <EmotionalCardOfDay />

          {/* ------------------ 6. LM Store carousel banner ------------------ */}
          <StoreCarouselBanner />

          {/* ------------------ 7. YOUR PARENTING JOURNEY section divider ------------------ */}
          <ParentingJourneyDivider />

          {/* ------------------ 8. Meltdown SOS banner ------------------ */}
          <MeltdownSosBanner />

          {/* ------------------ 8b. Daily Parent Poll ------------------ */}
          <DailyPollCard />

          {/* ------------------ 9. 1-Minute Parenting Reflection ------------------ */}
          <ParentingReflectionCard />

          {/* ------------------ 10. LM Parents Corner shortcut pills ------------------ */}
          <ParentsCornerPills />

          {/* ------------------ 11. Trending Forum Questions ------------------ */}
          <TrendingForumCard />

          {/* ------------------ 11. Today's parenting insight ------------------ */}
          <View style={{ marginTop: spacing.md }} onLayout={(e) => setDailyCardY(e.nativeEvent.layout.y)}>
            <DailyBadge
              tone="mint"
              eyebrow="TODAY'S PARENTING INSIGHT"
              body={daily?.parenting_insight}
              itemType="parenting_insight"
              dateKey={dateKey}
              deviceId={deviceId}
              pulseNonce={pulseNonce}
              testID="daily-parenting"
            />
          </View>

          {/* ------------------ 12. Today's Motivation ------------------ */}
          <DailyBadge
            tone="lavender"
            eyebrow="TODAY'S MOTIVATION"
            body={daily?.motivation}
            itemType="motivation"
            dateKey={dateKey}
            deviceId={deviceId}
            testID="daily-motivation"
          />

          {/* ------------------ 13. Today's Affirmation ------------------ */}
          <DailyBadge
            tone="blush"
            eyebrow="TODAY'S AFFIRMATION"
            body={daily?.affirmation ? `🤍  ${daily.affirmation}` : undefined}
            itemType="affirmation"
            dateKey={dateKey}
            deviceId={deviceId}
            testID="daily-affirmation"
          />

          {/* Weekly Mood Chart removed from home per V1 UX pass. */}
          {/* Upcoming Appointments block removed for V1, LM Consult hidden. */}

          <View style={{ height: spacing.xxl }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </AppBackground>
  );
}

// ---------- Animated mood emoji (continuous idle loops per mood) ----------
function AnimatedMoodEmoji({ moodId, emoji }: { moodId: MoodKey; emoji: string }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;

    if (moodId === 'overwhelmed') {
      // continuous linear rotation
      loop = Animated.loop(
        Animated.timing(anim, {
          toValue: 1,
          duration: 4200,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      );
    } else if (moodId === 'happy') {
      // laugh bounce, 0 → 1 (up + tilt right) → 0 (down + tilt left) → cycles
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(anim, { toValue: 1, duration: 175, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(anim, { toValue: 0, duration: 175, easing: Easing.in(Easing.quad), useNativeDriver: true }),
          Animated.timing(anim, { toValue: -1, duration: 175, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(anim, { toValue: 0, duration: 175, easing: Easing.in(Easing.quad), useNativeDriver: true }),
        ]),
      );
    } else if (moodId === 'calm') {
      // slow breath, 0 ↔ 1
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(anim, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(anim, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ]),
      );
    } else if (moodId === 'okay') {
      // subtle sway, -1 → 1 → -1
      anim.setValue(-1);
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(anim, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(anim, { toValue: -1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ]),
      );
    } else if (moodId === 'anxious') {
      // tremble, -1 ↔ 1 very quick
      anim.setValue(-1);
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(anim, { toValue: 1, duration: 110, easing: Easing.linear, useNativeDriver: true }),
          Animated.timing(anim, { toValue: -1, duration: 110, easing: Easing.linear, useNativeDriver: true }),
        ]),
      );
    } else if (moodId === 'sad') {
      // gentle sink, 0 ↔ 1
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(anim, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(anim, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        ]),
      );
    }

    loop?.start();
    return () => {
      loop?.stop();
    };
  }, [moodId, anim]);

  // Map the shared anim value to per-mood transforms
  const transform: any[] = (() => {
    switch (moodId) {
      case 'happy':
        return [
          { translateY: anim.interpolate({ inputRange: [-1, 0, 1], outputRange: [0, 0, -3] }) },
          { rotate: anim.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-4deg', '0deg', '4deg'] }) },
        ];
      case 'calm':
        return [{ scale: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }];
      case 'okay':
        return [{ rotate: anim.interpolate({ inputRange: [-1, 1], outputRange: ['-3deg', '3deg'] }) }];
      case 'overwhelmed':
        return [{ rotate: anim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }];
      case 'anxious':
        return [{ translateX: anim.interpolate({ inputRange: [-1, 1], outputRange: [-1, 1] }) }];
      case 'sad':
        return [
          { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, 2] }) },
          { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.98] }) },
        ];
      default:
        return [];
    }
  })();

  return <Animated.Text style={[styles.moodEmoji, { transform }]}>{emoji}</Animated.Text>;
}

// ---------- Daily wellness card ----------
function DailyBadge({
  tone,
  eyebrow,
  body,
  itemType,
  dateKey,
  deviceId,
  pulseNonce,
  testID,
}: {
  tone: Tone;
  eyebrow: string;
  body?: string;
  itemType: DailyItemType;
  dateKey: string;
  deviceId: string | null;
  pulseNonce?: number;
  testID?: string;
}) {
  const t = tones[tone];
  const storageKey = `reaction_${dateKey}_${itemType}`;
  const [reaction, setReaction] = useState<ReactionKind | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  // Pulse border when parent triggers via pulseNonce change
  useEffect(() => {
    if (!pulseNonce) return;
    Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 250, useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 0, duration: 550, useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 1, duration: 250, useNativeDriver: false }),
      Animated.timing(pulse, { toValue: 0, duration: 450, useNativeDriver: false }),
    ]).start();
  }, [pulseNonce, pulse]);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (raw === 'thumbs_up' || raw === 'heart' || raw === 'clap' || raw === 'excited') {
          setReaction(raw);
        }
      } catch {
        // ignore
      } finally {
        setHydrated(true);
      }
    })();
  }, [storageKey]);

  const bounce = useCallback(() => {
    scale.setValue(0.9);
    Animated.spring(scale, {
      toValue: 1,
      friction: 4,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [scale]);

  const onTap = useCallback(
    async (rk: ReactionKind) => {
      const next: ReactionKind | null = reaction === rk ? null : rk;
      setReaction(next);
      bounce();
      try {
        if (next === null) {
          await AsyncStorage.removeItem(storageKey);
        } else {
          await AsyncStorage.setItem(storageKey, next);
        }
      } catch {
        // ignore
      }
      if (deviceId) {
        try {
          await api.saveReaction({
            device_id: deviceId,
            date: dateKey,
            item_type: itemType,
            reaction: next,
          });
        } catch {
          // best-effort; local state remains authoritative
        }
      }
    },
    [reaction, bounce, storageKey, deviceId, dateKey, itemType],
  );

  const animatedBorderColor = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [t.border, t.deep],
  });

  return (
    <Animated.View
      testID={testID}
      style={[styles.dailyCard, { backgroundColor: t.base, borderColor: animatedBorderColor, borderWidth: 2 }]}
    >
      <Text style={[styles.dailyEyebrow, { color: t.onBase }]}>{eyebrow}</Text>
      {body ? (
        <Text style={styles.dailyBody}>{body}</Text>
      ) : (
        <View style={styles.dailyLoader}>
          <ActivityIndicator size="small" color={colors.mist} />
        </View>
      )}

      {/* Reactions row */}
      {body ? (
        <View style={styles.reactionsWrap}>
          <View style={styles.reactionsRow} testID={`${testID}-reactions`}>
            {REACTIONS.map((r, i) => (
              <ReactionChip
                key={r.key}
                testID={`${testID}-reaction-${r.key}`}
                emoji={r.emoji}
                active={reaction === r.key}
                tone={tone}
                onPress={() => hydrated && onTap(r.key)}
                selectedBounce={reaction === r.key ? scale : undefined}
                idleDelayMs={i * 120}
              />
            ))}
          </View>
          {reaction === null ? (
            <Text style={styles.reactionCaption}>Tap if this resonates 💫</Text>
          ) : null}
        </View>
      ) : null}
    </Animated.View>
  );
}

// ---------- Reaction chip with hover/idle animations ----------
const ENABLE_REACTION_IDLE_FLOAT = true;

function ReactionChip({
  emoji,
  active,
  tone,
  onPress,
  selectedBounce,
  idleDelayMs,
  testID,
}: {
  emoji: string;
  active: boolean;
  tone: Tone;
  onPress: () => void;
  selectedBounce?: Animated.Value;
  idleDelayMs: number;
  testID?: string;
}) {
  const t = tones[tone];
  const hoverLift = useRef(new Animated.Value(0)).current; // 0..1
  const pressScale = useRef(new Animated.Value(1)).current;
  const idleBob = useRef(new Animated.Value(0)).current; // -1..0

  // Idle bob loop, kicks in after mount + stagger
  useEffect(() => {
    if (!ENABLE_REACTION_IDLE_FLOAT) return;
    let cancelled = false;
    const loop = () => {
      if (cancelled) return;
      Animated.sequence([
        Animated.timing(idleBob, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(idleBob, {
          toValue: 0,
          duration: 1200,
          useNativeDriver: true,
        }),
      ]).start(() => loop());
    };
    const timer = setTimeout(loop, idleDelayMs + 3000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      idleBob.stopAnimation();
    };
  }, [idleBob, idleDelayMs]);

  const onHoverIn = useCallback(() => {
    Animated.spring(hoverLift, { toValue: 1, friction: 5, tension: 140, useNativeDriver: true }).start();
  }, [hoverLift]);
  const onHoverOut = useCallback(() => {
    Animated.spring(hoverLift, { toValue: 0, friction: 5, tension: 140, useNativeDriver: true }).start();
  }, [hoverLift]);

  const onPressIn = useCallback(() => {
    Animated.spring(pressScale, { toValue: 0.92, friction: 5, tension: 200, useNativeDriver: true }).start();
  }, [pressScale]);
  const onPressOut = useCallback(() => {
    Animated.spring(pressScale, { toValue: 1, friction: 5, tension: 200, useNativeDriver: true }).start();
  }, [pressScale]);

  const hoverY = hoverLift.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });
  const hoverScale = hoverLift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const idleY = idleBob.interpolate({ inputRange: [0, 1], outputRange: [0, -1] });

  // Compose scale: press × hover × selected bounce
  const scaleComposed = Animated.multiply(
    Animated.multiply(pressScale, hoverScale),
    selectedBounce ?? new Animated.Value(1),
  );

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onHoverIn={onHoverIn}
      onHoverOut={onHoverOut}
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      hitSlop={4}
    >
      <Animated.View
        style={[
          styles.reactionChip,
          {
            backgroundColor: active ? t.deep : '#FFFFFF',
            borderColor: active ? t.deep : t.border,
            transform: [{ translateY: Animated.add(hoverY, idleY) }, { scale: scaleComposed }],
          },
        ]}
      >
        <Text style={styles.reactionEmoji}>{emoji}</Text>
      </Animated.View>
    </Pressable>
  );
}

// ============================================================
// Styles
// ============================================================
const styles = StyleSheet.create({
  gradient: { flex: 1 },
  container: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl },

  // Brand
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: spacing.sm,
  },
  brandDot: { width: 16, height: 16, borderRadius: 999 },
  brandLogoWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 4,
    marginTop: 4,
    marginBottom: spacing.sm,
  },
  brandLogo: {
    width: 44,
    height: 44,
    resizeMode: 'contain',
  },
  brandWordmark: {
    fontFamily: font.extrabold,
    fontSize: 26,
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  wordmark: {
    fontFamily: font.extrabold,
    fontSize: 26,
    letterSpacing: 3,
    color: colors.ink,
    lineHeight: 30,
    textAlign: 'center',
    marginTop: 4,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink },
  signinPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  signinPillText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  slogan: {
    fontFamily: font.semibold,
    fontSize: 13,
    lineHeight: 18,
    color: colors.mist,
    textAlign: 'center',
    marginTop: 14,
    marginBottom: spacing.lg,
  },

  // App Description card
  appDescCard: {
    backgroundColor: tones.lavender.wash,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.lavender.border,
    padding: spacing.lg,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    ...shadow.soft,
  },
  appDescTitle: {
    fontFamily: font.extrabold,
    fontSize: 15,
    letterSpacing: 2,
    color: colors.ink,
    marginBottom: 8,
  },
  appDescBody: {
    fontFamily: font.regular,
    fontSize: 13.5,
    lineHeight: 20,
    color: colors.ink,
    opacity: 0.85,
  },

  // Name prompt card
  nameCard: {
    backgroundColor: tones.dustyLilac.wash,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.dustyLilac.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadow.soft,
  },
  nameHeading: {
    fontFamily: font.extrabold,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
  },
  nameSub: {
    fontFamily: font.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.ink,
    opacity: 0.7,
    marginTop: 4,
    marginBottom: spacing.md,
  },
  nameRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'stretch' },
  nameInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: tones.dustyLilac.border,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: font.semibold,
    fontSize: 14,
    color: colors.ink,
  },
  nameContinueBtn: {
    backgroundColor: tones.dustyLilac.deep,
    borderRadius: radius.pill,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameContinueText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  nameDismiss: {
    fontFamily: font.semibold,
    fontSize: 12,
    color: colors.mist,
    textDecorationLine: 'underline',
    alignSelf: 'flex-start',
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
  greetingRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  greetingLineRow: { flexDirection: 'row', alignItems: 'center' },
  greetingSmall: {
    fontFamily: font.semibold,
    fontSize: 12,
    letterSpacing: 0.4,
    color: colors.mist,
  },
  editNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  editNameInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: tones.apricot.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    fontFamily: font.semibold,
    fontSize: 12,
    color: colors.ink,
  },
  editNameSave: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: tones.sage.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editNameCancel: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: tones.apricot.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodHeading: {
    fontFamily: font.extrabold,
    fontSize: 20,
    lineHeight: 26,
    color: colors.ink,
    marginTop: 2,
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
  moodLabel: { fontFamily: font.semibold, fontSize: 12, marginTop: 4, color: colors.ink },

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

  // Recommendation
  moodLine: {
    fontFamily: font.bold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    marginBottom: spacing.sm,
  },
  recEyebrow: {
    fontFamily: font.semibold,
    fontSize: 12,
    letterSpacing: 1.2,
    color: colors.mist,
    textTransform: 'uppercase',
  },
  recBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: tones.apricot.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.apricot.border,
    paddingVertical: 12,
    paddingHorizontal: 14,
    minHeight: 52,
  },
  recEmoji: { fontSize: 20, lineHeight: 24 },
  recLabel: { flex: 1, fontFamily: font.bold, fontSize: 14, lineHeight: 19, color: colors.ink },

  // Save
  saveBtn: {
    marginTop: spacing.md,
    paddingVertical: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontFamily: font.bold, fontSize: 15, color: colors.ink },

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
  confirmText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  streakLine: {
    marginTop: spacing.md,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
  },

  // Daily wellness cards
  dailyCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadow.soft,
  },
  dailyEyebrow: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    marginBottom: spacing.sm,
    opacity: 0.8,
  },
  dailyBody: {
    fontFamily: font.semibold,
    fontStyle: 'italic',
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
  },
  dailyLoader: { paddingVertical: spacing.sm, alignItems: 'flex-start' },
  reactionsWrap: { marginTop: spacing.md },
  reactionsRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  reactionChip: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reactionEmoji: { fontSize: 18, lineHeight: 22 },
  reactionCaption: {
    marginTop: 8,
    fontFamily: font.regular,
    fontSize: 11,
    color: colors.mist,
  },

  // Entry cards
  grid: { gap: spacing.md, marginTop: spacing.sm, marginBottom: spacing.xl },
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

  // Diagnostic env footer style removed (footer deleted).
});
