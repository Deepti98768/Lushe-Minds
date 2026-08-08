import React from 'react';
import { ImageBackground, StyleSheet, View } from 'react-native';

/**
 * Shared app-wide background for the main tab screens + Profile.
 *
 * Renders a soft pastel rainbow watercolor image beneath a 55% white overlay
 * so cards and text stay readable while the ambient illustration (hearts,
 * clouds, sparkles, flowers) shows through more prominently across the
 * entire canvas — top, middle, and bottom.
 *
 * Usage:
 *   <AppBackground>
 *     ...existing screen content...
 *   </AppBackground>
 *
 * The component is `flex: 1` and forwards `style` for the outer wrapper.
 */
type Props = {
  children: React.ReactNode;
  style?: any;
  overlayOpacity?: number;
  testID?: string;
};

const BG_SRC = require('../../assets/backgrounds/rainbow_watercolor.jpg');

export default function AppBackground({
  children,
  style,
  overlayOpacity = 0.55,
  testID,
}: Props) {
  return (
    <ImageBackground
      source={BG_SRC}
      resizeMode="cover"
      imageStyle={styles.image}
      style={[styles.root, style]}
      testID={testID ?? 'app-background'}
    >
      <View
        pointerEvents="none"
        style={[styles.overlay, { backgroundColor: `rgba(255,255,255,${overlayOpacity})` }]}
      />
      <View style={styles.content}>{children}</View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  image: { opacity: 1 },
  overlay: {
    position: 'absolute',
    top: 0, right: 0, bottom: 0, left: 0,
  },
  content: { flex: 1 },
});
