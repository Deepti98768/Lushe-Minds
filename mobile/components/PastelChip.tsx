import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tones, Tone, radius, type as typography } from '@/src/theme';

type Props = {
  tone: Tone;
  label: string;
  selected?: boolean;
  onPress?: () => void;
  testID?: string;
};

export default function PastelChip({ tone, label, selected, onPress, testID }: Props) {
  const t = tones[tone];
  const Wrap: React.ComponentType<any> = onPress ? Pressable : View;

  return (
    <Wrap
      testID={testID}
      onPress={onPress}
      style={({ pressed }: { pressed?: boolean }) => [
        styles.chip,
        {
          backgroundColor: selected ? t.deep : t.wash,
          borderColor: selected ? t.deep : t.border,
          opacity: pressed ? 0.9 : 1,
        },
      ]}
    >
      <Text style={[typography.chip, { color: t.onBase }]}>{label}</Text>
    </Wrap>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
});
