import React from 'react';
import { Tabs } from 'expo-router';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { colors, tones, font } from '@/src/theme';

const TAB_EMOJI: Record<string, string> = {
  index: '🏡',
  selfcare: '🪷',
  'parents-corner': '🧸',
  forum: '💬',
  store: '🛍️',
  // hidden — kept for route safety
  services: '🌿',
  specialists: '💗',
};

const TAB_LABEL: Record<string, string> = {
  index: 'Home',
  selfcare: 'LM Self Care',
  'parents-corner': 'LM Parents',
  forum: 'LM Forum',
  store: 'LM Store',
};

const TAB_TONE: Record<string, keyof typeof tones> = {
  index: 'peach',
  selfcare: 'dustyLilac',
  'parents-corner': 'peach',
  forum: 'sky',
  store: 'butter',
  services: 'mint',
  specialists: 'blush',
};

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={({ route }) => {
        const toneKey = TAB_TONE[route.name] ?? 'peach';
        const activeTone = tones[toneKey];
        return {
          headerShown: false,
          tabBarActiveTintColor: colors.ink,
          tabBarInactiveTintColor: colors.mist,
          tabBarShowLabel: true,
          tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 9.5, marginBottom: 4 },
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
      <Tabs.Screen name="selfcare" options={{ title: TAB_LABEL.selfcare, tabBarTestID: 'tab-selfcare' }} />
      <Tabs.Screen
        name="parents-corner"
        options={{ title: TAB_LABEL['parents-corner'], tabBarTestID: 'tab-parents-corner' }}
      />
      <Tabs.Screen name="forum" options={{ title: TAB_LABEL.forum, tabBarTestID: 'tab-forum' }} />
      <Tabs.Screen name="store" options={{ title: TAB_LABEL.store, tabBarTestID: 'tab-store' }} />
      {/* V1 launch: hidden from bar, routes still reachable programmatically.
          Un-hide when Consult + Services are re-enabled in V2. */}
      <Tabs.Screen name="services" options={{ href: null }} />
      <Tabs.Screen name="specialists" options={{ href: null }} />
      <Tabs.Screen name="profile" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 40,
    height: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
  },
  emoji: { fontSize: 18, lineHeight: 22 },
});
