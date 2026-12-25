import React, {useMemo} from 'react';
import * as THREE from 'three';
import {createPS1Material} from '../ps1/material';
import {makeTexture, texSpeckle, textures} from '../ps1/textures';
import type {Pose, Proportions} from './pose';
import type {CharacterDef} from './registry';

/**
 * Opt-in hi-fi character parts (008 The Last Train). Used only when a character
 * definition sets `face: 'hi'` / `hands: 'hi'`, so every earlier character renders exactly as before.
 *
 * Still deliberately low-poly (the whole face is ~40 extra boxes), but it reads at close range:
 *  - modelled eyes: sclera, iris that follows `pose.gaze`, a one-pixel glint, upper and lower lids
 *    (blink, squint, wide), so passengers can look at someone without turning their heads;
 *  - brows that raise and tilt (`brow`, `browIn`: grief lifts the inner ends, anger drops them);
 *  - a mouth with lips, dark interior and upper teeth, opened by the audio envelope and shaped by
 *    visemes (`mouthW`), plus corner pieces for a frown or a smile;
 *  - a nose and ears that catch the light, and a hair shell over the crown for volume;
 *  - jointed hands (palm, four two-segment fingers, thumb) curled by `gripL` / `gripR`.
 */

/** Face texture without painted eyes / brows / mouth (they are geometry here). 64x32 like `textures.head`. */
export const headHiTexture = (def: CharacterDef) =>
  makeTexture(`headHi${def.skin}${def.hair}${def.hairStyle}${def.beard}${def.weathered}${def.child}`, 64, 32, (g, r) => {
    const cx = 48;
    g.fillStyle = def.skin;
    g.fillRect(0, 0, 64, 32);
    texSpeckle(g, r, 64, 32, 50, 0.08);
    // Soft cheek / jaw shading and eye sockets (no eyes: they are modelled).
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(cx - 9, 14, 3, 10);
    g.fillRect(cx + 6, 14, 3, 10);
    g.fillStyle = 'rgba(60,30,30,0.28)';
    g.fillRect(cx - 6, 12, 5, 4);
    g.fillRect(cx + 1, 12, 5, 4);
    // Under-eye shadow (tired), nose bridge and nostril shade.
    g.fillStyle = 'rgba(70,35,45,0.22)';
    g.fillRect(cx - 5, 16, 4, 1);
    g.fillRect(cx + 1, 16, 4, 1);
    g.fillStyle = 'rgba(0,0,0,0.14)';
    g.fillRect(cx - 1, 19, 3, 1);
    // Cheek warmth.
    g.fillStyle = 'rgba(150,60,50,0.12)';
    g.fillRect(cx - 7, 17, 3, 3);
    g.fillRect(cx + 4, 17, 3, 3);
    const w = def.weathered ?? 0;
    if (w > 0) {
      g.fillStyle = `rgba(40,20,15,${0.3 * w})`;
      g.fillRect(cx - 5, 9, 10, 1);
      g.fillRect(cx - 4, 11, 8, 1);
      g.fillRect(cx - 8, 14, 1, 2);
      g.fillRect(cx + 7, 14, 1, 2);
      g.fillRect(cx - 3, 18, 1, 4);
      g.fillRect(cx + 3, 18, 1, 4);
    }
    if (def.beard) {
      g.fillStyle = def.beard;
      g.fillRect(cx - 8, 22, 16, 8);
      g.fillRect(cx - 9, 18, 2, 6);
      g.fillRect(cx + 7, 18, 2, 6);
      g.fillRect(cx - 4, 20, 8, 2);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = r() > 0.5 ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.1)';
        g.fillRect(cx - 9 + Math.floor(r() * 18), 18 + Math.floor(r() * 12), 1, 1);
      }
    } else if (!def.child && def.hairStyle !== 'long') {
      g.fillStyle = 'rgba(30,25,20,0.16)';
      g.fillRect(cx - 5, 21, 10, 6);
    }
    if (def.hairStyle !== 'bald') {
      g.fillStyle = def.hair;
      g.fillRect(0, 0, 64, 9);
      const back = def.hairStyle === 'long' ? 32 : 18;
      g.fillRect(4, 0, 28, back);
      g.fillRect(0, 0, 4, back - 4);
      g.fillRect(32, 0, 4, back - 4);
      // Hairline: a little uneven over the forehead; long hair frames the face.
      for (let x = cx - 9; x <= cx + 9; x++) g.fillRect(x, 9, 1, 1 + Math.floor(r() * 2));
      if (def.hairStyle === 'long') {
        g.fillRect(cx - 12, 9, 3, 16);
        g.fillRect(cx + 9, 9, 3, 16);
      }
      for (let i = 0; i < 50; i++) {
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.fillRect(Math.floor(r() * 64), Math.floor(r() * 9), 1, 2);
      }
    }
  });

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
/** Darken a hex colour by k (0..1). */
const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex).multiplyScalar(k);
  return `#${c.getHexString()}`;
};

/** Depth of the head ellipsoid's front surface at (x, y) in head-local space (the face looks down -Z). */
const frontZ = (Ph: number, x: number, y: number) => {
  const rx = 0.4 * Ph, ry = 0.525 * Ph, rz = 0.45 * Ph;
  const k = 1 - (x / rx) ** 2 - ((y - Ph / 2) / ry) ** 2;
  return -rz * Math.sqrt(Math.max(0.05, k));
};

export const HiFace: React.FC<{def: CharacterDef; P: Proportions; pose: Pose; shared: any; skinMat: THREE.Material; hairMat: THREE.Material}> = ({def, P, pose, shared, skinMat, hairMat}) => {
  const Ph = P.head;
  const m = useMemo(
    () => ({
      sclera: createPS1Material(shared, {color: def.child ? '#e4e0d6' : '#cfc8b8'}),
      iris: createPS1Material(shared, {color: def.eyes ?? '#1c140e'}),
      glint: createPS1Material(shared, {color: '#ffffff', emissive: 0.55}),
      mouth: createPS1Material(shared, {color: '#1a0a08'}),
      teeth: createPS1Material(shared, {color: '#b8b0a0'}),
      lip: createPS1Material(shared, {color: def.lips ?? shade(def.skin, def.child ? 0.8 : 0.7)}),
      brow: createPS1Material(shared, {color: shade(def.beard ?? def.hair, 0.7)}),
    }),
    [shared, def],
  );
  const g = useMemo(
    () => ({
      sclera: box(Ph * 0.15, Ph * 0.075, 0.004),
      iris: box(Ph * 0.062, Ph * 0.066, 0.004),
      glint: box(Ph * 0.018, Ph * 0.018, 0.002),
      lid: box(Ph * 0.17, Ph * 0.08, 0.006),
      brow: box(Ph * 0.16, Ph * (def.child ? 0.03 : 0.042), 0.012),
      mouth: box(Ph * 0.15, Ph * 0.1, 0.004),
      teeth: box(Ph * 0.12, Ph * 0.026, 0.003),
      lipU: box(Ph * 0.17, Ph * 0.022, 0.008),
      lipL: box(Ph * 0.14, Ph * 0.03, 0.008),
      corner: box(Ph * 0.06, Ph * 0.02, 0.006),
      nose: (() => {
        // A tapered wedge: narrow bridge at the top, wider tip, protruding toward -Z.
        const n = new THREE.CylinderGeometry(Ph * 0.025, Ph * 0.05, Ph * 0.17, 4, 1);
        n.rotateY(Math.PI / 4);
        n.scale(1, 1, 0.8);
        return n;
      })(),
      ear: box(0.012, Ph * 0.2, Ph * 0.12),
      cap: (() => {
        // Hair shell over the crown and back, a little proud of the head.
        const c = new THREE.SphereGeometry(Ph / 2, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.42);
        c.scale(0.86, 1.08, 0.96);
        c.rotateX(0.32);
        c.translate(0, Ph / 2 + Ph * 0.03, Ph * 0.035);
        return c;
      })(),
    }),
    [Ph, def.child],
  );
  const eyeY = Ph * 0.58;
  const gaze = pose.gaze ?? [0, 0];
  const wide = pose.wide ?? 0;
  const squint = pose.squint ?? 0;
  const brow = pose.brow ?? 0;
  const inner = pose.browIn ?? 0;
  const open = pose.mouth;
  const mw = pose.mouthW ?? 1;
  const frown = pose.frown ?? 0;
  const smile = pose.smile ?? 0;
  const mouthY = Ph * 0.24;
  const out: React.ReactNode[] = [];
  for (const s of [-1, 1]) {
    const ex = s * Ph * 0.19;
    const ez = frontZ(Ph, ex, eyeY) - 0.003;
    out.push(<mesh key={`sc${s}`} geometry={g.sclera} material={m.sclera} position={[ex, eyeY, ez]} scale={[1, 1 + 0.35 * wide, 1]} />);
    // Iris: +gaze x looks toward the character's left, which is -X in head space (the face looks down -Z).
    const ix = ex - gaze[0] * Ph * 0.04;
    const iy = eyeY + gaze[1] * Ph * 0.014;
    out.push(<mesh key={`ir${s}`} geometry={g.iris} material={m.iris} position={[ix, iy, ez - 0.0025]} />);
    out.push(<mesh key={`gl${s}`} geometry={g.glint} material={m.glint} position={[ix + Ph * 0.016, iy + Ph * 0.018, ez - 0.004]} />);
    // Upper lid: rests just over the top of the eye, drops with blink and squint, lifts when wide.
    const shut = Math.min(1, pose.blink + 0.35 * squint);
    const lidH = 0.25 + 0.75 * shut - 0.2 * wide;
    out.push(<mesh key={`lu${s}`} geometry={g.lid} material={skinMat} position={[ex, eyeY + Ph * 0.08 * (1 - lidH / 2) - Ph * 0.002, ez - 0.006]} scale={[1, Math.max(0.05, lidH), 1]} />);
    if (squint > 0.05)
      out.push(<mesh key={`ll${s}`} geometry={g.lid} material={skinMat} position={[ex, eyeY - Ph * 0.05, ez - 0.006]} scale={[1, 0.4 * squint, 1]} />);
    // Brows: inner end at smaller |x|; grief (inner > 0) lifts it, anger lowers it.
    const by = eyeY + Ph * (0.075 + 0.06 * brow - 0.025 * squint + 0.012 * Math.max(0, inner));
    out.push(
      <mesh key={`br${s}`} geometry={g.brow} material={m.brow} position={[ex, by, frontZ(Ph, ex, by) - 0.008]} rotation={[0, 0, -s * 0.42 * inner + s * 0.05]} />,
    );
    // Ears.
    out.push(<mesh key={`ear${s}`} geometry={g.ear} material={skinMat} position={[s * Ph * 0.405, Ph * 0.5, Ph * 0.02]} />);
  }
  // Nose: tip a little proud of the face.
  const nz = frontZ(Ph, 0, Ph * 0.42);
  out.push(<mesh key="nose" geometry={g.nose} material={skinMat} position={[0, Ph * 0.42, nz - Ph * 0.03]} rotation={[-0.38, 0, 0]} />);
  // Mouth.
  const mz = frontZ(Ph, 0, mouthY) - 0.004;
  const openH = 0.12 + open * 0.9;
  const wscale = mw * (1 + 0.35 * smile - 0.08 * frown);
  out.push(<mesh key="mo" geometry={g.mouth} material={m.mouth} position={[0, mouthY - Ph * 0.004 * open, mz]} scale={[wscale, openH, 1]} />);
  if (open > 0.35) out.push(<mesh key="te" geometry={g.teeth} material={m.teeth} position={[0, mouthY + Ph * 0.05 * openH - Ph * 0.016, mz - 0.002]} scale={[wscale, 1, 1]} />);
  out.push(<mesh key="lu" geometry={g.lipU} material={m.lip} position={[0, mouthY + Ph * 0.05 * openH + Ph * 0.008, mz - 0.003]} scale={[wscale, 1, 1]} />);
  out.push(<mesh key="ll" geometry={g.lipL} material={m.lip} position={[0, mouthY - Ph * 0.05 * openH - Ph * 0.01, mz - 0.003]} scale={[wscale, 1, 1]} />);
  const corner = smile - frown;
  if (Math.abs(corner) > 0.05)
    for (const s of [-1, 1])
      out.push(
        <mesh
          key={`co${s}`}
          geometry={g.corner}
          material={m.lip}
          position={[s * Ph * 0.09 * wscale, mouthY + Ph * 0.025 * corner, mz - 0.004]}
          rotation={[0, 0, s * 0.7 * corner]}
        />,
      );
  if (def.hairStyle !== 'bald') out.push(<mesh key="cap" geometry={g.cap} material={hairMat} />);
  return <>{out}</>;
};

/**
 * Jointed hand: palm, four two-segment fingers and a thumb. Pivot at the wrist; fingers point
 * down local -Y (like the box hand), the palm faces local -Z and fingers curl toward it.
 */
export const HiHand: React.FC<{H: number; side: -1 | 1; curl: number; mat: THREE.Material}> = ({H, side, curl, mat}) => {
  const g = useMemo(
    () => ({
      palm: (() => {
        const b = new THREE.BoxGeometry(0.044 * H, 0.046 * H, 0.024 * H);
        b.translate(0, -0.023 * H, 0);
        return b;
      })(),
      seg1: (() => {
        const b = new THREE.BoxGeometry(0.0098 * H, 0.024 * H, 0.011 * H);
        b.translate(0, -0.012 * H, 0);
        return b;
      })(),
      seg2: (() => {
        const b = new THREE.BoxGeometry(0.0088 * H, 0.019 * H, 0.0095 * H);
        b.translate(0, -0.0095 * H, 0);
        return b;
      })(),
    }),
    [H],
  );
  const c = Math.max(0, Math.min(1, curl));
  const fingers = [-1.5, -0.5, 0.5, 1.5].map((k, i) => {
    const x = k * 0.0108 * H;
    const len = i === 0 || i === 3 ? 0.86 : 1;
    return (
      <group key={i} position={[x, -0.046 * H, 0]} rotation={[-(0.15 + 1.25 * c) * (1 - 0.06 * i), 0, k * 0.04]} scale={[1, len, 1]}>
        <mesh geometry={g.seg1} material={mat} />
        <group position={[0, -0.024 * H, 0]} rotation={[-(0.2 + 1.3 * c), 0, 0]}>
          <mesh geometry={g.seg2} material={mat} />
        </group>
      </group>
    );
  });
  return (
    <group>
      <mesh geometry={g.palm} material={mat} />
      {fingers}
      {/* Thumb on the outside edge, swinging across the palm as the hand closes. */}
      <group position={[side * 0.022 * H, -0.012 * H, -0.006 * H]} rotation={[-0.4 - 0.5 * c, 0, side * (0.55 - 0.45 * c)]}>
        <mesh geometry={g.seg1} material={mat} />
        <group position={[0, -0.022 * H, 0]} rotation={[-0.3 - 0.6 * c, 0, 0]}>
          <mesh geometry={g.seg2} material={mat} />
        </group>
      </group>
    </group>
  );
};

/** Opt-in coat collar (two upturned flaps) and a hem below the waist. */
export const Collar: React.FC<{H: number; build: number; torso: number; mat: THREE.Material}> = ({H, build, torso, mat}) => (
  <>
    {[-1, 1].map((s) => (
      <mesh key={s} material={mat} position={[s * 0.045 * H * build, torso * 0.55 - 0.005, -0.03 * H * build]} rotation={[-0.35, s * 0.6, s * -0.2]}>
        <boxGeometry args={[0.05 * H * build, 0.04 * H, 0.01 * H]} />
      </mesh>
    ))}
    <mesh material={mat} position={[0, torso * 0.55 + 0.01, 0.035 * H * build]} rotation={[-0.15, 0, 0]}>
      <boxGeometry args={[0.1 * H * build, 0.04 * H, 0.012 * H]} />
    </mesh>
  </>
);
