import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp, Pressable } from 'react-native';
import { tones, Tone, radius, shadow, spacing } from '@/src/theme';

type Props = {
  tone: Tone;
  variant?: 'solid' | 'wash' | 'outline';
  padding?: keyof typeof spacing;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  testID?: string;
};

export default function PastelCard({
  tone,
  variant = 'solid',
  padding = 'lg',
  onPress,
  style,
  children,
  testID,
}: Props) {
  const t = tones[tone];
  const bg = variant === 'solid' ? t.base : variant === 'wash' ? t.wash : 'transparent';
  const borderColor = variant === 'outline' ? t.deep : t.border;

  const content = (
    <View
      testID={testID}
      style={[
        styles.card,
        { backgroundColor: bg, borderColor, padding: spacing[padding] },
        shadow.soft,
        style,
      ]}
    >
      {children}
    </View>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => (pressed ? styles.pressed : undefined)}>
        {content}
      </Pressable>
    );
  }
  return content;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
});
