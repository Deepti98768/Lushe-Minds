import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { pickDailySlice, todayLocalYMD } from '@/src/dailyPick';
import { analyzeScript, CoachTone, CoachResult } from '@/src/scriptCoach';

type TriggerKey =
  | 'tantrums'
  | 'screen-time'
  | 'bedtime'
  | 'sibling-fights'
  | 'homework'
  | 'public-meltdowns';

type Trigger = {
  key: TriggerKey;
  label: string;
  emoji: string;
  tryPool: string[];
  avoidPool: string[];
};

const TRIGGERS: Trigger[] = [
  {
    key: 'tantrums',
    label: 'Tantrums',
    emoji: '🌪️',
    tryPool: [
      "I see how upset you are. I'm right here.",
      "You're safe. When you're ready, we can hug it out.",
      "It's okay to cry. I'll wait.",
      'Big feelings need big breaths. Let\u2019s breathe together.',
      "I love you even when you're upset.",
      'Let\u2019s find a quiet corner together.',
      "You don't have to stop crying to be loved.",
      'Can you show me on your face how big the feeling is?',
      'I\u2019m going to stay near you until this passes.',
      'When you\u2019re ready, I\u2019d love a hug.',
      'You\u2019re not in trouble. You\u2019re just overwhelmed.',
      'Let\u2019s take three slow breaths, together.',
    ],
    avoidPool: [
      'Stop crying now.',
      "You're being ridiculous.",
      'Big kids don\u2019t cry like this.',
      'You\u2019re embarrassing me.',
      'I\u2019ve had it with you.',
      "Because I said so, that's why.",
      "You're making a scene.",
      "That's nothing to cry about.",
      "You'd better calm down or else.",
      'I\u2019m done. Go to your room.',
      'You\u2019re acting like a baby.',
      "Why are you being so difficult today?",
    ],
  },
  {
    key: 'screen-time',
    label: 'Screen time',
    emoji: '📱',
    tryPool: [
      "Screens off in five — what do you want to do first when it\u2019s time?",
      "Let\u2019s finish this level together, then we switch.",
      "I know it\u2019s hard to stop something fun. That makes sense.",
      "Bodies need to move after screens — race you to the door?",
      "You get to choose: stop now, or ten more minutes without complaining after?",
      "Screens are like sugar — a little\u2019s fine, too much makes us jittery.",
      "Let\u2019s put our phones down together for 20 minutes.",
      "I\u2019ll set a timer so you know exactly when to wrap up.",
      "What did you play/watch today? Tell me the best bit.",
      "I miss you when the screen has you. Can we hang for a bit?",
      "Screens off during meals — this is family time.",
      "You\u2019ve had your fun. Now let\u2019s do something with your hands.",
    ],
    avoidPool: [
      'Because I said so.',
      'You\u2019re addicted to that thing.',
      "You never look up anymore.",
      "That's it, no screens for a week.",
      "Get off that phone right now.",
      "You're rotting your brain.",
      "You always take too long to stop.",
      "I'm taking that away forever.",
      "Look at how much of a zombie you are.",
      "Why can't you just listen the first time?",
      "You care more about that game than us.",
      "I'll throw it in the bin if you don't stop.",
    ],
  },
  {
    key: 'bedtime',
    label: 'Bedtime',
    emoji: '🌙',
    tryPool: [
      "Ten more minutes of your book or ten more minutes of talking with me?",
      "Your body is tired even when your brain isn\u2019t. Let\u2019s help it rest.",
      "Tomorrow needs a strong you. Sleep is how we make one.",
      "I\u2019ll sit with you for a few minutes. Deep breaths together.",
      "Same story, same order, same cuddle. Bedtime works better with predictability.",
      "Let\u2019s do the wind-down we always do.",
      "What\u2019s one thing you\u2019re proud of today?",
      "Bedtime is the safest part of the day. I\u2019m right here.",
      "You don\u2019t have to sleep. You just have to rest your body.",
      "Let me tuck you in tight.",
      "Big day tomorrow — let\u2019s protect your sleep.",
      "Would you like the nightlight on or off?",
    ],
    avoidPool: [
      'Go to sleep RIGHT now.',
      "I've had it with you.",
      "Stop stalling.",
      "You\u2019re impossible at bedtime.",
      "Why are you always making this a battle?",
      "That\u2019s it, no story tomorrow.",
      "Just close your eyes and be quiet.",
      "You\u2019re too old for this drama.",
      "You\u2019ll be tired and it\u2019ll be your fault.",
      "I\u2019m done, figure it out yourself.",
      "Don\u2019t call me again after this.",
      "I\u2019m going to walk out if you don\u2019t sleep.",
    ],
  },
  {
    key: 'sibling-fights',
    label: 'Sibling fights',
    emoji: '⚔️',
    tryPool: [
      "I\u2019m not here to pick sides — I\u2019m here to help you both feel heard.",
      "Tell me what happened, one at a time.",
      "You don\u2019t have to love each other every minute. You do have to be kind.",
      "What would fair look like right now?",
      "Take a break for five minutes, then come back and try again.",
      "Words that hurt aren\u2019t okay, even in a fight.",
      "Let\u2019s find a solution both of you can live with.",
      "I trust you to work it out — do you want a mediator?",
      "You\u2019re allowed to feel jealous. You\u2019re not allowed to hurt.",
      "Everyone gets a turn to speak, uninterrupted.",
      "What do you need from your brother/sister right now?",
      "Say sorry with your actions, not just your words.",
    ],
    avoidPool: [
      'You\u2019re the older one, you should know better.',
      'Stop fighting!',
      "I don't care who started it.",
      "Why can't you two get along like normal siblings?",
      "You always ruin things.",
      "You never treat him/her nicely.",
      "That's it, I\u2019m separating both of you.",
      "You\u2019re impossible together.",
      "Why can\u2019t you be like your sister?",
      "You\u2019re making me hate coming home.",
      "Fine, no one gets it.",
      "You\u2019re such a bully.",
    ],
  },
  {
    key: 'homework',
    label: 'Homework',
    emoji: '📚',
    tryPool: [
      "Which one do you want to tackle first — the easiest or the toughest?",
      "You don\u2019t need to finish it right, you need to try it fully.",
      "Let\u2019s do 15 minutes and then take a proper break.",
      "I\u2019ll sit near you while you work — no phone, just company.",
      "What\u2019s the hardest part? Let\u2019s look at just that.",
      "Effort > answers. I\u2019m proud of you for trying.",
      "Would music help or hurt right now?",
      "Take a stretch break. Your brain needs oxygen.",
      "It\u2019s okay to ask for help — that\u2019s not cheating.",
      "You\u2019re allowed to be frustrated with a hard question.",
      "Let\u2019s make a plan for the week so tonight is easier.",
      "You\u2019ve been working hard — let\u2019s celebrate that.",
    ],
    avoidPool: [
      'Why can\u2019t you focus like your sister?',
      'You\u2019re being lazy.',
      "This should be easy for you.",
      "You never try hard enough.",
      "If you don't finish, you're grounded.",
      "Stop making excuses.",
      "You're impossible to teach.",
      "That's a stupid mistake.",
      "You never listen to me.",
      "You'll fail if you keep this up.",
      "Do it right or don't do it at all.",
      "Why is this so hard for you?",
    ],
  },
  {
    key: 'public-meltdowns',
    label: 'Public meltdowns',
    emoji: '🛒',
    tryPool: [
      "Let\u2019s find a quiet spot together. I\u2019ve got you.",
      "You\u2019re not in trouble. Big feelings just need small rooms.",
      "I\u2019m going to keep my voice soft. Try to match mine.",
      "We\u2019ll finish this later. Right now, you matter more.",
      "You\u2019re safe. I\u2019m right here.",
      "Can I carry you to the car for a moment?",
      "Nobody\u2019s looking at us — they\u2019ve all been here.",
      "Take a sip of water. Let\u2019s breathe.",
      "Do you want a hug or some space?",
      "I love you even when things get big.",
      "You\u2019re doing your best in a loud, hard place.",
      "We\u2019ll come back to the shop later.",
    ],
    avoidPool: [
      'Everyone is looking at you!',
      'You\u2019re embarrassing me.',
      "Stop it right now.",
      "I told you not to come.",
      "You're ruining the day for everyone.",
      "You never behave anywhere.",
      "I'll leave you here.",
      "That's it, no more outings for you.",
      "Why can't you act your age?",
      "Stop being dramatic.",
      "Everybody\u2019s tired of you.",
      "Just be quiet, for once.",
    ],
  },
];

const TONES: { key: CoachTone; label: string }[] = [
  { key: 'set_limit', label: 'Set a limit' },
  { key: 'show_empathy', label: 'Show empathy' },
  { key: 'redirect', label: 'Redirect behavior' },
  { key: 'praise', label: 'Praise + reinforce' },
];

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && (navigator as any).clipboard?.writeText) {
      await (navigator as any).clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through
  }
  return false;
}

export default function ScriptsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const dateKey = useMemo(() => todayLocalYMD(), []);
  const [active, setActive] = useState<TriggerKey>('tantrums');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeTrigger = TRIGGERS.find((t) => t.key === active)!;

  // Daily slices — 5 Try + 5 Avoid per trigger, offset +29.
  const dailyTry = useMemo(
    () => pickDailySlice(activeTrigger.tryPool, 5, 29),
    [active, dateKey], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const dailyAvoid = useMemo(
    () => pickDailySlice(activeTrigger.avoidPool, 5, 29),
    [active, dateKey], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const onCopy = useCallback(async (key: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1600);
    } else {
      Alert.alert('Phrase', text);
    }
  }, []);

  // ---- Personalized generator ----
  const [genTone, setGenTone] = useState<CoachTone>('show_empathy');
  const [genText, setGenText] = useState('');
  const [genResult, setGenResult] = useState<CoachResult | null>(null);

  const onAnalyze = useCallback(() => {
    Keyboard.dismiss();
    setGenResult(analyzeScript(genText, genTone));
  }, [genText, genTone]);

  return (
    <View
      style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.butter.wash }]}
      testID="scripts-screen"
    >
      <Stack.Screen options={{ title: '"What to Say" Scripts' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <Pressable testID="scripts-back" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={20} color={colors.ink} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>

          <Text style={styles.h1}>&ldquo;What to Say&rdquo; Scripts</Text>
          <Text style={styles.sub}>Pick a common trigger. Try the warm phrases. Skip the sharp ones.</Text>

          <View style={styles.dailyPill} testID="scripts-daily-pill">
            <Ionicons name="sparkles" size={12} color={colors.ink} />
            <Text style={styles.dailyPillText}>Today&rsquo;s scripts · Fresh set tomorrow.</Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
            {TRIGGERS.map((t) => {
              const selected = active === t.key;
              return (
                <Pressable
                  key={t.key}
                  testID={`script-chip-${t.key}`}
                  onPress={() => setActive(t.key)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? tones.butter.deep : '#FFFFFF',
                      borderColor: selected ? tones.butter.deep : tones.butter.border,
                    },
                  ]}
                >
                  <Text style={styles.chipEmoji}>{t.emoji}</Text>
                  <Text style={styles.chipText}>{t.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.sectionTitle}>Try saying</Text>
          <View style={{ gap: spacing.sm, marginTop: 4 }}>
            {dailyTry.map((phrase, idx) => {
              const key = `${activeTrigger.key}-try-${idx}`;
              const copied = copiedKey === key;
              return (
                <View key={key} style={styles.phraseCard} testID={key}>
                  <Text style={styles.phraseText}>&ldquo;{phrase}&rdquo;</Text>
                  <Pressable
                    onPress={() => onCopy(key, phrase)}
                    testID={`${key}-copy`}
                    style={[styles.copyBtn, copied && { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }]}
                  >
                    <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={14} color={colors.ink} />
                    <Text style={styles.copyText}>{copied ? 'Copied' : 'Copy'}</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>

          <Text style={styles.sectionTitle}>Avoid</Text>
          <View style={{ gap: spacing.sm, marginTop: 4 }}>
            {dailyAvoid.map((phrase, idx) => (
              <View key={idx} style={styles.avoidCard} testID={`${activeTrigger.key}-avoid-${idx}`}>
                <Text style={styles.avoidX}>❌</Text>
                <Text style={styles.avoidText}>&ldquo;{phrase}&rdquo;</Text>
              </View>
            ))}
          </View>

          {/* ---------- Personalized generator ---------- */}
          <View style={styles.genCard} testID="script-generator">
            <Text style={styles.genTitle}>Craft your own — get instant feedback</Text>
            <Text style={styles.genSub}>
              Type what you\u2019d say. We\u2019ll flag anything that might sting and suggest a warmer reframe.
            </Text>

            <Text style={styles.genLabel}>What are you trying to say?</Text>
            <View style={styles.toneRow}>
              {TONES.map((t) => {
                const selected = genTone === t.key;
                return (
                  <Pressable
                    key={t.key}
                    testID={`gen-tone-${t.key}`}
                    onPress={() => setGenTone(t.key)}
                    style={[
                      styles.toneChip,
                      {
                        backgroundColor: selected ? tones.butter.deep : '#FFFFFF',
                        borderColor: selected ? tones.butter.deep : tones.butter.border,
                      },
                    ]}
                  >
                    <Text style={styles.toneChipText}>{t.label}</Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              testID="gen-input"
              value={genText}
              onChangeText={setGenText}
              placeholder="Type what you\u2019d say (or plan to say)&hellip;"
              placeholderTextColor={colors.mist}
              multiline
              numberOfLines={4}
              style={styles.genInput}
            />

            <Pressable
              testID="gen-analyze"
              onPress={onAnalyze}
              disabled={!genText.trim()}
              style={({ pressed }) => [
                styles.analyzeBtn,
                {
                  backgroundColor: !genText.trim() ? tones.butter.wash : tones.butter.deep,
                  opacity: !genText.trim() ? 0.6 : pressed ? 0.9 : 1,
                },
              ]}
            >
              <Ionicons name="sparkles" size={14} color={colors.ink} />
              <Text style={styles.analyzeText}>Analyze</Text>
            </Pressable>

            {genResult ? (
              <View style={{ marginTop: spacing.md, gap: 8 }} testID="gen-result">
                {genResult.feedback.map((f) => (
                  <View
                    key={f.key}
                    testID={`gen-feedback-${f.key}`}
                    style={[
                      styles.feedbackPill,
                      f.kind === 'praise'
                        ? { backgroundColor: tones.sage.base, borderColor: tones.sage.deep }
                        : { backgroundColor: tones.rose.wash, borderColor: tones.rose.deep },
                    ]}
                  >
                    <Text style={styles.feedbackIcon}>{f.icon}</Text>
                    <Text style={styles.feedbackText}>{f.message}</Text>
                  </View>
                ))}
                {genResult.reframe ? (
                  <View style={styles.reframeCard} testID="gen-reframe">
                    <Text style={styles.reframeEyebrow}>SUGGESTED REFRAME</Text>
                    <Text style={styles.reframeText}>&ldquo;{genResult.reframe}&rdquo;</Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>

          <Text style={styles.footNote}>
            Warm words don\u2019t fix everything, but they change what your child remembers.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  h1: { fontFamily: font.extrabold, fontSize: 24, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.mist, marginTop: 4 },
  dailyPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.md,
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: tones.butter.base,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: tones.butter.border,
  },
  dailyPillText: { fontFamily: font.semibold, fontSize: 11, color: colors.ink },
  chipRow: { gap: 8, paddingVertical: spacing.md, paddingRight: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  chipEmoji: { fontSize: 14 },
  chipText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  sectionTitle: {
    fontFamily: font.bold,
    fontSize: 12,
    letterSpacing: 1.2,
    color: colors.mist,
    marginTop: spacing.md,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  phraseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.butter.border,
    padding: spacing.md,
    ...shadow.soft,
  },
  phraseText: { fontFamily: font.semibold, fontSize: 15, lineHeight: 22, color: colors.ink },
  copyBtn: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: tones.butter.border,
    backgroundColor: tones.butter.wash,
  },
  copyText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  avoidCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: tones.rose.wash,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.rose.border,
    padding: spacing.md,
  },
  avoidX: { fontSize: 16 },
  avoidText: {
    flex: 1,
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    textDecorationLine: 'line-through',
    opacity: 0.75,
  },
  genCard: {
    marginTop: spacing.xl,
    backgroundColor: tones.cream.wash,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: tones.butter.border,
    padding: spacing.lg,
    ...shadow.soft,
  },
  genTitle: { fontFamily: font.extrabold, fontSize: 17, color: colors.ink },
  genSub: {
    fontFamily: font.regular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.mist,
    marginTop: 4,
    marginBottom: spacing.sm,
  },
  genLabel: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.mist,
    marginTop: spacing.sm,
    textTransform: 'uppercase',
  },
  toneRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  toneChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  toneChipText: { fontFamily: font.bold, fontSize: 11, color: colors.ink },
  genInput: {
    marginTop: spacing.sm,
    minHeight: 88,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.butter.border,
    padding: spacing.md,
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    textAlignVertical: 'top',
  },
  analyzeBtn: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: tones.butter.deep,
  },
  analyzeText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  feedbackPill: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  feedbackIcon: { fontSize: 15 },
  feedbackText: { flex: 1, fontFamily: font.semibold, fontSize: 13, lineHeight: 19, color: colors.ink },
  reframeCard: {
    marginTop: 4,
    backgroundColor: tones.sage.wash,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.sage.deep,
    padding: spacing.md,
  },
  reframeEyebrow: {
    fontFamily: font.bold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: colors.mist,
    marginBottom: 4,
  },
  reframeText: { fontFamily: font.semibold, fontStyle: 'italic', fontSize: 14, lineHeight: 20, color: colors.ink },
  footNote: {
    marginTop: spacing.xl,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
