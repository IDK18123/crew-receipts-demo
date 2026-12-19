// In-browser MP4 export. Renders every frame offline (not real time) through the
// deterministic timeline and encodes with WebCodecs, muxed with mp4-muxer.
// Audio is the same synthesized buffer the preview plays, encoded as AAC
// (falls back to Opus-in-MP4 where the browser has no AAC encoder).
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { FPS, FRAMES, WIDTH, HEIGHT } from './timeline.js';

export function canExportWithWebCodecs() {
  return typeof VideoEncoder !== 'undefined' && typeof AudioEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';
}

async function pickVideoCodec(width, height) {
  for (const codec of ['avc1.640033', 'avc1.640032', 'avc1.640028', 'avc1.4d0033', 'avc1.42e033']) {
    const cfg = { codec, width, height, bitrate: 16_000_000, framerate: FPS, avc: { format: 'avc' } };
    try {
      const r = await VideoEncoder.isConfigSupported(cfg);
      if (r.supported) return cfg;
    } catch (_) { /* try next */ }
  }
  return null;
}

async function pickAudioCodec(sampleRate) {
  for (const [codec, mux] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) {
    const cfg = { codec, sampleRate, numberOfChannels: 2, bitrate: 192_000 };
    try {
      const r = await AudioEncoder.isConfigSupported(cfg);
      if (r.supported) return { cfg, mux };
    } catch (_) { /* try next */ }
  }
  return null;
}

/**
 * film: object from createFilm; audio: { sampleRate, left, right }.
 * Returns a Blob (video/mp4).
 */
export async function exportMP4WebCodecs({ film, audio, onProgress = () => {}, signal }) {
  const vcfg = await pickVideoCodec(WIDTH, HEIGHT);
  if (!vcfg) throw new Error('This browser cannot encode H.264 with WebCodecs.');
  const acfg = await pickAudioCodec(audio.sampleRate);
  if (!acfg) throw new Error('This browser cannot encode AAC/Opus audio with WebCodecs.');

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: 'avc', width: WIDTH, height: HEIGHT, frameRate: FPS },
    audio: { codec: acfg.mux, sampleRate: audio.sampleRate, numberOfChannels: 2 },
    fastStart: 'in-memory',
    firstTimestampBehavior: 'offset',
  });

  let encErr = null;
  const venc = new VideoEncoder({ output: (c, m) => muxer.addVideoChunk(c, m), error: (e) => (encErr = e) });
  venc.configure(vcfg);
  const aenc = new AudioEncoder({ output: (c, m) => muxer.addAudioChunk(c, m), error: (e) => (encErr = e) });
  aenc.configure(acfg.cfg);

  // ---- audio: feed planar float chunks
  const CH = 1024;
  for (let i = 0; i < audio.left.length; i += CH) {
    const n = Math.min(CH, audio.left.length - i);
    const data = new Float32Array(n * 2);
    data.set(audio.left.subarray(i, i + n), 0);
    data.set(audio.right.subarray(i, i + n), n);
    const ad = new AudioData({
      format: 'f32-planar', sampleRate: audio.sampleRate, numberOfFrames: n, numberOfChannels: 2,
      timestamp: Math.round((i / audio.sampleRate) * 1e6), data,
    });
    aenc.encode(ad);
    ad.close();
  }

  // ---- video: render each frame at full resolution
  const restore = film.beginExport();
  try {
    for (let f = 0; f < FRAMES; f++) {
      if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
      if (encErr) throw encErr;
      film.renderAt(f / FPS);
      const frame = new VideoFrame(film.canvas, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
      venc.encode(frame, { keyFrame: f % FPS === 0 });
      frame.close();
      while (venc.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 1));
      if (f % 3 === 0) {
        onProgress((f + 1) / FRAMES);
        await new Promise((r) => setTimeout(r, 0)); // keep the UI responsive
      }
    }
  } finally {
    restore();
  }
  await venc.flush();
  await aenc.flush();
  if (encErr) throw encErr;
  muxer.finalize();
  onProgress(1);
  return { blob: new Blob([target.buffer], { type: 'video/mp4' }), audioCodec: acfg.mux, videoCodec: vcfg.codec };
}

// Fallback: real-time capture via MediaRecorder (Safari, newer Chrome support MP4).
export async function exportMP4Realtime({ film, audio, onProgress = () => {} }) {
  const mime = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m));
  if (!mime) throw new Error('No MP4-capable MediaRecorder in this browser. Use the Node exporter (tools/export-mp4.mjs).');
  const restore = film.beginExport();
  const ctx = new AudioContext({ sampleRate: audio.sampleRate });
  const buf = ctx.createBuffer(2, audio.left.length, audio.sampleRate);
  buf.copyToChannel(audio.left, 0);
  buf.copyToChannel(audio.right, 1);
  const dest = ctx.createMediaStreamDestination();
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(dest);
  const stream = new MediaStream([...film.canvas.captureStream(FPS).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 16_000_000, audioBitsPerSecond: 192_000 });
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise((r) => (rec.onstop = r));
  film.renderAt(0);
  rec.start();
  const t0 = ctx.currentTime + 0.05;
  src.start(t0);
  await new Promise((resolve) => {
    const tick = () => {
      const t = ctx.currentTime - t0;
      film.renderAt(Math.max(0, Math.min(t, FRAMES / FPS)));
      onProgress(Math.min(1, t / (FRAMES / FPS)));
      if (t < FRAMES / FPS) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
  rec.stop();
  await done;
  restore();
  ctx.close();
  return { blob: new Blob(chunks, { type: 'video/mp4' }), audioCodec: 'aac', videoCodec: mime };
}
