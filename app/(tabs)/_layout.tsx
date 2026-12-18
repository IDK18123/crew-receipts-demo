import React from 'react';
import { Tabs } from '../../src/nav';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/theme';
import { useSession } from '../../src/state/session';
import { useQueue } from '../../src/state/queue';
import { haptic } from '../../src/lib/haptics';

export default function TabsLayout() {
  const { theme } = useTheme();
  const { profile } = useSession();
  const { items } = useQueue();
  const attention = items.filter((i) => i.state !== 'sending').length;
  const isAdmin = profile?.role === 'admin';

  return (
    <Tabs
      screenListeners={{ tabPress: () => { haptic.select(); } }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.textDim,
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.border, height: 84, paddingTop: 8 },
        tabBarLabelStyle: { fontSize: 13, fontWeight: '700' },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Scan', tabBarIcon: ({ color }) => <MaterialCommunityIcons name="camera" size={28} color={color as string} /> }} />
      <Tabs.Screen
        name="history"
        options={{
          title: 'History',
          tabBarBadge: attention > 0 ? attention : undefined,
          tabBarBadgeStyle: { backgroundColor: theme.accent, color: theme.onAccent },
          tabBarIcon: ({ color }) => <MaterialCommunityIcons name="history" size={28} color={color as string} />,
        }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color }) => <MaterialCommunityIcons name="account-hard-hat" size={28} color={color as string} /> }} />
      <Tabs.Screen
        name="admin"
        options={{
          title: 'Admin',
          href: isAdmin ? undefined : null,
          tabBarIcon: ({ color }) => <MaterialCommunityIcons name="shield-account" size={28} color={color as string} />,
        }}
      />
    </Tabs>
  );
}
