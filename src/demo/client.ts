// DEMO BUILD: a small in-app stand-in for a backend client
// (auth, table queries, storage, rpc). Everything runs on the phone against
// DemoDb. Pure TypeScript so it can be tested in Node.
import { DEMO_USER_ID, UNIQUE, uuid, type DemoDb, type KeyValue, type Row, type TableName } from './store';

type Result = { data: any; error: { message: string; code?: string } | null }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Filter = (r: Row) => boolean;

export interface DemoFiles {
  /** Store an uploaded file (base64) under a storage path. */
  write(path: string, base64: string): Promise<void>;
  /** A URL the app can show for a storage path, or null if there is none. */
  url(path: string): Promise<string | null>;
  exists(path: string): Promise<boolean>;
}

export interface DemoEnv {
  db: DemoDb;
  kv: KeyValue;
  files: DemoFiles;
  isOffline(): boolean;
}

const like = (pattern: string) => {
  const esc = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
  return new RegExp(`^${esc}$`, 'i');
};

const cmp = (a: unknown, b: unknown) => {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  return (a as number | string) < (b as number | string) ? -1 : 1;
};

class Query implements PromiseLike<Result> {
  private filters: Filter[] = [];
  private orders: { col: string; asc: boolean; nullsFirst: boolean }[] = [];
  private rangeFrom = 0;
  private rangeTo: number | null = null;
  private cols = '*';
  private op: 'select' | 'insert' | 'update' = 'select';
  private payload: Row | Row[] | null = null;
  private returning = false;
  private mode: 'many' | 'single' | 'maybe' = 'many';

  constructor(private env: DemoEnv, private table: TableName) {}

  select(cols = '*') { this.cols = cols; if (this.op !== 'select') this.returning = true; return this; }
  insert(values: Row | Row[]) { this.op = 'insert'; this.payload = values; return this; }
  update(values: Row) { this.op = 'update'; this.payload = values; return this; }
  eq(col: string, v: unknown) { this.filters.push((r) => r[col] === v); return this; }
  neq(col: string, v: unknown) { this.filters.push((r) => r[col] !== v); return this; }
  in(col: string, vs: unknown[]) { this.filters.push((r) => vs.includes(r[col])); return this; }
  gte(col: string, v: unknown) { this.filters.push((r) => r[col] !== null && r[col] !== undefined && cmp(r[col], v) >= 0); return this; }
  lte(col: string, v: unknown) { this.filters.push((r) => r[col] !== null && r[col] !== undefined && cmp(r[col], v) <= 0); return this; }
  lt(col: string, v: unknown) { this.filters.push((r) => r[col] !== null && r[col] !== undefined && cmp(r[col], v) < 0); return this; }
  gt(col: string, v: unknown) { this.filters.push((r) => r[col] !== null && r[col] !== undefined && cmp(r[col], v) > 0); return this; }
  ilike(col: string, pattern: string) { const re = like(pattern); this.filters.push((r) => re.test(String(r[col] ?? ''))); return this; }
  not(col: string, op: string, v: unknown) {
    if (op === 'is' && v === null) this.filters.push((r) => r[col] !== null && r[col] !== undefined);
    else this.filters.push((r) => r[col] !== v);
    return this;
  }
  order(col: string, opts: { ascending?: boolean; nullsFirst?: boolean } = {}) {
    const asc = opts.ascending ?? true;
    this.orders.push({ col, asc, nullsFirst: opts.nullsFirst ?? !asc });
    return this;
  }
  range(from: number, to: number) { this.rangeFrom = from; this.rangeTo = to; return this; }
  limit(n: number) { this.rangeTo = this.rangeFrom + n - 1; return this; }
  single() { this.mode = 'single'; return this; }
  maybeSingle() { this.mode = 'maybe'; return this; }

  then<A = Result, B = never>(ok?: ((v: Result) => A | PromiseLike<A>) | null, fail?: ((e: unknown) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return this.run().then(ok, fail);
  }

  private project(r: Row): Row {
    if (this.cols.trim() === '*') return { ...r };
    const out: Row = {};
    for (const c of this.cols.split(',').map((s) => s.trim()).filter(Boolean)) out[c] = r[c];
    return out;
  }

  private shape(rows: Row[]): Result {
    const data = rows.map((r) => this.project(r));
    if (this.mode === 'many') return { data, error: null };
    if (data.length === 0) {
      return this.mode === 'maybe' ? { data: null, error: null } : { data: null, error: { message: 'No rows found', code: 'PGRST116' } };
    }
    return { data: data[0], error: null };
  }

  private async run(): Promise<Result> {
    if (this.env.isOffline()) return { data: null, error: { message: 'Network request failed (demo: simulated no signal)', code: 'network' } };
    const { db } = this.env;
    await db.ready();
    const rows = db.tables[this.table];

    if (this.op === 'insert') {
      const list = (Array.isArray(this.payload) ? this.payload : [this.payload]) as Row[];
      const inserted: Row[] = [];
      for (const v of list) {
        for (const col of UNIQUE[this.table] ?? []) {
          if (rows.some((r) => r[col] === v[col])) {
            return { data: null, error: { message: `duplicate key value violates unique constraint "${this.table}_${col}_key"`, code: '23505' } };
          }
        }
        const row: Row = { id: uuid(), active: this.table === 'jobs' || this.table === 'vehicles' ? true : undefined, created_at: new Date().toISOString(), ...v };
        if (row.active === undefined) delete row.active;
        rows.push(row);
        inserted.push(row);
      }
      await db.save();
      return this.returning ? this.shape(inserted) : { data: null, error: null };
    }

    let matched = rows.filter((r) => this.filters.every((f) => f(r)));

    if (this.op === 'update') {
      for (const r of matched) Object.assign(r, this.payload);
      await db.save();
      return this.returning ? this.shape(matched) : { data: null, error: null };
    }

    if (this.orders.length) {
      matched = [...matched].sort((a, b) => {
        for (const o of this.orders) {
          const av = a[o.col];
          const bv = b[o.col];
          const an = av === null || av === undefined;
          const bn = bv === null || bv === undefined;
          if (an || bn) {
            if (an && bn) continue;
            return (an ? -1 : 1) * (o.nullsFirst ? 1 : -1);
          }
          const c = cmp(av, bv);
          if (c) return o.asc ? c : -c;
        }
        return 0;
      });
    }
    const end = this.rangeTo === null ? undefined : this.rangeTo + 1;
    return this.shape(matched.slice(this.rangeFrom, end));
  }
}

interface DemoSession {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: { id: string; email: string; aud: string; app_metadata: Row; user_metadata: Row; created_at: string };
}

const SESSION_KEY = 'demo-session';

export function createDemoClient(env: DemoEnv) {
  const listeners = new Set<(event: string, session: DemoSession | null) => void>();
  let session: DemoSession | null = null;
  let sessionLoaded: Promise<void> | null = null;
  const loadSession = () => {
    if (!sessionLoaded) {
      sessionLoaded = env.kv.getItem(SESSION_KEY).then((raw) => { session = raw ? (JSON.parse(raw) as DemoSession) : null; }).catch(() => {});
    }
    return sessionLoaded;
  };
  const emit = (event: string) => listeners.forEach((l) => l(event, session));
  const offlineError = () => ({ message: 'Network request failed (demo: simulated no signal)', name: 'AuthRetryableFetchError', status: 0 });

  const auth = {
    async getSession() {
      await loadSession();
      return { data: { session }, error: null };
    },
    onAuthStateChange(cb: (event: string, session: DemoSession | null) => void) {
      listeners.add(cb);
      return { data: { subscription: { unsubscribe: () => { listeners.delete(cb); } } } };
    },
    /** DEMO: no email is sent. */
    async signInWithOtp(_args: { email: string; options?: Row }) {
      if (env.isOffline()) return { data: null, error: offlineError() };
      await delay(500);
      return { data: {}, error: null };
    },
    /** DEMO: any 6-digit code is accepted. Everyone signs in as the demo user. */
    async verifyOtp({ email, token }: { email: string; token: string; type: string }) {
      if (env.isOffline()) return { data: null, error: offlineError() };
      await delay(400);
      if (!/^\d{6,8}$/.test(token)) return { data: null, error: { message: 'Token has expired or is invalid', status: 400 } };
      await env.db.ready();
      const profile = env.db.tables.profiles.find((p) => p.id === DEMO_USER_ID);
      if (profile) { profile.email = email; await env.db.save(); }
      session = {
        access_token: 'demo-access-token', refresh_token: 'demo-refresh-token', token_type: 'bearer', expires_in: 3600,
        user: { id: DEMO_USER_ID, email, aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
      };
      await env.kv.setItem(SESSION_KEY, JSON.stringify(session));
      emit('SIGNED_IN');
      return { data: { session, user: session.user }, error: null };
    },
    async signOut() {
      session = null;
      await env.kv.removeItem(SESSION_KEY);
      emit('SIGNED_OUT');
      return { error: null };
    },
    startAutoRefresh() { /* nothing to refresh in demo mode */ },
    stopAutoRefresh() {},
  };

  const storage = {
    from(_bucket: string) {
      return {
        async upload(path: string, base64: string, _opts?: Row) {
          if (env.isOffline()) return { data: null, error: { message: 'Network request failed (demo: simulated no signal)' } };
          if (await env.files.exists(path)) return { data: null, error: { message: 'The resource already exists', statusCode: '409' } };
          await env.files.write(path, base64);
          return { data: { path }, error: null };
        },
        async createSignedUrl(path: string, _expires: number) {
          const url = await env.files.url(path);
          return url ? { data: { signedUrl: url }, error: null } : { data: null, error: { message: 'Object not found' } };
        },
      };
    },
  };

  async function rpc(fn: string, args: Row): Promise<Result> {
    if (env.isOffline()) return { data: null, error: { message: 'Network request failed (demo: simulated no signal)' } };
    await env.db.ready();
    if (fn === 'last_odometer') {
      const prev = latestOdometer(env.db, String(args.p_vehicle ?? ''));
      return { data: prev ? [prev] : [], error: null };
    }
    return { data: null, error: { message: `Function ${fn} is not simulated in demo mode` } };
  }

  return {
    auth,
    storage,
    rpc,
    from: (table: TableName) => new Query(env, table),
    /** Demo-only helpers. */
    demo: { currentUserId: async () => { await loadSession(); return session?.user.id ?? null; } },
  };
}

export type DemoClient = ReturnType<typeof createDemoClient>;

export function latestOdometer(db: DemoDb, vehicle: string, before?: string): { odometer: number; at: string } | null {
  if (!vehicle) return null;
  const rows = db.tables.receipts
    .filter((r) => r.vehicle_number === vehicle && r.odometer !== null && r.odometer !== undefined && (!before || r.created_at < before))
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const r = rows[0];
  return r ? { odometer: Number(r.odometer), at: r.purchased_at ?? r.created_at } : null;
}

export const delay = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));
