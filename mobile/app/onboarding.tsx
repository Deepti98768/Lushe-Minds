import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated, Dimensions, Easing, Pressable, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';

import { markOnboardingSeen } from '@/src/onboardingStore';
import { tones, colors, spacing, font, Tone } from '@/src/theme';

type Slide = {
  key: string;
  title: string;
  subtitle: string;
  emoji: string;
  tone: Tone;
  gradient: [string, string];
  motion: 'fade' | 'slide-up' | 'scale';
};

const SLIDES: Slide[] = [
  {
    key: 'welcome',
    title: 'Welcome to\nLushe Minds',
    subtitle: 'Mindful parenting & emotional wellness in one place',
    emoji: '🪷',
    tone: 'lavender',
    gradient: ['#F1EBFB', '#E6E0F8'],
    motion: 'fade',
  },
  {
    key: 'track',
    title: 'Track. Learn.\nThrive.',
    subtitle: 'Daily mood tracking, parenting insights, and a community of parents like you',
    emoji: '💛',
    tone: 'butter',
    gradient: ['#FFFBE8', '#FFF3B0'],
    motion: 'slide-up',
  },
  {
    key: 'companion',
    title: 'Your Wellness\nCompanion',
    subtitle: 'Shop curated tools. Subscribe to LM Plus. Join conversations that matter.',
    emoji: '🌿',
    tone: 'mint',
    gradient: ['#E9F5E1', '#CDEAC0'],
    motion: 'scale',
  },
];

const SCREEN = Dimensions.get('window');

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [idx, setIdx] = useState(0);
  const slide = SLIDES[idx];

  // Animation refs — reset each time the slide changes.
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(24)).current;
  const scale = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    opacity.setValue(0);
    translateY.setValue(24);
    scale.setValue(0.9);
    const parts: Animated.CompositeAnimation[] = [
      Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true, easing: Easing.out(Easing.ease) }),
    ];
    if (slide.motion === 'slide-up') {
      parts.push(Animated.timing(translateY, { toValue: 0, duration: 550, useNativeDriver: true, easing: Easing.out(Easing.cubic) }));
    } else if (slide.motion === 'scale') {
      parts.push(Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 6, tension: 90 }));
    }
    Animated.stagger(180, parts).start();
  }, [idx, opacity, translateY, scale, slide.motion]);

  const finish = async () => {
    await markOnboardingSeen();
    router.replace('/(tabs)' as any);
  };

  const next = () => {
    if (idx < SLIDES.length - 1) setIdx(idx + 1);
    else finish();
  };

  const skip = () => finish();

  const animatedStyle = useMemo(() => {
    switch (slide.motion) {
      case 'slide-up': return { opacity, transform: [{ translateY }] };
      case 'scale':    return { opacity, transform: [{ scale }] };
      default:         return { opacity };
    }
  }, [slide.motion, opacity, translateY, scale]);

  return (
    <View style={styles.container} testID={`onboarding-slide-${idx + 1}`}>
      <LinearGradient colors={slide.gradient} style={StyleSheet.absoluteFill} />

      {/* Skip */}
      <View style={[styles.topRow, { paddingTop: insets.top + spacing.md, paddingHorizontal: spacing.lg }]}>
        <View />
        <Pressable onPress={skip} hitSlop={12} testID="onboarding-skip">
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      {/* Body — tap anywhere except CTA to advance */}
      <Pressable style={styles.tapArea} onPress={next} testID="onboarding-tap-area">
        <View style={styles.center}>
          {/* Illustration blob */}
          <View style={[styles.blobOuter, { backgroundColor: tones[slide.tone].base, borderColor: tones[slide.tone].deep }]}>
            <View style={[styles.blobInner, { backgroundColor: tones[slide.tone].wash, borderColor: tones[slide.tone].border }]}>
              <Text style={styles.blobEmoji}>{slide.emoji}</Text>
            </View>
          </View>

          <Animated.View style={[styles.textBlock, animatedStyle]}>
            <Text style={styles.title}>{slide.title}</Text>
            <Text style={styles.subtitle}>{slide.subtitle}</Text>
          </Animated.View>

          {/* Pagination dots */}
          <View style={styles.dotsRow} testID="onboarding-dots">
            {SLIDES.map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  i === idx && { backgroundColor: colors.ink, width: 22 },
                ]}
              />
            ))}
          </View>
        </View>
      </Pressable>

      {/* CTA — only on last slide */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg, paddingHorizontal: spacing.lg }]}>
        {idx === SLIDES.length - 1 ? (
          <Animated.View style={animatedStyle}>
            <Pressable onPress={finish} testID="onboarding-get-started" style={styles.cta}>
              <LinearGradient
                colors={['#F4BEC3', '#E6E0F8']}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFillObject}
              />
              <Text style={styles.ctaText}>Get Started</Text>
              <Text style={styles.ctaArrow}>→</Text>
            </Pressable>
          </Animated.View>
        ) : (
          <Pressable onPress={next} testID="onboarding-next" hitSlop={10}>
            <Text style={styles.nextText}>Tap anywhere to continue</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  skipText: { fontFamily: font.bold, fontSize: 13, color: colors.mist },
  tapArea: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl },
  blobOuter: {
    width: SCREEN.width * 0.5, height: SCREEN.width * 0.5,
    borderRadius: SCREEN.width * 0.25,
    borderWidth: 2, alignItems: 'center', justifyContent: 'center',
    marginBottom: spacing.xl,
    shadowColor: '#3D3B4B', shadowOpacity: 0.08, shadowRadius: 24, shadowOffset: { width: 0, height: 12 },
  },
  blobInner: {
    width: '78%', height: '78%', borderRadius: 999,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  blobEmoji: { fontSize: 78 },
  textBlock: { alignItems: 'center' },
  title: {
    fontFamily: font.extrabold, fontSize: 34, lineHeight: 40, color: colors.ink,
    textAlign: 'center', letterSpacing: 0.5,
  },
  subtitle: {
    fontFamily: font.regular, fontSize: 15, lineHeight: 22, color: colors.ink,
    opacity: 0.8, textAlign: 'center', marginTop: spacing.md, maxWidth: 320,
  },
  dotsRow: { flexDirection: 'row', gap: 6, marginTop: spacing.xl },
  dot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: colors.mist, opacity: 0.4,
  },
  footer: { paddingTop: spacing.md, alignItems: 'center' },
  nextText: { fontFamily: font.sansRegular, fontSize: 12, color: colors.mist, fontStyle: 'italic' },
  cta: {
    paddingHorizontal: 28, paddingVertical: 16, borderRadius: 999,
    flexDirection: 'row', alignItems: 'center', gap: 10,
    overflow: 'hidden',
    shadowColor: '#3D3B4B', shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 8 },
  },
  ctaText: { fontFamily: font.extrabold, fontSize: 16, letterSpacing: 0.8, color: colors.ink },
  ctaArrow: { fontFamily: font.extrabold, fontSize: 18, color: colors.ink },
});
