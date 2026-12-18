// DEMO BUILD: simulated "server" steps.
//  - scan-receipt: returns sample receipt data. No photo is read and no AI service is called.
//  - submit-receipt: runs the app's validation, duplicate and odometer checks, saves to the
//    on-phone demo database and marks the receipt "delivered". No email is ever sent.
import {
  categorize, checkOdometer, isLikelyDuplicate, normalizeExtraction, toIsoDate, validateReceipt, type ReceiptFields,
} from '../lib/logic';
import { DEMO_USER_ID, uuid, type DemoDb, type Row } from './store';
import { delay, latestOdometer } from './client';

export class DemoHttpError extends Error {
  constructor(public status: number, public code: string, message: string, public body: Record<string, unknown> = {}) {
    super(message);
  }
}

export interface DemoFunctionDeps {
  db: DemoDb;
  fileExists(path: string): Promise<boolean>;
  isOffline(): boolean;
  /** Scales the fake network delays (0 in tests). */
  latency?: number;
}

/** Sample receipts the simulated AI "reads". Rotates so repeated scans look different. */
const SAMPLES: Record<string, unknown>[] = [
  {
    vendor: 'Interstate Fuel Stop #482', transaction_address: '1200 I-75 Exit 118, Calhoun, GA',
    subtotal: null, tax: null, total: 86.47, fuel_gallons: 24.998, price_per_gallon: 3.459,
    items: [{ description: 'Diesel #2', quantity: 24.998, amount: 86.47 }], category: 'fuel',
  },
  {
    vendor: 'Metro Electrical Supply', transaction_address: '233 Industrial Blvd, Chattanooga, TN',
    subtotal: 249.49, tax: 23.08, total: 272.57, fuel_gallons: null, price_per_gallon: null,
    items: [
      { description: 'THHN 12 AWG CU 500ft', quantity: 1, amount: 89.0 },
      { description: '3/4" EMT conduit 10ft', quantity: 20, amount: 142.0 },
      { description: 'Wire nuts, box of 100', quantity: 1, amount: 18.49 },
    ],
    category: 'materials',
  },
  {
    vendor: 'Main Street Diner', transaction_address: '14 Main St, Dalton, GA',
    subtotal: 52.4, tax: 4.85, total: 57.25, fuel_gallons: null, price_per_gallon: null,
    items: [{ description: 'Crew lunch (4)', quantity: 1, amount: 52.4 }], category: 'other',
  },
];
let sampleIndex = 0;

const pad = (n: number) => String(n).padStart(2, '0');
function naiveLocal(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
}

function currentProfile(db: DemoDb): Row {
  const p = db.tables.profiles.find((x) => x.id === DEMO_USER_ID);
  if (!p) throw new DemoHttpError(403, 'no_profile', 'Your profile is missing. Sign out and back in.');
  return p;
}

export async function demoFunction(name: string, body: any, deps: DemoFunctionDeps): Promise<{ status: number; data: any }> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const lat = deps.latency ?? 1;
  if (deps.isOffline()) throw new DemoHttpError(0, 'network', 'No connection to the server.');
  await deps.db.ready();
  if (name === 'scan-receipt') return scan(body, deps, lat);
  if (name === 'submit-receipt') return submit(body, deps, lat);
  throw new DemoHttpError(404, 'not_found', `Function ${name} is not simulated in demo mode.`);
}

async function scan(body: { image_base64?: string; mode?: string }, deps: DemoFunctionDeps, lat: number) {
  if (!body?.image_base64) throw new DemoHttpError(400, 'bad_request', 'No image was sent.');
  await delay(1600 * lat);
  if (body.mode === 'odometer') {
    const p = currentProfile(deps.db);
    const prev = latestOdometer(deps.db, p.vehicle_number);
    const reading = (prev?.odometer ?? 45000) + 250 + Math.floor(Math.random() * 150);
    return { status: 200, data: { odometer: reading, unit: 'mi', confidence: 0.9, simulated: true } };
  }
  const raw = { ...SAMPLES[sampleIndex++ % SAMPLES.length], is_receipt: true, confidence: 0.93, simulated: true };
  const purchased = new Date(Date.now() - 20 * 60000);
  const fields = normalizeExtraction(raw);
  const { errors, warnings } = validateReceipt(fields);
  return {
    status: 200,
    data: {
      is_receipt: true,
      fields: { ...fields, purchased_at: null },
      purchased_at_local: naiveLocal(purchased),
      confidence: 0.93,
      issues: [...errors, ...warnings].filter((i) => i.field !== 'purchased_at'),
      raw,
    },
  };
}

interface SubmitBody {
  client_id: string;
  image_path: string;
  image_sha256?: string | null;
  fields: ReceiptFields;
  odometer?: number | null;
  odometer_image_path?: string | null;
  extraction_raw?: unknown;
  confirm_duplicate?: boolean;
  retry_only?: boolean;
}

async function submit(body: SubmitBody, deps: DemoFunctionDeps, lat: number) {
  const { db } = deps;
  if (!body?.client_id) throw new DemoHttpError(400, 'bad_request', 'Missing submission ID.');
  const profile = currentProfile(db);
  if (!profile.active) throw new DemoHttpError(403, 'inactive', 'Your account is disabled. Contact your manager.');
  await delay(700 * lat);

  let row = db.tables.receipts.find((r) => r.client_id === body.client_id);
  if (row && row.user_id !== profile.id) throw new DemoHttpError(403, 'forbidden', 'Not your receipt.');
  if (row?.status === 'delivered') return { status: 200, data: { receipt: { ...row }, already: true } };

  if (!row) {
    if (body.retry_only) throw new DemoHttpError(404, 'not_found', 'Receipt not found on the server.');
    if (!body.image_path?.startsWith(`${profile.id}/`) || !(await deps.fileExists(body.image_path))) {
      throw new DemoHttpError(400, 'image_not_uploaded', 'Receipt image has not finished uploading. Try again.');
    }
    const fields = normalizeExtraction(body.fields);
    fields.purchased_at = toIsoDate(body.fields?.purchased_at);
    const cat = body.fields?.category;
    fields.category = cat === 'fuel' || cat === 'materials' || cat === 'other' ? cat : categorize(fields);
    const { errors, warnings } = validateReceipt(fields);
    if (errors.length) throw new DemoHttpError(422, 'invalid', errors.map((e) => e.message).join(' '), { issues: errors });

    const odometer = body.odometer === null || body.odometer === undefined ? null : Math.round(Number(body.odometer));
    if (odometer !== null && (!Number.isFinite(odometer) || odometer < 0)) throw new DemoHttpError(422, 'invalid', 'Odometer reading is invalid.');

    if (!body.confirm_duplicate) {
      const since = new Date(Date.now() - 180 * 86400000).toISOString();
      const dup = db.tables.receipts.find((r) => r.user_id === profile.id && r.created_at >= since && isLikelyDuplicate(
        { client_id: body.client_id, vendor: fields.vendor, total: fields.total, purchased_at: fields.purchased_at, image_sha256: body.image_sha256 },
        { client_id: r.client_id, vendor: r.vendor, total: Number(r.total), purchased_at: r.purchased_at, image_sha256: r.image_sha256 },
      ));
      if (dup) throw new DemoHttpError(409, 'possible_duplicate', 'This looks like a receipt you already submitted.', { duplicate_of: dup });
    }

    let odometerFlag: string | null = null;
    if (odometer !== null && profile.vehicle_number) {
      const prev = latestOdometer(db, profile.vehicle_number);
      odometerFlag = checkOdometer(odometer, prev, fields.fuel_gallons, fields.purchased_at ? new Date(fields.purchased_at) : new Date()).flag;
    }

    row = {
      id: uuid(), client_id: body.client_id, user_id: profile.id, ...fields, items: fields.items,
      employee_name: profile.full_name, employee_code: profile.employee_id, job_number: profile.job_number,
      job_site_address: profile.job_site_address, vehicle_number: profile.vehicle_number,
      odometer, odometer_flag: odometerFlag, odometer_image_path: body.odometer_image_path ?? null,
      image_path: body.image_path, image_sha256: body.image_sha256 ?? null, extraction_raw: body.extraction_raw ?? null,
      validation_warnings: warnings, status: 'pending', attempts: 0, delivery_error: null, delivered_at: null,
      email_message_id: null, created_at: new Date().toISOString(),
    };
    db.tables.receipts.push(row);
  }

  // "Deliver" (SIMULATED — no email is sent)
  row.status = 'processing';
  row.attempts = Number(row.attempts ?? 0) + 1;
  await delay(900 * lat);
  const settings = db.tables.app_settings[0];
  const recipients: string[] = (settings?.accounting_emails ?? []).filter((e: string) => /.+@.+\..+/.test(e));
  if (!recipients.length) {
    Object.assign(row, { status: 'failed', delivery_error: 'No accounting email is configured. Ask a manager to set one in Admin → Settings.' });
    await db.save();
    return { status: 502, data: { error: 'delivery_failed', message: row.delivery_error, receipt: { ...row } } };
  }
  Object.assign(row, { status: 'delivered', delivery_error: null, delivered_at: new Date().toISOString(), email_message_id: `demo-simulated-${uuid().slice(0, 8)}` });
  await db.save();
  return { status: 200, data: { receipt: { ...row }, simulated: true } };
}
