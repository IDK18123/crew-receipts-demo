// DEMO BUILD: every "server" call is answered by the simulated backend in src/demo.
// Nothing leaves the phone.
import { backend } from './backend';
import { callDemoFunction } from '../demo';
import { DemoHttpError } from '../demo/functions';
import type { ReceiptFields, ReceiptRow } from './types';
import { normalizeRow } from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number, // 0 = network / timeout
    public code: string,
    public body: Record<string, unknown> = {},
  ) {
    super(message);
  }
  /** Worth retrying automatically (connectivity, timeouts, server hiccups). */
  get retryable(): boolean {
    return this.status === 0 || this.status === 429 || this.status === 503 || this.status === 504 || this.code === 'vision_busy';
  }
}

async function callFunction<T>(name: string, body: unknown): Promise<{ status: number; data: T }> {
  try {
    return (await callDemoFunction(name, body)) as { status: number; data: T };
  } catch (e) {
    if (e instanceof DemoHttpError) throw new ApiError(e.message, e.status, e.code, e.body);
    throw e;
  }
}

export interface ScanResult {
  is_receipt: boolean;
  fields: ReceiptFields;
  purchased_at_local: string | null;
  confidence: number;
  issues: { field: string; message: string }[];
  raw: unknown;
}

/** SIMULATED: returns sample receipt values; the photo is not actually read. */
export async function scanReceipt(base64: string): Promise<ScanResult> {
  const { data } = await callFunction<ScanResult>('scan-receipt', { image_base64: base64, mode: 'receipt' });
  return data;
}

/** SIMULATED: continues from the vehicle's last reading. */
export async function scanOdometer(base64: string): Promise<{ odometer: number | null; unit: string; confidence: number }> {
  const { data } = await callFunction<{ odometer: number | null; unit: string; confidence: number }>('scan-receipt', { image_base64: base64, mode: 'odometer' });
  return data;
}

export interface SubmitPayload {
  client_id: string;
  image_path: string;
  image_sha256: string | null;
  fields: ReceiptFields;
  odometer: number | null;
  odometer_image_path: string | null;
  extraction_raw?: unknown;
  confirm_duplicate?: boolean;
  retry_only?: boolean;
}

export interface SubmitResult {
  receipt: ReceiptRow | null;
  /** True when the (simulated) delivery succeeded. No email is ever sent in the demo. */
  delivered: boolean;
  inFlight: boolean;
  error?: string;
}

export async function submitReceipt(p: SubmitPayload): Promise<SubmitResult> {
  const { status, data } = await callFunction<{ receipt?: Record<string, unknown>; message?: string }>('submit-receipt', p);
  const receipt = data.receipt ? normalizeRow(data.receipt) : null;
  return {
    receipt,
    delivered: receipt?.status === 'delivered',
    inFlight: status === 202 || receipt?.status === 'processing',
    error: receipt?.status === 'failed' ? receipt.delivery_error ?? data.message ?? 'Delivery failed.' : undefined,
  };
}

/** Saves the photo in the simulated storage. Re-saving the same path is treated as success. */
export async function uploadImage(path: string, base64: string): Promise<string> {
  const { error } = await backend.storage.from('receipts').upload(path, base64);
  if (error) {
    const msg = String(error.message ?? '');
    if (/exists|duplicate/i.test(msg) || String(error.statusCode ?? '') === '409') return path;
    if (/network/i.test(msg)) throw new ApiError('No connection to the server.', 0, 'network');
    throw new ApiError(`Image upload failed: ${msg}`, 500, 'upload_failed');
  }
  return path;
}

export async function lastOdometer(vehicle: string): Promise<{ odometer: number; at: string } | null> {
  if (!vehicle) return null;
  const { data, error } = await backend.rpc('last_odometer', { p_vehicle: vehicle });
  if (error || !data || !Array.isArray(data) || !data.length) return null;
  const row = data[0] as { odometer: number; at: string };
  return { odometer: Number(row.odometer), at: row.at };
}

export async function signedImageUrl(path: string): Promise<string | null> {
  const { data } = await backend.storage.from('receipts').createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}
