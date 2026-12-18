// Receipt parsing, validation, odometer and duplicate checks used by the demo app.
// (The email report builder from the full app is intentionally not included.)

export type Category = 'fuel' | 'materials' | 'other';
export type ReceiptStatus = 'pending' | 'processing' | 'delivered' | 'failed';

export interface LineItem {
  description: string;
  quantity: number | null;
  amount: number | null;
}

export interface ReceiptFields {
  vendor: string;
  purchased_at: string | null; // ISO 8601
  transaction_address: string;
  subtotal: number | null;
  tax: number | null;
  total: number | null;
  fuel_gallons: number | null;
  price_per_gallon: number | null;
  items: LineItem[];
  category: Category;
}

export interface Issue {
  field: keyof ReceiptFields | 'odometer' | 'general';
  message: string;
}

export interface ValidationResult {
  errors: Issue[]; // block submission
  warnings: Issue[]; // shown to the employee, stored with the receipt
}

export const emptyFields = (): ReceiptFields => ({
  vendor: '',
  purchased_at: null,
  transaction_address: '',
  subtotal: null,
  tax: null,
  total: null,
  fuel_gallons: null,
  price_per_gallon: null,
  items: [],
  category: 'other',
});

// ---------------------------------------------------------------------------
// Coercion helpers
// ---------------------------------------------------------------------------

export function toMoney(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? round(v, 2) : null;
  if (typeof v === 'string') {
    const neg = /^\s*\(.*\)\s*$/.test(v) || /^\s*-/.test(v);
    const cleaned = v.replace(/[^0-9.]/g, '');
    if (!cleaned || cleaned === '.') return null;
    const n = Number(cleaned);
    if (!Number.isFinite(n)) return null;
    return round(neg ? -n : n, 2);
  }
  return null;
}

export function toDecimal(v: unknown, places = 3): number | null {
  const n = typeof v === 'string' ? Number(v.replace(/[^0-9.\-]/g, '')) : typeof v === 'number' ? v : NaN;
  if (v === '' || v === null || v === undefined || !Number.isFinite(n)) return null;
  return round(n, places);
}

export function round(n: number, places: number): number {
  const f = Math.pow(10, places);
  return Math.round((n + Number.EPSILON) * f) / f;
}

export function toIsoDate(v: unknown): string | null {
  if (typeof v !== 'string' || !v.trim()) return null;
  const d = new Date(v.trim());
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

const NAIVE_DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/;

/** Returns the string if it is a timezone-less ISO date/time like 2026-03-04T14:22:00. */
export function asNaiveDateTime(v: unknown): string | null {
  return typeof v === 'string' && NAIVE_DATE.test(v.trim()) ? v.trim() : null;
}

/**
 * Converts a receipt's printed (timezone-less) date/time to ISO using the timezone of
 * the runtime it is called in. Call on the phone, which is where the purchase happened.
 * Date-only values are pinned to noon so they never shift to a different day.
 */
export function localNaiveToIso(v: string | null): string | null {
  if (!v) return null;
  const s = v.length === 10 ? `${v}T12:00:00` : v;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(s);
  if (!m) return toIsoDate(v);
  const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], m[6] ? +m[6] : 0);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const str = (v: unknown, max = 300): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';

// ---------------------------------------------------------------------------
// Categorization
// ---------------------------------------------------------------------------

const FUEL_VENDORS = [
  'shell', 'exxon', 'mobil', 'chevron', 'bp', 'sunoco', 'marathon', 'speedway', 'valero',
  'circle k', 'pilot', 'flying j', "love's", 'loves', 'ta ', 'petro', 'wawa', 'sheetz',
  'quiktrip', 'qt ', 'racetrac', 'murphy', 'casey', 'kwik', 'citgo', 'phillips 66', 'conoco',
  '76', 'arco', 'buc-ee', 'costco gas', 'sam\'s fuel', 'holiday', 'cenex', 'gulf', 'sinclair',
];
const FUEL_WORDS = ['unleaded', 'diesel', 'gallon', 'gal ', 'fuel', 'pump', 'regular', 'premium', 'def '];

const MATERIAL_VENDORS = [
  'home depot', "lowe's", 'lowes', 'menards', 'ace hardware', 'true value', 'grainger',
  'graybar', 'platt', 'ced', 'consolidated electrical', 'crescent electric', 'wesco',
  'border states', 'rexel', 'ferguson', 'city electric', 'mayer', 'kendall electric',
  'north coast electric', 'state electric', 'fastenal', 'harbor freight', 'northern tool',
];
const MATERIAL_WORDS = [
  'wire', 'thhn', 'romex', 'conduit', 'emt', 'pvc', 'breaker', 'panel', 'junction', 'j-box',
  'box', 'connector', 'fitting', 'coupling', 'strap', 'lug', 'receptacle', 'outlet', 'switch',
  'fixture', 'cable', 'tape', 'wirenut', 'wire nut', 'anchor', 'screw', 'unistrut', 'strut',
  'ground rod', 'bushing', 'locknut', 'mc cable', 'ladder', 'drill', 'bit',
];

export function categorize(f: Pick<ReceiptFields, 'vendor' | 'items' | 'fuel_gallons' | 'price_per_gallon'>): Category {
  const vendor = ` ${f.vendor.toLowerCase()} `;
  const itemText = ` ${f.items.map((i) => i.description.toLowerCase()).join(' ')} `;

  if ((f.fuel_gallons ?? 0) > 0 || (f.price_per_gallon ?? 0) > 0) return 'fuel';
  const fuelItemHits = FUEL_WORDS.filter((w) => itemText.includes(w)).length;
  if (fuelItemHits >= 1 && f.items.length <= 2) return 'fuel';

  if (MATERIAL_VENDORS.some((v) => vendor.includes(v))) return 'materials';
  const materialHits = MATERIAL_WORDS.filter((w) => itemText.includes(w)).length;
  if (materialHits >= 1) return 'materials';

  if (FUEL_VENDORS.some((v) => vendor.includes(v)) && fuelItemHits > 0) return 'fuel';
  return 'other';
}

// ---------------------------------------------------------------------------
// Normalizing raw model output
// ---------------------------------------------------------------------------

export function normalizeExtraction(raw: unknown): ReceiptFields {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const itemsRaw = Array.isArray(r.items) ? r.items : [];
  const items: LineItem[] = itemsRaw
    .slice(0, 100)
    .map((it) => {
      const o = (it && typeof it === 'object' ? it : {}) as Record<string, unknown>;
      return {
        description: str(o.description, 160),
        quantity: toDecimal(o.quantity, 3),
        amount: toMoney(o.amount),
      };
    })
    .filter((i) => i.description.length > 0);

  const f: ReceiptFields = {
    vendor: str(r.vendor, 120),
    purchased_at: toIsoDate(r.purchased_at),
    transaction_address: str(r.transaction_address, 240),
    subtotal: toMoney(r.subtotal),
    tax: toMoney(r.tax),
    total: toMoney(r.total),
    fuel_gallons: toDecimal(r.fuel_gallons, 3),
    price_per_gallon: toDecimal(r.price_per_gallon, 3),
    items,
    category: 'other',
  };

  const suggested = typeof r.category === 'string' ? r.category.toLowerCase() : '';
  f.category = suggested === 'fuel' || suggested === 'materials' || suggested === 'other'
    ? (suggested as Category)
    : categorize(f);
  // Rule-based override when fuel quantities are clearly present
  if ((f.fuel_gallons ?? 0) > 0 && (f.price_per_gallon ?? 0) > 0) f.category = 'fuel';

  // Fill a missing total from subtotal + tax
  if (f.total === null && f.subtotal !== null) f.total = round(f.subtotal + (f.tax ?? 0), 2);
  return f;
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export const LIMITS = {
  maxTotal: 25000,
  maxAgeDays: 120,
  maxGallons: 300,
  minPpg: 0.5,
  maxPpg: 15,
  sumTolerance: 0.06,
};

export function validateReceipt(f: ReceiptFields, now: Date = new Date()): ValidationResult {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];

  if (f.total === null || !(f.total > 0)) errors.push({ field: 'total', message: 'Total amount is required.' });
  else if (f.total > LIMITS.maxTotal) errors.push({ field: 'total', message: `Total over $${LIMITS.maxTotal.toLocaleString('en-US')} — check the amount.` });

  if (!f.vendor.trim()) errors.push({ field: 'vendor', message: 'Vendor name is required.' });

  if (!f.purchased_at) {
    errors.push({ field: 'purchased_at', message: 'Purchase date is required.' });
  } else {
    const d = new Date(f.purchased_at);
    if (Number.isNaN(d.getTime())) errors.push({ field: 'purchased_at', message: 'Purchase date is not valid.' });
    else {
      if (d.getTime() > now.getTime() + 36 * 3600 * 1000) errors.push({ field: 'purchased_at', message: 'Purchase date is in the future.' });
      const ageDays = (now.getTime() - d.getTime()) / 86400000;
      if (ageDays > LIMITS.maxAgeDays) warnings.push({ field: 'purchased_at', message: `Receipt is ${Math.floor(ageDays)} days old.` });
    }
  }

  for (const k of ['subtotal', 'tax'] as const) {
    const v = f[k];
    if (v !== null && v < 0) errors.push({ field: k, message: `${k === 'tax' ? 'Sales tax' : 'Subtotal'} cannot be negative.` });
  }

  if (f.subtotal !== null && f.total !== null) {
    const expected = round(f.subtotal + (f.tax ?? 0), 2);
    if (Math.abs(expected - f.total) > LIMITS.sumTolerance) {
      warnings.push({ field: 'total', message: `Subtotal + tax ($${expected.toFixed(2)}) doesn't match total ($${f.total.toFixed(2)}).` });
    }
  }
  if (f.tax !== null && f.subtotal !== null && f.subtotal > 0 && f.tax / f.subtotal > 0.15) {
    warnings.push({ field: 'tax', message: 'Sales tax looks unusually high.' });
  }

  if (f.category === 'fuel') {
    const g = f.fuel_gallons;
    const p = f.price_per_gallon;
    if (g === null) warnings.push({ field: 'fuel_gallons', message: 'Gallons missing for a fuel receipt.' });
    else if (g <= 0 || g > LIMITS.maxGallons) errors.push({ field: 'fuel_gallons', message: 'Gallons look wrong.' });
    if (p === null) warnings.push({ field: 'price_per_gallon', message: 'Price per gallon missing.' });
    else if (p < LIMITS.minPpg || p > LIMITS.maxPpg) warnings.push({ field: 'price_per_gallon', message: 'Price per gallon looks unusual.' });
    if (g !== null && p !== null && f.total !== null && g > 0) {
      const fuelCost = g * p;
      // Allow for car washes / snacks on the same ticket: only flag if fuel cost exceeds total
      // or the total is wildly larger than the fuel cost.
      if (fuelCost > f.total + 0.5) warnings.push({ field: 'total', message: `Gallons × price ($${fuelCost.toFixed(2)}) is more than the total.` });
      else if (f.total - fuelCost > Math.max(25, fuelCost * 0.5)) warnings.push({ field: 'total', message: 'Total is much higher than the fuel cost — other items on this receipt?' });
    }
  }

  if (f.items.length > 0 && f.subtotal !== null) {
    const amounts = f.items.map((i) => i.amount).filter((a): a is number => a !== null);
    if (amounts.length === f.items.length) {
      const sum = round(amounts.reduce((a, b) => a + b, 0), 2);
      if (Math.abs(sum - f.subtotal) > Math.max(0.1, f.subtotal * 0.02)) {
        warnings.push({ field: 'items', message: `Line items add up to $${sum.toFixed(2)}, subtotal is $${f.subtotal.toFixed(2)}.` });
      }
    }
  }

  return { errors, warnings };
}

// ---------------------------------------------------------------------------
// Odometer checks
// ---------------------------------------------------------------------------

export interface PreviousReading {
  odometer: number;
  at: string; // ISO date of the previous reading
}

export interface OdometerCheck {
  flag: string | null;
  milesSinceLast: number | null;
  mpg: number | null;
}

export function checkOdometer(
  current: number | null,
  previous: PreviousReading | null,
  gallons: number | null,
  now: Date = new Date(),
): OdometerCheck {
  if (current === null) return { flag: null, milesSinceLast: null, mpg: null };
  if (!Number.isInteger(current) || current < 0 || current > 2_000_000) {
    return { flag: 'Odometer reading is not a valid number.', milesSinceLast: null, mpg: null };
  }
  if (!previous) return { flag: null, milesSinceLast: null, mpg: null };

  const miles = current - previous.odometer;
  if (miles < 0) {
    return { flag: `Lower than last reading (${previous.odometer.toLocaleString('en-US')}).`, milesSinceLast: miles, mpg: null };
  }
  if (miles === 0) return { flag: 'Same as last reading.', milesSinceLast: 0, mpg: null };

  const days = Math.max((now.getTime() - new Date(previous.at).getTime()) / 86400000, 0.04);
  const mpg = gallons && gallons > 0 ? round(miles / gallons, 1) : null;

  if (miles / days > 1200) {
    return { flag: `${miles.toLocaleString('en-US')} miles since last fill-up ${days < 1 ? 'today' : `${Math.round(days)} days ago`} — please double-check.`, milesSinceLast: miles, mpg };
  }
  if (mpg !== null && (mpg > 45 || mpg < 4)) {
    return { flag: `Works out to ${mpg} MPG — please double-check the reading.`, milesSinceLast: miles, mpg };
  }
  return { flag: null, milesSinceLast: miles, mpg };
}

// ---------------------------------------------------------------------------
// Duplicate detection
// ---------------------------------------------------------------------------

export interface DuplicateCandidate {
  id?: string;
  client_id?: string;
  vendor: string;
  total: number | null;
  purchased_at: string | null;
  image_sha256?: string | null;
}

export function isLikelyDuplicate(a: DuplicateCandidate, b: DuplicateCandidate): boolean {
  if (a.client_id && b.client_id && a.client_id === b.client_id) return false; // same submission
  if (a.image_sha256 && b.image_sha256 && a.image_sha256 === b.image_sha256) return true;
  if (a.total === null || b.total === null || !a.purchased_at || !b.purchased_at) return false;
  if (Math.abs(a.total - b.total) > 0.005) return false;
  const minutes = Math.abs(new Date(a.purchased_at).getTime() - new Date(b.purchased_at).getTime()) / 60000;
  if (minutes > 2) return false;
  const va = a.vendor.toLowerCase().replace(/[^a-z0-9]/g, '');
  const vb = b.vendor.toLowerCase().replace(/[^a-z0-9]/g, '');
  return va.length > 0 && (va.includes(vb) || vb.includes(va));
}

// ---------------------------------------------------------------------------
// Formatting, CSV and the expense report
// ---------------------------------------------------------------------------

export const money = (n: number | null | undefined): string =>
  n === null || n === undefined ? '—' : `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const CATEGORY_LABEL: Record<Category, string> = { fuel: 'Fuel', materials: 'Materials', other: 'Other' };

export function csvCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  let s = typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : JSON.stringify(v);
  // Guard against spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv<T extends Record<string, unknown>>(rows: T[], columns: { key: keyof T; header: string }[]): string {
  const head = columns.map((c) => csvCell(c.header)).join(',');
  const body = rows.map((r) => columns.map((c) => csvCell(r[c.key])).join(','));
  return [head, ...body].join('\r\n') + '\r\n';
}

