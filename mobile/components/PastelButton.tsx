import React from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle, StyleProp } from 'react-native';
import { tones, Tone, radius, colors, type as typography, spacing } from '@/src/theme';

type Props = {
  tone: Tone;
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary';
  size?: 'md' | 'lg';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export default function PastelButton({
  tone,
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  disabled,
  style,
  testID,
}: Props) {
  const t = tones[tone];
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        {
          paddingVertical: size === 'lg' ? 16 : 12,
          paddingHorizontal: size === 'lg' ? 24 : 18,
          backgroundColor: isPrimary ? t.deep : t.wash,
          borderColor: isPrimary ? t.deep : t.border,
          opacity: disabled ? 0.5 : pressed ? 0.9 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      <View style={styles.row}>
        <Text
          style={[
            typography.bodyMd,
            {
              // For the brand tone the deep color is coral/olive (dark enough
              // for white text). Everything else keeps dark ink on pastel.
              color: isPrimary
                ? (tone === 'brand' ? '#FFFFFF' : colors.ink)
                : t.onBase,
              fontSize: size === 'lg' ? 16 : 14,
            },
          ]}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
