import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

type Bracket = { key: string; label: string; emoji: string };

const BRACKETS: Bracket[] = [
  { key: 'toddlers', label: 'Toddlers 2-5', emoji: '🧸' },
  { key: 'early', label: 'Early Childhood 6-9', emoji: '🎨' },
  { key: 'preteens', label: 'Pre-Teens 10-13', emoji: '🌱' },
  { key: 'teens', label: 'Teens 14+', emoji: '🎧' },
];

const TIPS: Record<string, string[]> = {
  toddlers: [
    '🧠 Big feelings, small brain: tantrums are their nervous system, not their character.',
    '🫂 Connect before you correct — a 10-second hug rewires resistance.',
    '🎨 Redirect, don\u2019t reason: distraction works far better than logic at this age.',
    '🧸 Predictable routines are more soothing than perfect words.',
    '🗣️ Narrate their feelings: \u201CYou\u2019re sad the toy is gone\u201D helps their brain learn to name them.',
    '⏱️ Give a 2-minute warning before transitions — surprise is what triggers most meltdowns.',
    '🎶 Song beats a scolding: turning brushing teeth into a jingle is a cooperation hack.',
    '🌡️ Hunger, sleep, thirst — check the body first, then the behaviour.',
    '👀 Get eye-level: kneel down before asking or correcting.',
    '🤲 Offer two acceptable choices (\u201Cred cup or blue cup?\u201D) to protect their autonomy.',
    '📵 Screens over-stimulate the toddler brain fast. Short bursts, not marathons.',
    '💤 Overtired = more tantrums. Guard sleep like it\u2019s a superpower.',
    '🎢 Emotions rise like waves and pass. Your calm is their anchor.',
    '🛁 Add a \u201Ccalm-down corner\u201D with pillows and books — not a punishment spot.',
    '💗 Roughhousing (with rules) releases stress and builds trust.',
    '🧺 Include them in small chores. They love to help; competence builds later.',
    '🪞 They copy your tone before your words. Model the voice you want to hear back.',
    '🌈 Feelings are not naughty. Behaviours can be. Separate the two out loud.',
    '📖 Read the same book 20 times. Repetition = safety = language.',
    '🤗 A hug can regulate a toddler faster than any lecture.',
    '🧊 If they\u2019re hitting, hold their hands gently and say \u201CI won\u2019t let you hit.\u201D',
    '🎯 Praise the effort (\u201CYou tried!\u201D) more than the outcome (\u201CGood job\u201D).',
    '💬 Keep instructions to 5 words or fewer when they\u2019re upset.',
  ],
  early: [
    '📚 Curiosity is regulation: turn \u201Cwhy?\u201D questions into shared exploration.',
    '⏳ They can wait for something they choose; less so for what\u2019s imposed.',
    '🎭 Watch for the feeling behind the behavior — anger often masks fear.',
    '⭐ Praise the effort, not the label (\u201Cyou worked hard\u201D beats \u201Cyou\u2019re so smart\u201D).',
    '🤝 Include them in small decisions — it builds ownership over cooperation.',
    '📝 Write a simple morning checklist together. Autonomy > nagging.',
    '🧩 Board games teach turn-taking, losing gracefully, and honest talk.',
    '💬 The car ride is a magical listening zone — no eye contact, less pressure.',
    '🥪 Involve them in cooking. Kids who cook, eat.',
    '🎨 Give them time for unstructured, boring play. That\u2019s where creativity lives.',
    '🏫 Ask \u201Ctell me one funny thing that happened\u201D instead of \u201Chow was school\u201D.',
    '📵 Screens right before bed disrupt melatonin. Aim for 60 minutes screen-free before sleep.',
    '💤 9-11 hours of sleep is still developmentally essential at this age.',
    '🎧 Music is a mood regulator. Build a family calm-down playlist.',
    '👥 Peer approval starts to matter. Stay curious about their friend dynamics.',
    '🌱 Let them fail small things — homework mistakes, spilled milk. Recovery is the lesson.',
    '🧑‍🎓 Homework battles are usually about connection, not the content.',
    '💌 Little notes in their lunchbox land as pure love.',
    '🐣 Give them a small responsibility they own — a plant, a pet chore, laundry.',
    '📖 Read together even after they can read alone. It stays magical for a while.',
    '🤔 Ask \u201Cwhat do you think?\u201D before offering your opinion.',
    '🧘 Teach a 3-breath reset. Kids this age love a physical calming ritual.',
    '💗 Physical affection is still huge. Don\u2019t assume they\u2019re \u201Ctoo old for hugs.\u201D',
  ],
  preteens: [
    '🫧 Emotional privacy matters — ask \u201Cwant a listener or a fixer?\u201D before advising.',
    '🌱 They pull away because they\u2019re growing, not rejecting you.',
    '🚪 A closed door isn\u2019t rejection — it\u2019s a request for space, honored is love.',
    '📱 Boundaries around tech land better when you use them alongside them.',
    '💬 The car ride is a magical listening zone — no eye contact, less pressure.',
    '🧠 Their prefrontal cortex is a construction zone. Impulse ≠ intent.',
    '👥 Belonging is oxygen. Never mock their friendships or crushes.',
    '🎯 Focus on the pattern, not each incident. Nagging drives disconnection.',
    '🕰️ Sleep is regressing — insist on device-free bedrooms at night.',
    '🧴 Bodies are changing. Answer their questions like it\u2019s a normal Wednesday.',
    '📚 Advocate for their teachers privately; represent them fairly at home.',
    '💗 Repair after conflict. \u201CI\u2019m sorry I raised my voice\u201D is a masterclass.',
    '🎧 Ask about their music. Really listen to a song they love.',
    '💭 Journalling can be a private outlet. Gift them a nice notebook.',
    '🎭 Big emotions often show up as sarcasm. Look past the tone.',
    '🍔 They eat like small athletes. Keep protein and fruit easy to grab.',
    '🧭 Values > rules. Talk out loud about why your family does what it does.',
    '🪞 They\u2019re watching how you treat yourself. Speak kindly about your body.',
    '🕹️ Game with them once a week. Play is a stealth conversation zone.',
    '🌍 Their world is bigger than school. Ask about the world, not just the marks.',
    '🚫 Never tease them about crushes or bodies. Trust is fragile at this age.',
    '💤 Overwhelm = shorter fuse. Watch the sleep, food, and phone diet.',
  ],
  teens: [
    '🌉 Connection > correction. Curiosity > control.',
    '🎧 Meet them in their world (music, games) before asking them into yours.',
    '🕰️ Their brains fully mature at 25 — short attention spans are biology, not defiance.',
    '🗣️ Listen without solving. Sometimes they just need to think out loud.',
    '🌊 Trust and autonomy grow together — offer more of both, in small steps.',
    '🤝 Negotiate rules together where you can. Ownership drives compliance.',
    '🚪 Their room is their sanctuary. Knock, always.',
    '📱 Model your own phone boundaries — they read the room, not the rulebook.',
    '💗 One safe, non-judgmental adult can change the trajectory of a teen\u2019s life.',
    '💬 Text them mid-day sometimes. Low-pressure warmth lands well.',
    '🥗 Notice appetite shifts. They can signal mood, stress, or body-image struggles.',
    '💤 Teen brains need 8-10 hours of sleep. Guard the weekend catch-up.',
    '🧠 Ask about their internal world, not just their schedule.',
    '🎯 Praise character, not just achievement (\u201CI saw you help him — that took heart\u201D).',
    '👨‍👩‍👧 Have one no-phone dinner a week. Non-negotiable.',
    '💌 Write them a letter now and then. They\u2019ll keep it.',
    '💵 Teach money basics: budgeting, saving, the cost of your family\u2019s life.',
    '🚗 Long drives = long conversations. Fill up the tank on purpose.',
    '🌱 Let them fail small before they can succeed big.',
    '💗 Say \u201CI\u2019m proud of you\u201D out loud, more often than you think you should.',
    '🧭 Talk consent — in friendships, in relationships, in tech and body autonomy.',
    '📵 If they\u2019re withdrawing sharply, get support. Sooner is always kinder.',
  ],
};

export default function AgeGuidesScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [active, setActive] = useState<string>('toddlers');

  return (
    <View
      style={[styles.container, { paddingTop: insets.top + spacing.md, backgroundColor: tones.sky.wash }]}
      testID="age-guides-screen"
    >
      <Stack.Screen options={{ title: 'Age-Based Behavior Guides' }} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        <Pressable testID="age-back" onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={20} color={colors.ink} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.h1}>Age-Based Behavior Guides 🧩</Text>
        <Text style={styles.sub}>
          Bite-sized psychology tips for each stage. Tap a bracket to explore.
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {BRACKETS.map((b) => {
            const selected = active === b.key;
            return (
              <Pressable
                key={b.key}
                testID={`age-chip-${b.key}`}
                onPress={() => setActive(b.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: selected ? tones.sky.deep : '#FFFFFF',
                    borderColor: selected ? tones.sky.deep : tones.sky.border,
                  },
                ]}
              >
                <Text style={styles.chipEmoji}>{b.emoji}</Text>
                <Text style={styles.chipText}>{b.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={{ gap: spacing.md, marginTop: spacing.md }}>
          <Text style={styles.counter} testID="age-tips-counter">
            Showing {TIPS[active].length} tips
          </Text>
          {TIPS[active].map((tip, i) => (
            <View key={i} style={styles.tipCard} testID={`age-tip-${active}-${i}`}>
              <Text style={styles.tipText}>{tip}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.footNote}>
          Every child is unique. These are gentle patterns, not rules.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: spacing.sm },
  backText: { fontFamily: font.semibold, fontSize: 14, color: colors.ink },
  h1: { fontFamily: font.extrabold, fontSize: 26, color: colors.ink },
  sub: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.mist, marginTop: 4 },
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
  counter: {
    fontFamily: font.semibold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.mist,
    textTransform: 'uppercase',
  },
  tipCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: tones.sky.border,
    padding: spacing.md,
    ...shadow.soft,
  },
  tipText: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20, color: colors.ink },
  footNote: {
    marginTop: spacing.xl,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});
