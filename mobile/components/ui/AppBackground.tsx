import React from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * Shared app-wide background wrapper.
 *
 * Renders a plain white canvas beneath child content. Previously showed
 * a soft rainbow-watercolor ImageBackground; swapped to solid white per
 * the Dec-7 brand direction. Keeps the same component API so every
 * screen that imported <AppBackground> continues to work unchanged.
 *
 * Card backgrounds, hero gradients, and pastel widgets still render on
 * top using their own styling.
 */
type Props = {
  children: React.ReactNode;
  style?: any;
  overlayOpacity?: number; // kept for API compat, ignored
  testID?: string;
};

export default function AppBackground({ children, style, testID }: Props) {
  return (
    <View style={[styles.root, style]} testID={testID ?? 'app-background'}>
      <View style={styles.content}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFF6E9' },
  content: { flex: 1 },
});
