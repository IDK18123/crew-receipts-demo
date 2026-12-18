import { useSyncExternalStore } from 'react';
import { emptyFields } from '../lib/logic';
import type { ReceiptFields } from '../lib/types';

/** The receipt currently being reviewed (between camera and submit). In-memory only. */
export interface Draft {
  clientId: string;
  imageUri: string;
  imageSha: string | null;
  base64: string | null;
  imagePath: string | null;
  uploading: boolean;
  scanning: boolean;
  scanned: boolean;
  scanError: string | null;
  confidence: number | null;
  fields: ReceiptFields;
  extractionRaw: unknown;
  odometer: number | null;
  odometerImageUri: string | null;
  odometerImagePath: string | null;
  odometerScanning: boolean;
  odometerNote: string | null;
  /** Set when the draft was reopened from a "saved for later" queue item. */
  fromQueue: boolean;
}

let current: Draft | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const draftStore = {
  get: () => current,
  set(d: Draft | null) {
    current = d;
    emit();
  },
  patch(p: Partial<Draft>, clientId?: string) {
    if (!current) return;
    if (clientId && current.clientId !== clientId) return; // stale async result for an old draft
    current = { ...current, ...p };
    emit();
  },
  patchFields(p: Partial<ReceiptFields>) {
    if (!current) return;
    current = { ...current, fields: { ...current.fields, ...p } };
    emit();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function newDraft(clientId: string, imageUri: string, base64: string, sha: string): Draft {
  return {
    clientId,
    imageUri,
    imageSha: sha,
    base64,
    imagePath: null,
    uploading: false,
    scanning: false,
    scanned: false,
    scanError: null,
    confidence: null,
    fields: emptyFields(),
    extractionRaw: null,
    odometer: null,
    odometerImageUri: null,
    odometerImagePath: null,
    odometerScanning: false,
    odometerNote: null,
    fromQueue: false,
  };
}

export function useDraft(): Draft | null {
  return useSyncExternalStore(draftStore.subscribe, draftStore.get, draftStore.get);
}
