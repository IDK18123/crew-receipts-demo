import React, { useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useTheme, type ThemeMode } from '../../src/lib/theme';
import { useSession } from '../../src/state/session';
import { useQueue } from '../../src/state/queue';
import { ProfileForm, fromProfile } from '../../src/components/ProfileForm';
import { Banner, Button, Card, Label, Row, Screen, Segmented, Title } from '../../src/components/ui';
import { DEMO_MODE, backend } from '../../src/lib/backend';
import { DEMO_PURPLE } from '../../src/components/DemoBanner';

import * as demo from '../../src/demo';

/** DEMO MODE only: controls for trying offline mode, the employee view and resetting data. */
function DemoControls() {
  const { theme } = useTheme();
  const { profile, refreshProfile, signOut } = useSession();
  const offline = demo.useDemoOffline();
  const [busy, setBusy] = useState(false);
  const isAdmin = profile?.role === 'admin';

  const setAdmin = async (v: boolean) => {
    if (!profile) return;
    setBusy(true);
    await backend.from('profiles').update({ role: v ? 'admin' : 'employee' }).eq('id', profile.id);
    await refreshProfile();
    setBusy(false);
  };

  const reset = () => Alert.alert('Reset demo data?', 'Restores the sample receipts and signs you out. Photos you took in the demo are deleted.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Reset', style: 'destructive', onPress: async () => { await demo.resetDemo(); await signOut(); } },
  ]);

  const toggleRow = (title: string, sub: string, value: boolean, onChange: (v: boolean) => void) => (
    <Row style={{ justifyContent: 'space-between' }}>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.text, fontSize: 17, fontWeight: '700' }}>{title}</Text>
        <Text style={{ color: theme.textDim }}>{sub}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} disabled={busy} trackColor={{ true: DEMO_PURPLE }} />
    </Row>
  );

  return (
    <Card>
      <Label style={{ color: DEMO_PURPLE }}>Demo mode (temporary)</Label>
      {toggleRow('Simulate no signal', 'Try the offline outbox. Turn off to "get signal back" and watch it send.', offline, demo.demoNetwork.setOffline)}
      {toggleRow('Manager (admin) view', 'Off shows the app exactly as an employee sees it.', isAdmin, setAdmin)}
      <Button title="Reset demo data" variant="ghost" icon="restore" onPress={reset} />
    </Card>
  );
}

export default function ProfileScreen() {
  const { theme, mode, setMode } = useTheme();
  const { profile, updateProfile, signOut, session } = useSession();
  const { items, online } = useQueue();
  const unsent = items.length;

  return (
    <Screen>
      <Title sub={session?.user.email ?? undefined}>Profile</Title>
      {!online ? <Banner tone="warning" icon="cloud-off-outline">Offline — changes save when you reconnect.</Banner> : null}
      <Card>
        <Label>Your info & assignment</Label>
        <ProfileForm initial={fromProfile(profile)} submitLabel="Save changes" onSubmit={async (v) => { await updateProfile(v); }} />
      </Card>
      {DEMO_MODE ? <DemoControls /> : null}
      <Card>
        <Label>Appearance</Label>
        <Segmented<ThemeMode>
          value={mode}
          onChange={setMode}
          options={[{ value: 'system', label: 'Auto', icon: 'theme-light-dark' }, { value: 'dark', label: 'Dark', icon: 'weather-night' }, { value: 'light', label: 'Light', icon: 'white-balance-sunny' }]}
        />
      </Card>
      {unsent > 0 ? <Banner tone="warning" icon="alert">{`${unsent} receipt${unsent > 1 ? 's are' : ' is'} not sent yet. Signing out keeps them on this phone for when you sign back in.`}</Banner> : null}
      <Button title="Sign out" variant="ghost" icon="logout" onPress={signOut} />
      <Text style={{ color: theme.textDim, textAlign: 'center', fontSize: 12 }}>CrewReceipts v{Constants.expoConfig?.version ?? '1.0.0'}</Text>
    </Screen>
  );
}
