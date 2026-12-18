import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from '../../src/nav';
import { backend } from '../../src/lib/backend';
import { useTheme } from '../../src/lib/theme';
import { haptic } from '../../src/lib/haptics';
import { ApiError, signedImageUrl, submitReceipt } from '../../src/lib/api';
import { fmtDateTime } from '../../src/lib/format';
import { normalizeRow, type ReceiptFields, type ReceiptRow } from '../../src/lib/types';
import { useQueue } from '../../src/state/queue';
import { useSession } from '../../src/state/session';
import { DEMO_MODE } from '../../src/lib/backend';
import { CATEGORY_LABEL, money } from '../../src/lib/logic';
import { Banner, Body, Button, Card, KV, Label, Screen, StatusBadge, type StatusKind } from '../../src/components/ui';

export default function ReceiptDetail() {
  const { theme } = useTheme();
  const router = useRouter();
  const { id, local } = useLocalSearchParams<{ id: string; local?: string }>();
  const { session } = useSession();
  const { items, process, update, remove } = useQueue();
  const [row, setRow] = useState<ReceiptRow | null>(null);
  const [img, setImg] = useState<string | null>(null);
  const [zoom, setZoom] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(!local);

  const queued = local ? items.find((i) => i.clientId === id) : undefined;

  const load = useCallback(async () => {
    if (local) return;
    const { data } = await backend.from('receipts').select('*').eq('id', id).single();
    setLoading(false);
    if (!data) return;
    const r = normalizeRow(data as Record<string, unknown>);
    setRow(r);
    setImg(await signedImageUrl(r.image_path));
  }, [id, local]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center' }}><ActivityIndicator color={theme.accent} /></View>;

  // ---- Local outbox item ----------------------------------------------------
  if (local) {
    if (!queued) {
      return (
        <Screen edges={[]}>
          <Banner tone="success" icon="check-circle">This receipt is no longer in the outbox — it was delivered or removed.</Banner>
          <Button title="Back to history" onPress={() => router.back()} />
        </Screen>
      );
    }
    const kind: StatusKind = queued.state === 'failed' ? 'failed' : queued.state === 'duplicate' ? 'duplicate' : queued.state === 'sending' ? 'sending' : 'pending';
    return (
      <Screen edges={[]}>
        <StatusBadge kind={kind} />
        {queued.error ? <Banner tone={kind === 'failed' ? 'danger' : 'warning'} icon="information">{queued.error}</Banner> : null}
        <Pressable onPress={() => setZoom(true)}><Image source={{ uri: queued.imageUri }} style={{ height: 220, borderRadius: 14, backgroundColor: theme.surfaceAlt }} resizeMode="cover" /></Pressable>
        <Details f={queued.fields} odometer={queued.odometer} />
        {queued.state === 'duplicate' ? (
          <>
            <Button title="It's different — send it" icon="send" loading={busy} onPress={async () => {
              setBusy(true);
              await update(queued.clientId, { confirmDuplicate: true, state: 'queued' });
              await process(queued.clientId);
              setBusy(false);
            }} />
            <Button title="Don't send (delete)" variant="danger" onPress={async () => { await remove(queued.clientId); router.back(); }} />
          </>
        ) : (
          <>
            <Button title={queued.state === 'failed' ? 'Try again' : 'Send now'} icon="send" loading={busy || queued.state === 'sending'} onPress={async () => {
              setBusy(true);
              const r = await process(queued.clientId);
              setBusy(false);
              if (r?.state === 'delivered') { haptic.success(); router.back(); }
            }} />
            {!queued.serverSaved ? <Button title="Delete" variant="ghost" icon="trash-can-outline" onPress={async () => { await remove(queued.clientId); router.back(); }} /> : null}
          </>
        )}
        <Modal visible={zoom} transparent onRequestClose={() => setZoom(false)}>
          <Pressable style={{ flex: 1, backgroundColor: '#000' }} onPress={() => setZoom(false)}><Image source={{ uri: queued.imageUri }} style={{ flex: 1 }} resizeMode="contain" /></Pressable>
        </Modal>
      </Screen>
    );
  }

  // ---- Server receipt ---------------------------------------------------------
  if (!row) return <Screen edges={[]}><Body dim>Receipt not found.</Body></Screen>;
  const kind: StatusKind = row.status === 'delivered' ? 'delivered' : row.status === 'failed' ? 'failed' : row.status === 'processing' ? 'sending' : 'pending';
  const mine = row.user_id === session?.user.id;

  const retry = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await submitReceipt({
        client_id: row.client_id, image_path: row.image_path, image_sha256: null, fields: row as unknown as ReceiptFields,
        odometer: row.odometer, odometer_image_path: row.odometer_image_path, retry_only: true,
      });
      if (res.delivered) haptic.success(); else haptic.error();
      setMsg(res.delivered ? 'Delivered.' : res.error ?? 'Still sending…');
    } catch (e) {
      haptic.error();
      setMsg(e instanceof ApiError ? e.message : 'Retry failed.');
    }
    setBusy(false);
    load();
  };

  return (
    <Screen edges={[]}>
      <StatusBadge kind={kind} />
      {row.status === 'delivered' ? <Banner tone="success" icon="email-check">{DEMO_MODE ? `Simulated delivery ${fmtDateTime(row.delivered_at)}. Demo mode: no email was sent.` : `Emailed to accounting ${fmtDateTime(row.delivered_at)}.`}</Banner> : null}
      {row.status === 'failed' ? <Banner tone="danger" icon="email-alert">{row.delivery_error ?? 'Delivery failed.'}</Banner> : null}
      {msg ? <Banner tone="info" icon="information">{msg}</Banner> : null}
      <Pressable onPress={() => img && setZoom(true)}>
        {img ? <Image source={{ uri: img }} style={{ height: 240, borderRadius: 14, backgroundColor: theme.surfaceAlt }} resizeMode="cover" /> : <View style={{ height: 240, borderRadius: 14, backgroundColor: theme.surfaceAlt }} />}
      </Pressable>
      <Details f={row} odometer={row.odometer} />
      {row.odometer_flag ? <Banner tone="warning" icon="speedometer">{row.odometer_flag}</Banner> : null}
      {row.validation_warnings.length ? <Banner tone="warning" icon="alert">{row.validation_warnings.map((w) => w.message).join('\n')}</Banner> : null}
      <Card>
        <Label>Submitted as</Label>
        <KV k="Employee" v={`${row.employee_name} (${row.employee_code || '—'})`} />
        <KV k="Job" v={row.job_number || '—'} />
        <KV k="Job site" v={row.job_site_address || '—'} />
        <KV k="Vehicle" v={row.vehicle_number || '—'} />
        <KV k="Submitted" v={fmtDateTime(row.created_at)} />
      </Card>
      {mine && (row.status === 'failed' || row.status === 'pending') ? <Button title="Retry delivery" icon="refresh" loading={busy} onPress={retry} /> : null}
      <Modal visible={zoom} transparent onRequestClose={() => setZoom(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000' }} onPress={() => setZoom(false)}>{img ? <Image source={{ uri: img }} style={{ flex: 1 }} resizeMode="contain" /> : null}</Pressable>
      </Modal>
    </Screen>
  );
}

function Details({ f, odometer }: { f: Pick<ReceiptFields, 'vendor' | 'purchased_at' | 'transaction_address' | 'subtotal' | 'tax' | 'total' | 'fuel_gallons' | 'price_per_gallon' | 'items' | 'category'>; odometer: number | null }) {
  const { theme } = useTheme();
  return (
    <Card>
      <Text style={{ color: theme.text, fontSize: 22, fontWeight: '900' }}>{f.vendor || '—'}</Text>
      <KV k="Category" v={CATEGORY_LABEL[f.category]} />
      <KV k="Date" v={fmtDateTime(f.purchased_at)} />
      <KV k="Location" v={f.transaction_address || '—'} />
      <KV k="Subtotal" v={money(f.subtotal)} />
      <KV k="Sales tax" v={money(f.tax)} />
      <KV k="Total" v={money(f.total)} strong />
      {f.category === 'fuel' ? (
        <>
          <KV k="Gallons" v={f.fuel_gallons === null ? '—' : String(f.fuel_gallons)} />
          <KV k="Price / gallon" v={f.price_per_gallon === null ? '—' : `$${f.price_per_gallon.toFixed(3)}`} />
          <KV k="Odometer" v={odometer === null ? '—' : odometer.toLocaleString('en-US')} />
        </>
      ) : null}
      {f.items.length ? (
        <View style={{ marginTop: 6, gap: 4 }}>
          <Label>Items</Label>
          {f.items.map((i, idx) => <KV key={idx} k={i.description} v={money(i.amount)} />)}
        </View>
      ) : null}
    </Card>
  );
}
