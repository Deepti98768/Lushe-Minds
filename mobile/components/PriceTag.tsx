import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, type as typography, font } from '@/src/theme';

type Props = {
  amountInr: number;
  size?: 'sm' | 'md' | 'lg';
  muted?: boolean;
  testID?: string;
};

export default function PriceTag({ amountInr, size = 'md', muted, testID }: Props) {
  const fontSize = size === 'lg' ? 20 : size === 'sm' ? 13 : 16;
  const color = muted ? colors.mist : colors.ink;
  return (
    <View style={styles.row} testID={testID}>
      <Text style={[typography.price, { fontSize, color }]}>
        ₹{amountInr.toLocaleString('en-IN')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline' },
});

// re-export font tokens to satisfy tree-shakers referencing font constants
export const _priceFont = font.extrabold;
