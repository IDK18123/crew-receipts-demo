// DEMO BUILD wiring for the phone: AsyncStorage holds the sample database and the
// photos you "upload"; bundled images stand in for the seeded receipts.
import { useSyncExternalStore } from 'react';
import { Image } from 'react-native';
import { Asset } from 'expo-asset';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DemoDb } from './store';
import { createDemoClient, type DemoFiles } from './client';
import { demoFunction } from './functions';
import { SAMPLE_MARKER } from '../lib/image';

const SEED_IMAGES: Record<string, number> = {
  'demo-seed/fuel.jpg': require('../../assets/demo/fuel.jpg'),
  'demo-seed/materials.jpg': require('../../assets/demo/materials.jpg'),
  'demo-seed/other.jpg': require('../../assets/demo/other.jpg'),
};
const assetUri = (path: string): string | null => {
  const mod = SEED_IMAGES[path];
  if (mod == null) return null;
  // Image.resolveAssetSource exists on iOS/Android but not on web; expo-asset works everywhere.
  if (typeof Image.resolveAssetSource === 'function') {
    const uri = Image.resolveAssetSource(mod)?.uri;
    if (uri) return uri;
  }
  try {
    return Asset.fromModule(mod).uri ?? null;
  } catch {
    return null;
  }
};

// ---- "Simulate no signal" switch (lets you try the offline outbox) -----------
let offline = false;
const offlineListeners = new Set<() => void>();
export const demoNetwork = {
  isOffline: () => offline,
  setOffline(v: boolean) {
    offline = v;
    offlineListeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    offlineListeners.add(l);
    return () => { offlineListeners.delete(l); };
  },
};
export function useDemoOffline(): boolean {
  return useSyncExternalStore(demoNetwork.subscribe, demoNetwork.isOffline, demoNetwork.isOffline);
}

// ---- Simulated photo storage ---------------------------------------------------
const IMG_PREFIX = 'demo-img:';
const memory = new Map<string, string>();

const files: DemoFiles = {
  async write(path, base64) {
    memory.set(path, base64);
    await AsyncStorage.setItem(IMG_PREFIX + path, base64).catch(() => {});
  },
  async url(path) {
    if (SEED_IMAGES[path]) return assetUri(path);
    const b64 = memory.get(path) ?? (await AsyncStorage.getItem(IMG_PREFIX + path).catch(() => null));
    if (!b64) return null;
    if (b64 === SAMPLE_MARKER) return assetUri('demo-seed/materials.jpg');
    return `data:image/jpeg;base64,${b64}`;
  },
  async exists(path) {
    if (SEED_IMAGES[path] || memory.has(path)) return true;
    return (await AsyncStorage.getItem(IMG_PREFIX + path).catch(() => null)) !== null;
  },
};

const kv = {
  getItem: (k: string) => AsyncStorage.getItem(k),
  setItem: (k: string, v: string) => AsyncStorage.setItem(k, v),
  removeItem: (k: string) => AsyncStorage.removeItem(k),
};

export const demoDb = new DemoDb(kv);

export const demoClient = createDemoClient({ db: demoDb, kv, files, isOffline: demoNetwork.isOffline });

export function callDemoFunction(name: string, body: unknown) {
  return demoFunction(name, body, { db: demoDb, fileExists: files.exists, isOffline: demoNetwork.isOffline });
}

/** Restores the sample data and signs out. Photos you took in the demo are deleted. */
export async function resetDemo() {
  demoNetwork.setOffline(false);
  memory.clear();
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((k) => k.startsWith(IMG_PREFIX) || k.startsWith('queue:') || k === 'profile-cache' || k.startsWith('odo:')));
  await demoDb.reset();
  await demoClient.auth.signOut();
}
