import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform, StyleSheet, View } from 'react-native';
import { colors, tones, font } from '@/src/theme';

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
          tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 11, marginBottom: 4 },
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
          tabBarIcon: ({ focused, color, size }) => {
            const iconName =
              route.name === 'services'
                ? focused
                  ? 'leaf'
                  : 'leaf-outline'
                : route.name === 'specialists'
                ? focused
                  ? 'heart'
                  : 'heart-outline'
                : focused
                ? 'home'
                : 'home-outline';
            return (
              <View
                style={[
                  styles.iconWrap,
                  focused && { backgroundColor: activeTone.wash, borderColor: activeTone.deep },
                ]}
              >
                <Ionicons name={iconName as any} size={size - 4} color={color} />
              </View>
            );
          },
        };
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarTestID: 'tab-home' }} />
      <Tabs.Screen name="services" options={{ title: 'Services', tabBarTestID: 'tab-services' }} />
      <Tabs.Screen name="specialists" options={{ title: 'Specialists', tabBarTestID: 'tab-specialists' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    width: 42,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: 'transparent',
  },
});
