import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';

import { tones, colors, spacing, font, radius, shadow } from '@/src/theme';
import { pickDailySlice, todayLocalYMD } from '@/src/dailyPick';

const MESSAGES: string[] = [
  'You are doing beautifully today 🌸',
  'This too shall pass 🍃',
  'Small kindness to yourself changes everything 💛',
  'Your effort matters, even when nobody sees it ✨',
  'Rest is a form of self-love 🕊️',
  'You are enough, exactly as you are 🌷',
  'Your child sees your love, even in the hard moments 💗',
  'Slow is still moving forward 🌿',
  'Your softness is a strength, not a weakness 🌸',
  'Today, one small step is enough 🌱',
  'You do not have to earn your rest 🍵',
  'Your calm is your child\u2019s safest place 🤍',
  'Being a good parent is not being a perfect one 💫',
  'You can begin again, right now 🌅',
  'Your feelings are welcome here 🪷',
  'You matter, not just what you do for others 💖',
  'A little kindness to yourself is not selfish 🌼',
  'You are allowed to change your mind 🌊',
  'Breathe. You have made it through every hard day so far ☁️',
  'Your presence is more precious than perfection 🌸',
  'It\u2019s okay to ask for help. That\u2019s courage, not weakness 🤲',
  'Progress can be quiet. Trust it 🌾',
  'You are more resilient than the last hour tried to convince you 🌤️',
  'Some days, showing up is the whole win 🌷',
  'You are gently held, even when it does not feel like it 🤍',
  'Your softness makes the world a warmer place 🌸',
  'Give yourself the same grace you give your child 💛',
  'The best gift you can give your family is a rested you 🌙',
  'You are learning as you love. That\u2019s allowed 🌱',
  'You are not behind. You are exactly where you\u2019re meant to be 🌸',
];

const REVEAL_KEY_PREFIX = 'emotional_card_revealed_';

export default function EmotionalCardOfDay() {
  const dateKey = useMemo(() => todayLocalYMD(), []);
  const todaysMessage = useMemo(() => pickDailySlice(MESSAGES, 1, 37)[0], [dateKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const [revealed, setRevealed] = useState(false);
  const [current, setCurrent] = useState<string>(todaysMessage);
  const [hydrated, setHydrated] = useState(false);
  const flip = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(`${REVEAL_KEY_PREFIX}${dateKey}`);
        if (raw === '1') {
          setRevealed(true);
          flip.setValue(1);
        }
      } catch {
        // ignore
      } finally {
        setHydrated(true);
      }
    })();
  }, [dateKey, flip]);

  const runFlip = useCallback(
    (toValue: number) => {
      Animated.timing(flip, {
        toValue,
        duration: 500,
        useNativeDriver: true,
      }).start();
    },
    [flip],
  );

  const onReveal = useCallback(async () => {
    setRevealed(true);
    runFlip(1);
    try {
      await AsyncStorage.setItem(`${REVEAL_KEY_PREFIX}${dateKey}`, '1');
    } catch {
      // ignore
    }
  }, [dateKey, runFlip]);

  const onShuffle = useCallback(() => {
    // Random message different from current when possible
    if (MESSAGES.length <= 1) return;
    let next = current;
    let tries = 0;
    while (next === current && tries < 5) {
      next = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
      tries += 1;
    }
    setCurrent(next);
    if (!revealed) {
      onReveal();
    }
  }, [current, revealed, onReveal]);

  const backOpacity = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0, 0] });
  const frontOpacity = flip.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] });
  const backRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  const frontRotate = flip.interpolate({ inputRange: [0, 1], outputRange: ['180deg', '360deg'] });

  return (
    <View style={styles.wrap} testID="emotional-card-of-day">
      <Text style={styles.eyebrow}>EMOTIONAL CARD OF THE DAY</Text>

      <View style={styles.cardShell}>
        {/* Face-down back */}
        <Animated.View
          pointerEvents={revealed ? 'none' : 'auto'}
          style={[
            styles.face,
            styles.back,
            { opacity: backOpacity, transform: [{ perspective: 800 }, { rotateY: backRotate }] },
          ]}
        >
          <Text style={styles.backEmoji}>🌸</Text>
          <Text style={styles.backHint}>A little message is waiting for you.</Text>
          <Pressable
            testID="emotional-card-reveal"
            onPress={onReveal}
            disabled={!hydrated}
            style={({ pressed }) => [
              styles.revealBtn,
              { opacity: !hydrated ? 0.6 : pressed ? 0.9 : 1 },
            ]}
          >
            <Ionicons name="sparkles" size={14} color={colors.ink} />
            <Text style={styles.revealText}>Tap to reveal today&rsquo;s card</Text>
          </Pressable>
        </Animated.View>

        {/* Face-up front */}
        <Animated.View
          pointerEvents={revealed ? 'auto' : 'none'}
          style={[
            styles.face,
            styles.front,
            { opacity: frontOpacity, transform: [{ perspective: 800 }, { rotateY: frontRotate }] },
          ]}
        >
          <Text style={styles.message} testID="emotional-card-message">
            &ldquo;{current}&rdquo;
          </Text>
          <Text style={styles.footNote}>Come back tomorrow for a new card 🌸</Text>
        </Animated.View>
      </View>

      <Pressable
        testID="emotional-card-shuffle"
        onPress={onShuffle}
        style={({ pressed }) => [styles.shuffleBtn, { opacity: pressed ? 0.85 : 1 }]}
      >
        <Text style={styles.shuffleText}>Shuffle 🔀</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  eyebrow: {
    fontFamily: font.bold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: tones.blush.deep,
    marginBottom: 6,
  },
  cardShell: {
    height: 200,
    borderRadius: radius.xl,
  },
  face: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.soft,
    backfaceVisibility: 'hidden',
  },
  back: {
    backgroundColor: tones.blush.base,
    borderColor: tones.blush.deep,
  },
  front: {
    backgroundColor: tones.blush.wash,
    borderColor: tones.blush.deep,
  },
  backEmoji: { fontSize: 44, marginBottom: 8 },
  backHint: {
    fontFamily: font.semibold,
    fontSize: 13,
    color: colors.ink,
    opacity: 0.7,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  revealBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: tones.blush.deep,
    backgroundColor: '#FFFFFF',
  },
  revealText: { fontFamily: font.bold, fontSize: 13, color: colors.ink },
  message: {
    fontFamily: font.semibold,
    fontStyle: 'italic',
    fontSize: 20,
    lineHeight: 28,
    color: colors.ink,
    textAlign: 'center',
  },
  footNote: {
    marginTop: spacing.md,
    fontFamily: font.regular,
    fontSize: 12,
    color: colors.mist,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  shuffleBtn: {
    marginTop: spacing.sm,
    alignSelf: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: tones.blush.border,
    backgroundColor: '#FFFFFF',
  },
  shuffleText: { fontFamily: font.bold, fontSize: 12, color: colors.ink },
});
