import React from 'react';
import { StyleSheet, Text, View, ViewStyle, StyleProp } from 'react-native';
import { tones, Tone, shadow } from '@/src/theme';

type Props = {
  emoji: string;
  tone: Tone;
  size?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export default function EmojiAvatar({ emoji, tone, size = 72, style, testID }: Props) {
  const t = tones[tone];
  return (
    <View
      testID={testID}
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: t.base,
          borderColor: t.deep,
        },
        shadow.soft,
        style,
      ]}
    >
      <Text style={{ fontSize: size * 0.55 }}>{emoji}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
