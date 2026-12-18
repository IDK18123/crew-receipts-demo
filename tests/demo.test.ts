import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DemoDb, DEMO_USER_ID, type KeyValue } from '../src/demo/store';
import { createDemoClient, type DemoFiles } from '../src/demo/client';
import { demoFunction, DemoHttpError } from '../src/demo/functions';
import { localNaiveToIso } from '../src/lib/logic';

function memKv(): KeyValue {
  const m = new Map<string, string>();
  return {
    getItem: async (k) => m.get(k) ?? null,
    setItem: async (k, v) => { m.set(k, v); },
    removeItem: async (k) => { m.delete(k); },
  };
}

function setup() {
  const kv = memKv();
  const db = new DemoDb(kv);
  const stored = new Set<string>();
  let offline = false;
  const files: DemoFiles = {
    write: async (p) => { stored.add(p); },
    url: async (p) => (stored.has(p) || p.startsWith('demo-seed/') ? `file:///${p}` : null),
    exists: async (p) => stored.has(p) || p.startsWith('demo-seed/'),
  };
  const client = createDemoClient({ db, kv, files, isOffline: () => offline });
  const call = (name: string, body: unknown) => demoFunction(name, body, { db, fileExists: files.exists, isOffline: () => offline, latency: 0 });
  return { db, client, call, setOffline: (v: boolean) => { offline = v; } };
}

const uuid = () => crypto.randomUUID();

test('demo: seeds sample data on first load and persists it', async () => {
  const kv = memKv();
  const a = new DemoDb(kv);
  await a.ready();
  assert.ok(a.tables.receipts.length >= 10);
  assert.equal(a.tables.jobs.length, 3);
  assert.equal(a.tables.app_settings[0].accounting_emails[0], 'accounting@example.com');
  const b = new DemoDb(kv);
  await b.ready();
  assert.deepEqual(b.tables.receipts.map((r) => r.id), a.tables.receipts.map((r) => r.id));
});

test('demo: sign-in accepts any 6-digit code and rejects others', async () => {
  const { client } = setup();
  assert.equal((await client.auth.getSession()).data.session, null);
  assert.ok((await client.auth.verifyOtp({ email: 'a@b.co', token: '12', type: 'email' })).error);
  const events: string[] = [];
  client.auth.onAuthStateChange((e) => events.push(e));
  const ok = await client.auth.verifyOtp({ email: 'me@example.com', token: '123456', type: 'email' });
  assert.equal(ok.error, null);
  assert.equal((await client.auth.getSession()).data.session?.user.id, DEMO_USER_ID);
  assert.deepEqual(events, ['SIGNED_IN']);
  await client.auth.signOut();
  assert.equal((await client.auth.getSession()).data.session, null);
});

test('demo: query builder supports the filters the screens use', async () => {
  const { client } = setup();
  const mine = await client.from('receipts').select('*').eq('user_id', DEMO_USER_ID).order('created_at', { ascending: false }).range(0, 39);
  assert.equal(mine.error, null);
  assert.ok(mine.data.length > 0);
  assert.ok(mine.data.every((r: { user_id: string }) => r.user_id === DEMO_USER_ID));
  for (let i = 1; i < mine.data.length; i++) assert.ok(mine.data[i - 1].created_at >= mine.data[i].created_at);

  const fuel = await client.from('receipts').select('*').eq('category', 'fuel').in('status', ['delivered']).gte('created_at', new Date(Date.now() - 30 * 86400000).toISOString());
  assert.ok(fuel.data.every((r: { category: string }) => r.category === 'fuel'));

  const search = await client.from('receipts').select('vendor').ilike('vendor', '%metro%');
  assert.ok(search.data.length > 0);
  assert.deepEqual(Object.keys(search.data[0]), ['vendor']);

  const one = await client.from('app_settings').select('*').eq('id', 1).single();
  assert.equal(one.data.company_name, 'Demo Electric Co.');
  const none = await client.from('profiles').select('*').eq('id', 'nope').single();
  assert.equal(none.error?.code, 'PGRST116');
});

test('demo: insert enforces unique numbers; update returns the row', async () => {
  const { client } = setup();
  assert.equal((await client.from('jobs').insert({ job_number: '99-001', name: 'Test', site_address: '' })).error, null);
  assert.equal((await client.from('jobs').insert({ job_number: '99-001', name: 'Again', site_address: '' })).error?.code, '23505');
  const jobs = await client.from('jobs').select('*').order('job_number');
  const added = jobs.data.find((j: { job_number: string }) => j.job_number === '99-001');
  assert.equal(added.active, true);
  const upd = await client.from('jobs').update({ active: false }).eq('id', added.id).select('*').single();
  assert.equal(upd.data.active, false);
});

test('demo: scan returns sample fields; odometer continues from the last reading', async () => {
  const { call, client } = setup();
  await client.auth.verifyOtp({ email: 'me@example.com', token: '123456', type: 'email' });
  const r = await call('scan-receipt', { image_base64: 'abc', mode: 'receipt' });
  assert.equal(r.data.is_receipt, true);
  assert.ok(r.data.fields.vendor);
  assert.ok(r.data.fields.total > 0);
  assert.ok(localNaiveToIso(r.data.purchased_at_local));
  const last = await client.rpc('last_odometer', { p_vehicle: 'T-17' });
  const o = await call('scan-receipt', { image_base64: 'abc', mode: 'odometer' });
  assert.ok(o.data.odometer > last.data[0].odometer);
});

test('demo: submit saves, "delivers" without email, and is idempotent', async () => {
  const { call, client, db } = setup();
  await client.auth.verifyOtp({ email: 'me@example.com', token: '123456', type: 'email' });
  const clientId = uuid();
  const path = `${DEMO_USER_ID}/${clientId}.jpg`;
  await client.storage.from('receipts').upload(path, 'AAAA');
  const fields = { vendor: 'Test Hardware', purchased_at: new Date(Date.now() - 3600000).toISOString(), transaction_address: '', subtotal: 10, tax: 0.8, total: 10.8, fuel_gallons: null, price_per_gallon: null, items: [], category: 'materials' };
  const before = db.tables.receipts.length;
  const res = await call('submit-receipt', { client_id: clientId, image_path: path, image_sha256: 'sha-1', fields, odometer: null, odometer_image_path: null });
  assert.equal(res.status, 200);
  assert.equal(res.data.receipt.status, 'delivered');
  assert.match(res.data.receipt.email_message_id, /^demo-simulated-/);
  assert.equal(res.data.receipt.employee_name, 'Jordan Demo');
  const again = await call('submit-receipt', { client_id: clientId, image_path: path, fields });
  assert.equal(again.data.already, true);
  assert.equal(db.tables.receipts.length, before + 1);

  // Same image under a new submission ID → flagged as a possible duplicate
  await assert.rejects(
    call('submit-receipt', { client_id: uuid(), image_path: path, image_sha256: 'sha-1', fields }),
    (e: unknown) => e instanceof DemoHttpError && e.code === 'possible_duplicate' && e.status === 409,
  );
});

test('demo: validation, missing upload, no recipients and simulated offline behave like the server', async () => {
  const { call, client, db, setOffline } = setup();
  await client.auth.verifyOtp({ email: 'me@example.com', token: '123456', type: 'email' });
  const base = { vendor: 'Shop', purchased_at: new Date(Date.now() - 3600000).toISOString(), transaction_address: '', subtotal: null, tax: null, total: 25, fuel_gallons: null, price_per_gallon: null, items: [], category: 'other' };

  await assert.rejects(call('submit-receipt', { client_id: uuid(), image_path: `${DEMO_USER_ID}/missing.jpg`, fields: base }), (e: unknown) => e instanceof DemoHttpError && e.code === 'image_not_uploaded');

  const id1 = uuid();
  const p1 = `${DEMO_USER_ID}/${id1}.jpg`;
  await client.storage.from('receipts').upload(p1, 'AAAA');
  await assert.rejects(call('submit-receipt', { client_id: id1, image_path: p1, fields: { ...base, vendor: '' } }), (e: unknown) => e instanceof DemoHttpError && e.status === 422);

  db.tables.app_settings[0].accounting_emails = [];
  const failed = await call('submit-receipt', { client_id: id1, image_path: p1, fields: base });
  assert.equal(failed.status, 502);
  assert.equal(failed.data.receipt.status, 'failed');
  assert.match(failed.data.receipt.delivery_error, /No accounting email/);

  db.tables.app_settings[0].accounting_emails = ['ap@example.com'];
  const retried = await call('submit-receipt', { client_id: id1, image_path: p1, fields: base, retry_only: true });
  assert.equal(retried.data.receipt.status, 'delivered');
  assert.equal(retried.data.receipt.attempts, 2);

  setOffline(true);
  await assert.rejects(call('scan-receipt', { image_base64: 'x' }), (e: unknown) => e instanceof DemoHttpError && e.status === 0);
  assert.ok((await client.from('receipts').select('*')).error);
  assert.ok((await client.storage.from('receipts').upload(`${DEMO_USER_ID}/z.jpg`, 'AA')).error);
});
