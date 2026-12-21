import {useFrame} from '@react-three/fiber';
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useScene} from '../context';
import {createPS1Material} from '../ps1/material';
import {osdTexture, textures} from '../ps1/textures';
import {MAX_LIGHTS} from '../ps1/material';
import {flicker, hash, noise1} from '../timeline';
import type {LightSpec, Vec3} from '../types';

/**
 * Surveillance building blocks.
 *
 * A feed is a second camera rendering the same world into a tiny render target
 * (192x144) every frame. Remote locations live far away in the world (see
 * `environment.extras`), so feed cameras only see them, and the main camera
 * never does. Each feed costs one extra low-res render.
 */

export interface FeedCam {
  position: Vec3;
  lookAt: Vec3;
  fov?: number;
  /**
   * Lights used only while rendering this feed (replacing the scene's lights
   * for that pass). Lets every remote CCTV location have its own lighting
   * without using up the scene's light slots.
   */
  lights?: Omit<LightSpec, 'id'>[];
}

export const FEED_W = 192;
export const FEED_H = 144;

export function useFeed(cam: FeedCam | undefined) {
  const {shared, t} = useScene();
  const rt = useMemo(() => {
    const t = new THREE.WebGLRenderTarget(FEED_W, FEED_H, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      depthBuffer: true,
    });
    t.texture.colorSpace = THREE.NoColorSpace;
    return t;
  }, []);
  const camera = useMemo(() => new THREE.PerspectiveCamera(50, FEED_W / FEED_H, 0.05, 16), []);
  if (cam) {
    camera.position.set(...cam.position);
    camera.lookAt(...cam.lookAt);
    if (camera.fov !== (cam.fov ?? 50)) {
      camera.fov = cam.fov ?? 50;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
  useFrame(({gl, scene}) => {
    if (!cam) return;
    const L = cam.lights;
    const saved = L && {
      pos: shared.uLightPos.value.map((p) => p.clone()),
      col: shared.uLightColor.value.map((c) => c.clone()),
      range: [...shared.uLightRange.value],
    };
    if (L) {
      for (let i = 0; i < MAX_LIGHTS; i++) {
        const l = L[i];
        if (!l) {
          shared.uLightColor.value[i].set(0, 0, 0);
          continue;
        }
        const k = l.intensity * flicker(l.flicker, t, l.seed ?? 0);
        const c = new THREE.Color(l.color);
        shared.uLightPos.value[i].set(...l.position);
        shared.uLightColor.value[i].set(c.r * k, c.g * k, c.b * k);
        shared.uLightRange.value[i] = l.range;
      }
    }
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(rt);
    gl.render(scene, camera);
    gl.setRenderTarget(prev);
    if (saved) {
      saved.pos.forEach((p, i) => shared.uLightPos.value[i].copy(p));
      saved.col.forEach((c, i) => shared.uLightColor.value[i].copy(c));
      saved.range.forEach((r, i) => (shared.uLightRange.value[i] = r));
    }
  });
  return cam ? rt.texture : null;
}

/** Seconds → "HH:MM:SS" from a start clock string. */
export const clockString = (start: string, seconds: number) => {
  const [h, m, s] = start.split(':').map(Number);
  const total = Math.floor(h * 3600 + m * 60 + s + seconds);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 3600) % 24)}:${pad(Math.floor(total / 60) % 60)}:${pad(total % 60)}`;
};

export interface CRTMonitorProps {
  position: Vec3;
  rotationY?: number;
  feed?: FeedCam;
  /** Camera label shown top-left of the OSD. */
  label: string;
  /** Start time for the OSD clock (HH:MM:SS). */
  clock?: string;
  /** Baseline static amount 0..1 (1 = no signal). */
  noise?: number;
  /** Frame ranges with a burst of interference. */
  glitches?: [number, number][];
  /** Frame ranges where the picture is lost completely to static. */
  fullStatic?: [number, number][];
  /** Feed tint. */
  tint?: string;
  /** Overall casing size multiplier. */
  scale?: number;
}

/** Beige 14" CRT security monitor showing a live feed with static, scanlines and OSD. */
export const CRTMonitor: React.FC<CRTMonitorProps> = ({
  position,
  rotationY = 0,
  feed,
  label,
  clock = '03:00:00',
  noise = 0.08,
  glitches = [],
  fullStatic,
  tint = '#b4ccbc',
  scale = 1,
}) => {
  const {shared, frame, t} = useScene();
  const tex = useFeed(feed);

  const W = 0.5, H = 0.42, D = 0.3;
  const sw = 0.38, sh = 0.285;

  const m = useMemo(() => {
    const plastic = createPS1Material(shared, {map: textures.plastic()});
    const bezel = createPS1Material(shared, {map: textures.plastic('#5e5c52')});
    const screen = createPS1Material(shared, {emissive: 1, fog: 0.15});
    const stat = createPS1Material(shared, {map: textures.tvStatic(), emissive: 1, transparent: true, additive: true, flat: true, fog: 0.15});
    const lines = createPS1Material(shared, {map: textures.scanlines(), color: '#000000', transparent: true, opacity: 0.3, repeat: [1, 40]});
    const roll = createPS1Material(shared, {map: textures.glow(), emissive: 1, transparent: true, additive: true, flat: true, fog: 0.15});
    const osd = createPS1Material(shared, {emissive: 1, transparent: true, flat: true, fog: 0.15});
    const led = createPS1Material(shared, {emissive: 1, color: '#30d040'});
    return {plastic, bezel, screen, stat, lines, roll, osd, led};
  }, [shared]);

  const g = useMemo(() => {
    const body = new THREE.BoxGeometry(W, H, D);
    const back = new THREE.BoxGeometry(W * 0.72, H * 0.7, 0.18);
    const bez = new THREE.BoxGeometry(sw + 0.05, sh + 0.05, 0.01);
    const scr = new THREE.PlaneGeometry(sw, sh);
    const bar = new THREE.PlaneGeometry(sw, 0.05);
    const led = new THREE.BoxGeometry(0.012, 0.012, 0.006);
    return {body, back, bez, scr, bar, led};
  }, []);

  // ---- per-frame screen state (deterministic)
  const inGlitch = glitches.some(([a, b]) => frame >= a && frame <= b);
  const lost = !!fullStatic?.some(([a, b]) => frame >= a && frame <= b);
  const noSignal = !tex;
  const staticAmt = lost ? 1 : noSignal ? 0.5 : Math.min(1, noise + (inGlitch ? 0.55 : 0) + (noise1(t * 2.3 + position[0] * 3) > 0.93 ? 0.12 : 0));
  m.screen.uniforms.map.value = tex ?? m.screen.uniforms.map.value;
  const brightness = noSignal ? 0 : 0.88 + noise1(t * 7 + position[0]) * 0.12;
  m.screen.uniforms.uColor.value.set(tint).multiplyScalar(brightness * (inGlitch ? 0.7 : 1) * (lost ? 0.15 : 1));
  // Horizontal jitter on glitch frames.
  m.screen.uniforms.uOffset.value.set(inGlitch ? (hash(frame) - 0.5) * 0.06 : 0, 0);
  m.stat.uniforms.uOpacity.value = staticAmt;
  m.stat.uniforms.uOffset.value.set(hash(frame * 1.31 + position[0]), hash(frame * 2.17 + position[1]));
  m.stat.uniforms.uRepeat.value.set(1.6, 1.2);
  m.roll.uniforms.uOpacity.value = 0.07;
  const rollY = sh / 2 - ((t * 0.22 + hash(position[0] * 9)) % 1) * sh;
  const lines = noSignal ? [label, 'NO SIGNAL'] : [label, clockString(clock, t)];
  m.osd.uniforms.map.value = osdTexture(lines, !noSignal && Math.floor(t * 1.2) % 2 === 0, FEED_W, FEED_H);
  m.led.uniforms.uColor.value.set(noSignal ? '#d08020' : '#30d040');

  const z = D / 2;
  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <mesh geometry={g.body} material={m.plastic} position={[0, H / 2, 0]} />
      <mesh geometry={g.back} material={m.plastic} position={[0, H * 0.45, -D / 2 - 0.09]} />
      <mesh geometry={g.bez} material={m.bezel} position={[0, H * 0.53, z + 0.003]} />
      <mesh geometry={g.scr} material={m.screen} position={[0, H * 0.53, z + 0.009]} />
      <mesh geometry={g.scr} material={m.stat} position={[0, H * 0.53, z + 0.010]} renderOrder={5} />
      {!noSignal && <mesh geometry={g.bar} material={m.roll} position={[0, H * 0.53 + rollY, z + 0.011]} renderOrder={6} />}
      <mesh geometry={g.scr} material={m.lines} position={[0, H * 0.53, z + 0.012]} renderOrder={7} />
      <mesh geometry={g.scr} material={m.osd} position={[0, H * 0.53, z + 0.013]} renderOrder={8} />
      <mesh geometry={g.led} material={m.led} position={[W / 2 - 0.05, 0.04, z + 0.004]} />
    </group>
  );
};
