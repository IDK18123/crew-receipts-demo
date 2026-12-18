import React from 'react';
import { Alert, Pressable, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
const DEMO_MODE = true; // this is the demo build

export const DEMO_PURPLE = '#A855F7';

export const DEMO_EXPLANATION =
  'This is a temporary preview build.\n\n' +
  '• Sign-in is simulated: no email code is sent.\n' +
  '• "AI scanning" returns sample receipt data. No Claude API call is made.\n' +
  '• "Sent to accounting" is simulated. No email is sent.\n' +
  '• All data is sample data stored only on this phone.\n\n' +
  'Profile → Demo mode lets you simulate no signal or reset the sample data.';

/** Shown at the top of every screen while DEMO MODE is on. Tap for details. */
export function DemoBanner({ compact }: { compact?: boolean }) {
  if (!DEMO_MODE) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Demo mode. Simulated data, nothing is sent. Tap for details."
      onPress={() => Alert.alert('Demo mode', DEMO_EXPLANATION)}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch',
        paddingHorizontal: 12, paddingVertical: compact ? 6 : 8, borderRadius: 10,
        backgroundColor: DEMO_PURPLE + '22', borderWidth: 1, borderColor: DEMO_PURPLE + '88',
      }}
    >
      <MaterialCommunityIcons name="flask-outline" size={18} color={DEMO_PURPLE} />
      <Text style={{ color: DEMO_PURPLE, fontWeight: '800', fontSize: 13, flex: 1 }}>
        DEMO MODE · simulated data, nothing is really sent
      </Text>
      <MaterialCommunityIcons name="information-outline" size={18} color={DEMO_PURPLE} />
    </Pressable>
  );
}

/** Small inline tag for a specific simulated action. */
export function SimulatedTag({ children }: { children: string }) {
  if (!DEMO_MODE) return null;
  return (
    <Text style={{ color: DEMO_PURPLE, fontWeight: '800', fontSize: 13 }}>
      ⚗︎ {children}
    </Text>
  );
}
