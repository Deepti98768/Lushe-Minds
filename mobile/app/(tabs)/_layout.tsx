import React from 'react';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { colors, tones, font } from '@/src/theme';

const TAB_EMOJI: Record<string, string> = {
  index: '🏡',
  services: '🌿',
  specialists: '💗',
};

const TAB_LABEL: Record<string, string> = {
  index: 'Home',
  services: 'LM Services',
  specialists: 'LM Specialists',
};

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => {
        const activeTone =
          route.name === 'services'
            ? tones.mint
            : route.name === 'specialists'
            ? tones.blush
            : tones.peach;

        return {
          headerShown: false,
          tabBarActiveTintColor: colors.ink,
          tabBarInactiveTintColor: colors.mist,
          tabBarShowLabel: true,
          tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 10.5, marginBottom: 4 },
          tabBarStyle: {
            backgroundColor: '#FFFFFF',
            borderTopWidth: 0,
            paddingTop: 8,
            height: Platform.OS === 'ios' ? 88 : 68,
            shadowColor: '#3D3B4B',
            shadowOpacity: 0.06,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: -4 },
            elevation: 8,
          },
          tabBarItemStyle: { paddingTop: 4 },
          tabBarIcon: ({ focused }) => (
            <View
              style={[
                styles.iconWrap,
                focused && { backgroundColor: activeTone.wash, borderColor: activeTone.deep },
              ]}
            >
              <Text style={styles.emoji}>{TAB_EMOJI[route.name] ?? '•'}</Text>
            </View>
          ),
        };
      }}
    >
      <Tabs.Screen name="index" options={{ title: TAB_LABEL.index, tabBarTestID: 'tab-home' }} />
      <Tabs.Screen name="services" options={{ title: TAB_LABEL.services, tabBarTestID: 'tab-services' }} />
      <Tabs.Screen name="specialists" options={{ title: TAB_LABEL.specialists, tabBarTestID: 'tab-specialists' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 44,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
  },
  emoji: { fontSize: 20, lineHeight: 24 },
});
