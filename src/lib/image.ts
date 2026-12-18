import * as ImageManipulator from 'expo-image-manipulator';
import * as Crypto from 'expo-crypto';
import { Asset } from 'expo-asset';

export interface ProcessedImage {
  uri: string;
  base64: string;
  sha256: string;
}

/** Stand-in "image data" for the bundled sample receipt (DEMO). */
export const SAMPLE_MARKER = 'demo-sample-receipt';

const cache = new Map<string, string>();

/** Downscales and compresses a photo (keeps receipt text legible, small enough to store on the phone). */
export async function processPhoto(uri: string, width: number | undefined, _name: string): Promise<ProcessedImage> {
  const actions = width && width > 1200 ? [{ resize: { width: 1200 } }] : [];
  const out = await ImageManipulator.manipulateAsync(uri, actions, {
    compress: 0.6,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });
  const base64 = out.base64 ?? '';
  cache.set(out.uri, base64);
  const sha256 = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, base64);
  return { uri: out.uri, base64, sha256 };
}

/** DEMO: the bundled sample receipt photo, ready to use without the camera. */
export async function sampleImage(): Promise<ProcessedImage> {
  const asset = Asset.fromModule(require('../../assets/demo/materials.jpg'));
  await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  cache.set(uri, SAMPLE_MARKER);
  return { uri, base64: SAMPLE_MARKER, sha256: 'demo-sample-receipt-sha' };
}

export async function readBase64(uri: string): Promise<string> {
  const hit = cache.get(uri);
  if (hit) return hit;
  const out = await ImageManipulator.manipulateAsync(uri, [], { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true });
  return out.base64 ?? '';
}

/** Nothing to clean up in the demo (photos live in the system cache). */
export async function deleteLocal(_uri: string | null | undefined) {}
