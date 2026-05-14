import { Tabs } from 'expo-router';
import React from 'react';
import { Colors } from '../../constants/theme';
import { Icons } from '../../constants/icons';
import { Ionicons } from '@expo/vector-icons';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.light.tint,
        headerShown: false,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ color }) => <Ionicons name={Icons.home as any} size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Sessions',
          tabBarIcon: ({ color }) => <Ionicons name={Icons.scan as any} size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="inventory"
        options={{
          title: 'Inventory',
          tabBarIcon: ({ color }) => <Ionicons name={Icons.inventory as any} size={24} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color }) => <Ionicons name={Icons.settings as any} size={24} color={color} />,
        }}
      />
      {/* Hide the old about tab from the tab bar */}
      <Tabs.Screen
        name="about"
        options={{ href: null }}
      />
    </Tabs>
  );
}
