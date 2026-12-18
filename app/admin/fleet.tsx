import React, { useCallback, useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { backend } from '../../src/lib/backend';
import { useTheme } from '../../src/lib/theme';
import { haptic } from '../../src/lib/haptics';
import type { Job, Vehicle } from '../../src/lib/types';
import { Banner, Button, Card, Field, Label, Row, Screen, Segmented } from '../../src/components/ui';

export default function Fleet() {
  const { theme } = useTheme();
  const [tab, setTab] = useState<'jobs' | 'vehicles'>('jobs');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [c, setC] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [j, v] = await Promise.all([
      backend.from('jobs').select('*').order('job_number'),
      backend.from('vehicles').select('*').order('vehicle_number'),
    ]);
    setJobs((j.data as Job[]) ?? []);
    setVehicles((v.data as Vehicle[]) ?? []);
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!a.trim()) return setError(tab === 'jobs' ? 'Enter a job number.' : 'Enter a vehicle number.');
    setBusy(true);
    setError(null);
    const { error: e } = tab === 'jobs'
      ? await backend.from('jobs').insert({ job_number: a.trim().toUpperCase(), name: b.trim(), site_address: c.trim() })
      : await backend.from('vehicles').insert({ vehicle_number: a.trim().toUpperCase(), description: b.trim() });
    setBusy(false);
    if (e) { haptic.error(); return setError(e.code === '23505' ? 'That number already exists.' : e.message); }
    haptic.success();
    setA(''); setB(''); setC('');
    load();
  };

  const setActive = async (table: 'jobs' | 'vehicles', id: string, active: boolean) => {
    const { error: e } = await backend.from(table).update({ active }).eq('id', id);
    if (e) setError(e.message);
    load();
  };

  return (
    <Screen edges={[]}>
      <Segmented value={tab} onChange={(v) => { setTab(v); setError(null); }} options={[{ value: 'jobs', label: 'Jobs', icon: 'briefcase' }, { value: 'vehicles', label: 'Vehicles', icon: 'truck' }]} />
      {error ? <Banner tone="danger" icon="alert-circle">{error}</Banner> : null}
      <Card>
        <Label>{tab === 'jobs' ? 'Add job' : 'Add vehicle'}</Label>
        <Field label={tab === 'jobs' ? 'Job number' : 'Vehicle number'} value={a} onChangeText={setA} autoCapitalize="characters" />
        <Field label={tab === 'jobs' ? 'Job name' : 'Description'} value={b} onChangeText={setB} placeholder={tab === 'jobs' ? 'e.g. Riverside Substation' : 'e.g. 2022 F-250 white'} />
        {tab === 'jobs' ? <Field label="Site address" value={c} onChangeText={setC} multiline /> : null}
        <Button title="Add" icon="plus" onPress={add} loading={busy} />
      </Card>
      {(tab === 'jobs' ? jobs : vehicles).map((x) => {
        const isJob = 'job_number' in x;
        return (
          <Card key={x.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }}>{isJob ? (x as Job).job_number : (x as Vehicle).vehicle_number}</Text>
                <Text style={{ color: theme.textDim }}>{isJob ? [(x as Job).name, (x as Job).site_address].filter(Boolean).join(' · ') : (x as Vehicle).description}</Text>
              </View>
              <Switch value={x.active} onValueChange={(v) => setActive(isJob ? 'jobs' : 'vehicles', x.id, v)} trackColor={{ true: theme.accent }} />
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}
