import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useRouter } from '../../src/nav';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { backend } from '../../src/lib/backend';
import { useTheme } from '../../src/lib/theme';
import { fmtShortDate } from '../../src/lib/format';
import { CAT_ICON } from '../../src/lib/icons';
import { normalizeRow, type Category, type ReceiptRow } from '../../src/lib/types';
import { useQueue, type QueueItem } from '../../src/state/queue';
import { useSession } from '../../src/state/session';
import { draftStore, newDraft } from '../../src/state/draft';
import { CATEGORY_LABEL, money } from '../../src/lib/logic';
import { DemoBanner } from '../../src/components/DemoBanner';
import { Banner, Card, Chip, EmptyState, Field, PickerModal, Row, StatusBadge, Title, type StatusKind } from '../../src/components/ui';

type StatusFilter = 'all' | 'pending' | 'failed' | 'delivered';
type Range = '7' | '30' | '90' | 'all';

const PAGE = 40;


function localKind(i: QueueItem): StatusKind {
  return i.state === 'needs_review' ? 'review' : i.state === 'duplicate' ? 'duplicate' : i.state === 'failed' ? 'failed' : i.state === 'sending' ? 'sending' : 'pending';
}
function serverKind(r: ReceiptRow): StatusKind {
  return r.status === 'delivered' ? 'delivered' : r.status === 'failed' ? 'failed' : r.status === 'processing' ? 'sending' : 'pending';
}

export default function History() {
  const { theme } = useTheme();
  const router = useRouter();
  const { session } = useSession();
  const { items: local, lastDelivered, online, syncAll } = useQueue();

  const [rows, setRows] = useState<ReceiptRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<Category | 'all'>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [range, setRange] = useState<Range>('30');
  const [job, setJob] = useState<string | null>(null);
  const [jobs, setJobs] = useState<string[]>([]);
  const [jobPicker, setJobPicker] = useState(false);

  const load = useCallback(async (reset: boolean) => {
    if (!session) return;
    setLoading(true);
    setError(null);
    const from = reset ? 0 : rows.length;
    let q = backend.from('receipts').select('*').eq('user_id', session.user.id).order('created_at', { ascending: false }).range(from, from + PAGE - 1);
    if (category !== 'all') q = q.eq('category', category);
    if (status === 'pending') q = q.in('status', ['pending', 'processing']);
    else if (status !== 'all') q = q.eq('status', status);
    if (range !== 'all') q = q.gte('created_at', new Date(Date.now() - Number(range) * 86400000).toISOString());
    if (job) q = q.eq('job_number', job);
    if (search.trim()) q = q.ilike('vendor', `%${search.trim().replace(/[%_]/g, '')}%`);
    const { data, error: e } = await q;
    setLoading(false);
    setRefreshing(false);
    if (e) {
      setError(online ? 'Could not load history.' : 'Offline — showing receipts on this phone only.');
      return;
    }
    const list = (data ?? []).map((r: unknown) => normalizeRow(r as Record<string, unknown>));
    setRows((prev) => (reset ? list : [...prev, ...list]));
    setHasMore(list.length === PAGE);
  }, [session, category, status, range, job, search, rows.length, online]);

  // Reload when filters change (search is debounced)
  useEffect(() => {
    const t = setTimeout(() => load(true), search ? 350 : 0);
    return () => clearTimeout(t);
  }, [category, status, range, job, search, lastDelivered]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!session) return;
    backend.from('receipts').select('job_number').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(500)
      .then(({ data }) => setJobs([...new Set<string>((data ?? []).map((d: { job_number: string }) => d.job_number).filter(Boolean))]));
  }, [session, lastDelivered]);

  const localFiltered = useMemo(() => local.filter((i) => {
    if (category !== 'all' && i.fields.category !== category) return false;
    if (status === 'delivered') return false;
    if (status === 'failed' && !(i.state === 'failed' || i.state === 'duplicate')) return false;
    if (status === 'pending' && !(i.state === 'queued' || i.state === 'sending' || i.state === 'needs_review')) return false;
    if (search.trim() && !i.fields.vendor.toLowerCase().includes(search.trim().toLowerCase())) return false;
    return true;
  }), [local, category, status, search]);

  const localIds = new Set(local.map((l) => l.clientId));
  const data: ({ kind: 'local'; item: QueueItem } | { kind: 'server'; row: ReceiptRow })[] = [
    ...localFiltered.map((item) => ({ kind: 'local' as const, item })),
    ...rows.filter((r) => !localIds.has(r.client_id)).map((row) => ({ kind: 'server' as const, row })),
  ];

  const openLocal = (i: QueueItem) => {
    if (i.state === 'needs_review') {
      const d = newDraft(i.clientId, i.imageUri, '', i.imageSha ?? '');
      draftStore.set({ ...d, base64: null, imagePath: i.imagePath, fields: i.fields, scanned: i.scanned, extractionRaw: i.extractionRaw, odometer: i.odometer, odometerImageUri: i.odometerImageUri, odometerImagePath: i.odometerImagePath, fromQueue: true, scanError: i.error });
      router.push('/review');
    } else {
      router.push({ pathname: '/receipt/[id]', params: { id: i.clientId, local: '1' } });
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.bg }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 20, gap: 12 }}>
        <DemoBanner compact />
        <Title>History</Title>
        <Field label="" value={search} onChangeText={setSearch} placeholder="Search vendor" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(['all', 'pending', 'failed', 'delivered'] as StatusFilter[]).map((s) => (
            <Chip key={s} label={s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)} active={status === s} onPress={() => setStatus(s)} />
          ))}
          <View style={{ width: 8 }} />
          {(['all', 'fuel', 'materials', 'other'] as const).map((c) => (
            <Chip key={c} label={c === 'all' ? 'Any type' : CATEGORY_LABEL[c]} icon={c === 'all' ? undefined : CAT_ICON[c]} active={category === c} onPress={() => setCategory(c)} />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(['7', '30', '90', 'all'] as Range[]).map((r) => (
            <Chip key={r} label={r === 'all' ? 'All time' : `${r} days`} active={range === r} onPress={() => setRange(r)} />
          ))}
          <Chip label={job ? `Job ${job}` : 'Any job'} icon="briefcase" active={Boolean(job)} onPress={() => setJobPicker(true)} />
        </ScrollView>
        {error ? <Banner tone="warning" icon="cloud-off-outline">{error}</Banner> : null}
      </View>

      <FlatList
        data={data}
        keyExtractor={(d) => (d.kind === 'local' ? `l-${d.item.clientId}` : `s-${d.row.id}`)}
        contentContainerStyle={{ padding: 20, gap: 10, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={theme.accent} onRefresh={() => { setRefreshing(true); syncAll(); load(true); }} />}
        onEndReached={() => { if (hasMore && !loading && rows.length) load(false); }}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={loading ? <ActivityIndicator color={theme.accent} style={{ marginTop: 40 }} /> : <EmptyState icon="receipt" title="No receipts" text="Nothing matches these filters." />}
        renderItem={({ item: d }) => {
          const f = d.kind === 'local' ? d.item.fields : d.row;
          const kind = d.kind === 'local' ? localKind(d.item) : serverKind(d.row);
          const date = d.kind === 'local' ? f.purchased_at ?? d.item.createdAt : f.purchased_at ?? d.row.created_at;
          const note = d.kind === 'local' ? d.item.error : d.row.status === 'failed' ? d.row.delivery_error : null;
          return (
            <Card onPress={() => (d.kind === 'local' ? openLocal(d.item) : router.push({ pathname: '/receipt/[id]', params: { id: d.row.id } }))}>
              <Row>
                <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: theme.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
                  <MaterialCommunityIcons name={CAT_ICON[f.category]} size={26} color={theme.accent} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ color: theme.text, fontSize: 17, fontWeight: '800' }} numberOfLines={1}>{f.vendor || 'Unreviewed receipt'}</Text>
                  <Text style={{ color: theme.textDim }}>{fmtShortDate(date)}{d.kind === 'server' && d.row.job_number ? ` · Job ${d.row.job_number}` : ''}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Text style={{ color: theme.text, fontSize: 18, fontWeight: '900' }}>{money(f.total)}</Text>
                  <StatusBadge kind={kind} />
                </View>
              </Row>
              {note && kind !== 'delivered' ? <Text style={{ color: kind === 'failed' ? theme.danger : theme.textDim, fontSize: 14 }} numberOfLines={2}>{note}</Text> : null}
            </Card>
          );
        }}
      />

      <PickerModal<string>
        visible={jobPicker}
        title="Filter by job"
        items={jobs}
        keyOf={(j) => j}
        labelOf={(j) => `Job ${j}`}
        allowClear
        onClose={() => setJobPicker(false)}
        onPick={(j) => { setJobPicker(false); setJob(j); }}
      />
    </SafeAreaView>
  );
}
