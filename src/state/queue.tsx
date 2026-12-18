import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { ApiError, scanReceipt, submitReceipt, uploadImage } from '../lib/api';
import { deleteLocal, readBase64 } from '../lib/image';
import type { ReceiptFields, ReceiptRow } from '../lib/types';
import { localNaiveToIso } from '../lib/logic';
import { useSession } from './session';
import * as demoNet from '../demo';

// DEMO: a "Simulate no signal" switch on the Profile tab can force the app offline.
const { useDemoOffline } = demoNet;

/**
 * Local outbox. Every submission goes through here so nothing is lost when the
 * signal drops. An item is removed only after the backend confirms delivery.
 */
export type QueueState =
  | 'queued' // waiting to send (e.g. offline)
  | 'sending'
  | 'failed' // backend reported a failure
  | 'duplicate' // backend thinks it's a duplicate; employee must confirm
  | 'needs_review'; // captured offline / saved for later; employee must review before sending

export interface QueueItem {
  clientId: string;
  createdAt: string;
  state: QueueState;
  imageUri: string;
  imageSha: string | null;
  imagePath: string | null;
  odometerImageUri: string | null;
  odometerImagePath: string | null;
  fields: ReceiptFields;
  odometer: number | null;
  extractionRaw: unknown;
  scanned: boolean;
  confirmDuplicate: boolean;
  attempts: number;
  error: string | null;
  serverSaved: boolean; // backend has a row for it (retry is delivery-only)
}

export interface ProcessOutcome {
  state: 'delivered' | QueueState;
  receipt: ReceiptRow | null;
  error: string | null;
}

interface QueueCtx {
  items: QueueItem[];
  online: boolean;
  enqueue: (item: QueueItem, sendNow?: boolean) => Promise<ProcessOutcome | null>;
  process: (clientId: string) => Promise<ProcessOutcome | null>;
  update: (clientId: string, patch: Partial<QueueItem>) => Promise<void>;
  remove: (clientId: string) => Promise<void>;
  syncAll: () => Promise<void>;
  lastDelivered: number; // bump counter so history screens can refresh
}

const Ctx = createContext<QueueCtx | null>(null);
const MAX_AUTO_ATTEMPTS = 6;

export function QueueProvider({ children }: { children: React.ReactNode }) {
  const { session } = useSession();
  const userId = session?.user.id ?? null;
  const key = userId ? `queue:${userId}` : null;

  const [items, setItems] = useState<QueueItem[]>([]);
  const [netOnline, setOnline] = useState(true);
  const demoOffline = useDemoOffline();
  const online = netOnline && !demoOffline;
  const [lastDelivered, setLastDelivered] = useState(0);
  const itemsRef = useRef<QueueItem[]>([]);
  const busy = useRef(new Set<string>());
  const syncing = useRef(false);

  const commit = useCallback(async (next: QueueItem[]) => {
    itemsRef.current = next;
    setItems(next);
    if (key) await AsyncStorage.setItem(key, JSON.stringify(next));
  }, [key]);

  const update = useCallback(async (clientId: string, patch: Partial<QueueItem>) => {
    await commit(itemsRef.current.map((i) => (i.clientId === clientId ? { ...i, ...patch } : i)));
  }, [commit]);

  const remove = useCallback(async (clientId: string) => {
    const item = itemsRef.current.find((i) => i.clientId === clientId);
    await commit(itemsRef.current.filter((i) => i.clientId !== clientId));
    if (item) {
      await deleteLocal(item.imageUri);
      await deleteLocal(item.odometerImageUri);
    }
  }, [commit]);

  // Load persisted queue for this user. Items stuck in "sending" (app was killed) go back to queued.
  useEffect(() => {
    if (!key) {
      itemsRef.current = [];
      setItems([]);
      return;
    }
    AsyncStorage.getItem(key).then((raw) => {
      const loaded: QueueItem[] = raw ? JSON.parse(raw) : [];
      const fixed = loaded.map((i) => (i.state === 'sending' ? { ...i, state: 'queued' as const } : i));
      itemsRef.current = fixed;
      setItems(fixed);
    }).catch(() => {});
  }, [key]);

  const process = useCallback(async (clientId: string): Promise<ProcessOutcome | null> => {
    if (!userId || busy.current.has(clientId)) return null;
    const item = itemsRef.current.find((i) => i.clientId === clientId);
    if (!item || item.state === 'needs_review') return null;
    busy.current.add(clientId);
    try {
      await update(clientId, { state: 'sending', error: null, attempts: item.attempts + 1 });

      let imagePath = item.imagePath;
      if (!imagePath) {
        imagePath = await uploadImage(`${userId}/${clientId}.jpg`, await readBase64(item.imageUri));
        await update(clientId, { imagePath });
      }
      let odometerImagePath = item.odometerImagePath;
      if (item.odometerImageUri && !odometerImagePath) {
        odometerImagePath = await uploadImage(`${userId}/${clientId}-odometer.jpg`, await readBase64(item.odometerImageUri));
        await update(clientId, { odometerImagePath });
      }

      const res = await submitReceipt({
        client_id: clientId,
        image_path: imagePath,
        image_sha256: item.imageSha,
        fields: item.fields,
        odometer: item.odometer,
        odometer_image_path: odometerImagePath,
        extraction_raw: item.extractionRaw,
        confirm_duplicate: item.confirmDuplicate,
      });

      if (res.delivered) {
        await remove(clientId);
        setLastDelivered((n) => n + 1);
        return { state: 'delivered', receipt: res.receipt, error: null };
      }
      if (res.inFlight) {
        // Another request is delivering it right now. Check again shortly.
        await update(clientId, { state: 'queued', serverSaved: true, error: 'Delivery in progress…' });
        setTimeout(() => { process(clientId); }, 8000);
        return { state: 'sending', receipt: res.receipt, error: null };
      }
      const msg = res.error ?? 'Delivery failed.';
      await update(clientId, { state: 'failed', serverSaved: Boolean(res.receipt), error: msg });
      return { state: 'failed', receipt: res.receipt, error: msg };
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(String((e as Error)?.message ?? e), 0, 'network');
      if (err.code === 'possible_duplicate') {
        await update(clientId, { state: 'duplicate', error: err.message });
        return { state: 'duplicate', receipt: null, error: err.message };
      }
      const state: QueueState = err.retryable ? 'queued' : 'failed';
      const msg = err.retryable ? 'Waiting for connection — will send automatically.' : err.message;
      await update(clientId, { state, error: msg });
      return { state, receipt: null, error: msg };
    } finally {
      busy.current.delete(clientId);
    }
  }, [userId, update, remove]);

  const enqueue = useCallback(async (item: QueueItem, sendNow = true) => {
    await commit([item, ...itemsRef.current.filter((i) => i.clientId !== item.clientId)]);
    return sendNow ? process(item.clientId) : null;
  }, [commit, process]);

  const syncAll = useCallback(async () => {
    if (syncing.current) return;
    const state = await NetInfo.fetch();
    if (!state.isConnected || state.isInternetReachable === false) return;
    if (demoNet.demoNetwork.isOffline()) return;
    syncing.current = true;
    try {
    for (const item of [...itemsRef.current]) {
      if (item.state === 'queued' && item.attempts < MAX_AUTO_ATTEMPTS * 3) {
        await process(item.clientId);
      } else if (item.state === 'failed' && item.attempts < MAX_AUTO_ATTEMPTS) {
        await process(item.clientId);
      } else if (item.state === 'needs_review' && !item.scanned) {
        // Captured offline: read it now so the employee only has to confirm.
        try {
          const scan = await scanReceipt(await readBase64(item.imageUri));
          if (scan.is_receipt !== false) {
            await update(item.clientId, {
              scanned: true,
              fields: { ...scan.fields, purchased_at: localNaiveToIso(scan.purchased_at_local) },
              extractionRaw: scan.raw,
              error: null,
            });
          } else {
            await update(item.clientId, { scanned: true, error: 'Could not read this receipt — enter details by hand.' });
          }
        } catch (e) {
          if (e instanceof ApiError && !e.retryable) await update(item.clientId, { scanned: true, error: e.message });
        }
      }
    }
    } finally {
      syncing.current = false;
    }
  }, [process, update]);

  // DEMO MODE: turning "Simulate no signal" off behaves like the signal coming back.
  useEffect(() => {
    if (userId && !demoOffline) syncAll();
  }, [demoOffline]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync when connectivity returns and when the app comes to the foreground.
  useEffect(() => {
    if (!userId) return;
    const unsubNet = NetInfo.addEventListener((s) => {
      const isOnline = Boolean(s.isConnected) && s.isInternetReachable !== false;
      setOnline(isOnline);
      if (isOnline) syncAll();
    });
    const appSub = AppState.addEventListener('change', (st) => { if (st === 'active') syncAll(); });
    const timer = setInterval(syncAll, 60_000);
    return () => {
      unsubNet();
      appSub.remove();
      clearInterval(timer);
    };
  }, [userId, syncAll]);

  return (
    <Ctx.Provider value={{ items, online, enqueue, process, update, remove, syncAll, lastDelivered }}>
      {children}
    </Ctx.Provider>
  );
}

export function useQueue() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useQueue outside QueueProvider');
  return v;
}
