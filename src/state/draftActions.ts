import { ApiError, scanOdometer, scanReceipt, uploadImage } from '../lib/api';
import { localNaiveToIso } from '../lib/logic';
import { draftStore, type Draft } from './draft';

/**
 * Kicks off AI extraction and the image upload in parallel so that by the time the
 * employee has glanced at the fields, the image is already on the server.
 */
export function startReceiptProcessing(d: Draft, userId: string, online: boolean) {
  if (!online || !d.base64) {
    draftStore.patch({ scanError: 'offline' }, d.clientId);
    return;
  }
  const id = d.clientId;
  const b64 = d.base64;

  draftStore.patch({ scanning: true, uploading: true, scanError: null }, id);

  uploadImage(`${userId}/${id}.jpg`, b64)
    .then((path) => draftStore.patch({ imagePath: path, uploading: false }, id))
    .catch(() => draftStore.patch({ uploading: false }, id)); // the outbox retries the upload on submit

  scanReceipt(b64)
    .then((res) => {
      if (res.is_receipt === false) {
        draftStore.patch({ scanning: false, scanned: true, scanError: "Couldn't read a receipt in that photo. Retake it or type the details." }, id);
        return;
      }
      const current = draftStore.get();
      if (!current || current.clientId !== id) return;
      draftStore.patch({
        scanning: false,
        scanned: true,
        confidence: res.confidence,
        extractionRaw: res.raw,
        fields: { ...res.fields, purchased_at: localNaiveToIso(res.purchased_at_local) },
      }, id);
    })
    .catch((e) => {
      const msg = e instanceof ApiError
        ? e.status === 0 ? 'offline' : e.message
        : 'Scanning failed. Type the details or retake the photo.';
      draftStore.patch({ scanning: false, scanError: msg }, id);
    });
}

export function startOdometerProcessing(clientId: string, base64: string, online: boolean) {
  if (!online) {
    draftStore.patch({ odometerScanning: false, odometerNote: 'Offline — type the reading from the photo.' }, clientId);
    return;
  }
  draftStore.patch({ odometerScanning: true, odometerNote: null }, clientId);
  scanOdometer(base64)
    .then((r) => {
      if (r.odometer === null) {
        draftStore.patch({ odometerScanning: false, odometerNote: "Couldn't read the odometer. Type it in." }, clientId);
      } else {
        draftStore.patch({
          odometerScanning: false,
          odometer: r.odometer,
          odometerNote: r.unit === 'km' ? 'Dashboard looks like kilometers — check the reading.' : r.confidence < 0.6 ? 'Low confidence — please check.' : null,
        }, clientId);
      }
    })
    .catch(() => draftStore.patch({ odometerScanning: false, odometerNote: "Couldn't read the odometer. Type it in." }, clientId));
}
