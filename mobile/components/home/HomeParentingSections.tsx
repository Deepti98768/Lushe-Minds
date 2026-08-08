/* eslint-disable react-native/no-inline-styles */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text,
  TextInput, View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { api, Poll, PollResults, TrendingForumPost } from '@/src/api';
import { useAuth } from '@/src/auth';

// ============================================================
// 1. Meltdown SOS Banner
// ============================================================
export function MeltdownSosBanner() {
  const router = useRouter();
  return (
    <Pressable
      testID="home-sos-banner"
      onPress={() => router.push('/parents/sos-scripts' as any)}
      style={({ pressed }) => [
        styles.sosBanner,
        { transform: [{ scale: pressed ? 0.98 : 1 }] },
      ]}
    >
      <View style={styles.sosEmojiWrap}>
        <Text style={styles.sosEmoji}>🚨</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.sosTitle}>IS YOUR CHILD HAVING A MELTDOWN TODAY?</Text>
        <Text style={styles.sosSub}>
          Take a deep breath. You&apos;ve got this. Try any of these gentle, psychology-backed scripts to calm the storm — for your child and for you.
        </Text>
        <View style={styles.sosCtaRow}>
          <Text style={styles.sosCtaText}>Open Scripts →</Text>
        </View>
      </View>
    </Pressable>
  );
}

// ============================================================
// 2. Trending Forum Card
// ============================================================
export function TrendingForumCard() {
  const router = useRouter();
  const [posts, setPosts] = useState<TrendingForumPost[] | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.forumTrending(3);
        setPosts(r.posts);
      } catch {
        setPosts([]);
      }
    })();
  }, []);

  return (
    <View style={styles.trendingCard} testID="home-trending-forum">
      <View style={styles.trendingHead}>
        <Text style={styles.trendingEyebrow}>💬 TRENDING IN LM FORUM</Text>
      </View>
      {!posts ? (
        <ActivityIndicator color={colors.mist} style={{ marginVertical: spacing.md }} />
      ) : posts.length === 0 ? (
        <Text style={styles.trendingEmpty}>
          No expert-answered questions yet.{' '}
          <Text style={styles.trendingLinkInline} onPress={() => router.push('/(tabs)/forum' as any)}>
            Ask yours in LM Forum →
          </Text>
        </Text>
      ) : (
        posts.map((p) => (
          <Pressable
            key={p.id}
            testID={`trending-post-${p.id}`}
            onPress={() => router.push({ pathname: '/forum/[postId]', params: { postId: p.id } } as any)}
            style={({ pressed }) => [
              styles.trendingRow,
              { opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.trendingQ} numberOfLines={2}>🌷 {p.title}</Text>
              <Text style={styles.trendingA} numberOfLines={2}>
                👩‍⚕️ <Text style={styles.trendingABold}>{p.expert_reply.author_display}:</Text>{' '}
                {p.expert_reply.body_preview}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.mist} />
          </Pressable>
        ))
      )}
      <Pressable
        testID="trending-see-more"
        onPress={() => router.push('/(tabs)/forum' as any)}
        style={{ marginTop: 4, alignSelf: 'flex-start' }}
      >
        <Text style={styles.trendingLink}>See more questions in LM Forum →</Text>
      </Pressable>
    </View>
  );
}

// ============================================================
// 3. Daily Parent Poll
// ============================================================
export function DailyPollCard() {
  const { signedIn } = useAuth();
  const router = useRouter();
  const [poll, setPoll] = useState<Poll | null>(null);
  const [userVote, setUserVote] = useState<string | null>(null);
  const [results, setResults] = useState<PollResults | null>(null);
  const [totalVotes, setTotalVotes] = useState<number>(0);
  const [voting, setVoting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.pollsToday();
        setPoll(r.poll);
        setUserVote(r.user_vote ?? null);
        setResults(r.results ?? null);
        setTotalVotes(r.total_votes ?? 0);
      } catch {
        setPoll(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const onVote = useCallback(async (optionKey: string) => {
    if (!poll || voting || userVote) return;
    if (!signedIn) {
      router.push('/auth/welcome' as any);
      return;
    }
    setVoting(true);
    try {
      const r = await api.pollsVote(poll.id, optionKey);
      setUserVote(r.user_vote ?? null);
      setResults(r.results ?? null);
      setTotalVotes(r.total_votes ?? 0);
    } catch {
      // silent
    } finally {
      setVoting(false);
    }
  }, [poll, signedIn, userVote, voting, router]);

  if (loading) return null;
  if (!poll) return null;

  const voted = !!userVote;
  const votedLabel = poll.options.find((o) => o.key === userVote)?.label;

  return (
    <View style={styles.pollCard} testID="home-daily-poll">
      <Text style={styles.pollEyebrow}>📊 DAILY PARENT POLL</Text>
      <Text style={styles.pollQuestion}>{poll.question}</Text>

      <View style={styles.pollGrid}>
        {poll.options.map((opt) => {
          const isSelected = userVote === opt.key;
          const pct = results?.[opt.key]?.percentage ?? 0;
          return (
            <Pressable
              key={opt.key}
              testID={`poll-option-${opt.key}`}
              onPress={() => onVote(opt.key)}
              disabled={voted || voting}
              style={({ pressed }) => [
                styles.pollOptionWrap,
                {
                  opacity: !voted && pressed ? 0.85 : 1,
                  borderColor: isSelected ? tones.dustyLilac.deep : tones.dustyLilac.border,
                  backgroundColor: isSelected ? tones.dustyLilac.base : '#FFFFFF',
                },
              ]}
            >
              {voted ? (
                <PollBar percentage={pct} isSelected={isSelected} />
              ) : null}
              <View style={styles.pollOptionInner}>
                <Text style={[styles.pollOptionLabel, isSelected && { fontFamily: font.extrabold }]}>
                  {opt.label}
                </Text>
                {voted ? (
                  <Text style={styles.pollOptionPct}>{pct}%</Text>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.pollCaption}>
        {voted
          ? `You voted: ${votedLabel} · ${totalVotes} parents voted today`
          : 'Reset daily · Tap to vote & see how other parents feel'}
      </Text>
    </View>
  );
}

function PollBar({ percentage, isSelected }: { percentage: number; isSelected: boolean }) {
  const anim = React.useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: Math.max(0, Math.min(100, percentage)),
      duration: 700,
      useNativeDriver: false,
    }).start();
  }, [percentage, anim]);
  return (
    <Animated.View
      style={[
        styles.pollBar,
        {
          width: anim.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }),
          backgroundColor: isSelected ? tones.dustyLilac.deep : tones.dustyLilac.wash,
        },
      ]}
    />
  );
}

// ============================================================
// 4. 1-Minute Parenting Reflection
// ============================================================
export function ParentingReflectionCard() {
  const { signedIn } = useAuth();
  const router = useRouter();
  const [prompt, setPrompt] = useState<{ id: string; prompt: string } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.reflectionsToday();
        setPrompt(r.reflection);
      } catch {
        // ignore
      }
      if (signedIn) {
        try {
          const log = await api.reflectionsLogToday();
          if (log.log?.text) {
            setText(log.log.text);
            setSaved(true);
          }
        } catch {
          // ignore
        }
      }
    })();
  }, [signedIn]);

  const save = useCallback(async () => {
    if (!prompt || !text.trim()) return;
    if (!signedIn) {
      router.push('/auth/welcome' as any);
      return;
    }
    setBusy(true);
    try {
      await api.reflectionsLog(prompt.id, text.trim());
      setSaved(true);
      setExpanded(false);
    } catch {
      // ignore
    } finally {
      setBusy(false);
    }
  }, [prompt, router, signedIn, text]);

  if (!prompt) return null;

  return (
    <View style={styles.reflCard} testID="home-reflection">
      <Text style={styles.reflEyebrow}>🌸 TODAY&apos;S 1-MINUTE REFLECTION</Text>
      <Text style={styles.reflBody}>{prompt.prompt}</Text>

      {saved ? (
        <View style={styles.reflSavedRow}>
          <Ionicons name="checkmark-circle" size={16} color={tones.sage.deep} />
          <Text style={styles.reflSavedText}>Reflected ✓</Text>
        </View>
      ) : expanded ? (
        <>
          <TextInput
            testID="reflection-text"
            value={text}
            onChangeText={setText}
            placeholder="A private note to yourself…"
            placeholderTextColor={colors.mist}
            multiline
            numberOfLines={3}
            style={styles.reflInput}
          />
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 6 }}>
            <Pressable
              testID="reflection-save"
              onPress={save}
              disabled={busy || !text.trim()}
              style={[styles.reflSaveBtn, {
                backgroundColor: tones.sage.deep, borderColor: tones.sage.deep,
                opacity: busy || !text.trim() ? 0.55 : 1,
              }]}
            >
              {busy ? <ActivityIndicator color={colors.ink} /> : <Text style={styles.reflSaveText}>Save reflection</Text>}
            </Pressable>
            <Pressable
              testID="reflection-close"
              onPress={() => setExpanded(false)}
              style={styles.reflGhostBtn}
            >
              <Text style={styles.reflGhostText}>Cancel</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <Pressable
          testID="reflection-open"
          onPress={() => setExpanded(true)}
          style={styles.reflOpenBtn}
        >
          <Ionicons name="pencil" size={14} color={colors.ink} />
          <Text style={styles.reflOpenText}>Jot a private reflection</Text>
        </Pressable>
      )}
    </View>
  );
}

// ============================================================
// 5. LM Parents Corner Shortcut Pills
// ============================================================
const PARENTS_PILLS = [
  { emoji: '🧘', label: 'Stress Check', route: '/parents/stress-check' },
  { emoji: '📚', label: 'Age Guides', route: '/parents/age-guides' },
  { emoji: '🎯', label: 'Scripts', route: '/parents/scripts' },
  { emoji: '🌱', label: 'Milestones', route: '/parents/milestones' },
  { emoji: '💝', label: 'Connection Cards', route: '/parents/connection-card' },
] as const;

export function ParentsCornerPills() {
  const router = useRouter();
  const pulse = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const arrowTx = pulse.interpolate({ inputRange: [0, 1], outputRange: [0, 4] });
  const arrowOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] });

  return (
    <View testID="home-parents-pills" style={{ marginBottom: spacing.md }}>
      <Text style={styles.pillsCaption}>Tools for your parenting journey →</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.sm, paddingRight: spacing.md, alignItems: 'center' }}
      >
        {PARENTS_PILLS.map((p) => (
          <Pressable
            key={p.label}
            testID={`parents-pill-${p.label.toLowerCase().replace(/ /g, '-')}`}
            onPress={() => router.push(p.route as any)}
            style={({ pressed }) => [
              styles.pill,
              { transform: [{ scale: pressed ? 0.96 : 1 }] },
            ]}
          >
            <Text style={styles.pillEmoji}>{p.emoji}</Text>
            <Text style={styles.pillLabel}>{p.label}</Text>
          </Pressable>
        ))}
        <Animated.View
          testID="parents-pill-scroll-hint"
          style={[
            styles.scrollHint,
            { opacity: arrowOpacity, transform: [{ translateX: arrowTx }] },
          ]}
        >
          <Ionicons name="chevron-forward" size={20} color={tones.dustyLilac.deep} />
        </Animated.View>
      </ScrollView>
    </View>
  );
}

// ============================================================
// 6. Parenting Journey section divider
// ============================================================
export function ParentingJourneyDivider() {
  return (
    <View testID="parenting-journey-divider" style={styles.journeyWrap}>
      <View style={styles.journeyLine} />
      <Text style={styles.journeyTitle}>YOUR PARENTING JOURNEY</Text>
      <View style={styles.journeyLine} />
    </View>
  );
}

// ============================================================
// Styles
// ============================================================
const styles = StyleSheet.create({
  // SOS banner
  sosBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: '#FFC8A2', borderRadius: radius.xl, borderWidth: 1.5,
    borderColor: '#F09B72', padding: spacing.md, marginBottom: spacing.md,
    ...shadow.soft,
  },
  sosEmojiWrap: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#F09B72',
    alignItems: 'center', justifyContent: 'center',
  },
  sosEmoji: { fontSize: 22 },
  sosTitle: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink, lineHeight: 22 },
  sosSub: { fontFamily: font.semibold, fontSize: 12, color: colors.ink, opacity: 0.85, marginTop: 4, lineHeight: 17 },
  sosCtaRow: { marginTop: 8, alignSelf: 'flex-start' },
  sosCtaText: { fontFamily: font.bold, fontSize: 12.5, color: colors.ink, textDecorationLine: 'underline' },

  // Trending forum card
  trendingCard: {
    backgroundColor: tones.sky.wash, borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.sky.border, padding: spacing.lg, marginBottom: spacing.md,
    ...shadow.soft,
  },
  trendingHead: { marginBottom: spacing.sm },
  trendingEyebrow: {
    fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.ink, opacity: 0.75,
  },
  trendingRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.sky.border, padding: spacing.sm, marginBottom: 8,
  },
  trendingQ: { fontFamily: font.extrabold, fontSize: 13.5, color: colors.ink, lineHeight: 19 },
  trendingA: { fontFamily: font.regular, fontSize: 12, color: colors.ink, opacity: 0.85, marginTop: 4, lineHeight: 17 },
  trendingABold: { fontFamily: font.bold, opacity: 1 },
  trendingLink: {
    fontFamily: font.bold, fontSize: 12.5, color: colors.ink, textDecorationLine: 'underline',
  },
  trendingLinkInline: { fontFamily: font.bold, color: colors.ink, textDecorationLine: 'underline' },
  trendingEmpty: { fontFamily: font.semibold, fontSize: 13, color: colors.ink, opacity: 0.75, marginVertical: spacing.sm },

  // Poll card
  pollCard: {
    backgroundColor: tones.dustyLilac.wash, borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.dustyLilac.border, padding: spacing.lg, marginBottom: spacing.md,
    ...shadow.soft,
  },
  pollEyebrow: {
    fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.ink, opacity: 0.75, marginBottom: 6,
  },
  pollQuestion: { fontFamily: font.extrabold, fontSize: 16, color: colors.ink, lineHeight: 22, marginBottom: spacing.md },
  pollGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pollOptionWrap: {
    flexBasis: '48%', flexGrow: 1, minHeight: 46,
    borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden',
    justifyContent: 'center',
  },
  pollBar: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  pollOptionInner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 12, paddingVertical: 10, gap: 8,
  },
  pollOptionLabel: { fontFamily: font.bold, fontSize: 13, color: colors.ink, flex: 1 },
  pollOptionPct: { fontFamily: font.extrabold, fontSize: 12, color: colors.ink },
  pollCaption: {
    marginTop: 10, fontFamily: font.semibold, fontSize: 11.5, color: colors.mist,
    fontStyle: 'italic', textAlign: 'center',
  },

  // Reflection
  reflCard: {
    backgroundColor: tones.blush.wash, borderRadius: radius.xl, borderWidth: 1,
    borderColor: tones.blush.border, padding: spacing.lg, marginBottom: spacing.md,
    ...shadow.soft,
  },
  reflEyebrow: {
    fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.ink, opacity: 0.75, marginBottom: 6,
  },
  reflBody: {
    fontFamily: font.semibold, fontStyle: 'italic', fontSize: 15, lineHeight: 22, color: colors.ink,
    marginBottom: spacing.sm,
  },
  reflInput: {
    backgroundColor: '#FFFFFF', borderRadius: radius.lg, borderWidth: 1,
    borderColor: tones.blush.border, padding: spacing.sm,
    fontFamily: font.regular, fontSize: 13, color: colors.ink, minHeight: 70, textAlignVertical: 'top',
  },
  reflOpenBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 999, backgroundColor: '#FFFFFF',
    borderWidth: 1, borderColor: tones.blush.border,
  },
  reflOpenText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  reflSaveBtn: { flex: 1, paddingVertical: 10, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center' },
  reflSaveText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  reflGhostBtn: {
    paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.pill,
    borderWidth: 1, borderColor: tones.blush.border, backgroundColor: '#FFFFFF',
  },
  reflGhostText: { fontFamily: font.semibold, fontSize: 12, color: colors.ink },
  reflSavedRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reflSavedText: { fontFamily: font.bold, fontSize: 13, color: tones.sage.deep },

  // Parents pills
  pillsCaption: {
    fontFamily: font.bold, fontSize: 11, letterSpacing: 1.2, color: colors.mist,
    marginBottom: 6, textTransform: 'uppercase',
  },
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: tones.mint.base, borderColor: tones.mint.deep,
    borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10,
    ...shadow.soft,
  },
  pillEmoji: { fontSize: 16 },
  pillLabel: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
  scrollHint: {
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: tones.dustyLilac.wash,
    borderWidth: 1, borderColor: tones.dustyLilac.border,
  },

  // Parenting Journey divider
  journeyWrap: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    marginTop: spacing.md, marginBottom: spacing.md,
  },
  journeyLine: {
    flex: 1, height: 1,
    backgroundColor: tones.dustyLilac.deep, opacity: 0.35,
  },
  journeyTitle: {
    fontFamily: font.extrabold, fontSize: 12, letterSpacing: 1.6,
    color: colors.ink, opacity: 0.75,
  },
});
