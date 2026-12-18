import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { usePreventRemove, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../src/lib/theme';
import { haptic } from '../src/lib/haptics';
import { lastOdometer } from '../src/lib/api';
import { deleteLocal } from '../src/lib/image';
import { fmtDateInput, fmtTimeInput, numText, parseDateTime, parseNum } from '../src/lib/format';
import { draftStore, useDraft } from '../src/state/draft';
import { useQueue, type ProcessOutcome, type QueueItem } from '../src/state/queue';
import { useSession } from '../src/state/session';
import type { Category, LineItem } from '../src/lib/types';
import { DEMO_MODE } from '../src/lib/backend';
import { SimulatedTag } from '../src/components/DemoBanner';
import { checkOdometer, money, validateReceipt, type Issue } from '../src/lib/logic';
import { Banner, Body, Button, Card, Field, IconButton, Label, Row, Segmented } from '../src/components/ui';

type TextFields = { vendor: string; date: string; time: string; address: string; subtotal: string; tax: string; total: string; gallons: string; ppg: string; odometer: string };

export default function Review() {
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const draft = useDraft();
  const { profile } = useSession();
  const { enqueue, process, update, remove, online } = useQueue();

  const [t, setT] = useState<TextFields>({ vendor: '', date: '', time: '', address: '', subtotal: '', tax: '', total: '', gallons: '', ppg: '', odometer: '' });
  const [showErrors, setShowErrors] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [prevOdo, setPrevOdo] = useState<{ odometer: number; at: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<ProcessOutcome | null>(null);
  const [discardAsk, setDiscardAsk] = useState(false);
  const allowLeave = useRef(false);
  const edited = useRef(false);
  const scrollRef = useRef<ScrollViewInstance>(null);

  // Fill the text inputs from the extraction once it arrives (unless the employee already started typing).
  useEffect(() => {
    if (!draft) return;
    if (edited.current && !draft.fromQueue) return;
    const f = draft.fields;
    setT((prev) => ({
      vendor: f.vendor,
      date: fmtDateInput(f.purchased_at),
      time: fmtTimeInput(f.purchased_at),
      address: f.transaction_address,
      subtotal: numText(f.subtotal, f.subtotal === null ? undefined : 2),
      tax: numText(f.tax, f.tax === null ? undefined : 2),
      total: numText(f.total, f.total === null ? undefined : 2),
      gallons: numText(f.fuel_gallons),
      ppg: numText(f.price_per_gallon),
      odometer: draft.odometer === null ? prev.odometer : String(draft.odometer),
    }));
  }, [draft?.scanned, draft?.clientId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Odometer read from a dashboard photo
  useEffect(() => {
    if (draft?.odometer !== null && draft?.odometer !== undefined) setT((p) => ({ ...p, odometer: String(draft.odometer) }));
  }, [draft?.odometer]);

  // Previous reading for this vehicle (server, falling back to the last one cached on this phone)
  const vehicle = profile?.vehicle_number ?? '';
  useEffect(() => {
    if (!vehicle) return;
    const cacheKey = `odo:${vehicle}`;
    (async () => {
      const remote = online ? await lastOdometer(vehicle).catch(() => null) : null;
      const cachedRaw = await AsyncStorage.getItem(cacheKey).catch(() => null);
      const cached = cachedRaw ? (JSON.parse(cachedRaw) as { odometer: number; at: string }) : null;
      const best = [remote, cached].filter(Boolean).sort((a, b) => b!.odometer - a!.odometer)[0] ?? null;
      setPrevOdo(best);
    })();
  }, [vehicle, online]);

  // Warn before leaving with an unsent receipt
  const disableLeaveGuard = usePreventRemove(
    Boolean(draft && !draft.fromQueue && !outcome && !submitting),
    () => {
      if (allowLeave.current) return;
      setDiscardAsk(true);
    },
  );

  const fields = draft?.fields;
  const odometerNum = t.odometer.trim() ? Number(t.odometer.replace(/[^0-9]/g, '')) : null;
  const validation = useMemo(() => (fields ? validateReceipt(fields) : { errors: [], warnings: [] }), [fields]);
  const odoCheck = useMemo(
    () => (fields?.category === 'fuel' ? checkOdometer(odometerNum, prevOdo, fields.fuel_gallons) : null),
    [fields?.category, fields?.fuel_gallons, odometerNum, prevOdo],
  );

  if (!draft || !fields) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 }}>
        <Body dim>No receipt in progress.</Body>
        <Button title="Back to home" onPress={() => router.replace('/')} />
      </View>
    );
  }

  const issueFor = (field: Issue['field'], list: Issue[]) => list.find((i) => i.field === field)?.message ?? null;
  const err = (f: Issue['field']) => (showErrors ? issueFor(f, validation.errors) : null);
  const warn = (f: Issue['field']) => issueFor(f, validation.warnings);

  const setText = (k: keyof TextFields, v: string) => {
    edited.current = true;
    setT((p) => ({ ...p, [k]: v }));
    switch (k) {
      case 'vendor': return draftStore.patchFields({ vendor: v });
      case 'address': return draftStore.patchFields({ transaction_address: v });
      case 'subtotal': return draftStore.patchFields({ subtotal: parseNum(v) });
      case 'tax': return draftStore.patchFields({ tax: parseNum(v) });
      case 'total': return draftStore.patchFields({ total: parseNum(v) });
      case 'gallons': return draftStore.patchFields({ fuel_gallons: parseNum(v) });
      case 'ppg': return draftStore.patchFields({ price_per_gallon: parseNum(v) });
      case 'odometer': return draftStore.patch({ odometer: v.trim() ? Number(v.replace(/[^0-9]/g, '')) : null });
      case 'date': return draftStore.patchFields({ purchased_at: parseDateTime(v, t.time) });
      case 'time': return draftStore.patchFields({ purchased_at: parseDateTime(t.date, v) });
    }
  };

  const setItems = (items: LineItem[]) => { edited.current = true; draftStore.patchFields({ items }); };

  const toQueueItem = (state: QueueItem['state']): QueueItem => ({
    clientId: draft.clientId,
    createdAt: new Date().toISOString(),
    state,
    imageUri: draft.imageUri,
    imageSha: draft.imageSha,
    imagePath: draft.imagePath,
    odometerImageUri: draft.odometerImageUri,
    odometerImagePath: draft.odometerImagePath,
    fields: draft.fields,
    odometer: draft.fields.category === 'fuel' ? draft.odometer : null,
    extractionRaw: draft.extractionRaw,
    scanned: draft.scanned,
    confirmDuplicate: false,
    attempts: 0,
    error: null,
    serverSaved: false,
  });

  const submit = async () => {
    if (validation.errors.length) {
      setShowErrors(true);
      haptic.error();
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    setSubmitting(true);
    haptic.heavy();
    if (draft.fields.category === 'fuel' && draft.odometer !== null && vehicle) {
      AsyncStorage.setItem(`odo:${vehicle}`, JSON.stringify({ odometer: draft.odometer, at: draft.fields.purchased_at ?? new Date().toISOString() })).catch(() => {});
    }
    const res = await enqueue(toQueueItem('queued'), true);
    setSubmitting(false);
    const out = res ?? { state: 'queued' as const, receipt: null, error: 'Saved. It will send automatically.' };
    setOutcome(out);
    if (out.state === 'delivered') haptic.success();
    else if (out.state === 'failed' || out.state === 'duplicate') haptic.error();
    else haptic.warning();
  };

  const saveForLater = async () => {
    allowLeave.current = true;
    disableLeaveGuard();
    await enqueue(toQueueItem('needs_review'), false);
    haptic.success();
    draftStore.set(null);
    router.replace('/history');
  };

  const finish = () => {
    allowLeave.current = true;
    disableLeaveGuard();
    draftStore.set(null);
    router.replace('/');
  };

  const status = draft.scanning
    ? { tone: 'info' as const, icon: 'text-recognition' as const, text: DEMO_MODE ? 'Reading receipt… (simulated AI)' : 'Reading receipt…' }
    : draft.scanError === 'offline'
      ? { tone: 'warning' as const, icon: 'cloud-off-outline' as const, text: "Offline — type the details, or save it and we'll read it when you're back online." }
      : draft.scanError
        ? { tone: 'danger' as const, icon: 'alert-circle' as const, text: draft.scanError }
        : draft.scanned && (draft.confidence ?? 1) < 0.6
          ? { tone: 'warning' as const, icon: 'eye-check' as const, text: 'Hard to read — please check every field.' }
          : draft.scanned
            ? { tone: 'success' as const, icon: 'check-circle' as const, text: DEMO_MODE ? 'Simulated scan: these are SAMPLE values, not read from your photo. Edit them, then submit.' : 'Scanned. Check the numbers, then submit.' }
            : null;

  const catOptions: { value: Category; label: string; icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'] }[] = [
    { value: 'fuel', label: 'Fuel', icon: 'gas-station' },
    { value: 'materials', label: 'Materials', icon: 'tools' },
    { value: 'other', label: 'Other', icon: 'dots-horizontal-circle' },
  ];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: theme.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
        {status ? (
          <Banner tone={status.tone} icon={status.icon}>
            <Row>
              {draft.scanning ? <ActivityIndicator color={theme.info} /> : null}
              <Body style={{ flex: 1 }}>{status.text}</Body>
            </Row>
          </Banner>
        ) : null}
        {showErrors && validation.errors.length ? (
          <Banner tone="danger" icon="alert-octagon">{validation.errors.map((e) => e.message).join('\n')}</Banner>
        ) : null}

        <Row style={{ alignItems: 'flex-start' }}>
          <Pressable onPress={() => setZoom(true)} accessibilityLabel="View receipt photo">
            <Image source={{ uri: draft.imageUri }} style={{ width: 96, height: 128, borderRadius: 12, backgroundColor: theme.surfaceAlt }} />
            <View style={{ position: 'absolute', right: 6, bottom: 6, backgroundColor: '#000A', borderRadius: 10, padding: 4 }}>
              <MaterialCommunityIcons name="magnify-plus" size={18} color="#fff" />
            </View>
          </Pressable>
          <View style={{ flex: 1, gap: 6 }}>
            <Label>Total</Label>
            <Text style={{ color: theme.text, fontSize: 36, fontWeight: '900' }}>{money(fields.total)}</Text>
            <Body dim numberOfLines={1}>{fields.vendor || 'Vendor'}</Body>
            <Row>
              <MaterialCommunityIcons name={draft.imagePath ? 'cloud-check' : draft.uploading ? 'cloud-upload' : 'cloud-outline'} size={16} color={draft.imagePath ? theme.success : theme.textDim} />
              <Text style={{ color: theme.textDim, fontSize: 13 }}>{draft.imagePath ? 'Photo uploaded' : draft.uploading ? 'Uploading photo…' : 'Photo saved on phone'}</Text>
            </Row>
          </View>
        </Row>

        <Segmented options={catOptions} value={fields.category} onChange={(c) => { edited.current = true; draftStore.patchFields({ category: c }); }} />

        <Field label="Vendor" value={t.vendor} onChangeText={(v) => setText('vendor', v)} placeholder="Store name" error={err('vendor')} autoCapitalize="words" />
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1.2 }}><Field label="Date" value={t.date} onChangeText={(v) => setText('date', v)} placeholder="MM/DD/YYYY" keyboardType="numbers-and-punctuation" error={err('purchased_at')} warning={warn('purchased_at')} /></View>
          <View style={{ flex: 1 }}><Field label="Time" value={t.time} onChangeText={(v) => setText('time', v)} placeholder="2:30 PM" keyboardType="numbers-and-punctuation" /></View>
        </Row>
        <Field label="Store address" value={t.address} onChangeText={(v) => setText('address', v)} placeholder="Where it was bought" multiline />

        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}><Field label="Subtotal" prefix="$" value={t.subtotal} onChangeText={(v) => setText('subtotal', v)} keyboardType="decimal-pad" error={err('subtotal')} /></View>
          <View style={{ flex: 1 }}><Field label="Sales tax" prefix="$" value={t.tax} onChangeText={(v) => setText('tax', v)} keyboardType="decimal-pad" error={err('tax')} warning={warn('tax')} /></View>
        </Row>
        <Field label="Total" prefix="$" value={t.total} onChangeText={(v) => setText('total', v)} keyboardType="decimal-pad" error={err('total')} warning={warn('total')} />

        {fields.category === 'fuel' ? (
          <Card>
            <Row><MaterialCommunityIcons name="gas-station" size={22} color={theme.accent} /><Label>Fuel & mileage</Label></Row>
            <Row style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}><Field label="Gallons" value={t.gallons} onChangeText={(v) => setText('gallons', v)} keyboardType="decimal-pad" error={err('fuel_gallons')} warning={warn('fuel_gallons')} /></View>
              <View style={{ flex: 1 }}><Field label="Price / gal" prefix="$" value={t.ppg} onChangeText={(v) => setText('ppg', v)} keyboardType="decimal-pad" warning={warn('price_per_gallon')} /></View>
            </Row>
            <Field
              label={`Odometer${vehicle ? ` · ${vehicle}` : ''}`}
              value={t.odometer}
              onChangeText={(v) => setText('odometer', v.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder="Current miles"
              warning={odoCheck?.flag ?? draft.odometerNote}
            />
            {prevOdo ? (
              <Body dim style={{ fontSize: 14 }}>
                Last reading {prevOdo.odometer.toLocaleString('en-US')}
                {odoCheck?.milesSinceLast && odoCheck.milesSinceLast > 0 ? ` · ${odoCheck.milesSinceLast.toLocaleString('en-US')} mi since` : ''}
                {odoCheck?.mpg ? ` · ${odoCheck.mpg} MPG` : ''}
              </Body>
            ) : null}
            {!vehicle ? <Banner tone="warning" icon="truck-alert">No vehicle assigned. Set one in Profile so mileage is tracked.</Banner> : null}
            <Button
              title={draft.odometerScanning ? 'Reading dashboard…' : draft.odometerImageUri ? 'Retake dashboard photo' : 'Photo of dashboard'}
              icon="speedometer"
              variant="secondary"
              loading={draft.odometerScanning}
              onPress={() => router.push({ pathname: '/capture', params: { mode: 'odometer' } })}
            />
          </Card>
        ) : null}

        <ItemsEditor items={fields.items} onChange={setItems} warning={warn('items')} />

        {validation.warnings.length > 0 && !showErrors ? (
          <Body dim style={{ fontSize: 13 }}>Yellow notes are sent to accounting with the receipt. Fix them if they're wrong, or submit as is.</Body>
        ) : null}

        {(draft.scanError === 'offline' || !online) && !draft.fromQueue ? (
          <Button title="Save for later" variant="ghost" icon="content-save-outline" onPress={saveForLater} />
        ) : null}
        {draft.fromQueue ? (
          <Button title="Delete this receipt" variant="ghost" icon="trash-can-outline" onPress={async () => { await remove(draft.clientId); finish(); }} />
        ) : null}
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 16, paddingBottom: insets.bottom + 12, backgroundColor: theme.bg, borderTopWidth: 1, borderTopColor: theme.border }}>
        <Button
          title={online ? `Submit ${fields.total ? money(fields.total) : ''}` : 'Submit (sends when online)'}
          icon="send"
          onPress={submit} // a reopened "saved for later" item is replaced in the outbox (same client ID)
          loading={submitting}
          disabled={draft.scanning && !edited.current}
        />
      </View>

      <Modal visible={zoom} transparent animationType="fade" onRequestClose={() => setZoom(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000' }} onPress={() => setZoom(false)}>
          <Image source={{ uri: draft.imageUri }} style={{ flex: 1 }} resizeMode="contain" />
          <Text style={{ color: '#fff', textAlign: 'center', padding: 24 }}>Tap to close</Text>
        </Pressable>
      </Modal>

      <Modal visible={discardAsk} transparent animationType="fade" onRequestClose={() => setDiscardAsk(false)}>
        <View style={{ flex: 1, backgroundColor: '#000A', justifyContent: 'center', padding: 24 }}>
          <Card style={{ gap: 14 }}>
            <Text style={{ color: theme.text, fontSize: 20, fontWeight: '800' }}>Discard this receipt?</Text>
            <Body dim>It hasn't been submitted.</Body>
            <Button title="Keep editing" onPress={() => setDiscardAsk(false)} />
            <Button title="Save for later" variant="secondary" onPress={() => { setDiscardAsk(false); saveForLater(); }} />
            <Button title="Discard" variant="danger" onPress={() => { setDiscardAsk(false); deleteLocal(draft.imageUri); deleteLocal(draft.odometerImageUri); finish(); }} />
          </Card>
        </View>
      </Modal>

      {outcome ? (
        <ResultOverlay
          outcome={outcome}
          onDone={finish}
          onRetry={async () => {
            setOutcome(null);
            setSubmitting(true);
            const r = await process(draft.clientId);
            setSubmitting(false);
            setOutcome(r ?? { state: 'queued', receipt: null, error: null });
          }}
          onConfirmDuplicate={async () => {
            setOutcome(null);
            setSubmitting(true);
            await update(draft.clientId, { confirmDuplicate: true, state: 'queued' });
            const r = await process(draft.clientId);
            setSubmitting(false);
            setOutcome(r ?? { state: 'queued', receipt: null, error: null });
          }}
          onDiscardDuplicate={async () => { await remove(draft.clientId); finish(); }}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

function ItemsEditor({ items, onChange, warning }: { items: LineItem[]; onChange: (i: LineItem[]) => void; warning: string | null }) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Pressable onPress={() => setOpen((o) => !o)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 40 }}>
        <Row><MaterialCommunityIcons name="format-list-bulleted" size={22} color={theme.accent} /><Label>Items ({items.length})</Label></Row>
        <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={28} color={theme.textDim} />
      </Pressable>
      {warning ? <Text style={{ color: theme.warning }}>{warning}</Text> : null}
      {!open && items.length > 0 ? <Body dim numberOfLines={2}>{items.map((i) => i.description).join(', ')}</Body> : null}
      {open ? (
        <View style={{ gap: 10 }}>
          {items.map((it, idx) => (
            <Row key={idx} style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 2 }}>
                <Field label="" value={it.description} onChangeText={(v) => onChange(items.map((x, i) => (i === idx ? { ...x, description: v } : x)))} placeholder="Item" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="" prefix="$" value={it.amount === null ? '' : String(it.amount)} keyboardType="decimal-pad"
                  onChangeText={(v) => onChange(items.map((x, i) => (i === idx ? { ...x, amount: parseNum(v) } : x)))} />
              </View>
              <IconButton icon="close-circle" label="Remove item" color={theme.danger} onPress={() => onChange(items.filter((_, i) => i !== idx))} />
            </Row>
          ))}
          <Button title="Add item" icon="plus" variant="secondary" size="md" onPress={() => onChange([...items, { description: '', quantity: null, amount: null }])} />
        </View>
      ) : null}
    </Card>
  );
}

function ResultOverlay({ outcome, onDone, onRetry, onConfirmDuplicate, onDiscardDuplicate }: {
  outcome: ProcessOutcome; onDone: () => void; onRetry: () => void; onConfirmDuplicate: () => void; onDiscardDuplicate: () => void;
}) {
  const { theme } = useTheme();
  const scale = useRef(new Animated.Value(0.6)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, bounciness: 12 }),
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
    if (outcome.state === 'delivered') {
      const timer = setTimeout(onDone, 1800);
      return () => clearTimeout(timer);
    }
  }, [outcome.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const cfg = {
    delivered: DEMO_MODE
      ? { icon: 'check-circle' as const, color: theme.success, title: 'Sent to accounting', text: 'Demo mode: delivery is simulated. No email was actually sent.' }
      : { icon: 'check-circle' as const, color: theme.success, title: 'Sent to accounting', text: 'Delivery confirmed by the server.' },
    sending: { icon: 'progress-upload' as const, color: theme.info, title: 'Sending…', text: 'Still delivering. It will finish in the background.' },
    queued: { icon: 'cloud-clock' as const, color: theme.warning, title: 'Saved — not sent yet', text: outcome.error ?? 'It will send automatically when you have signal.' },
    failed: { icon: 'alert-circle' as const, color: theme.danger, title: 'Not sent', text: outcome.error ?? 'Delivery failed.' },
    duplicate: { icon: 'content-copy' as const, color: theme.warning, title: 'Already submitted?', text: outcome.error ?? 'This looks like a receipt you already sent.' },
    needs_review: { icon: 'pencil' as const, color: theme.accent, title: 'Saved for later', text: '' },
  }[outcome.state];

  return (
    <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: theme.bg + 'F2', justifyContent: 'center', padding: 28, opacity }}>
      <Animated.View style={{ alignItems: 'center', gap: 14, transform: [{ scale }] }}>
        <MaterialCommunityIcons name={cfg.icon} size={110} color={cfg.color} />
        <Text style={{ color: theme.text, fontSize: 28, fontWeight: '900', textAlign: 'center' }}>{cfg.title}</Text>
        <Body dim style={{ textAlign: 'center' }}>{cfg.text}</Body>
        {outcome.state === 'delivered' ? <SimulatedTag>Simulated delivery</SimulatedTag> : null}
      </Animated.View>
      <View style={{ gap: 12, marginTop: 32 }}>
        {outcome.state === 'failed' ? <Button title="Try again" icon="refresh" onPress={onRetry} /> : null}
        {outcome.state === 'duplicate' ? (
          <>
            <Button title="It's different — send it" icon="send" onPress={onConfirmDuplicate} />
            <Button title="Don't send" variant="danger" onPress={onDiscardDuplicate} />
          </>
        ) : null}
        <Button title={outcome.state === 'delivered' ? 'Done' : 'Back to home'} variant={outcome.state === 'delivered' ? 'primary' : 'ghost'} onPress={onDone} />
      </View>
    </Animated.View>
  );
}
