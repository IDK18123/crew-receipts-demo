import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { backend } from '../lib/backend';
import { useTheme } from '../lib/theme';
import { haptic } from '../lib/haptics';
import type { Job, Profile, Vehicle } from '../lib/types';
import { Banner, Button, Field, Label, PickerModal } from './ui';

export interface ProfileValues {
  full_name: string;
  employee_id: string;
  job_number: string;
  job_site_address: string;
  vehicle_number: string;
}

export function fromProfile(p: Profile | null): ProfileValues {
  return {
    full_name: p?.full_name ?? '',
    employee_id: p?.employee_id ?? '',
    job_number: p?.job_number ?? '',
    job_site_address: p?.job_site_address ?? '',
    vehicle_number: p?.vehicle_number ?? '',
  };
}

function PickField({ label, value, placeholder, onPress, onChangeText }: { label: string; value: string; placeholder: string; onPress: () => void; onChangeText: (s: string) => void }) {
  const { theme } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Field label="" value={value} onChangeText={onChangeText} placeholder={placeholder} autoCapitalize="characters" />
        </View>
        <Pressable accessibilityLabel={`Choose ${label}`} onPress={() => { haptic.select(); onPress(); }}
          style={{ width: 58, height: 58, borderRadius: 12, backgroundColor: theme.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
          <MaterialCommunityIcons name="format-list-bulleted" size={26} color={theme.text} />
        </Pressable>
      </View>
    </View>
  );
}

export function ProfileForm({ initial, submitLabel, onSubmit }: { initial: ProfileValues; submitLabel: string; onSubmit: (v: ProfileValues) => Promise<void> }) {
  const [v, setV] = useState<ProfileValues>(initial);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [picker, setPicker] = useState<'job' | 'vehicle' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => setV(initial), [initial.full_name, initial.employee_id, initial.job_number, initial.job_site_address, initial.vehicle_number]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    backend.from('jobs').select('*').eq('active', true).order('job_number').then(({ data }) => setJobs((data as Job[]) ?? []));
    backend.from('vehicles').select('*').eq('active', true).order('vehicle_number').then(({ data }) => setVehicles((data as Vehicle[]) ?? []));
  }, []);

  const set = (k: keyof ProfileValues) => (s: string) => { setSaved(false); setV((p) => ({ ...p, [k]: s })); };

  const save = async () => {
    const missing = (['full_name', 'employee_id', 'job_number'] as const).filter((k) => !v[k].trim());
    if (missing.length) return setError('Name, employee ID and job number are required.');
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        full_name: v.full_name.trim(),
        employee_id: v.employee_id.trim(),
        job_number: v.job_number.trim().toUpperCase(),
        job_site_address: v.job_site_address.trim(),
        vehicle_number: v.vehicle_number.trim().toUpperCase(),
      });
      haptic.success();
      setSaved(true);
    } catch (e) {
      haptic.error();
      setError((e as Error).message || 'Could not save. Check your connection.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 16 }}>
      {error ? <Banner tone="danger" icon="alert-circle">{error}</Banner> : null}
      <Field label="Full name" value={v.full_name} onChangeText={set('full_name')} placeholder="First Last" autoCapitalize="words" />
      <Field label="Employee ID" value={v.employee_id} onChangeText={set('employee_id')} placeholder="e.g. 10423" autoCapitalize="characters" />
      <PickField label="Job number" value={v.job_number} placeholder="e.g. 24-118" onChangeText={set('job_number')} onPress={() => setPicker('job')} />
      <Field label="Job site address" value={v.job_site_address} onChangeText={set('job_site_address')} placeholder="Street, city, state" autoCapitalize="words" multiline />
      <PickField label="Vehicle number" value={v.vehicle_number} placeholder="e.g. T-17" onChangeText={set('vehicle_number')} onPress={() => setPicker('vehicle')} />
      <Button title={saved ? 'Saved' : submitLabel} icon={saved ? 'check' : 'content-save'} onPress={save} loading={busy} />

      <PickerModal<Job>
        visible={picker === 'job'}
        title="Choose job"
        items={jobs}
        keyOf={(j) => j.id}
        labelOf={(j) => `${j.job_number}${j.name ? ` · ${j.name}` : ''}`}
        subOf={(j) => j.site_address}
        onClose={() => setPicker(null)}
        onPick={(j) => {
          setPicker(null);
          if (j) { setSaved(false); setV((p) => ({ ...p, job_number: j.job_number, job_site_address: j.site_address || p.job_site_address })); }
        }}
      />
      <PickerModal<Vehicle>
        visible={picker === 'vehicle'}
        title="Choose vehicle"
        items={vehicles}
        keyOf={(x) => x.id}
        labelOf={(x) => x.vehicle_number}
        subOf={(x) => x.description}
        onClose={() => setPicker(null)}
        onPick={(x) => { setPicker(null); if (x) { setSaved(false); setV((p) => ({ ...p, vehicle_number: x.vehicle_number })); } }}
      />
      {jobs.length === 0 && vehicles.length === 0 ? (
        <Text style={{ color: '#888', fontSize: 13 }}>Tip: your manager can add jobs and vehicles so you can pick them from a list.</Text>
      ) : null}
    </View>
  );
}
