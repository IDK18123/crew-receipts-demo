import React, { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from '../../src/nav';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { backend } from '../../src/lib/backend';
import { useTheme } from '../../src/lib/theme';
import type { Profile } from '../../src/lib/types';
import { DemoBanner } from '../../src/components/DemoBanner';
import { Banner, Card, Field, Row } from '../../src/components/ui';

export default function Team() {
  const { theme } = useTheme();
  const router = useRouter();
  const [people, setPeople] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: e } = await backend.from('profiles').select('*').order('full_name');
    setLoading(false);
    if (e) setError(e.message);
    else setPeople((data as Profile[]) ?? []);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = people.filter((p) => `${p.full_name} ${p.email} ${p.employee_id} ${p.job_number}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={{ padding: 20, gap: 10 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.accent} />}>
      <DemoBanner />
      <Banner tone="info" icon="account-plus">New employees appear here after they sign in once with their work email.</Banner>
      {error ? <Banner tone="danger" icon="alert-circle">{error}</Banner> : null}
      <Field label="" value={q} onChangeText={setQ} placeholder="Search name, ID or job" />
      {filtered.map((p) => (
        <Card key={p.id} onPress={() => router.push({ pathname: '/admin/employee/[id]', params: { id: p.id } })}>
          <Row>
            <MaterialCommunityIcons name={p.role === 'admin' ? 'shield-account' : 'account-hard-hat'} size={28} color={p.active ? theme.accent : theme.textDim} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.text, fontWeight: '800', fontSize: 17 }}>{p.full_name || p.email || 'New user'}{!p.active ? ' (disabled)' : ''}</Text>
              <Text style={{ color: theme.textDim }}>ID {p.employee_id || '—'} · Job {p.job_number || '—'} · {p.vehicle_number || 'No vehicle'}</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={26} color={theme.textDim} />
          </Row>
        </Card>
      ))}
    </ScrollView>
  );
}
