import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { AuthUser } from '@/src/api';
import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';

type Props = { user: AuthUser };

const UPCOMING = [
  { emoji: '📅', title: 'Session calendar', body: 'View, accept, and reschedule client bookings.' },
  { emoji: '💬', title: 'Client chat', body: 'Reply to messages from clients between sessions.' },
  { emoji: '📁', title: 'Client notes', body: 'Private, encrypted notes with structured templates.' },
  { emoji: '💳', title: 'Payouts & earnings', body: 'Track sessions billed and next payout date.' },
];

export default function TherapistHome({ user }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const initial = (user.first_name?.[0] ?? '').toUpperCase() || '🌷';
  const fullName = `${user.first_name}${user.last_name ? ' ' + user.last_name : ''}`.trim();

  return (
    <LinearGradient
      colors={[tones.cream.base, tones.lavender.wash, tones.blush.wash]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      <ScrollView
        testID="therapist-home"
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.lg,
          paddingBottom: spacing.xxl,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Brand + avatar */}
        <View style={styles.brandRow}>
          <View style={[styles.brandDot, { backgroundColor: tones.lavender.deep }]} />
          <Text style={styles.wordmark} numberOfLines={1} adjustsFontSizeToFit>
            LUSHE MINDS
          </Text>
          <View style={{ flex: 1 }} />
          <Pressable
            testID="therapist-avatar"
            onPress={() => router.push('/auth/profile' as any)}
            style={[styles.avatarCircle, { backgroundColor: tones.lavender.base, borderColor: tones.lavender.deep }]}
          >
            <Text style={styles.avatarInitials}>{initial}</Text>
          </Pressable>
        </View>

        <Text style={styles.slogan}>Practitioner workspace · early preview</Text>

        {/* Greeting card */}
        <View
          style={[
            styles.greetingCard,
            { backgroundColor: tones.lavender.base, borderColor: tones.lavender.deep },
          ]}
        >
          <Text style={styles.hello}>Welcome back,</Text>
          <Text style={styles.name} testID="therapist-greeting-name">
            {fullName || 'Specialist'}
          </Text>
          <Text style={styles.greetingBody}>
            Your full therapist workspace is on the way. In the meantime, you can still browse
            services, specialists, and self-care exactly as clients see them.
          </Text>
        </View>

        {/* Coming soon list */}
        <Text style={styles.eyebrow}>COMING IN PHASE 6</Text>
        <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
          {UPCOMING.map((item) => (
            <View
              key={item.title}
              style={[
                styles.upcomingRow,
                { backgroundColor: '#FFFFFF', borderColor: tones.lavender.border },
              ]}
              testID={`therapist-upcoming-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
            >
              <View
                style={[
                  styles.upcomingEmojiBubble,
                  { backgroundColor: tones.lavender.wash, borderColor: tones.lavender.deep },
                ]}
              >
                <Text style={styles.upcomingEmoji}>{item.emoji}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.upcomingTitle}>{item.title}</Text>
                <Text style={styles.upcomingBody}>{item.body}</Text>
              </View>
              <Ionicons name="hourglass-outline" size={16} color={colors.mist} />
            </View>
          ))}
        </View>

        {/* Quick nav */}
        <Text style={[styles.eyebrow, { marginTop: spacing.xl }]}>QUICK LOOK</Text>
        <View style={styles.quickRow}>
          <Pressable
            testID="therapist-quick-services"
            onPress={() => router.push('/(tabs)/services')}
            style={[styles.quickCard, { backgroundColor: tones.mint.base, borderColor: tones.mint.deep }]}
          >
            <Text style={styles.quickEmoji}>🌿</Text>
            <Text style={styles.quickTitle}>Services</Text>
          </Pressable>
          <Pressable
            testID="therapist-quick-specialists"
            onPress={() => router.push('/(tabs)/specialists')}
            style={[styles.quickCard, { backgroundColor: tones.blush.base, borderColor: tones.blush.deep }]}
          >
            <Text style={styles.quickEmoji}>💗</Text>
            <Text style={styles.quickTitle}>Specialists</Text>
          </Pressable>
          <Pressable
            testID="therapist-quick-selfcare"
            onPress={() => router.push('/(tabs)/selfcare')}
            style={[styles.quickCard, { backgroundColor: tones.dustyLilac.base, borderColor: tones.dustyLilac.deep }]}
          >
            <Text style={styles.quickEmoji}>🪷</Text>
            <Text style={styles.quickTitle}>Self Care</Text>
          </Pressable>
        </View>

        <Text style={styles.footNote}>
          Nothing to action just yet — bookings, chat, and notes arrive in Phase 6.
        </Text>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: 6 },
  brandDot: { width: 16, height: 16, borderRadius: 999 },
  wordmark: {
    fontFamily: font.extrabold,
    fontSize: 26,
    letterSpacing: 3,
    color: colors.ink,
    flexShrink: 1,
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
  slogan: {
    fontFamily: font.semibold,
    fontSize: 12,
    color: colors.mist,
    marginLeft: spacing.md + 8,
    marginBottom: spacing.lg,
  },
  greetingCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing.lg,
    marginBottom: spacing.xl,
    ...shadow.soft,
  },
  hello: { fontFamily: font.semibold, fontSize: 13, color: colors.mist, letterSpacing: 0.4 },
  name: {
    fontFamily: font.extrabold,
    fontSize: 24,
    color: colors.ink,
    marginTop: 2,
    marginBottom: spacing.sm,
  },
  greetingBody: {
    fontFamily: font.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    opacity: 0.85,
  },
  eyebrow: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.8,
    color: colors.mist,
  },
  upcomingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
  },
  upcomingEmojiBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingEmoji: { fontSize: 18, lineHeight: 22 },
  upcomingTitle: { fontFamily: font.bold, fontSize: 14, color: colors.ink },
  upcomingBody: {
    fontFamily: font.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.ink,
    opacity: 0.75,
    marginTop: 2,
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  quickCard: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 84,
  },
  quickEmoji: { fontSize: 24, lineHeight: 28 },
  quickTitle: { fontFamily: font.bold, fontSize: 13, color: colors.ink, marginTop: 4 },
  footNote: {
    marginTop: spacing.xl,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    textAlign: 'center',
  },
});
