import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { tones, colors, spacing, font, Tone } from '@/src/theme';

const AFFIRMATIONS = [
  'You are doing better than you think ✨',
  'One breath at a time',
  'Your feelings are valid',
  'Small steps count',
  'Rest is productive too',
  'Nurture yourself gently 💫',
];

// Rotate the pastel accent per app-open so it always feels fresh.
const TONE_POOL: Tone[] = ['blush', 'mint', 'lavender', 'sky', 'apricot', 'dustyLilac'];

export default function MarqueeTicker() {
  const tone: Tone = useMemo(
    () => TONE_POOL[Math.floor(Math.random() * TONE_POOL.length)],
    [],
  );
  const t = tones[tone];

  // Build one long string separated by soft dots.
  const line = AFFIRMATIONS.join('   ·   ') + '   ·   ';
  // Duplicate so we can loop seamlessly.
  const doubled = line + line;

  const anim = useRef(new Animated.Value(0)).current;
  const textWidthRef = useRef(0);

  useEffect(() => {
    // start the loop once we know the width
    const id = setInterval(() => {
      if (textWidthRef.current > 0) {
        clearInterval(id);
        const distance = textWidthRef.current / 2; // one full copy
        Animated.loop(
          Animated.timing(anim, {
            toValue: -distance,
            duration: Math.max(12000, distance * 40),
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        ).start();
      }
    }, 60);
    return () => clearInterval(id);
  }, [anim]);

  return (
    <View
      testID="home-marquee"
      style={[
        styles.wrap,
        { backgroundColor: t.wash, borderColor: t.border },
      ]}
    >
      <View style={styles.mask}>
        <Animated.View
          style={{
            flexDirection: 'row',
            transform: [{ translateX: anim }],
          }}
          onLayout={(e) => {
            textWidthRef.current = e.nativeEvent.layout.width;
          }}
        >
          <Text style={[styles.text, { color: colors.ink }]} numberOfLines={1}>
            {doubled}
          </Text>
        </Animated.View>
      </View>
      {/* Fade edges — subtle */}
      <View pointerEvents="none" style={[styles.edgeLeft, { backgroundColor: t.wash }]} />
      <View pointerEvents="none" style={[styles.edgeRight, { backgroundColor: t.wash }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 30,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  mask: { flex: 1, justifyContent: 'center', overflow: 'hidden' },
  text: {
    fontFamily: font.semibold,
    fontSize: 12,
    lineHeight: 16,
    paddingHorizontal: spacing.md,
  },
  edgeLeft: {
    position: 'absolute',
    left: 0, top: 0, bottom: 0, width: 16, opacity: 0.6,
  },
  edgeRight: {
    position: 'absolute',
    right: 0, top: 0, bottom: 0, width: 16, opacity: 0.6,
  },
});
