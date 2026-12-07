import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, type as typography } from '@/src/theme';

type Props = {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  align?: 'left' | 'center';
  testID?: string;
};

export default function SectionHeader({ title, subtitle, eyebrow, align = 'left', testID }: Props) {
  return (
    <View style={[styles.wrap, { alignItems: align === 'center' ? 'center' : 'flex-start' }]} testID={testID}>
      {eyebrow ? <Text style={[typography.small, styles.eyebrow]}>{eyebrow.toUpperCase()}</Text> : null}
      {/* Brand refresh (Dec-7): section titles render in olive for the
          editorial / storybook feel. Subtitle keeps warm brown for warmth. */}
      <Text style={[typography.h1, { textAlign: align, color: colors.heading }]}>{title}</Text>
      {subtitle ? (
        <Text style={[typography.body, styles.subtitle, { textAlign: align, color: colors.bodyWarm }]}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs, marginBottom: spacing.md },
  eyebrow: { letterSpacing: 1.5, color: colors.mist },
  subtitle: { marginTop: spacing.xs },
});
