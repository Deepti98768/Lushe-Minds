import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { tones, colors, spacing, font, Tone } from '@/src/theme';
import { getTodaysQuote } from '@/constants/quotes';

// Rotate the pastel accent per app-open so it always feels fresh.
const TONE_POOL: Tone[] = ['blush', 'mint', 'lavender', 'sky', 'apricot', 'dustyLilac'];
// Pixels per second for the crawl, slow, meditative pace.
const PX_PER_SEC = 40;

export default function MarqueeTicker() {
  const tone: Tone = useMemo(
    () => TONE_POOL[Math.floor(Math.random() * TONE_POOL.length)],
    [],
  );
  const t = tones[tone];

  // Today's quote, global (dayOfYear % 50). Repeat many times so the row is
  // wide enough that the seamless loop never runs out.
  const quote = useMemo(() => getTodaysQuote(), []);
  const line = useMemo(() => `${quote}   ·   `.repeat(10), [quote]);

  const anim = useRef(new Animated.Value(0)).current;
  const [halfWidth, setHalfWidth] = useState(0);

  useEffect(() => {
    if (halfWidth <= 0) return;
    // Reset to 0 and animate to -halfWidth, then loop seamlessly. Because the
    // two copies below are identical side-by-side, at -halfWidth we're at the
    // exact same visual position as 0, hence a perfectly continuous crawl.
    anim.setValue(0);
    const duration = Math.max(8000, (halfWidth / PX_PER_SEC) * 1000);
    const loop = Animated.loop(
      Animated.timing(anim, {
        toValue: -halfWidth,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [anim, halfWidth]);

  return (
    <View
      testID="home-marquee"
      style={[
        styles.wrap,
        { backgroundColor: 'rgba(255,255,255,0.85)', borderColor: t.border },
      ]}
    >
      <View style={styles.mask}>
        <Animated.View
          style={{ flexDirection: 'row', transform: [{ translateX: anim }] }}
        >
          {/* Copy A, measure its width to know one "loop distance". Single-line
              forced so the Text cannot wrap into multiple visual rows, which
              previously looked like two messages moving in opposite directions
              on some Android devices. */}
          <View style={{ flexShrink: 0 }} onLayout={(e) => setHalfWidth(e.nativeEvent.layout.width)}>
            <Text numberOfLines={1} ellipsizeMode="clip" style={[styles.text, { color: colors.ink }]}>
              {line}
            </Text>
          </View>
          {/* Copy B, identical, sits immediately after A for seamless wrap */}
          <View style={{ flexShrink: 0 }}>
            <Text numberOfLines={1} ellipsizeMode="clip" style={[styles.text, { color: colors.ink }]}>
              {line}
            </Text>
          </View>
        </Animated.View>
      </View>
      {/* Fade edges, subtle */}
      <View pointerEvents="none" style={[styles.edgeLeft, { backgroundColor: 'rgba(255,255,255,0.85)' }]} />
      <View pointerEvents="none" style={[styles.edgeRight, { backgroundColor: 'rgba(255,255,255,0.85)' }]} />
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
  edgeLeft: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 16, opacity: 0.6 },
  edgeRight: { position: 'absolute', right: 0, top: 0, bottom: 0, width: 16, opacity: 0.6 },
});
