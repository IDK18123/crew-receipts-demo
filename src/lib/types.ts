import type { Category, LineItem, ReceiptFields, ReceiptStatus } from './logic';

export type { Category, LineItem, ReceiptFields, ReceiptStatus };

export interface Profile {
  id: string;
  email: string | null;
  full_name: string;
  employee_id: string;
  job_number: string;
  job_site_address: string;
  vehicle_number: string;
  role: 'employee' | 'admin';
  onboarded: boolean;
  active: boolean;
}

export interface ReceiptRow {
  id: string;
  client_id: string;
  user_id: string;
  category: Category;
  vendor: string;
  purchased_at: string | null;
  transaction_address: string;
  subtotal: number | null;
  tax: number | null;
  total: number;
  fuel_gallons: number | null;
  price_per_gallon: number | null;
  items: LineItem[];
  employee_name: string;
  employee_code: string;
  job_number: string;
  job_site_address: string;
  vehicle_number: string;
  odometer: number | null;
  odometer_flag: string | null;
  image_path: string;
  odometer_image_path: string | null;
  validation_warnings: { field: string; message: string }[];
  status: ReceiptStatus;
  attempts: number;
  delivery_error: string | null;
  delivered_at: string | null;
  created_at: string;
}

export interface Job { id: string; job_number: string; name: string; site_address: string; active: boolean }
export interface Vehicle { id: string; vehicle_number: string; description: string; active: boolean }

/** Postgres numeric columns arrive as strings — convert them. */
export function normalizeRow(r: Record<string, unknown>): ReceiptRow {
  const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));
  return {
    ...(r as unknown as ReceiptRow),
    subtotal: n(r.subtotal),
    tax: n(r.tax),
    total: Number(r.total),
    fuel_gallons: n(r.fuel_gallons),
    price_per_gallon: n(r.price_per_gallon),
    items: Array.isArray(r.items) ? (r.items as LineItem[]) : [],
    validation_warnings: Array.isArray(r.validation_warnings) ? (r.validation_warnings as ReceiptRow['validation_warnings']) : [],
  };
}
