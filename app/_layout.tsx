import React, { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Stack, useRouter, useSegments } from '../src/nav';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider, useTheme } from '../src/lib/theme';
import { SessionProvider, useSession } from '../src/state/session';
import { QueueProvider } from '../src/state/queue';

function Gate() {
  const { theme } = useTheme();
  const { loading, session, profile } = useSession();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(theme.bg).catch(() => {});
  }, [theme.bg]);

  useEffect(() => {
    if (loading) return;
    const first = segments[0] as string | undefined;
    if (!session) {
      if (first !== 'sign-in') router.replace('/sign-in');
    } else if (profile && !profile.onboarded) {
      if (first !== 'onboarding') router.replace('/onboarding');
    } else if (profile && (first === 'sign-in' || first === 'onboarding')) {
      router.replace('/');
    }
  }, [loading, session, profile, segments, router]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={theme.accent} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack
        dark={theme.dark}
        screenOptions={{
          headerStyle: { backgroundColor: theme.bg },
          headerTintColor: theme.text,
          headerTitleStyle: { fontWeight: '800' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: theme.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="sign-in" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="capture" options={{ headerShown: false, presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="review" options={{ title: 'Review receipt', headerBackTitle: 'Cancel' }} />
        <Stack.Screen name="receipt/[id]" options={{ title: 'Receipt' }} />
        <Stack.Screen name="admin/team" options={{ title: 'Team' }} />
        <Stack.Screen name="admin/employee/[id]" options={{ title: 'Employee' }} />
        <Stack.Screen name="admin/fleet" options={{ title: 'Jobs & vehicles' }} />
        <Stack.Screen name="admin/settings" options={{ title: 'Accounting settings' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SessionProvider>
          <QueueProvider>
            <Gate />
          </QueueProvider>
        </SessionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
