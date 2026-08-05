import React from 'react';
import { Image, StyleSheet, Text, View, ViewStyle, StyleProp } from 'react-native';
import { tones, Tone, shadow } from '@/src/theme';
import { API_BASE } from '@/src/api';

type Props = {
  emoji: string;
  tone: Tone;
  size?: number;
  photoUrl?: string | null;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

function fullImageUrl(u?: string | null): string | undefined {
  if (!u) return undefined;
  return u.startsWith('http') ? u : `${API_BASE}${u}`;
}

export default function EmojiAvatar({ emoji, tone, size = 72, photoUrl, style, testID }: Props) {
  const t = tones[tone];
  const src = fullImageUrl(photoUrl);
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
          overflow: 'hidden',
        },
        shadow.soft,
        style,
      ]}
    >
      {src ? (
        <Image source={{ uri: src }} style={{ width: size, height: size }} />
      ) : (
        <Text style={{ fontSize: size * 0.55 }}>{emoji}</Text>
      )}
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
