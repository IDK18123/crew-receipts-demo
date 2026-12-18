import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Switch, Text, View } from 'react-native';
import { useLocalSearchParams } from '../../../src/nav';
import { backend } from '../../../src/lib/backend';
import { useTheme } from '../../../src/lib/theme';
import { haptic } from '../../../src/lib/haptics';
import type { Profile } from '../../../src/lib/types';
import { useSession } from '../../../src/state/session';
import { ProfileForm, fromProfile } from '../../../src/components/ProfileForm';
import { Banner, Card, Label, Row, Screen } from '../../../src/components/ui';

export default function EmployeeEdit() {
  const { theme } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, refreshProfile } = useSession();
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    backend.from('profiles').select('*').eq('id', id).single().then(({ data, error: e }) => {
      if (e) setError(e.message);
      else setP(data as Profile);
    });
  }, [id]);

  const patch = async (values: Partial<Profile>) => {
    const { data, error: e } = await backend.from('profiles').update(values).eq('id', id).select('*').single();
    if (e) throw new Error(e.message);
    setP(data as Profile);
    if (id === session?.user.id) await refreshProfile();
  };

  const toggle = async (key: 'active' | 'role', value: boolean) => {
    setError(null);
    try {
      await patch(key === 'active' ? { active: value } : { role: value ? 'admin' : 'employee' });
      haptic.success();
    } catch (e) {
      haptic.error();
      setError((e as Error).message);
    }
  };

  if (!p) return <Screen edges={[]}>{error ? <Banner tone="danger" icon="alert-circle">{error}</Banner> : <ActivityIndicator color={theme.accent} />}</Screen>;
  const self = id === session?.user.id;

  return (
    <Screen edges={[]}>
      <Text style={{ color: theme.textDim }}>{p.email}</Text>
      {error ? <Banner tone="danger" icon="alert-circle">{error}</Banner> : null}
      <Card>
        <Label>Assignment</Label>
        <ProfileForm initial={fromProfile(p)} submitLabel="Save assignment" onSubmit={async (v) => { await patch({ ...v, onboarded: true }); }} />
      </Card>
      <Card>
        <Label>Access</Label>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}><Text style={{ color: theme.text, fontSize: 17, fontWeight: '700' }}>Manager (admin)</Text><Text style={{ color: theme.textDim }}>Can see all receipts and change settings</Text></View>
          <Switch value={p.role === 'admin'} onValueChange={(v) => toggle('role', v)} disabled={self} trackColor={{ true: theme.accent }} />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}><Text style={{ color: theme.text, fontSize: 17, fontWeight: '700' }}>Active</Text><Text style={{ color: theme.textDim }}>Disabled employees cannot submit receipts</Text></View>
          <Switch value={p.active} onValueChange={(v) => toggle('active', v)} disabled={self} trackColor={{ true: theme.accent }} />
        </Row>
        {self ? <Text style={{ color: theme.textDim, fontSize: 13 }}>You can't remove your own admin access.</Text> : null}
      </Card>
    </Screen>
  );
}
