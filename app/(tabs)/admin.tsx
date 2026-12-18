import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, Share, Text, View } from 'react-native';
import { useRouter } from '../../src/nav';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { backend } from '../../src/lib/backend';
import { useTheme } from '../../src/lib/theme';
import { haptic } from '../../src/lib/haptics';
import { fmtShortDate } from '../../src/lib/format';
import { CAT_ICON } from '../../src/lib/icons';
import { normalizeRow, type Category, type Profile, type ReceiptRow } from '../../src/lib/types';
import { useSession } from '../../src/state/session';
import { CATEGORY_LABEL, money, round, toCsv } from '../../src/lib/logic';
import { DemoBanner } from '../../src/components/DemoBanner';
import { Banner, Button, Card, Chip, EmptyState, Label, PickerModal, Row, StatusBadge, Title } from '../../src/components/ui';

type Range = '7' | '30' | '90' | '365' | 'all';
const LIMIT = 1000;

export default function AdminDashboard() {
  const { theme } = useTheme();
  const router = useRouter();
  const { profile } = useSession();

  const [rows, setRows] = useState<ReceiptRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<Range>('30');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [job, setJob] = useState<string | null>(null);
  const [employee, setEmployee] = useState<Profile | null>(null);
  const [vehicle, setVehicle] = useState<string | null>(null);
  const [picker, setPicker] = useState<'job' | 'employee' | 'vehicle' | null>(null);
  const [people, setPeople] = useState<Profile[]>([]);
  const [jobList, setJobList] = useState<string[]>([]);
  const [vehicleList, setVehicleList] = useState<string[]>([]);
  const [exporting, setExporting] = useState(false);

  const isAdmin = profile?.role === 'admin';

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    let q = backend.from('receipts').select('*').order('purchased_at', { ascending: false, nullsFirst: false }).limit(LIMIT);
    if (range !== 'all') q = q.gte('purchased_at', new Date(Date.now() - Number(range) * 86400000).toISOString());
    if (category !== 'all') q = q.eq('category', category);
    if (job) q = q.eq('job_number', job);
    if (employee) q = q.eq('user_id', employee.id);
    if (vehicle) q = q.eq('vehicle_number', vehicle);
    const { data, error: e } = await q;
    setLoading(false);
    if (e) return setError(e.message);
    setRows((data ?? []).map((r: unknown) => normalizeRow(r as Record<string, unknown>)));
  }, [isAdmin, range, category, job, employee, vehicle]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!isAdmin) return;
    backend.from('profiles').select('*').order('full_name').then(({ data }) => setPeople((data as Profile[]) ?? []));
    backend.from('jobs').select('job_number').order('job_number').then(({ data }) => setJobList((data ?? []).map((d: { job_number: string }) => d.job_number)));
    backend.from('vehicles').select('vehicle_number').order('vehicle_number').then(({ data }) => setVehicleList((data ?? []).map((d: { vehicle_number: string }) => d.vehicle_number)));
  }, [isAdmin]);

  const stats = useMemo(() => {
    const by: Record<Category, number> = { fuel: 0, materials: 0, other: 0 };
    let gallons = 0;
    let fuelSpend = 0;
    let failed = 0;
    for (const r of rows) {
      by[r.category] += r.total;
      if (r.category === 'fuel' && r.fuel_gallons) { gallons += r.fuel_gallons; fuelSpend += r.total; }
      if (r.status === 'failed') failed++;
    }
    return { by, total: by.fuel + by.materials + by.other, gallons: round(gallons, 1), avgPpg: gallons ? round(fuelSpend / gallons, 3) : null, failed };
  }, [rows]);

  const exportCsv = async () => {
    setExporting(true);
    try {
      const csv = toCsv(rows.map((r) => ({
        purchased_at: r.purchased_at ?? '',
        submitted_at: r.created_at,
        employee: r.employee_name,
        employee_id: r.employee_code,
        job_number: r.job_number,
        job_site: r.job_site_address,
        vehicle: r.vehicle_number,
        category: CATEGORY_LABEL[r.category],
        vendor: r.vendor,
        location: r.transaction_address,
        subtotal: r.subtotal,
        tax: r.tax,
        total: r.total,
        gallons: r.fuel_gallons,
        price_per_gallon: r.price_per_gallon,
        odometer: r.odometer,
        odometer_flag: r.odometer_flag ?? '',
        items: r.items.map((i) => i.description).join('; '),
        status: r.status,
        receipt_id: r.id,
      })), [
        { key: 'purchased_at', header: 'Purchase date' }, { key: 'submitted_at', header: 'Submitted' },
        { key: 'employee', header: 'Employee' }, { key: 'employee_id', header: 'Employee ID' },
        { key: 'job_number', header: 'Job #' }, { key: 'job_site', header: 'Job site' }, { key: 'vehicle', header: 'Vehicle' },
        { key: 'category', header: 'Category' }, { key: 'vendor', header: 'Vendor' }, { key: 'location', header: 'Vendor address' },
        { key: 'subtotal', header: 'Subtotal' }, { key: 'tax', header: 'Tax' }, { key: 'total', header: 'Total' },
        { key: 'gallons', header: 'Gallons' }, { key: 'price_per_gallon', header: 'Price/gal' }, { key: 'odometer', header: 'Odometer' },
        { key: 'odometer_flag', header: 'Odometer flag' }, { key: 'items', header: 'Items' }, { key: 'status', header: 'Delivery status' },
        { key: 'receipt_id', header: 'Receipt ID' },
      ]);
      // Demo build: shares the CSV as text (the full app shares a .csv file).
      const res = await Share.share({ title: 'Expenses (demo data)', message: csv });
      if (res.action === Share.sharedAction) haptic.success();
    } catch (e) {
      haptic.error();
      setError(`Export failed: ${(e as Error).message}`);
    } finally {
      setExporting(false);
    }
  };

  if (!isAdmin) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
        <EmptyState icon="shield-lock" title="Managers only" text="Ask an administrator for access." />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={theme.accent} />}>
        <DemoBanner />
        <Title sub="Company-wide expenses">Admin</Title>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="Team" icon="account-group" onPress={() => router.push('/admin/team')} />
          <Chip label="Jobs & vehicles" icon="truck" onPress={() => router.push('/admin/fleet')} />
          <Chip label="Accounting email" icon="email-edit" onPress={() => router.push('/admin/settings')} />
        </ScrollView>

        <Label>Filters</Label>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(['7', '30', '90', '365', 'all'] as Range[]).map((r) => <Chip key={r} label={r === 'all' ? 'All time' : `${r}d`} active={range === r} onPress={() => setRange(r)} />)}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(['all', 'fuel', 'materials', 'other'] as const).map((c) => <Chip key={c} label={c === 'all' ? 'All types' : CATEGORY_LABEL[c]} active={category === c} onPress={() => setCategory(c)} />)}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label={job ? `Job ${job}` : 'Any job'} icon="briefcase" active={!!job} onPress={() => setPicker('job')} />
          <Chip label={employee ? employee.full_name || employee.email || 'Employee' : 'Any employee'} icon="account" active={!!employee} onPress={() => setPicker('employee')} />
          <Chip label={vehicle ?? 'Any vehicle'} icon="truck" active={!!vehicle} onPress={() => setPicker('vehicle')} />
        </ScrollView>

        {error ? <Banner tone="danger" icon="alert-circle">{error}</Banner> : null}
        {rows.length >= LIMIT ? <Banner tone="warning" icon="information">Showing the latest {LIMIT} receipts. Narrow the filters for exact totals.</Banner> : null}
        {stats.failed > 0 ? <Banner tone="danger" icon="email-alert">{`${stats.failed} receipt${stats.failed > 1 ? 's' : ''} failed to email. Check the accounting address in settings.`}</Banner> : null}

        <Card>
          <Label>Total ({rows.length} receipts)</Label>
          <Text style={{ color: theme.text, fontSize: 34, fontWeight: '900' }}>{money(round(stats.total, 2))}</Text>
          <Row style={{ justifyContent: 'space-between' }}>
            {(['fuel', 'materials', 'other'] as Category[]).map((c) => (
              <View key={c} style={{ gap: 2 }}>
                <Row style={{ gap: 4 }}><MaterialCommunityIcons name={CAT_ICON[c]} size={16} color={theme.accent} /><Text style={{ color: theme.textDim }}>{CATEGORY_LABEL[c]}</Text></Row>
                <Text style={{ color: theme.text, fontWeight: '800', fontSize: 17 }}>{money(round(stats.by[c], 2))}</Text>
              </View>
            ))}
          </Row>
          {stats.gallons > 0 ? <Text style={{ color: theme.textDim }}>{stats.gallons} gal · avg ${stats.avgPpg?.toFixed(3)}/gal</Text> : null}
        </Card>

        <Button title="Export CSV (demo data)" icon="file-delimited" variant="secondary" onPress={exportCsv} loading={exporting} disabled={!rows.length} />

        {loading && !rows.length ? <ActivityIndicator color={theme.accent} /> : null}
        {!loading && !rows.length ? <EmptyState icon="receipt" title="No receipts" text="Nothing matches these filters." /> : null}
        {rows.slice(0, 200).map((r) => (
          <Card key={r.id} onPress={() => router.push({ pathname: '/receipt/[id]', params: { id: r.id } })}>
            <Row>
              <MaterialCommunityIcons name={CAT_ICON[r.category]} size={24} color={theme.accent} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontWeight: '800', fontSize: 16 }} numberOfLines={1}>{r.vendor}</Text>
                <Text style={{ color: theme.textDim, fontSize: 13 }} numberOfLines={1}>{fmtShortDate(r.purchased_at)} · {r.employee_name} · Job {r.job_number || '—'}{r.vehicle_number ? ` · ${r.vehicle_number}` : ''}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={{ color: theme.text, fontWeight: '900' }}>{money(r.total)}</Text>
                {r.status !== 'delivered' ? <StatusBadge kind={r.status === 'failed' ? 'failed' : r.status === 'processing' ? 'sending' : 'pending'} /> : null}
              </View>
            </Row>
            {r.odometer_flag ? <Text style={{ color: theme.warning, fontSize: 13 }}>⚠ {r.odometer_flag}</Text> : null}
          </Card>
        ))}
        {rows.length > 200 ? <Text style={{ color: theme.textDim, textAlign: 'center' }}>Showing 200 of {rows.length}. Export CSV for the full list.</Text> : null}
      </ScrollView>

      <PickerModal<string> visible={picker === 'job'} title="Job" items={jobList} keyOf={(x) => x} labelOf={(x) => x} allowClear onClose={() => setPicker(null)} onPick={(x) => { setPicker(null); setJob(x); }} />
      <PickerModal<string> visible={picker === 'vehicle'} title="Vehicle" items={vehicleList} keyOf={(x) => x} labelOf={(x) => x} allowClear onClose={() => setPicker(null)} onPick={(x) => { setPicker(null); setVehicle(x); }} />
      <PickerModal<Profile> visible={picker === 'employee'} title="Employee" items={people} keyOf={(p) => p.id} labelOf={(p) => p.full_name || p.email || p.id} subOf={(p) => `ID ${p.employee_id || '—'} · Job ${p.job_number || '—'}`} allowClear onClose={() => setPicker(null)} onPick={(p) => { setPicker(null); setEmployee(p); }} />
    </SafeAreaView>
  );
}
