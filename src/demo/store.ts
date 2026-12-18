// Simulated database for DEMO MODE. Pure TypeScript (no React Native imports) so it
// can be unit tested in Node. Data persists through a small key/value adapter
// (AsyncStorage on the phone, an in-memory map in tests).

export type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export type TableName = 'profiles' | 'jobs' | 'vehicles' | 'app_settings' | 'receipts';
export type Tables = Record<TableName, Row[]>;

export interface KeyValue {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const DEMO_USER_ID = '00000000-0000-4000-8000-00000000d3e0';
const STORE_KEY = 'demo-db-v1';

export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/** Unique columns, mirroring the real schema (violations return Postgres code 23505). */
export const UNIQUE: Partial<Record<TableName, string[]>> = {
  jobs: ['job_number'],
  vehicles: ['vehicle_number'],
  receipts: ['client_id'],
};

export class DemoDb {
  tables: Tables = { profiles: [], jobs: [], vehicles: [], app_settings: [], receipts: [] };
  private loaded: Promise<void> | null = null;
  private listeners = new Set<() => void>();

  constructor(private kv: KeyValue, private now: () => Date = () => new Date()) {}

  ready(): Promise<void> {
    if (!this.loaded) {
      this.loaded = (async () => {
        const raw = await this.kv.getItem(STORE_KEY).catch(() => null);
        if (raw) {
          try {
            this.tables = { ...this.tables, ...(JSON.parse(raw) as Tables) };
            return;
          } catch {
            /* corrupted: reseed */
          }
        }
        this.tables = seed(this.now());
        await this.save();
      })();
    }
    return this.loaded;
  }

  async save(): Promise<void> {
    await this.kv.setItem(STORE_KEY, JSON.stringify(this.tables)).catch(() => {});
    this.listeners.forEach((l) => l());
  }

  async reset(): Promise<void> {
    this.tables = seed(this.now());
    this.loaded = Promise.resolve();
    await this.save();
  }

  onChange(l: () => void): () => void {
    this.listeners.add(l);
    return () => { this.listeners.delete(l); };
  }
}

// ---------------------------------------------------------------------------
// Sample data (fictional people, jobs and vendors)
// ---------------------------------------------------------------------------

const JOBS = [
  { job_number: '24-118', name: 'Riverside Substation', site_address: '4100 River Rd, Chattanooga, TN' },
  { job_number: '24-131', name: 'Mercy Hospital Wing C', site_address: '820 Hospital Dr, Knoxville, TN' },
  { job_number: '25-007', name: 'Lakeview Data Center', site_address: '15 Lakeview Pkwy, Huntsville, AL' },
];
const VEHICLES = [
  { vehicle_number: 'T-12', description: '2021 F-250 white' },
  { vehicle_number: 'T-17', description: '2022 F-350 white, utility bed' },
  { vehicle_number: 'V-03', description: '2020 Transit cargo van' },
];

export const DEMO_PROFILE_DEFAULTS = {
  full_name: 'Jordan Demo',
  employee_id: 'D-1001',
  job_number: '24-118',
  job_site_address: JOBS[0].site_address,
  vehicle_number: 'T-17',
};

export function seed(now: Date): Tables {
  const iso = (daysAgo: number, hour = 9) => {
    const d = new Date(now.getTime() - daysAgo * 86400000);
    d.setHours(hour, 15, 0, 0);
    return d.toISOString();
  };
  const created = iso(120);

  const profiles: Row[] = [
    { id: DEMO_USER_ID, email: 'demo@example.com', ...DEMO_PROFILE_DEFAULTS, role: 'admin', onboarded: false, active: true, created_at: created },
    { id: uuid(), email: 'maria.santos@example.com', full_name: 'Maria Santos', employee_id: 'E-2044', job_number: '24-131', job_site_address: JOBS[1].site_address, vehicle_number: 'T-12', role: 'employee', onboarded: true, active: true, created_at: created },
    { id: uuid(), email: 'dev.patel@example.com', full_name: 'Dev Patel', employee_id: 'E-2051', job_number: '25-007', job_site_address: JOBS[2].site_address, vehicle_number: 'V-03', role: 'employee', onboarded: true, active: true, created_at: created },
    { id: uuid(), email: 'chris.walker@example.com', full_name: 'Chris Walker', employee_id: 'E-1987', job_number: '24-118', job_site_address: JOBS[0].site_address, vehicle_number: '', role: 'employee', onboarded: true, active: false, created_at: created },
  ];
  const [me, maria, dev] = profiles;

  const receipt = (p: Row, daysAgo: number, f: Partial<Row>, extra: Partial<Row> = {}): Row => {
    const at = iso(daysAgo, 7 + (daysAgo % 9));
    const status = extra.status ?? 'delivered';
    return {
      id: uuid(), client_id: uuid(), user_id: p.id,
      category: 'other', vendor: '', purchased_at: at, transaction_address: '',
      subtotal: null, tax: null, total: 0, fuel_gallons: null, price_per_gallon: null, items: [],
      employee_name: p.full_name, employee_code: p.employee_id, job_number: p.job_number,
      job_site_address: p.job_site_address, vehicle_number: p.vehicle_number,
      odometer: null, odometer_flag: null, odometer_image_path: null,
      image_path: `demo-seed/${f.category ?? 'other'}.jpg`, image_sha256: null, extraction_raw: { simulated: true },
      validation_warnings: [], status, attempts: 1,
      delivery_error: null, email_message_id: status === 'delivered' ? `demo-simulated-${uuid().slice(0, 8)}` : null,
      delivered_at: status === 'delivered' ? new Date(new Date(at).getTime() + 5 * 60000).toISOString() : null,
      created_at: new Date(new Date(at).getTime() + 3 * 60000).toISOString(),
      ...f, ...extra,
    };
  };
  const fuel = (vendor: string, address: string, gallons: number, ppg: number, odometer: number | null) => {
    const total = Math.round(gallons * ppg * 100) / 100;
    return { category: 'fuel', vendor, transaction_address: address, fuel_gallons: gallons, price_per_gallon: ppg, total, items: [{ description: 'Diesel #2', quantity: gallons, amount: total }], odometer };
  };
  const materials = (vendor: string, address: string, items: [string, number, number][], taxRate = 0.0925) => {
    const subtotal = Math.round(items.reduce((s, [, , a]) => s + a, 0) * 100) / 100;
    const tax = Math.round(subtotal * taxRate * 100) / 100;
    return { category: 'materials', vendor, transaction_address: address, subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100, items: items.map(([description, quantity, amount]) => ({ description, quantity, amount })) };
  };
  const meal = (vendor: string, address: string, subtotal: number) => {
    const tax = Math.round(subtotal * 0.0925 * 100) / 100;
    return { category: 'other', vendor, transaction_address: address, subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100, items: [{ description: 'Crew meal', quantity: 1, amount: subtotal }] };
  };

  const receipts: Row[] = [
    // The demo user's own history (vehicle T-17)
    receipt(me, 1, fuel('Interstate Fuel Stop #482', '1200 I-75 Exit 118, Calhoun, GA', 24.318, 3.459, 48212)),
    receipt(me, 3, materials('Metro Electrical Supply', '233 Industrial Blvd, Chattanooga, TN', [['THHN 12 AWG CU 500ft', 2, 178.0], ['3/4" EMT conduit 10ft', 20, 142.0], ['Wire nuts, box of 100', 1, 18.49]])),
    receipt(me, 6, fuel('Ridgeway Gas & Go', '88 Main St, Dalton, GA', 22.904, 3.499, 47861)),
    receipt(me, 9, meal('Main Street Diner', '14 Main St, Dalton, GA', 47.6)),
    receipt(me, 14, fuel('Interstate Fuel Stop #482', '1200 I-75 Exit 118, Calhoun, GA', 25.12, 3.419, 47502)),
    receipt(me, 21, materials('Metro Electrical Supply', '233 Industrial Blvd, Chattanooga, TN', [['200A meter base', 1, 189.0], ['Ground rod 8ft', 2, 31.98]])),
    // Rest of the crew
    receipt(maria, 0, fuel('Valley Fuel Center', '600 Kingston Pike, Knoxville, TN', 19.75, 3.389, 61340)),
    receipt(maria, 2, materials('Southern Lighting Supply', '1910 Magnolia Ave, Knoxville, TN', [['LED troffer 2x4', 12, 1068.0], ['MC cable 12/2 250ft', 2, 412.0]])),
    receipt(maria, 8, meal('Sunrise Café', '402 Gay St, Knoxville, TN', 63.2), { status: 'failed', delivery_error: 'Simulated failure: the accounting mailbox rejected the message. Retry is safe.' }),
    receipt(maria, 11, fuel('Valley Fuel Center', '600 Kingston Pike, Knoxville, TN', 21.06, 3.409, 60998)),
    receipt(dev, 1, materials('Rocket City Electric Supply', '77 Sparkman Dr, Huntsville, AL', [['Cat6A plenum 1000ft', 3, 1197.0], ['Ladder rack 12in x 10ft', 6, 534.0]], 0.09)),
    receipt(dev, 4, fuel('Parkway Fuel', '3100 Memorial Pkwy, Huntsville, AL', 18.44, 3.299, 90412), { odometer_flag: 'Works out to 52.1 MPG — please double-check the reading.' }),
    receipt(dev, 16, meal('Hilltop BBQ', '9 Governors Dr, Huntsville, AL', 88.5)),
    receipt(dev, 40, materials('Rocket City Electric Supply', '77 Sparkman Dr, Huntsville, AL', [['Fiber patch panel 24-port', 2, 318.0]], 0.09)),
  ];

  return {
    profiles,
    jobs: JOBS.map((j) => ({ id: uuid(), ...j, active: true, created_at: created })),
    vehicles: VEHICLES.map((v) => ({ id: uuid(), ...v, active: true, created_at: created })),
    app_settings: [{ id: 1, accounting_emails: ['accounting@example.com'], company_name: 'Demo Electric Co.', updated_at: created }],
    receipts,
  };
}
