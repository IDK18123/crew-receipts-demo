import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import {makeTexture, textures} from '../ps1/textures';
import {ST} from '../ps1/snowTextures';
import {hash, noise1} from '../timeline';
import type {Vec3} from '../types';
import {Block, Panel} from './blocks';

/**
 * 006 The Snow Globe: a small snow-covered American street on Christmas Eve 1998,
 * enclosed by a glass dome (the sky). The same <Town> is rendered full size and,
 * scaled down, inside the snow globe on the living-room table, so the miniature
 * always matches the real town (the hero house even has the same interior).
 *
 * World layout (metres, dome centre at the origin):
 *   road along X, z -3.5..3.5; north houses face +Z (facades z -9.5), south face -Z
 *   hero house x -5..5, z -18.5..-9.5 (two storeys, real interior), church x 44 north,
 *   grocery x -40 south. Dome radius 76.
 */

export const SG = {
  dome: 76,
  hero: {x0: -5, x1: 5, z0: -18.5, z1: -9.5, fl2: 2.9, h1: 2.7, top: 5.5, ridge: 8.4},
  living: {x0: -5, x1: 2.5, z0: -14.5, z1: -9.5},
  /** Stairs: 12 risers going up toward -Z along x 3.75..4.85 starting at z -11. */
  stairs: {x0: 3.75, x1: 4.85, z: -11.0, rise: 2.9 / 12, run: 0.45, n: 12},
  bedroom: {x0: -1.0, x1: 2.5, z0: -14.0, z1: -9.5, window: 0.75, sill: 3.75, top: 5.0, door: [-13.2, -12.3] as [number, number]},
  livingWindow: {x: -1.25, w: 2.6, y0: 0.75, y1: 2.2},
  door: {x: 3.75, w: 1.0},
  coffeeTable: [-1.2, 0, -12.3] as Vec3,
  tree: [1.55, 0, -10.6] as Vec3,
  fireplace: [-5, 0, -12.0] as Vec3,
  couch: [-1.2, 0, -14.0] as Vec3,
  armchair: [-3.9, 0, -10.6] as Vec3,
  tv: [1.85, 0, -13.85] as Vec3,
  truck: [7.6, 0, -7.2] as Vec3,
  present: [0.12, 0, -11.62] as Vec3,
  church: {x: 44, z: -10, bell: [44, 17.85, -8.4] as Vec3},
  grocery: {x: -40, z: 12},
  /** Snow globe geometry: glass radius, ground plane below the centre, miniature scale. */
  globe: {r: 0.1, ground: 0.035, scale: 0.094 / 76},
  /** Lit diorama windows (a shallow lit room behind a real opening) where the scene places townspeople. */
  dioramas: [
    {x: -14, z: -9.5, facing: 1 as 1 | -1, room: [-15.6, -12.4] as [number, number]},
    {x: 4, z: 9.5, facing: -1 as 1 | -1, room: [2.4, 5.6] as [number, number]},
    {x: -24, z: 9.5, facing: -1 as 1 | -1, room: [-25.6, -22.4] as [number, number]},
    {x: 18, z: 9.5, facing: -1 as 1 | -1, room: [16.4, 19.6] as [number, number]},
  ],
};

export interface GlobePose {
  position: Vec3;
  rotation: Vec3;
}

export interface SnowTownParams {
  /** What to draw: town (exterior), interior (hero house inside), sky (dome, clouds, outside), snow (falling flakes). */
  show?: ('town' | 'interior' | 'sky' | 'snow')[];
  /** Falling-snow density (0 none, 1 gentle, 3 blizzard) per frame. */
  snow?: (f: number) => number;
  /** Whiteout veil 0..1 (can't see across the street). */
  whiteout?: (f: number) => number;
  /** Snow clock in seconds (lets the scene freeze the flakes in mid-air). Default frame / fps. */
  snowTime?: (f: number) => number;
  /** Opt-in (007 v2): flake size multiplier, and no flakes within this distance of the camera. */
  snowSize?: number;
  snowNear?: number;
  /** Opt-in (007 v2): the quiet sky texture. */
  quietSky?: boolean;
  /** Town tilt in degrees (+ = downhill toward -X): flakes drift, hanging things swing. */
  tilt?: (f: number) => number;
  /** Loose objects slide downhill (metres along -X), scaled per object. */
  slide?: (f: number) => number;
  /** Hanging decorations swing angle (degrees) on top of the tilt. */
  swing?: (f: number) => number;
  /** Church bell swing (degrees). */
  bell?: (f: number) => number;
  /** Frame from which the giant fingers rest on the dome. */
  fingers?: number;
  /** Dome sky goes glassy (0..1), letting the outside show through. */
  skyGlass?: (f: number) => number;
  /** Snow globe prop: pose (null = hidden), agitation 0..1 of its snow. */
  globe?: {pose: (f: number) => GlobePose | null; agitation: (f: number) => number};
  /** Present unwrapping 0..1 (sister's gift box near the tree). */
  unwrap?: (f: number) => number;
  /** Bedroom curtains open 0..1. */
  curtains?: (f: number) => number;
  /** Light ids for interior glows. */
  fireLight?: string;
  /** Opt-in (007): decorative lights per owner, 0 = off. ids: house index 0..10, 100 hero house exterior, 101 hero interior (tree, mantel), 200 street lamps (dim factor). */
  lightsOn?: (f: number, id: number) => number;
  /** Opt-in (007): living-room curtains per side (-1 left, 1 right): 1 open as before, -1.06 fully drawn. */
  livingCurtains?: (f: number, side: -1 | 1) => number;
  /** Opt-in (007): hero front door swing 0 closed .. 1 open (inward). */
  frontDoor?: (f: number) => number;
  /** Opt-in (007): tremor 0..1 (heavy steps above): wall photos, stockings and mantel things rattle. */
  quake?: (f: number) => number;
  /** Opt-in (007): hero fireplace fire level 0..1 (0 = out). */
  fire?: (f: number) => number;
  /** Opt-in (007): extra scene content rendered inside the town (props, creature, basement). */
  extra?: React.ComponentType;
  treeLight?: string;
}

type Ctx = {p: SnowTownParams; frame: number; t: number; mini: boolean};
type MatOpts = Parameters<typeof usePS1Material>[0];
/** PS1 material as a JSX child (keeps every surface on the engine's shader). */
const Mat: React.FC<{o: MatOpts}> = ({o}) => {
  const m = usePS1Material(o, [o.map, o.color, o.emissive]);
  return <primitive object={m} attach="material" />;
};
const Ctx = React.createContext<Ctx | null>(null);
const useT = () => React.useContext(Ctx)!;

// ---------------------------------------------------------------- helpers

const TAU = Math.PI * 2;
const D2R = Math.PI / 180;

/** Sky gradient with stars (dome inside). */
const skyTex = () =>
  makeTexture('sg-sky', 64, 128, (g, r) => {
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#0a1224');
    gr.addColorStop(0.55, '#1a2a4a');
    gr.addColorStop(0.85, '#3a4a6c');
    gr.addColorStop(1, '#56648a');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 160; i++) {
      const y = Math.floor(r() * 90);
      g.fillStyle = `rgba(230,236,255,${0.35 + r() * 0.6})`;
      g.fillRect(Math.floor(r() * 64), y, 1, 1);
    }
  });

/** Opt-in (007 v2): a colder, greyer sky with small, sparse stars (the 64 px sky stretches each star into a bar). */
const skyTexQuiet = () =>
  makeTexture('sg-sky-quiet', 512, 512, (g, r) => {
    const gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, '#07090e');
    gr.addColorStop(0.55, '#151922');
    gr.addColorStop(0.85, '#262b36');
    gr.addColorStop(1, '#353a46');
    g.fillStyle = gr;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 220; i++) {
      g.fillStyle = `rgba(220,224,232,${0.25 + r() * 0.45})`;
      g.fillRect(Math.floor(r() * 512), Math.floor(r() * 330), 1, 1);
    }
  });

/** Emissive material whose brightness follows a scene light (glows, bulbs). */
const useGlowMat = (opts: Parameters<typeof usePS1Material>[0], color: string, level = 1) => {
  const m = usePS1Material(opts, [color]);
  m.uniforms.uColor.value.set(color).multiplyScalar(level);
  return m;
};

const Glow: React.FC<{position: Vec3; size: number; color: string; level?: number}> = (props) => {
  const c = React.useContext(Ctx);
  if (c?.mini) return null;
  return <GlowSprite {...props} />;
};

const GlowSprite: React.FC<{position: Vec3; size: number; color: string; level?: number}> = ({position, size, color, level = 1}) => {
  const {camera} = useScene();
  const m = useGlowMat({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.4, depthWrite: false}, color, level);
  const q = useMemo(() => {
    const dir = new THREE.Vector3(camera.position[0] - position[0], camera.position[1] - position[1], camera.position[2] - position[2]);
    const yaw = Math.atan2(dir.x, dir.z);
    const pitch = Math.atan2(dir.y, Math.hypot(dir.x, dir.z));
    return new THREE.Euler(-pitch, yaw, 0, 'YXZ');
  }, [camera.position[0], camera.position[1], camera.position[2], position[0], position[1], position[2]]);
  return (
    <mesh position={position} rotation={q} renderOrder={6}>
      <planeGeometry args={[size, size]} />
      <primitive object={m} attach="material" />
    </mesh>
  );
};

/** Wall with rectangular openings. Runs along `axis` at a fixed coordinate; `out` = which side faces outward. */
const Wall: React.FC<{
  axis: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  y0?: number;
  y1: number;
  holes?: {a: number; b: number; y0: number; y1: number}[];
  outer: Parameters<typeof usePS1Material>[0];
  inner: Parameters<typeof usePS1Material>[0];
  out: 1 | -1;
  th?: number;
  tile?: [number, number];
  innerTile?: [number, number];
}> = ({axis, at, from, to, y0 = 0, y1, holes = [], outer, inner, out, th = 0.18, tile = [2, 2], innerTile = [1.5, 1.5]}) => {
  const rects = useMemo(() => {
    const xs = [from, to, ...holes.flatMap((h) => [h.a, h.b])].sort((a, b) => a - b).filter((v, i, a) => i === 0 || v - a[i - 1] > 1e-4);
    const out: {a: number; b: number; y0: number; y1: number}[] = [];
    for (let i = 0; i < xs.length - 1; i++) {
      const a = xs[i], b = xs[i + 1], mid = (a + b) / 2;
      const hs = holes.filter((h) => mid > h.a && mid < h.b).sort((p, q) => p.y0 - q.y0);
      let y = y0;
      for (const h of hs) {
        if (h.y0 > y) out.push({a, b, y0: y, y1: h.y0});
        y = Math.max(y, h.y1);
      }
      if (y < y1) out.push({a, b, y0: y, y1});
    }
    return out;
  }, [axis, at, from, to, y0, y1, JSON.stringify(holes)]);
  const rot: Vec3 = axis === 'x' ? [0, out > 0 ? 0 : Math.PI, 0] : [0, out > 0 ? Math.PI / 2 : -Math.PI / 2, 0];
  const rotIn: Vec3 = axis === 'x' ? [0, out > 0 ? Math.PI : 0, 0] : [0, out > 0 ? -Math.PI / 2 : Math.PI / 2, 0];
  const pos = (u: number, y: number, side: number): Vec3 => (axis === 'x' ? [u, y, at + (side * th) / 2] : [at + (side * th) / 2, y, u]);
  return (
    <group>
      {rects.map((r, i) => (
        <React.Fragment key={i}>
          <Panel size={[r.b - r.a, r.y1 - r.y0]} position={pos((r.a + r.b) / 2, (r.y0 + r.y1) / 2, out)} rotation={rot} tile={tile} material={outer} />
          <Panel size={[r.b - r.a, r.y1 - r.y0]} position={pos((r.a + r.b) / 2, (r.y0 + r.y1) / 2, -out)} rotation={rotIn} tile={innerTile} material={inner} />
        </React.Fragment>
      ))}
      {holes.map((h, i) => {
        // Reveals (opening jambs, head, sill) in trim colour.
        const c = (h.a + h.b) / 2, w = h.b - h.a, hh = h.y1 - h.y0;
        const sz = (len: number, vertical: boolean): Vec3 => (axis === 'x' ? (vertical ? [0.06, hh, th] : [w, 0.06, th]) : vertical ? [th, hh, 0.06] : [th, 0.06, w]);
        const P = (u: number, y: number): Vec3 => (axis === 'x' ? [u, y, at] : [at, y, u]);
        return (
          <group key={`h${i}`}>
            <Block size={sz(hh, true)} position={P(h.a, (h.y0 + h.y1) / 2)} material={{color: '#e8e2d6'}} />
            <Block size={sz(hh, true)} position={P(h.b, (h.y0 + h.y1) / 2)} material={{color: '#e8e2d6'}} />
            <Block size={sz(w, false)} position={P(c, h.y1)} material={{color: '#e8e2d6'}} />
            {h.y0 > y0 + 0.01 && <Block size={sz(w, false)} position={P(c, h.y0)} material={{color: '#e8e2d6'}} />}
          </group>
        );
      })}
    </group>
  );
};

/** Gable roof (ridge along X or Z) with snow, eaves overhang and gable ends. */
const Roof: React.FC<{cx: number; cz: number; w: number; d: number; base: number; rise: number; along: 'x' | 'z'; gable: string; over?: number}> = ({cx, cz, w, d, base, rise, along, gable, over = 0.45}) => {
  const span = along === 'x' ? d : w;
  const len = (along === 'x' ? w : d) + over * 2;
  const half = span / 2 + over;
  const slope = Math.hypot(half, rise * (half / (span / 2)));
  const ang = Math.atan2(rise, span / 2);
  const geoG = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-span / 2, 0, 0, span / 2, 0, 0, 0, rise, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, span / 2, 0, span / 4, rise / 2]), 2));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
    return g;
  }, [span, rise]);
  const gm = usePS1Material({map: ST.siding(gable), side: THREE.DoubleSide}, [gable]);
  const drop = Math.tan(ang) * over;
  const sides = [1, -1].map((s) => {
    // Slope plane centred halfway down from ridge to eave.
    const mid = s * (half / 2);
    const y = base + (rise - drop) / 2;
    const pos: Vec3 = along === 'x' ? [cx, y, cz + mid] : [cx + mid, y, cz];
    return {s, pos};
  });
  return (
    <group>
      {sides.map(({s, pos}) => (
        <group key={s} position={pos} rotation={along === 'x' ? [s * ang, 0, 0] : [0, 0, -s * ang]}>
          {/* top (snow) */}
          <Panel size={along === 'x' ? [len, slope] : [slope, len]} position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: ST.roofSnow(), layer: -1}} />
          {/* underside / thickness */}
          <Block size={along === 'x' ? [len, 0.12, slope] : [slope, 0.12, len]} position={[0, -0.02, 0]} material={{map: ST.shingles(), layer: 3}} />
        </group>
      ))}
      {[1, -1].map((s) => {
        const e = along === 'x' ? cx + (s * w) / 2 : cz + (s * d) / 2;
        return (
          <mesh key={`g${s}`} geometry={geoG} material={gm} position={along === 'x' ? [e, base, cz] : [cx, base, e]} rotation={[0, along === 'x' ? (s * Math.PI) / 2 : s > 0 ? 0 : Math.PI, 0]} />
        );
      })}
    </group>
  );
};

/** Sagging string of Christmas bulbs between points (twinkling). */
const LightString: React.FC<{pts: Vec3[]; sag?: number; palette?: 'multi' | 'warm' | 'blue'; seed?: number; width?: number; lid?: number}> = ({pts, sag = 0.18, palette = 'multi', seed = 0, width = 0.14, lid}) => {
  const {t, frame, p} = useT();
  const on = lid !== undefined && p.lightsOn ? p.lightsOn(frame, lid) : 1;
  const sw = (p.swing?.(frame) ?? 0) * D2R;
  const geo = useMemo(() => {
    const pos: number[] = [], uv: number[] = [];
    let u = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const n = Math.max(2, Math.ceil(L / 0.6));
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n;
        const P = (tt: number): Vec3 => [a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt - Math.sin(tt * Math.PI) * sag * L * 0.25, a[2] + (b[2] - a[2]) * tt];
        const p0 = P(t0), p1 = P(t1);
        const u0 = u + (t0 * L) / 0.6, u1 = u + (t1 * L) / 0.6;
        const hw = width / 2;
        pos.push(p0[0], p0[1] - hw, p0[2], p1[0], p1[1] - hw, p1[2], p1[0], p1[1] + hw, p1[2], p0[0], p0[1] - hw, p0[2], p1[0], p1[1] + hw, p1[2], p0[0], p0[1] + hw, p0[2]);
        uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
      }
      u += L / 0.6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    return g;
  }, [JSON.stringify(pts), sag, width]);
  const m = usePS1Material({map: ST.bulbs(palette), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.3, side: THREE.DoubleSide, depthWrite: false}, [palette]);
  const tw = 0.75 + 0.25 * Math.sin(t * 2.1 + seed * 1.7) * Math.sin(t * 0.7 + seed);
  m.uniforms.uColor.value.setScalar(1.25 * tw * on);
  if (on <= 0.01) return null;
  // Strings swing slightly with the tilt (hung things follow gravity).
  return <mesh geometry={geo} material={m} renderOrder={5} rotation={[0, 0, sw * 0.05]} />;
};

// ---------------------------------------------------------------- small props

const Pine: React.FC<{x: number; z: number; s?: number; snow?: boolean; lights?: boolean; seed?: number; lid?: number}> = ({x, z, s = 1, snow = true, lights, seed = 0, lid}) => {
  const m = usePS1Material({map: ST.pine(), repeat: [2, 1]});
  const sm = usePS1Material({map: ST.snow('#dfe6f0')});
  const tm = usePS1Material({color: '#3a2a1e'});
  const tiers = [
    [0.9, 2.2, 1.7],
    [2.2, 1.7, 1.5],
    [3.3, 1.2, 1.3],
    [4.2, 0.7, 1.0],
  ];
  return (
    <group position={[x, 0, z]} scale={s} rotation={[0, seed, 0]}>
      <mesh position={[0, 0.5, 0]} material={tm}>
        <cylinderGeometry args={[0.18, 0.22, 1, 5]} />
      </mesh>
      {tiers.map(([y, r, h], i) => (
        <group key={i}>
          <mesh position={[0, y + h / 2, 0]} material={m}>
            <coneGeometry args={[r, h, 7]} />
          </mesh>
          {snow && (
            <mesh position={[0, y + h * 0.72, 0]} material={sm}>
              <coneGeometry args={[r * 0.55, h * 0.45, 7]} />
            </mesh>
          )}
        </group>
      ))}
      {lights && <LightString pts={[[-1.6, 1.3, 0.6], [0, 2.4, 1.3], [1.3, 3.2, 0.4], [0.2, 4.0, -0.8], [-0.7, 4.6, 0.3]]} sag={0} palette="multi" seed={seed} width={0.22} lid={lid} />}
    </group>
  );
};

const Mailbox: React.FC<{x: number; z: number; rot?: number; color?: string}> = ({x, z, rot = 0, color = '#2a3a5a'}) => (
  <group position={[x, 0, z]} rotation={[0, rot, 0]}>
    <Block size={[0.1, 1.05, 0.1]} position={[0, 0.52, 0]} material={{color: '#4a3a2a'}} />
    <Block size={[0.24, 0.24, 0.5]} position={[0, 1.15, 0]} material={{color}} />
    <Block size={[0.26, 0.05, 0.52]} position={[0, 1.29, 0]} material={{map: ST.snow()}} />
    <Block size={[0.03, 0.14, 0.05]} position={[0.14, 1.22, -0.12]} material={{color: '#c83a2a'}} />
  </group>
);

const Snowman: React.FC<{x: number; z: number; rot?: number}> = ({x, z, rot = 0}) => {
  const m = usePS1Material({map: ST.snow('#e4eaf2')});
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]}>
      {[
        [0.5, 0.5],
        [1.25, 0.36],
        [1.8, 0.25],
      ].map(([y, r], i) => (
        <mesh key={i} position={[0, y, 0]} material={m}>
          <icosahedronGeometry args={[r, 1]} />
        </mesh>
      ))}
      <Block size={[0.32, 0.04, 0.32]} position={[0, 2.03, 0]} material={{color: '#141414'}} />
      <Block size={[0.22, 0.24, 0.22]} position={[0, 2.16, 0]} material={{color: '#141414'}} />
      <Block size={[0.05, 0.05, 0.2]} position={[0, 1.8, 0.3]} material={{color: '#e8782a'}} />
      <Block size={[0.5, 0.08, 0.1]} position={[0, 1.52, 0.18]} rotation={[0.2, 0, 0.1]} material={{color: '#a8302a'}} />
      <Block size={[0.04, 0.04, 0.02]} position={[-0.08, 1.88, 0.24]} material={{color: '#101010'}} />
      <Block size={[0.04, 0.04, 0.02]} position={[0.08, 1.88, 0.24]} material={{color: '#101010'}} />
      <Block size={[0.04, 0.7, 0.04]} position={[0.5, 1.35, 0]} rotation={[0, 0, -0.9]} material={{color: '#3a2a1a'}} />
      <Block size={[0.04, 0.7, 0.04]} position={[-0.5, 1.35, 0]} rotation={[0, 0, 0.9]} material={{color: '#3a2a1a'}} />
    </group>
  );
};

/** Plastic light-up lawn decoration (1990s blow-mold candle). */
const BlowCandle: React.FC<{x: number; z: number}> = ({x, z}) => {
  const {t} = useT();
  const body = useGlowMat({emissive: 0.85}, '#f0e0c8');
  const flame = useGlowMat({emissive: 1}, '#ffc84a', 0.9 + 0.1 * Math.sin(t * 9 + x));
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.45, 0]} material={body}>
        <cylinderGeometry args={[0.16, 0.2, 0.9, 6]} />
      </mesh>
      <Block size={[0.5, 0.12, 0.5]} position={[0, 0.06, 0]} material={{color: '#2a6a3a', emissive: 0.4}} />
      <mesh position={[0, 1.02, 0]} material={flame}>
        <coneGeometry args={[0.08, 0.26, 5]} />
      </mesh>
      <Glow position={[0, 0.8, 0]} size={1.3} color="#ffb860" level={0.45} />
    </group>
  );
};

const Wreath: React.FC<{position: Vec3; rot?: number; s?: number}> = ({position, rot = 0, s = 1}) => (
  <group position={position} rotation={[0, rot, 0]} scale={s}>
    <mesh>
      <torusGeometry args={[0.24, 0.08, 4, 10]} />
      <Mat o={{color: '#1e4a2a'}} />
    </mesh>
    <Block size={[0.16, 0.12, 0.05]} position={[0, -0.22, 0.06]} material={{color: '#c82a2a', emissive: 0.2}} />
  </group>
);

const StreetLamp: React.FC<{x: number; z: number; side: 1 | -1}> = ({x, z, side}) => {
  const {p, frame} = useT();
  const dim = p.lightsOn ? p.lightsOn(frame, 200) : 1;
  return (
  <group position={[x, 0, z]}>
    <Block size={[0.16, 6, 0.16]} position={[0, 3, 0]} material={{color: '#3a3c40'}} />
    <Block size={[0.1, 0.1, 1.6]} position={[0, 5.9, -side * 0.8]} material={{color: '#3a3c40'}} />
    <Block size={[0.4, 0.18, 0.7]} position={[0, 5.82, -side * 1.5]} material={{color: dim >= 0.999 ? '#ffd89a' : '#' + new THREE.Color('#ffd89a').multiplyScalar(Math.round(dim * 20) / 20).getHexString(), emissive: 1}} />
    <Glow position={[0, 5.5, -side * 1.5]} size={4} color="#ffc070" level={0.5 * dim} />
    <Glow position={[0, 5.6, -side * 1.5]} size={1.4} color="#fff0c0" level={0.8 * dim} />
  </group>
  );
};

const PowerPole: React.FC<{x: number; z: number}> = ({x, z}) => (
  <group position={[x, 0, z]}>
    <mesh position={[0, 4.5, 0]}>
      <cylinderGeometry args={[0.13, 0.17, 9, 5]} />
      <Mat o={{color: '#3a2e24'}} />
    </mesh>
    <Block size={[0.12, 0.12, 2.2]} position={[0, 8.4, 0]} material={{color: '#3a2e24'}} />
    <Block size={[0.14, 0.14, 0.14]} position={[0, 8.55, 0.9]} material={{color: '#6a7a6a'}} />
    <Block size={[0.14, 0.14, 0.14]} position={[0, 8.55, -0.9]} material={{color: '#6a7a6a'}} />
  </group>
);

const Wire: React.FC<{a: Vec3; b: Vec3; sag?: number}> = ({a, b, sag = 0.7}) => {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 12; i++) {
      const tt = i / 12;
      pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt - Math.sin(tt * Math.PI) * sag, a[2] + (b[2] - a[2]) * tt));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.025, 3, false);
  }, [a.join(), b.join(), sag]);
  return (
    <mesh geometry={geo}>
      <Mat o={{color: '#141418'}} />
    </mesh>
  );
};

/** Footprint trail decal on the snow from a to b. */
const Prints: React.FC<{a: [number, number]; b: [number, number]}> = ({a, b}) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const ang = Math.atan2(b[0] - a[0], b[1] - a[1]);
  return <Panel size={[0.5, L]} position={[(a[0] + b[0]) / 2, 0.075, (a[1] + b[1]) / 2]} rotation={[-Math.PI / 2, 0, ang]} tile={[0.5, 1.6]} material={{map: ST.footprints(), transparent: true, depthWrite: false, layer: -2}} />;
};

// ---------------------------------------------------------------- vehicles (1990s)

type CarKind = 'truck' | 'sedan' | 'wagon' | 'van';
export const Car: React.FC<{x: number; z: number; rot: number; kind: CarKind; color: string; slideK?: number; lights?: boolean; cap?: number}> = ({x, z, rot, kind, color, slideK = 1, lights, cap = 1e9}) => {
  const {p, frame} = useT();
  const sl = Math.min((p.slide?.(frame) ?? 0) * slideK, cap);
  const spin = sl * 0.05 * (slideK > 1 ? 1 : -1);
  const L = kind === 'truck' ? 5.2 : kind === 'van' ? 4.9 : kind === 'wagon' ? 4.9 : 4.7;
  const W = kind === 'van' ? 1.9 : 1.8;
  const body = {color};
  const glass = {color: '#1a2230', emissive: 0.15};
  const snow = {map: ST.snow('#dde4ee')};
  const cab = kind === 'truck' ? {l: 1.7, x: 0.55, h: 0.75} : kind === 'van' ? {l: 3.6, x: -0.4, h: 0.95} : kind === 'wagon' ? {l: 3.0, x: -0.5, h: 0.7} : {l: 2.3, x: -0.15, h: 0.68};
  return (
    <group position={[x - sl, 0, z]} rotation={[0, rot + spin, 0]}>
      {/* lower body, length along local +X (front) */}
      <Block size={[L, 0.62, W]} position={[0, 0.62, 0]} material={body} />
      <Block size={[L + 0.04, 0.14, W + 0.04]} position={[0, 0.36, 0]} material={{color: '#2a2a2c'}} />
      <Block size={[cab.l, cab.h, W - 0.12]} position={[cab.x, 0.93 + cab.h / 2, 0]} material={body} />
      <Block size={[cab.l - 0.2, cab.h - 0.16, W - 0.08]} position={[cab.x, 0.95 + cab.h / 2, 0]} material={glass} />
      <Block size={[cab.l - 0.1, 0.12, W - 0.2]} position={[cab.x, 1.0 + cab.h, 0]} material={snow} />
      {kind === 'truck' && (
        <>
          <Block size={[2.2, 0.5, W]} position={[-1.45, 1.18, 0]} material={body} />
          <Block size={[2.0, 0.1, W - 0.2]} position={[-1.45, 1.2, 0]} material={snow} />
          <Block size={[0.06, 0.12, W]} position={[0.32, 1.0, 0]} material={{color: '#d8d8d0'}} />
        </>
      )}
      {kind !== 'truck' && <Block size={[1.1, 0.06, W - 0.2]} position={[L / 2 - 0.65, 0.95, 0]} material={snow} />}
      {/* lights */}
      <Block size={[0.05, 0.16, 0.36]} position={[L / 2, 0.7, W / 2 - 0.3]} material={{color: '#f0ecd8', emissive: lights ? 1 : 0.3}} />
      <Block size={[0.05, 0.16, 0.36]} position={[L / 2, 0.7, -W / 2 + 0.3]} material={{color: '#f0ecd8', emissive: lights ? 1 : 0.3}} />
      <Block size={[0.05, 0.14, 0.3]} position={[-L / 2, 0.75, W / 2 - 0.25]} material={{color: '#a82a22', emissive: 0.5}} />
      <Block size={[0.05, 0.14, 0.3]} position={[-L / 2, 0.75, -W / 2 + 0.25]} material={{color: '#a82a22', emissive: 0.5}} />
      {/* wheels */}
      {[L / 2 - 0.95, -L / 2 + 0.95].flatMap((wx) => [W / 2, -W / 2].map((wz) => (
        <mesh key={`${wx}${wz}`} position={[wx, 0.34, wz]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.34, 0.34, 0.24, 8]} />
          <Mat o={{color: '#121214'}} />
        </mesh>
      )))}
      {lights && <Glow position={[L / 2 + 0.4, 0.7, 0]} size={2.4} color="#fff0c8" level={0.5} />}
    </group>
  );
};

// ---------------------------------------------------------------- houses

interface HouseDef {
  x: number;
  /** Facade line. */
  z: number;
  facing: 1 | -1;
  w: number;
  d: number;
  storeys: 1 | 2;
  siding: string;
  trim?: string;
  shutters?: string;
  door?: string;
  lights?: 'multi' | 'warm' | 'blue';
  lit?: number[];
  diorama?: number;
  brick?: boolean;
  chimney?: boolean;
}

const HOUSES: HouseDef[] = [
  {x: -40, z: -9.5, facing: 1, w: 9, d: 8, storeys: 1, siding: '#7a8a6a', shutters: '#3a2a1e', door: '#7a2a22', lights: 'warm', lit: [0, 1]},
  {x: -27, z: -9.5, facing: 1, w: 11, d: 8, storeys: 1, siding: '#d8d4c4', shutters: '#2a3a5a', door: '#2a3a5a', lights: 'multi', lit: [1, 2], chimney: true},
  {x: -14, z: -9.5, facing: 1, w: 10, d: 9, storeys: 2, siding: '#d8c88a', shutters: '#2a4a3a', door: '#2a4a3a', lights: 'multi', lit: [0, 2, 3], diorama: 0},
  {x: 14, z: -9.5, facing: 1, w: 10, d: 9, storeys: 2, siding: '#8a4a3a', brick: true, shutters: '#1e1e1e', door: '#1e3a2a', lights: 'blue', lit: [1, 3], chimney: true},
  {x: 28, z: -9.5, facing: 1, w: 11, d: 8, storeys: 1, siding: '#b8a07a', shutters: '#5a3a2a', door: '#8a5a2a', lights: 'multi', lit: [0]},
  {x: -24, z: 9.5, facing: -1, w: 10, d: 9, storeys: 2, siding: '#e2e0d8', shutters: '#2a3a6a', door: '#a82a22', lights: 'multi', lit: [0, 1, 3], diorama: 2},
  {x: -10, z: 9.5, facing: -1, w: 10, d: 8, storeys: 1, siding: '#8a5a48', brick: true, shutters: '#e8e4d8', door: '#e8e4d8', lights: 'warm', lit: [0, 2], chimney: true},
  {x: 4, z: 9.5, facing: -1, w: 10, d: 9, storeys: 2, siding: '#e6d6a6', shutters: '#5a2a22', door: '#5a2a22', lights: 'multi', lit: [0, 2, 3], diorama: 1},
  {x: 18, z: 9.5, facing: -1, w: 9, d: 8, storeys: 2, siding: '#6a7e96', shutters: '#e8e4d8', door: '#c8a030', lights: 'multi', lit: [1, 2], diorama: 3},
  {x: 31, z: 9.5, facing: -1, w: 10, d: 8, storeys: 1, siding: '#9a9a96', shutters: '#2a2a2a', door: '#7a1e1e', lights: 'blue', lit: [0, 1]},
  {x: 45, z: 9.5, facing: -1, w: 9, d: 8, storeys: 2, siding: '#c8b8a0', shutters: '#3a4a3a', door: '#3a4a3a', lights: 'warm', lit: [0, 3]},
];

const WindowLit: React.FC<{position: Vec3; rot: number; w: number; h: number; seed: number; lit: boolean; shutters?: string}> = ({position, rot, w, h, seed, lit, shutters}) => {
  const {t} = useT();
  const flick = lit ? 0.9 + 0.1 * noise1(t * 0.8 + seed * 3) : 1;
  return (
    <group position={position} rotation={[0, rot, 0]}>
      <Panel size={[w, h]} position={[0, 0, 0.02]} tile={[w, h]} material={lit ? {map: ST.windowLit(seed), emissive: flick, fog: 0.35, layer: -2} : {map: ST.windowDark(), emissive: 0.15, layer: -2}} />
      <Block size={[w + 0.16, 0.08, 0.16]} position={[0, -h / 2 - 0.04, 0.06]} material={{color: '#e8e4da'}} />
      <Block size={[w + 0.2, 0.05, 0.2]} position={[0, -h / 2 + 0.01, 0.08]} material={{map: ST.snow()}} />
      <Block size={[w + 0.16, 0.08, 0.08]} position={[0, h / 2 + 0.04, 0.04]} material={{color: '#e8e4da'}} />
      {shutters && (
        <>
          <Block size={[0.32, h + 0.1, 0.05]} position={[-w / 2 - 0.22, 0, 0.04]} material={{color: shutters}} />
          <Block size={[0.32, h + 0.1, 0.05]} position={[w / 2 + 0.22, 0, 0.04]} material={{color: shutters}} />
        </>
      )}
    </group>
  );
};

/** A shallow lit room behind a real window opening (so tiny townspeople can be seen inside). */
const DioramaRoom: React.FC<{x: number; z: number; facing: 1 | -1; seed: number; on?: number}> = ({x, z, facing, seed, on = 1}) => {
  const depth = 3.2;
  const e = (v: number) => (on >= 1 ? v : v * 0.08);
  const wallM = {map: ST.wallpaper(['#d8c098', '#c8a888', '#b8c0a0', '#d8b8a0'][seed % 4], '#8a4a3a'), emissive: e(0.55)};
  const fz = z - facing * 0.15;
  const back = z - facing * depth;
  const cz = (fz + back) / 2;
  return (
    <group>
      <Panel size={[3.6, 2.5]} position={[x, 1.25, back]} rotation={[0, facing > 0 ? 0 : Math.PI, 0]} tile={[1.5, 1.5]} material={wallM} />
      <Panel size={[depth, 2.5]} position={[x - 1.8, 1.25, cz]} rotation={[0, Math.PI / 2, 0]} tile={[1.5, 1.5]} material={wallM} />
      <Panel size={[depth, 2.5]} position={[x + 1.8, 1.25, cz]} rotation={[0, -Math.PI / 2, 0]} tile={[1.5, 1.5]} material={wallM} />
      <Panel size={[3.6, depth]} position={[x, 0.01, cz]} rotation={[-Math.PI / 2, 0, 0]} tile={[1, 1]} material={{map: ST.wood('#6a4a30'), emissive: e(0.4)}} />
      <Panel size={[3.6, depth]} position={[x, 2.5, cz]} rotation={[Math.PI / 2, 0, 0]} material={{color: '#e8dcc0', emissive: e(0.6)}} />
      {/* small tree and table */}
      <group position={[x + 1.1, 0, back + facing * 0.7]}>
        <mesh position={[0, 0.95, 0]}>
          <coneGeometry args={[0.55, 1.6, 7]} />
          <Mat o={{map: ST.xmasTree(), emissive: e(0.6)}} />
        </mesh>
      </group>
      <Block size={[1.2, 0.08, 0.8]} position={[x - 0.6, 0.72, cz]} material={{color: '#5a3a24', emissive: e(0.3)}} />
      <Block size={[1.0, 0.03, 0.6]} position={[x - 0.6, 0.77, cz]} material={{color: '#e8e0d0', emissive: e(0.5)}} />
      <Panel size={[0.5, 0.4]} position={[x - 0.6, 1.6, back + facing * 0.02]} rotation={[0, facing > 0 ? 0 : Math.PI, 0]} tile={[0.5, 0.4]} material={{map: ST.photo(seed + 3), emissive: e(0.5)}} />
    </group>
  );
};

const House: React.FC<{h: HouseDef; seed: number}> = ({h, seed}) => {
  const {mini, p, frame} = useT();
  const on = p.lightsOn ? p.lightsOn(frame, seed) : 1;
  const H = h.storeys === 2 ? 5.6 : 3.0;
  const rise = h.storeys === 2 ? 2.8 : 2.4;
  const cz = h.z - (h.facing * h.d) / 2;
  const rot = h.facing > 0 ? 0 : Math.PI;
  const mat = h.brick ? {map: ST.brick(h.siding)} : {map: ST.siding(h.siding)};
  const front = h.z + h.facing * 0.01;
  const winRows = h.storeys === 2 ? [1.5, 4.2] : [1.5];
  const wxs = [-h.w / 2 + 1.8, h.w / 2 - 1.8];
  const dio = h.diorama !== undefined ? SG.dioramas[h.diorama] : null;
  // Door: centred, or to the side when the centre holds the diorama window (local +x, mirrored by facing).
  const doorX = h.x + (dio ? (h.w / 2 - 1.3) * h.facing : 0);
  return (
    <group>
      {/* walls: front wall may have the diorama opening */}
      {dio ? (
        <Wall axis="x" at={h.z} from={h.x - h.w / 2} to={h.x + h.w / 2} y1={H} out={h.facing} holes={[{a: h.x - 1.3, b: h.x + 1.3, y0: 0.8, y1: 2.15}]} outer={mat} inner={{color: '#6a5a48'}} tile={[2, 2]} />
      ) : (
        <Panel size={[h.w, H]} position={[h.x, H / 2, front]} rotation={[0, rot, 0]} tile={[2, 2]} material={mat} />
      )}
      <Panel size={[h.w, H]} position={[h.x, H / 2, h.z - h.facing * h.d]} rotation={[0, rot + Math.PI, 0]} tile={[2, 2]} material={mat} />
      <Panel size={[h.d, H]} position={[h.x - h.w / 2, H / 2, cz]} rotation={[0, -Math.PI / 2, 0]} tile={[2, 2]} material={mat} />
      <Panel size={[h.d, H]} position={[h.x + h.w / 2, H / 2, cz]} rotation={[0, Math.PI / 2, 0]} tile={[2, 2]} material={mat} />
      <Roof cx={h.x} cz={cz} w={h.w} d={h.d} base={H} rise={rise} along="x" gable={h.brick ? '#d8d4c4' : h.siding} />
      {dio && <DioramaRoom key={on >= 1 ? 'on' : 'off'} x={h.x} z={h.z} facing={h.facing} seed={seed} on={on} />}
      {dio && <Panel size={[2.6, 1.35]} position={[h.x, 1.475, h.z + h.facing * 0.02]} rotation={[0, rot, 0]} material={{color: '#a8c0e0', transparent: true, opacity: 0.12, emissive: 0.4, depthWrite: false}} />}
      {/* door */}
      <group position={[doorX, 0, front]} rotation={[0, rot, 0]}>
        <Block size={[1.0, 2.1, 0.08]} position={[0, 1.05, 0.03]} material={{color: h.door ?? '#5a2a22'}} />
        <Block size={[1.2, 0.12, 0.14]} position={[0, 2.16, 0.05]} material={{color: '#e8e4da'}} />
        <Wreath position={[0, 1.55, 0.12]} />
        <Block size={[1.6, 0.25, 1.0]} position={[0, 0.12, 0.55]} material={{map: ST.snow('#d0d8e4')}} />
        <Block size={[0.14, 0.2, 0.14]} position={[0.75, 1.9, 0.1]} material={{color: on > 0.5 ? '#fff0c0' : '#5a5448', emissive: on > 0.5 ? 1 : 0.1}} />
        {!mini && on > 0.01 && <Glow position={[0.75, 1.9, 0.3]} size={1.4} color="#ffd890" level={0.5 * on} />}
      </group>
      {/* windows */}
      {winRows.map((y, r) =>
        wxs.map((wx, k) => {
          const i = r * 2 + k;
          // Ground floor of a diorama house: the right-hand window gives way to the door.
          if (dio && r === 0 && k === 1) return null;
          // Single-storey houses with a centred door keep both windows clear of it.
          return <WindowLit key={`${r}${wx}`} position={[h.x + wx * h.facing, y, front + h.facing * 0.01]} rot={rot} w={1.3} h={1.4} seed={seed * 4 + i} lit={(h.lit?.includes(i) ?? false) && on > 0.5} shutters={h.shutters} />;
        }),
      )}
      {/* eave lights */}
      {h.lights && (
        <LightString
          pts={[
            [h.x - h.w / 2 - 0.4, H - 0.05, h.z + h.facing * 0.5],
            [h.x + h.w / 2 + 0.4, H - 0.05, h.z + h.facing * 0.5],
          ]}
          sag={0.12}
          palette={h.lights}
          seed={seed}
          lid={seed}
        />
      )}
      {h.chimney && <Block size={[0.9, 3, 0.9]} position={[h.x + h.w / 2 - 1.5, H + rise * 0.6, cz - h.facing * 1]} material={{map: ST.brick('#7a3a2c')}} />}
      {/* front walk */}
      <Panel size={[1.2, Math.abs(h.z) - 5.5]} position={[doorX, 0.025, (h.z + Math.sign(h.z) * 5.5) / 2]} rotation={[-Math.PI / 2, 0, 0]} tile={[1, 1]} material={{map: ST.sidewalk()}} />
      <Mailbox x={h.x - h.w / 2 + 0.6} z={Math.sign(h.z) * 5.9} rot={h.facing > 0 ? 0 : Math.PI} color={['#2a3a5a', '#1e1e1e', '#6a2a22', '#3a5a3a'][seed % 4]} />
      <Pine x={h.x - h.w / 2 - 1.6} z={h.z + h.facing * 1.6} s={0.75 + hash(seed) * 0.35} seed={seed} lights={seed % 3 === 0} lid={seed} />
      {seed % 4 === 1 && <Snowman x={h.x + h.w / 2 - 1.5} z={h.z + h.facing * 2.8} rot={h.facing > 0 ? 0.3 : Math.PI + 0.3} />}
      {seed % 4 === 2 && (
        <>
          <BlowCandle x={h.x - 2.2} z={h.z + h.facing * 1.0} />
          <BlowCandle x={h.x + 2.2} z={h.z + h.facing * 1.0} />
        </>
      )}
    </group>
  );
};

// ---------------------------------------------------------------- church and grocery

const Church: React.FC = () => {
  const {p, frame, mini} = useT();
  const {x, z} = SG.church;
  const W = 10, Dd = 18, H = 7;
  const cz = z - Dd / 2;
  const stone = {map: ST.siding('#e0dcd0')};
  const bell = (p.bell?.(frame) ?? 0) * D2R;
  return (
    <group>
      <Panel size={[W, H]} position={[x, H / 2, z + 0.01]} tile={[2, 2]} material={stone} />
      <Panel size={[W, H]} position={[x, H / 2, z - Dd]} rotation={[0, Math.PI, 0]} tile={[2, 2]} material={stone} />
      <Panel size={[Dd, H]} position={[x - W / 2, H / 2, cz]} rotation={[0, -Math.PI / 2, 0]} tile={[2, 2]} material={stone} />
      <Panel size={[Dd, H]} position={[x + W / 2, H / 2, cz]} rotation={[0, Math.PI / 2, 0]} tile={[2, 2]} material={stone} />
      <Roof cx={x} cz={cz} w={W} d={Dd} base={H} rise={5} along="z" gable="#e0dcd0" />
      {/* stained glass along the sides and front */}
      {[-6, -10, -14].map((dz) =>
        [-1, 1].map((s) => (
          <Panel key={`${dz}${s}`} size={[1.0, 2.6]} position={[x + s * (W / 2 + 0.02), 3.6, z + dz]} rotation={[0, s * (Math.PI / 2), 0]} tile={[1, 2.6]} material={{map: ST.stainedGlass(dz * s + 20), emissive: 0.95, fog: 0.3}} />
        )),
      )}
      {/* tower */}
      <group position={[x, 0, z + 1.6]}>
        <Block size={[4, 15, 4]} position={[0, 7.5, 0]} material={stone} />
        <Block size={[4.3, 0.3, 4.3]} position={[0, 15, 0]} material={{color: '#c8c4b8'}} />
        {/* belfry: corner posts with open arches */}
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <Block key={`${sx}${sz}`} size={[0.6, 4.2, 0.6]} position={[sx * 1.75, 17.2, sz * 1.75]} material={stone} />))}
        <Block size={[4.3, 0.5, 4.3]} position={[0, 19.5, 0]} material={{color: '#c8c4b8'}} />
        <mesh position={[0, 24, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[3.0, 8.5, 4]} />
          <Mat o={{map: ST.roofSnow()}} />
        </mesh>
        <Block size={[0.12, 1.6, 0.12]} position={[0, 29, 0]} material={{color: '#d8c070', emissive: 0.4}} />
        <Block size={[0.9, 0.12, 0.12]} position={[0, 29.2, 0]} material={{color: '#d8c070', emissive: 0.4}} />
        {/* the bell, swinging from its yoke */}
        <group position={[0, 18.6, 0]} rotation={[bell, 0, 0]}>
          <Block size={[2.4, 0.2, 0.2]} position={[0, 0.1, 0]} material={{color: '#3a2e24'}} />
          <mesh position={[0, -0.75, 0]}>
            <cylinderGeometry args={[0.45, 0.95, 1.3, 8, 1, true]} />
            <Mat o={{map: ST.brass(), side: THREE.DoubleSide, emissive: 0.25}} />
          </mesh>
        </group>
        <Glow position={[0, 17.2, 2.1]} size={4} color="#ffd890" level={0.25} />
        {/* door with wreath and steps */}
        <Block size={[1.8, 2.8, 0.1]} position={[0, 1.4, 2.04]} material={{color: '#5a2a1a'}} />
        <Wreath position={[0, 3.3, 2.12]} s={1.6} />
        <Block size={[3, 0.3, 1.4]} position={[0, 0.15, 2.7]} material={{map: ST.snow()}} />
        <Panel size={[1.2, 2.0]} position={[0, 9.5, 2.02]} tile={[1.2, 2]} material={{map: ST.stainedGlass(7), emissive: 0.95}} />
      </group>
      {/* church sign */}
      <group position={[x - 4.2, 0, z + 3.2]}>
        <Block size={[2.6, 1.0, 0.16]} position={[0, 1.0, 0]} material={{map: ST.sign('ST. ANSELM', '#2a2a2a', '#e8e4da'), emissive: 0.6}} />
        <Block size={[0.12, 0.6, 0.12]} position={[-1.1, 0.3, 0]} material={{color: '#3a3a3a'}} />
        <Block size={[0.12, 0.6, 0.12]} position={[1.1, 0.3, 0]} material={{color: '#3a3a3a'}} />
        <Block size={[2.7, 0.08, 0.24]} position={[0, 1.54, 0]} material={{map: ST.snow()}} />
      </group>
      {!mini && <Glow position={[x, 2.4, z + 3.8]} size={3} color="#ffcf8a" level={0.3} />}
    </group>
  );
};


const Grocery: React.FC = () => {
  const {x, z} = SG.grocery;
  const W = 22, Dd = 14, H = 5.5;
  const wall = {map: ST.brick('#8a6a4a')};
  return (
    <group>
      <Panel size={[W, H]} position={[x, H / 2, z - 0.01]} rotation={[0, Math.PI, 0]} tile={[2, 2]} material={wall} />
      <Block size={[W, H, Dd]} position={[x, H / 2, z + Dd / 2 + 0.02]} material={wall} />
      <Block size={[W + 0.4, 0.6, Dd + 0.4]} position={[x, H + 0.3, z + Dd / 2]} material={{color: '#d8d4cc'}} />
      <Block size={[W + 0.5, 0.12, Dd + 0.5]} position={[x, H + 0.66, z + Dd / 2]} material={{map: ST.snow()}} />
      {/* storefront glass and awning */}
      <Panel size={[14, 2.6]} position={[x - 2, 1.6, z - 0.03]} rotation={[0, Math.PI, 0]} tile={[7, 2.6]} material={{map: ST.storefront(), emissive: 1, fog: 0.3}} />
      <Block size={[2.0, 2.4, 0.06]} position={[x + 6.5, 1.2, z - 0.04]} material={{color: '#f0f0e0', emissive: 0.9}} />
      <Block size={[16, 0.4, 1.6]} position={[x - 1, 3.25, z - 0.8]} rotation={[-0.25, 0, 0]} material={{color: '#2a5a3a'}} />
      <Block size={[16, 0.08, 1.4]} position={[x - 1, 3.5, z - 0.75]} rotation={[-0.25, 0, 0]} material={{map: ST.snow()}} />
      <Block size={[12, 1.4, 0.2]} position={[x, 4.7, z - 0.15]} material={{map: ST.sign('PINE ST. MARKET', '#ffe08a', '#7a1e1a'), emissive: 1, fog: 0.2}} />
      <LightString pts={[[x - 10.8, 4.0, z - 0.3], [x + 10.8, 4.0, z - 0.3]]} palette="multi" sag={0.1} seed={5} />
      <Glow position={[x - 2, 1.6, z - 1.2]} size={9} color="#fff4d8" level={0.3} />
      {/* parking lot (cleared, wet) and carts */}
      <Panel size={[W, 7.5]} position={[x, 0.02, z - 4.0]} rotation={[-Math.PI / 2, 0, 0]} tile={[4, 4]} material={{map: ST.road()}} />
      {[-6, -3].map((dx) => (
        <group key={dx} position={[x + dx, 0, z - 1.6]}>
          <Block size={[0.6, 0.5, 0.9]} position={[0, 0.75, 0]} material={{color: '#9aa0a8'}} />
          <Block size={[0.04, 0.5, 0.04]} position={[0.25, 0.25, 0.4]} material={{color: '#6a7078'}} />
          <Block size={[0.04, 0.5, 0.04]} position={[-0.25, 0.25, -0.4]} material={{color: '#6a7078'}} />
        </group>
      ))}
    </group>
  );
};

// ---------------------------------------------------------------- the hero house (real interior)

const HeroHouse: React.FC = () => {
  const {p, frame, t, mini} = useT();
  const show = p.show ?? ['town', 'interior', 'sky', 'snow'];
  const ext = show.includes('town') || mini;
  const int = show.includes('interior') || mini;
  const {x0, x1, z0, z1, fl2, top} = SG.hero;
  const siding = {map: ST.siding('#7d8ea3')};
  const wallLR = {map: ST.wallpaper('#cdb48c', '#8a4a3a')};
  const wallUp = {map: ST.wallpaper('#9aaa9a', '#3a4a3a')};
  const wallBed = {map: ST.wallpaper('#8a9ab8', '#2a3a5a')};
  const LW = SG.livingWindow;
  const BW = SG.bedroom;
  const sl = p.slide?.(frame) ?? 0;
  const sw = (p.swing?.(frame) ?? 0) * D2R;
  const tilt = (p.tilt?.(frame) ?? 0) * D2R;
  const facadeHoles = [
    {a: LW.x - LW.w / 2, b: LW.x + LW.w / 2, y0: LW.y0, y1: LW.y1},
    {a: SG.door.x - SG.door.w / 2, b: SG.door.x + SG.door.w / 2, y0: 0, y1: 2.1},
    {a: BW.window - 0.65, b: BW.window + 0.65, y0: BW.sill, y1: BW.top},
    {a: -3.6, b: -2.4, y0: 3.75, y1: 5.0},
  ];
  // Fire flicker frames.
  const fseed = Math.floor(t * 9) % 4;
  const heroOn = p.lightsOn ? p.lightsOn(frame, 100) : 1;
  return (
    <group>
      {/* exterior shell (always: also seen from inside as the outer walls' inner faces) */}
      <Wall axis="x" at={z1} from={x0} to={x1} y1={top} out={1} holes={facadeHoles} outer={siding} inner={wallLR} th={0.2} />
      <Wall axis="x" at={z0} from={x0} to={x1} y1={top} out={-1} holes={[{a: -2.5, b: -1.3, y0: 1.0, y1: 2.0}]} outer={siding} inner={wallLR} th={0.2} />
      <Wall axis="z" at={x0} from={z0} to={z1} y1={top} out={-1} outer={siding} inner={wallLR} th={0.2} />
      <Wall axis="z" at={x1} from={z0} to={z1} y1={top} out={1} outer={siding} inner={wallUp} th={0.2} />
      {ext && (
        <>
          <Roof cx={0} cz={(z0 + z1) / 2} w={x1 - x0} d={z1 - z0} base={top} rise={SG.hero.ridge - top} along="x" gable="#7d8ea3" />
          {/* chimney on the west side (fireplace) */}
          <Block size={[0.9, 9.4, 1.6]} position={[x0 - 0.45, 4.7, -12.0]} material={{map: ST.brick('#7a3a2c')}} />
          {/* shutters, porch, eave lights, wreath */}
          {[[LW.x - LW.w / 2 - 0.3, 1.48, 1.5], [LW.x + LW.w / 2 + 0.3, 1.48, 1.5], [BW.window - 0.95, 4.37, 1.3], [BW.window + 0.95, 4.37, 1.3], [-3.9, 4.37, 1.3], [-2.1, 4.37, 1.3]].map(([sx, sy, sh], i) => (
            <Block key={i} size={[0.34, sh, 0.05]} position={[sx, sy, z1 + 0.13]} material={{color: '#24402e'}} />
          ))}
          {p.frontDoor && p.frontDoor(frame) > 0.001 ? (
            <group position={[SG.door.x - SG.door.w / 2 + 0.03, 0, z1 + 0.06]} rotation={[0, p.frontDoor(frame) * 1.45, 0]}>
              <Block size={[1.0, 2.1, 0.06]} position={[0.5, 1.05, 0]} material={{color: '#8a1e1a'}} />
              <Wreath position={[0.5, 1.55, 0.08]} />
              <Block size={[0.06, 0.06, 0.08]} position={[0.88, 1.0, -0.06]} material={{color: '#b8a060'}} />
            </group>
          ) : (
            <>
              <Block size={[1.0, 2.1, 0.06]} position={[SG.door.x, 1.05, z1 + 0.06]} material={{color: '#8a1e1a'}} />
              <Wreath position={[SG.door.x, 1.55, z1 + 0.14]} />
            </>
          )}
          <Block size={[2.0, 0.3, 1.4]} position={[SG.door.x, 0.15, z1 + 0.8]} material={{map: ST.snow('#d0d8e4')}} />
          <Block size={[2.4, 0.12, 1.6]} position={[SG.door.x, 2.65, z1 + 0.8]} material={{color: '#e8e4da'}} />
          <Block size={[0.14, 0.2, 0.14]} position={[SG.door.x + 0.8, 1.95, z1 + 0.12]} material={{color: heroOn > 0.5 ? '#fff0c0' : '#5a5448', emissive: heroOn > 0.5 ? 1 : 0.1}} />
          {!mini && heroOn > 0.01 && <Glow position={[SG.door.x + 0.8, 1.95, z1 + 0.35]} size={1.6} color="#ffd890" level={0.55 * heroOn} />}
          <LightString pts={[[x0 - 0.45, top - 0.05, z1 + 0.5], [x1 + 0.45, top - 0.05, z1 + 0.5]]} sag={0.1} palette="multi" seed={1} lid={100} />
          <LightString pts={[[x0 - 0.3, 0.4, z1 + 0.6], [-2.8, 0.55, z1 + 0.7], [-0.2, 0.4, z1 + 0.6]]} sag={0.05} palette="multi" seed={2} lid={100} />
          {/* front walk, driveway */}
          <Panel size={[1.2, 3.9]} position={[SG.door.x, 0.025, -7.5]} rotation={[-Math.PI / 2, 0, 0]} tile={[1, 1]} material={{map: ST.sidewalk()}} />
          <Panel size={[3.4, 5.9]} position={[7.6, 0.02, -6.5]} rotation={[-Math.PI / 2, 0, 0]} tile={[3, 3]} material={{map: ST.road()}} />
          <Mailbox x={5.6} z={-5.9} color="#24402e" />
          <Pine x={-6.8} z={-8.2} s={0.95} seed={3} lights lid={100} />
          <Prints a={[SG.door.x, -9.0]} b={[6.6, -7.0]} />
        </>
      )}
      {/* window glass (with frost) */}
      <Panel size={[LW.w, LW.y1 - LW.y0]} position={[LW.x, (LW.y0 + LW.y1) / 2, z1]} material={{color: '#a8c0e0', transparent: true, opacity: 0.1, emissive: 0.5, depthWrite: false}} />
      <Panel size={[LW.w, LW.y1 - LW.y0]} position={[LW.x, (LW.y0 + LW.y1) / 2, z1 - 0.04]} rotation={[0, Math.PI, 0]} tile={[LW.w, LW.y1 - LW.y0]} material={{map: ST.frost(), transparent: true, emissive: 0.35, depthWrite: false}} />
      <Block size={[0.06, LW.y1 - LW.y0, 0.06]} position={[LW.x, (LW.y0 + LW.y1) / 2, z1]} material={{color: '#e8e2d6'}} />
      <Block size={[1.3, 0.05, 0.06]} position={[BW.window, (BW.sill + BW.top) / 2, z1]} material={{color: '#e8e2d6'}} />
      <Panel size={[1.3, BW.top - BW.sill]} position={[BW.window, (BW.sill + BW.top) / 2, z1]} material={{color: '#a8c0e0', transparent: true, opacity: 0.08, emissive: 0.5, depthWrite: false}} />
      <Panel size={[1.3, BW.top - BW.sill]} position={[BW.window, (BW.sill + BW.top) / 2, z1 - 0.04]} rotation={[0, Math.PI, 0]} tile={[1.3, BW.top - BW.sill]} material={{map: ST.frost(), transparent: true, emissive: 0.3, depthWrite: false}} />
      {/* sister's room window: lit warm (no interior) */}
      <Panel size={[1.2, 1.25]} position={[-3, 4.375, z1 - 0.05]} tile={[1.2, 1.25]} material={heroOn > 0.5 ? {map: ST.windowLit(9), emissive: 0.9} : {map: ST.windowDark(), emissive: 0.15}} />
      {/* kitchen window at the back: lit */}
      <Panel size={[1.2, 1.0]} position={[-1.9, 1.5, z0 + 0.05]} rotation={[0, Math.PI, 0]} tile={[1.2, 1]} material={heroOn > 0.5 ? {map: ST.windowLit(6), emissive: 0.8} : {map: ST.windowDark(), emissive: 0.15}} />
      {int && (
        <group>
          {/* ---- ground floor ---- */}
          <Panel size={[7.5, 9]} position={[-1.25, 0.02, -14]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.2, 1.2]} material={{map: ST.wood('#6a4628'), layer: 3}} />
          <Panel size={[2.5, 9]} position={[3.75, 0.02, -14]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.2, 1.2]} material={{map: ST.wood('#5a3a22'), layer: 3}} />
          {/* ceiling of the ground floor = underside of the upper floor, with the stairwell opening */}
          <Panel size={[8.75, 9]} position={[-0.625, SG.hero.h1, -14]} rotation={[Math.PI / 2, 0, 0]} material={{color: '#e2d8c4'}} />
          <Panel size={[0.15, 9]} position={[4.925, SG.hero.h1, -14]} rotation={[Math.PI / 2, 0, 0]} material={{color: '#e2d8c4'}} />
          <Panel size={[1.1, 2.1]} position={[4.3, SG.hero.h1, -17.45]} rotation={[Math.PI / 2, 0, 0]} material={{color: '#e2d8c4'}} />
          {/* partitions: living | hall (wide arch), living | kitchen (opening) */}
          <Wall axis="z" at={2.5} from={z0} to={z1} y1={SG.hero.h1} out={1} holes={[{a: -13.6, b: -10.6, y0: 0, y1: 2.25}]} outer={wallUp} inner={wallLR} th={0.12} />
          <Wall axis="x" at={-14.5} from={x0} to={2.5} y1={SG.hero.h1} out={-1} holes={[{a: -3.3, b: -0.3, y0: 0, y1: 2.2}]} outer={{map: ST.wallpaper('#d8d0b0', '#6a7a4a')}} inner={wallLR} th={0.12} />
          {/* kitchen glimpse */}
          <Block size={[3.4, 0.9, 0.6]} position={[-2.5, 0.45, -18.1]} material={{color: '#c8bca0'}} />
          <Block size={[3.4, 0.05, 0.64]} position={[-2.5, 0.92, -18.1]} material={{color: '#8a7a64'}} />
          <Block size={[0.8, 1.75, 0.7]} position={[0.4, 0.875, -18.05]} material={{color: '#d8d0bc'}} />
          <Block size={[1.3, 0.06, 0.9]} position={[-2.0, 0.76, -16.2]} material={{map: ST.wood('#8a6a44')}} />
          <Panel size={[7.5, 3.9]} position={[-1.25, 0.035, -16.55]} rotation={[-Math.PI / 2, 0, 0]} tile={[0.6, 0.6]} material={{map: textures.linoleum('#c8c0a8', '#a89c84'), layer: 1}} />
          <Baseboards />
          <Fireplace fseed={fseed} sw={sw} />
          <ChristmasTree slide={sl} tilt={tilt} />
          <Presents slide={sl} unwrap={p.unwrap?.(frame) ?? 0} />
          <LivingFurniture slide={sl} sw={sw} t={t} />
          <Curtain x={LW.x - LW.w / 2 - 0.1} y0={LW.y0 - 0.2} y1={LW.y1 + 0.3} z={z1 - 0.15} open={p.livingCurtains?.(frame, -1) ?? 1} side={-1} sw={sw} />
          <Curtain x={LW.x + LW.w / 2 + 0.1} y0={LW.y0 - 0.2} y1={LW.y1 + 0.3} z={z1 - 0.15} open={p.livingCurtains?.(frame, 1) ?? 1} side={1} sw={sw} />
          <Stairs />
          {/* ---- upper floor ---- */}
          <Panel size={[6.25, 9]} position={[-1.875, fl2 + 0.005, -14]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.2, 1.2]} material={{map: ST.carpet('#5a6a7a'), layer: 2}} />
          <Panel size={[1.25, 9]} position={[3.125, fl2 + 0.005, -14]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.2, 1.2]} material={{map: ST.carpet('#6a5a48'), layer: 2}} />
          <Panel size={[0.15, 9]} position={[4.925, fl2 + 0.005, -14]} rotation={[-Math.PI / 2, 0, 0]} material={{map: ST.carpet('#6a5a48'), layer: 2}} />
          <Panel size={[1.1, 2.1]} position={[4.3, fl2 + 0.005, -17.45]} rotation={[-Math.PI / 2, 0, 0]} material={{map: ST.carpet('#6a5a48'), layer: 2}} />
          <Panel size={[10, 9]} position={[0, top - 0.01, -14]} rotation={[Math.PI / 2, 0, 0]} material={{color: '#ddd4c2'}} />
          {/* upstairs hall railing over the stairwell */}
          <Block size={[0.06, 0.06, 5.4]} position={[3.75, fl2 + 0.9, -13.7]} material={{map: ST.wood('#4a2e1a')}} />
          {Array.from({length: 11}, (_, i) => (
            <Block key={i} size={[0.03, 0.9, 0.03]} position={[3.75, fl2 + 0.45, -11.2 - i * 0.5]} material={{color: '#e8e2d6'}} />
          ))}
          {/* bedroom walls */}
          <Wall axis="z" at={2.5} from={BW.z0} to={z1} y0={fl2} y1={top} out={1} holes={[{a: BW.door[0], b: BW.door[1], y0: fl2, y1: fl2 + 2.05}]} outer={wallUp} inner={wallBed} th={0.12} />
          <Wall axis="x" at={BW.z0} from={BW.x0} to={2.5} y0={fl2} y1={top} out={-1} outer={wallUp} inner={wallBed} th={0.12} />
          <Wall axis="z" at={BW.x0} from={BW.z0} to={z1} y0={fl2} y1={top} out={-1} outer={wallUp} inner={wallBed} th={0.12} />
          <Wall axis="z" at={2.5} from={z0} to={BW.z0} y0={fl2} y1={top} out={1} outer={wallUp} inner={wallUp} th={0.12} />
          {/* bedroom door, open */}
          <group position={[2.5, fl2, BW.door[0]]} rotation={[0, -1.2, 0]}>
            <Block size={[0.05, 2.0, 0.88]} position={[0, 1.0, 0.44]} material={{color: '#e8e2d6'}} />
            <Panel size={[0.5, 0.7]} position={[0.03, 1.4, 0.44]} rotation={[0, Math.PI / 2, 0]} tile={[0.5, 0.7]} material={{map: ST.poster(2)}} />
          </group>
          <Bedroom curtains={p.curtains?.(frame) ?? 1} slide={sl} sw={sw} />
        </group>
      )}
    </group>
  );
};

const Baseboards: React.FC = () => (
  <group>
    <Block size={[7.5, 0.12, 0.03]} position={[-1.25, 0.06, -9.62]} material={{color: '#e8e2d6'}} />
    <Block size={[0.03, 0.12, 5]} position={[-4.88, 0.06, -12]} material={{color: '#e8e2d6'}} />
    <Block size={[7.5, 0.12, 0.03]} position={[-1.25, 0.06, -14.42]} material={{color: '#e8e2d6'}} />
  </group>
);

const Fireplace: React.FC<{fseed: number; sw: number}> = ({fseed, sw}) => {
  const [fx, , fz] = SG.fireplace;
  const {t} = useT();
  const {p, frame} = useT();
  const qk = p.quake ? p.quake(frame) : 0;
  const jit = (k: number) => (qk > 0 ? qk * 0.012 * Math.sin(frame * 2.7 + k * 1.9) : 0);
  const fm = usePS1Material({map: ST.fire(fseed), transparent: true, additive: true, emissive: 1, flat: true, side: THREE.DoubleSide, depthWrite: false}, [fseed]);
  const lvl = p.fire ? p.fire(frame) : 1;
  const fl = (0.85 + 0.15 * noise1(t * 7)) * lvl;
  fm.uniforms.uColor.value.setScalar(fl);
  return (
    <group>
      {/* chimney breast */}
      <Block size={[0.5, 2.7, 2.1]} position={[fx + 0.35, 1.35, fz]} material={{map: ST.fireplaceBrick()}} />
      <Block size={[0.3, 0.9, 1.0]} position={[fx + 0.5, 0.45, fz]} material={{color: '#120a06'}} />
      <Block size={[0.7, 0.1, 2.4]} position={[fx + 0.55, 1.3, fz]} material={{map: ST.wood('#4a2a18')}} />
      <Block size={[0.8, 0.06, 2.2]} position={[fx + 0.7, 0.03, fz]} material={{color: '#5a4a44'}} />
      {/* fire */}
      <mesh position={[fx + 0.62, 0.36, fz]} rotation={[0, Math.PI / 2, 0]} material={fm} renderOrder={7}>
        <planeGeometry args={[0.8, 0.55]} />
      </mesh>
      <mesh position={[fx + 0.6, 0.36, fz]} rotation={[0, Math.PI / 2 + 0.6, 0]} material={fm} renderOrder={7}>
        <planeGeometry args={[0.6, 0.5]} />
      </mesh>
      <Block size={[0.5, 0.08, 0.12]} position={[fx + 0.58, 0.12, fz - 0.1]} rotation={[0, 0.3, 0]} material={{color: '#2a1a10'}} />
      <Block size={[0.5, 0.08, 0.12]} position={[fx + 0.58, 0.14, fz + 0.12]} rotation={[0, -0.3, 0]} material={{color: '#2a1a10'}} />
      <Glow position={[fx + 0.9, 0.5, fz]} size={1.8} color="#ff9a40" level={0.45 * fl} />
      {/* garland with bulbs on the mantel */}
      <Block size={[0.14, 0.1, 2.3]} position={[fx + 0.82, 1.38, fz]} material={{map: ST.needles()}} />
      <LightString pts={[[fx + 0.9, 1.36, fz - 1.1], [fx + 0.9, 1.36, fz + 1.1]]} sag={0.25} palette="multi" seed={11} width={0.08} lid={101} />
      {/* stockings (swing with the tilt) */}
      {[-0.75, -0.25, 0.25, 0.75].map((dz, i) => (
        <group key={i} position={[fx + 0.88, 1.3, fz + dz]} rotation={[jit(i + 7) * 6, 0, sw * (1 + i * 0.1) + jit(i) * 4]}>
          <Block size={[0.06, 0.36, 0.17]} position={[0, -0.24, 0]} material={{color: ['#b82a26', '#2a6a3a', '#b82a26', '#2a4a8a'][i]}} />
          <Block size={[0.07, 0.1, 0.19]} position={[0, -0.05, 0]} material={{color: '#f0ece4'}} />
          <Block size={[0.06, 0.12, 0.22]} position={[0, -0.44, 0.06]} material={{color: ['#b82a26', '#2a6a3a', '#b82a26', '#2a4a8a'][i]}} />
        </group>
      ))}
      {/* mantel decor: photos, candles, clock */}
      <Panel size={[0.3, 0.24]} position={[fx + 0.62, 1.48 + Math.abs(jit(3)), fz - 0.7]} rotation={[0, Math.PI / 2, jit(4) * 3]} tile={[0.3, 0.24]} material={{map: ST.photo(1)}} />
      <Panel size={[0.26, 0.2]} position={[fx + 0.62, 1.46 + Math.abs(jit(5)), fz + 0.75]} rotation={[0, Math.PI / 2, jit(6) * 3]} tile={[0.26, 0.2]} material={{map: ST.photo(2)}} />
      <Block size={[0.12, 0.3, 0.2]} position={[fx + 0.62, 1.5, fz]} material={{color: '#5a3a22'}} />
      <Block size={[0.04, 0.16, 0.04]} position={[fx + 0.66, 1.43, fz - 0.4]} material={{color: '#e8e0c8', emissive: 0.6}} />
      <Block size={[0.04, 0.16, 0.04]} position={[fx + 0.66, 1.43, fz + 0.4]} material={{color: '#e8e0c8', emissive: 0.6}} />
      {/* family photos on the wall */}
      {[[-10.35, 1.8, 0], [-10.35, 1.35, 1], [-13.55, 2.1, 3]].map(([z, y, s]) => (
        <Panel key={`${z}${y}`} size={[0.4, 0.3]} position={[fx + 0.11, y + jit(z + y) * 0.5, z]} rotation={[0, Math.PI / 2, jit(z * 3 + y) * 5]} tile={[0.4, 0.3]} material={{map: ST.photo(s + 4)}} />
      ))}
    </group>
  );
};

const ChristmasTree: React.FC<{slide: number; tilt: number}> = ({slide, tilt}) => {
  const {t, p, frame} = useT();
  const on = p.lightsOn ? p.lightsOn(frame, 101) : 1;
  const [tx, , tz] = SG.tree;
  const m = usePS1Material({map: ST.xmasTree(), repeat: [2, 1]});
  const tw = 0.7 + 0.3 * Math.sin(t * 1.7);
  const lean = Math.min(0.35, Math.max(0, slide * 0.06)) + tilt * 0.4;
  const tiers = [
    [0.3, 0.95, 0.85],
    [0.95, 0.8, 0.75],
    [1.55, 0.62, 0.65],
    [2.05, 0.42, 0.5],
  ];
  return (
    <group position={[tx - Math.min(slide * 0.25, 0.6), 0, tz]} rotation={[0, 0, lean]}>
      <Block size={[0.4, 0.3, 0.4]} position={[0, 0.15, 0]} material={{color: '#8a2a22'}} />
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.9, 0.9, 0.04, 10]} />
        <Mat o={{color: '#b82a26'}} />
      </mesh>
      {tiers.map(([y, r, h], i) => (
        <mesh key={i} position={[0, y + h / 2, 0]} material={m}>
          <coneGeometry args={[r, h, 9]} />
        </mesh>
      ))}
      <LightString pts={[[-0.8, 0.5, 0.35], [0.2, 0.75, 0.8], [0.75, 1.0, 0.1], [0.1, 1.25, -0.6], [-0.6, 1.5, 0.2], [0.1, 1.75, 0.55], [0.45, 2.0, -0.1], [-0.1, 2.25, -0.3], [0, 2.45, 0.2]]} sag={0} palette="multi" seed={4} width={0.1} lid={101} />
      <mesh position={[0, 2.62, 0]}>
        <octahedronGeometry args={[0.13, 0]} />
        <Mat o={{color: on > 0.5 ? '#ffe07a' : '#8a7a40', emissive: on > 0.5 ? 1 : 0.15}} />
      </mesh>
      {on > 0.01 && <Glow position={[0, 2.62, 0.1]} size={0.8 * tw + 0.3} color="#ffe08a" level={0.6 * on} />}
      {on > 0.01 && <Glow position={[0, 1.2, 0.4]} size={2.6} color="#ffb070" level={0.22 * tw * on} />}
    </group>
  );
};

const Present: React.FC<{p: Vec3; s: Vec3; k: number; r?: number}> = ({p, s, k, r = 0}) => (
  <group position={p} rotation={[0, r, 0]}>
    <Block size={s} position={[0, s[1] / 2, 0]} material={{map: ST.paper(k)}} />
    <Block size={[0.1, 0.06, 0.1]} position={[0, s[1] + 0.03, 0]} material={{color: k % 3 ? '#e8c84a' : '#f0f0f0'}} />
  </group>
);

const Presents: React.FC<{slide: number; unwrap: number}> = ({slide, unwrap}) => {
  const [tx, , tz] = SG.tree;
  const d = Math.min(slide * 0.55, 1.5);
  return (
    <group>
      <group position={[-d, 0, 0]}>
        <Present p={[tx - 0.6, 0, tz + 0.5]} s={[0.4, 0.3, 0.35]} k={0} r={0.3} />
        <Present p={[tx + 0.5, 0, tz + 0.55]} s={[0.5, 0.22, 0.4]} k={1} r={-0.2} />
        <Present p={[tx - 0.1, 0, tz + 0.75]} s={[0.3, 0.3, 0.3]} k={2} r={0.6} />
        <Present p={[tx + 0.65, 0, tz - 0.3]} s={[0.35, 0.45, 0.35]} k={4} r={0.1} />
        <Present p={[tx - 0.75, 0, tz - 0.2]} s={[0.6, 0.18, 0.4]} k={3} r={-0.4} />
      </group>
      {/* the sister's present, opened on the rug in front of the tree */}
      <group position={[SG.present[0] - Math.min(d * 1.3, 1.6), 0, SG.present[2]]}>
        {unwrap < 1 && <Block size={[0.32, 0.26, 0.32]} position={[0, 0.13, 0]} material={{map: ST.paper(4)}} />}
        {unwrap > 0 && (
          <>
            <Block size={[0.32, 0.22, 0.32]} position={[0, 0.11, 0]} material={{color: '#e8e0d0'}} />
            <Block size={[0.34, 0.05, 0.34]} position={[0.42, 0.03, 0.1]} rotation={[0, 0.5, 0.0]} material={{map: ST.paper(4)}} />
            {[0, 1, 2, 3].map((i) => (
              <Block key={i} size={[0.22, 0.01, 0.16]} position={[-0.3 + hash(i * 3.1) * 0.7, 0.045, -0.2 + hash(i * 1.7) * 0.5]} rotation={[0, hash(i) * 3, 0]} material={{map: ST.paper(4), layer: -2}} />
            ))}
          </>
        )}
      </group>
    </group>
  );
};

const LivingFurniture: React.FC<{slide: number; sw: number; t: number}> = ({slide: sl, sw, t}) => {
  // Each piece slides downhill (-X) by its own amount until it meets a wall.
  const S = (k: number, cap: number) => Math.min(sl * k, cap);
  const [cx, , cz] = SG.couch;
  const [ax, , az] = SG.armchair;
  const [kx, , kz] = SG.coffeeTable;
  const [vx, , vz] = SG.tv;
  const plaid = {map: ST.plaid('#6a4a3a', '#2e3e34')};
  const tvSeed = Math.floor(t * 6) % 3;
  const {p: prm, frame: fr} = useT();
  const qk = prm.quake ? prm.quake(fr) : 0;
  const jq = (k: number) => (qk > 0 ? qk * 0.012 * Math.sin(fr * 2.3 + k * 2.1) : 0);
  return (
    <group>
      {/* rug */}
      <Panel size={[3.4, 2.6]} position={[-1.1 - S(0.15, 0.4), 0.035, -11.9]} rotation={[-Math.PI / 2, 0, S(0.03, 0.08)]} tile={[3.4, 2.6]} material={{map: ST.rug(), layer: -1}} />
      {/* couch against the back partition, facing +Z */}
      <group position={[cx - S(0.5, 2.3), 0, cz]} rotation={[0, S(0.04, 0.12), 0]}>
        <Block size={[2.3, 0.42, 0.85]} position={[0, 0.21, 0]} material={plaid} />
        <Block size={[2.3, 0.5, 0.25]} position={[0, 0.65, -0.33]} material={plaid} />
        <Block size={[0.22, 0.6, 0.85]} position={[-1.15, 0.3, 0]} material={plaid} />
        <Block size={[0.22, 0.6, 0.85]} position={[1.15, 0.3, 0]} material={plaid} />
        <Block size={[0.5, 0.16, 0.36]} position={[-0.7, 0.5, -0.12]} rotation={[0.3, 0.2, 0]} material={{color: '#a83a30'}} />
        <Block size={[0.9, 0.04, 0.6]} position={[0.5, 0.44, 0.05]} rotation={[0, 0.2, 0]} material={{map: ST.plaid('#2a4a2a', '#a83a30')}} />
      </group>
      {/* family photos above the couch */}
      <Panel size={[0.5, 0.38]} position={[-1.9, 1.75 + jq(1) * 0.5, -14.4]} rotation={[0, 0, jq(2) * 5]} tile={[0.5, 0.38]} material={{map: ST.photo(7)}} />
      <Panel size={[0.36, 0.48]} position={[-1.2, 1.8 + jq(3) * 0.5, -14.4]} rotation={[0, 0, jq(4) * 5]} tile={[0.36, 0.48]} material={{map: ST.photo(8)}} />
      <Panel size={[0.5, 0.38]} position={[-0.5, 1.75 + jq(5) * 0.5, -14.4]} rotation={[0, 0, jq(6) * 5]} tile={[0.5, 0.38]} material={{map: ST.photo(9)}} />
      {/* armchair (Dad) by the window, angled toward the room */}
      <group position={[ax - S(0.7, 0.45), 0, az]} rotation={[0, 2.5 + S(0.05, 0.2), 0]}>
        <Block size={[0.9, 0.42, 0.85]} position={[0, 0.21, 0]} material={{color: '#5a4a3a'}} />
        <Block size={[0.9, 0.6, 0.22]} position={[0, 0.72, -0.33]} material={{color: '#5a4a3a'}} />
        <Block size={[0.18, 0.62, 0.85]} position={[-0.45, 0.31, 0]} material={{color: '#4a3a2c'}} />
        <Block size={[0.18, 0.62, 0.85]} position={[0.45, 0.31, 0]} material={{color: '#4a3a2c'}} />
      </group>
      {/* coffee table (the globe sits here) */}
      <group position={[kx - S(0.85, 2.2), 0, kz]} rotation={[0, S(0.08, 0.35), 0]}>
        <Block size={[1.3, 0.06, 0.7]} position={[0, 0.42, 0]} material={{map: ST.wood('#5a3a22')}} />
        {[-0.58, 0.58].flatMap((x) => [-0.29, 0.29].map((z) => <Block key={`${x}${z}`} size={[0.06, 0.4, 0.06]} position={[x, 0.2, z]} material={{color: '#3a2414'}} />))}
        <Block size={[0.3, 0.05, 0.22]} position={[0.42, 0.47, 0.12]} rotation={[0, 0.3, 0]} material={{color: '#c8302a'}} />
        <mesh position={[-0.45, 0.48, -0.1]}>
          <cylinderGeometry args={[0.12, 0.08, 0.07, 8]} />
          <Mat o={{color: '#c8c0b0'}} />
        </mesh>
      </group>
      {/* CRT TV on a stand, with VCR, Yule log on screen */}
      <group position={[vx - S(0.4, 1.0), 0, vz]} rotation={[0, -0.5 + S(0.05, 0.2), 0]}>
        <Block size={[0.9, 0.5, 0.5]} position={[0, 0.25, 0]} material={{map: ST.wood('#3a2a1c')}} />
        <Block size={[0.6, 0.1, 0.36]} position={[0, 0.55, 0]} material={{color: '#1a1a1c'}} />
        <Block size={[0.04, 0.02, 0.01]} position={[0.2, 0.55, 0.181]} material={{color: '#3aff5a', emissive: 1}} />
        <Block size={[0.72, 0.58, 0.55]} position={[0, 0.9, -0.03]} material={{color: '#2a2a2c'}} />
        <Panel size={[0.56, 0.42]} position={[0, 0.92, 0.25]} tile={[0.56, 0.42]} material={{map: ST.yule(tvSeed), emissive: 1}} />
        <Block size={[0.02, 0.24, 0.02]} position={[-0.12, 1.32, -0.1]} rotation={[0, 0, 0.5]} material={{color: '#9a9a9a'}} />
        <Block size={[0.02, 0.24, 0.02]} position={[0.12, 1.32, -0.1]} rotation={[0, 0, -0.5]} material={{color: '#9a9a9a'}} />
      </group>
      {/* side table with lamp, cookies and milk for Santa */}
      <group position={[0.4 - S(0.6, 2.0), 0, -13.9]}>
        <Block size={[0.5, 0.6, 0.5]} position={[0, 0.3, 0]} material={{map: ST.wood('#5a3a22')}} />
        <Block size={[0.12, 0.35, 0.12]} position={[0, 0.78, -0.08]} material={{color: '#c8b088'}} />
        <group rotation={[0, 0, sw * 0.5]} position={[0, 0.95, -0.08]}>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.13, 0.2, 0.24, 8, 1, true]} />
            <Mat o={{color: '#f0d8a0', emissive: 0.95, side: THREE.DoubleSide}} />
          </mesh>
        </group>
        <mesh position={[0.12, 0.61, 0.12]}>
          <cylinderGeometry args={[0.1, 0.1, 0.015, 8]} />
          <Mat o={{color: '#e8e4dc'}} />
        </mesh>
        <Block size={[0.05, 0.12, 0.05]} position={[-0.1, 0.66, 0.15]} material={{color: '#f0f0f0'}} />
      </group>
      {/* bookshelf */}
      <group position={[-4.75, 0, -13.7]}>
        <Block size={[0.32, 1.9, 1.1]} position={[0, 0.95, 0]} material={{map: ST.wood('#4a2e1a')}} />
        {[0.4, 0.85, 1.3, 1.7].map((y, i) => (
          <Block key={i} size={[0.24, 0.3, 0.9]} position={[0.06, y, 0]} material={{map: ST.paper(i + 1)}} />
        ))}
      </group>
    </group>
  );
};

/** Curtain at a window edge `x` (side -1 = left edge, +1 = right edge); `open` 1 = drawn back. */
const Curtain: React.FC<{x: number; y0: number; y1: number; z: number; open: number; side: -1 | 1; sw: number; color?: string}> = ({x, y0, y1, z, open, side, sw, color = '#8a2a26'}) => {
  const inner = x - side * (0.12 + (1 - open) * 0.62);
  const outer = x + side * 0.34;
  const w = Math.abs(outer - inner);
  return (
    <group position={[(inner + outer) / 2, y1, z]} rotation={[0, 0, sw * 0.6]}>
      <Block size={[w, y1 - y0, 0.06]} position={[0, -(y1 - y0) / 2, 0]} material={{map: ST.plaid(color, '#1a1a24')}} />
    </group>
  );
};

const Stairs: React.FC = () => {
  const S = SG.stairs;
  return (
    <group>
      {Array.from({length: S.n}, (_, i) => {
        const y = (i + 1) * S.rise;
        const z = S.z - (i + 0.5) * S.run;
        return (
          <group key={i}>
            <Block size={[S.x1 - S.x0, y, S.run]} position={[(S.x0 + S.x1) / 2, y / 2, z]} material={{map: ST.wood('#5a3a22')}} />
            <Block size={[0.7, 0.012, S.run]} position={[(S.x0 + S.x1) / 2, y + 0.014, z]} material={{map: ST.carpet('#6a2a26'), layer: -1}} />
            <Block size={[0.03, 0.85, 0.03]} position={[S.x0 + 0.03, y + 0.42, z]} material={{color: '#e8e2d6'}} />
          </group>
        );
      })}
      {/* banister with garland, newel post */}
      <group position={[S.x0 + 0.03, 0, S.z]} rotation={[Math.atan2(S.rise, S.run), 0, 0]}>
        <Block size={[0.07, 0.07, S.n * S.run * 1.12]} position={[0, 1.08, -(S.n * S.run * 1.12) / 2]} material={{map: ST.wood('#4a2e1a')}} />
        <Block size={[0.12, 0.1, S.n * S.run * 1.12]} position={[0, 1.15, -(S.n * S.run * 1.12) / 2]} material={{map: ST.needles()}} />
      </group>
      <Block size={[0.14, 1.2, 0.14]} position={[S.x0 + 0.03, 0.6, S.z + 0.05]} material={{map: ST.wood('#4a2e1a')}} />
    </group>
  );
};

const Bedroom: React.FC<{curtains: number; slide: number; sw: number}> = ({curtains, slide, sw}) => {
  const B = SG.bedroom;
  const y = SG.hero.fl2;
  return (
    <group>
      {/* bed against the back wall */}
      <group position={[1.65 - Math.min(slide * 0.4, 1.0), y, -13.0]}>
        <Block size={[1.0, 0.4, 2.0]} position={[0, 0.2, 0]} material={{map: ST.wood('#4a2e1a')}} />
        <Block size={[1.0, 0.2, 1.9]} position={[0, 0.5, 0.0]} material={{map: ST.quilt()}} />
        <Block size={[0.7, 0.12, 0.35]} position={[0, 0.66, -0.75]} material={{color: '#e8e4dc'}} />
        <Block size={[1.0, 0.9, 0.06]} position={[0, 0.45, -1.0]} material={{map: ST.wood('#4a2e1a')}} />
      </group>
      {/* desk with a beige 90s computer and monitor */}
      <group position={[-0.55, y, -12.5]} rotation={[0, Math.PI / 2 + Math.min(slide * 0.02, 0.06), 0]}>
        <Block size={[1.2, 0.05, 0.6]} position={[0, 0.74, 0]} material={{map: ST.wood('#6a4a30')}} />
        <Block size={[0.05, 0.72, 0.55]} position={[-0.55, 0.36, 0]} material={{map: ST.wood('#6a4a30')}} />
        <Block size={[0.05, 0.72, 0.55]} position={[0.55, 0.36, 0]} material={{map: ST.wood('#6a4a30')}} />
        <Block size={[0.42, 0.38, 0.4]} position={[-0.15, 0.96, -0.05]} material={{color: '#d0c8b0'}} />
        <Block size={[0.32, 0.25, 0.01]} position={[-0.15, 0.98, 0.15]} material={{color: '#1a2a3a', emissive: 0.4}} />
        <Block size={[0.4, 0.03, 0.15]} position={[-0.1, 0.78, 0.2]} material={{color: '#d0c8b0'}} />
        <Block size={[0.18, 0.4, 0.4]} position={[0.35, 0.97, -0.05]} material={{color: '#d0c8b0'}} />
      </group>
      {/* posters, shelf */}
      <Panel size={[0.5, 0.75]} position={[-0.93, y + 1.6, -11.2]} rotation={[0, Math.PI / 2, 0]} tile={[0.5, 0.75]} material={{map: ST.poster(0)}} />
      <Panel size={[0.5, 0.75]} position={[0.3, y + 1.55, B.z0 + 0.08]} tile={[0.5, 0.75]} material={{map: ST.poster(1)}} />
      <Block size={[0.8, 0.04, 0.22]} position={[-0.0, y + 1.9, B.z0 + 0.13]} material={{map: ST.wood('#4a2e1a')}} />
      {[-0.25, 0, 0.25].map((x, i) => (
        <Block key={i} size={[0.08, 0.2, 0.08]} position={[x, y + 2.02, B.z0 + 0.13]} material={{color: i === 1 ? '#d8b040' : '#a8a8a8', emissive: 0.1}} />
      ))}
      <Panel size={[1.4, 1.0]} position={[0.75, y + 0.03, -11.4]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.4, 1]} material={{map: ST.rug(), layer: -1}} />
      {/* curtains at the bedroom window */}
      <Curtain x={B.window - 0.75} y0={B.sill - 0.2} y1={B.top + 0.2} z={-9.66} open={curtains} side={-1} sw={sw} color="#3a4a6a" />
      <Curtain x={B.window + 0.75} y0={B.sill - 0.2} y1={B.top + 0.2} z={-9.66} open={curtains} side={1} sw={sw} color="#3a4a6a" />
      <Block size={[1.6, 0.05, 0.22]} position={[B.window, B.sill - 0.02, -9.72]} material={{color: '#e8e2d6'}} />
      {/* bedside lamp */}
      <group position={[0.85, y, -13.75]}>
        <Block size={[0.4, 0.5, 0.35]} position={[0, 0.25, 0]} material={{map: ST.wood('#4a2e1a')}} />
        <Block size={[0.08, 0.25, 0.08]} position={[0, 0.62, 0]} material={{color: '#2a2a2a'}} />
        <Block size={[0.24, 0.18, 0.24]} position={[0, 0.82, 0]} material={{color: '#f0dca0', emissive: 0.9}} />
      </group>
    </group>
  );
};

// ---------------------------------------------------------------- the town

const Ground: React.FC = () => {
  const R = SG.dome;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[R + 0.5, 64, 0, TAU]} />
        <Mat o={{map: ST.snow(), repeat: [40, 40], layer: 8}} />
      </mesh>
      <Panel size={[R * 2, 7]} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} tile={[8, 7]} density={0.5} material={{map: ST.road(), layer: 4}} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Panel size={[R * 1.8, 1.6]} position={[0, 0.06, s * 4.6]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.6, 1.6]} density={0.5} material={{map: ST.sidewalk(), layer: 2}} />
          <Block size={[R * 1.8, 0.14, 0.2]} position={[0, 0.07, s * 3.6]} material={{map: ST.snow('#b8c2d2')}} />
          {/* snowbanks along the kerb */}
          <Block size={[R * 1.8, 0.3, 0.5]} position={[0, 0.12, s * 3.95]} rotation={[0, 0, 0]} material={{map: ST.snow('#d0d8e4')}} />
        </group>
      ))}
      <Prints a={[-20, 4.4]} b={[10, 4.8]} />
      <Prints a={[-30, -4.6]} b={[-6, -4.3]} />
      <Prints a={[12, -4.5]} b={[36, -4.8]} />
    </group>
  );
};


const Forest: React.FC = () => {
  const trees = useMemo(() => {
    const out: {x: number; z: number; s: number; seed: number}[] = [];
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * TAU + hash(i) * 0.08;
      const r = 52 + hash(i * 2.3) * 13;
      out.push({x: Math.cos(a) * r, z: Math.sin(a) * r, s: 1.6 + hash(i * 7.1) * 1.4, seed: i});
    }
    for (let i = 0; i < 26; i++) {
      const x = -56 + hash(i * 3.3) * 112, z = (i % 2 ? 1 : -1) * (20 + hash(i * 5.1) * 12);
      if (Math.abs(x - SG.church.x) < 8 && z < 0) continue;
      out.push({x, z, s: 1.0 + hash(i * 1.9) * 0.9, seed: 100 + i});
    }
    return out;
  }, []);
  return (
    <group>
      {trees.map((t) => (
        <Pine key={t.seed} x={t.x} z={t.z} s={t.s} seed={t.seed} />
      ))}
    </group>
  );
};

const Street: React.FC = () => {
  const lamps: [number, number, 1 | -1][] = [
    [-34, -5.6, -1],
    [-12, 5.6, 1],
    [-4, -5.6, -1],
    [10, 5.6, 1],
    [24, -5.6, -1],
    [36, 5.6, 1],
  ];
  const poles = [-48, -32, -16, 0, 16, 32, 48];
  return (
    <group>
      {lamps.map(([x, z, s], i) => (
        <StreetLamp key={i} x={x} z={z} side={s} />
      ))}
      {poles.map((x) => (
        <PowerPole key={x} x={x + 6} z={6.6} />
      ))}
      {poles.slice(0, -1).map((x, i) => (
        <React.Fragment key={x}>
          <Wire a={[x + 6, 8.55, 7.5]} b={[poles[i + 1] + 6, 8.55, 7.5]} />
          <Wire a={[x + 6, 8.55, 5.7]} b={[poles[i + 1] + 6, 8.55, 5.7]} sag={0.8} />
        </React.Fragment>
      ))}
      {/* string of lights across the street near the church */}
      <LightString pts={[[34, 6.2, -5.5], [34, 6.2, 5.5]]} sag={0.4} palette="warm" seed={8} width={0.2} />
      <Wire a={[34, 6.2, -5.5]} b={[34, 6.2, 5.5]} sag={0.5} />
    </group>
  );
};

/** Everything that exists inside the dome (also rendered as the miniature). */
const Town: React.FC = () => {
  const {p, mini} = useT();
  const show = p.show ?? ['town', 'interior', 'sky', 'snow'];
  const ext = show.includes('town') || mini;
  return (
    <group>
      <HeroHouse />
      {ext && (
        <>
          <Ground />
          <Street />
          {HOUSES.map((h, i) => (
            <House key={i} h={h} seed={i} />
          ))}
          <Church />
          <Grocery />
          <Forest />
          <Car x={SG.truck[0]} z={SG.truck[2]} rot={Math.PI / 2} kind="truck" color="#6a1e1e" slideK={0.9} cap={1.6} />
          <Car x={-18} z={-2.4} rot={0} kind="sedan" color="#2a3a5a" slideK={1.15} />
          <Car x={22} z={2.5} rot={Math.PI} kind="wagon" color="#8a7a5a" slideK={1.05} />
          <Car x={-33} z={2.6} rot={Math.PI} kind="van" color="#5a6a5a" slideK={0.8} />
          <Car x={36} z={-2.4} rot={0} kind="sedan" color="#7a2a3a" slideK={1.25} />
          <Car x={12} z={2.4} rot={Math.PI} kind="sedan" color="#3a5a4a" slideK={1.1} />
          <Car x={-44} z={7.5} rot={Math.PI / 2} kind="sedan" color="#c8c0a8" slideK={0.7} cap={2} />
        </>
      )}
    </group>
  );
};

// ---------------------------------------------------------------- sky, clouds, the outside, fingers

const SkyDome: React.FC = () => {
  const {p, frame} = useT();
  const glass = p.skyGlass?.(frame) ?? 0;
  const m = usePS1Material({map: p.quietSky ? skyTexQuiet() : skyTex(), emissive: 1, fog: 0, side: THREE.BackSide, transparent: true, depthWrite: false}, [p.quietSky]);
  m.uniforms.uOpacity.value = 1 - 0.72 * glass;
  const out = usePS1Material({emissive: 1, fog: 0, side: THREE.BackSide});
  out.uniforms.uColor.value.set('#120c0a');
  const geo = useMemo(() => new THREE.SphereGeometry(SG.dome, 32, 16, 0, TAU, 0, Math.PI / 2), []);
  return (
    <group>
      {glass > 0 && (
        <mesh material={out}>
          <sphereGeometry args={[130, 16, 8]} />
        </mesh>
      )}
      <mesh geometry={geo} material={m} renderOrder={-2} />
    </group>
  );
};

const Clouds: React.FC = () => {
  const {t} = useT();
  const m = usePS1Material({map: textures.fog(), transparent: true, emissive: 1, flat: true, fog: 0, side: THREE.DoubleSide, depthWrite: false});
  m.uniforms.uColor.value.set('#5a6888');
  m.uniforms.uOpacity.value = 0.5;
  const cl = useMemo(
    () =>
      Array.from({length: 14}, (_, i) => ({
        x: -50 + hash(i * 1.3) * 100,
        z: -40 + hash(i * 2.9) * 90,
        y: 36 + hash(i * 4.7) * 12,
        s: 30 + hash(i * 6.1) * 30,
        r: hash(i * 8.3) * TAU,
      })),
    [],
  );
  return (
    <group>
      {cl.map((c, i) => (
        <mesh key={i} position={[c.x + ((t * 0.4) % 20), c.y, c.z]} rotation={[-Math.PI / 2, 0, c.r]} material={m} renderOrder={4}>
          <planeGeometry args={[c.s, c.s * 0.7]} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Five enormous fingers resting on the outside of the dome, as if a hand grips the globe:
 * each finger lies along the glass (pad side down) from its tip up toward the top, in three
 * jointed segments. [azimuth deg from +Z toward +X, tip elevation deg, angular length deg, radius m]
 */
export const FINGERS: [number, number, number, number][] = [
  [-40, 34, 44, 5.0],
  [-15, 37, 48, 5.8],
  [10, 38, 49, 6.0],
  [34, 35, 45, 5.4],
  [74, 20, 40, 6.6],
];

const onDome = (az: number, el: number, r: number): THREE.Vector3 => {
  const a = az * D2R, e = el * D2R;
  return new THREE.Vector3(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r, Math.cos(a) * Math.cos(e) * r);
};

const Fingers: React.FC = () => {
  const {p, frame, t} = useT();
  // Lit (not self-lit) skin, hazed by distance: the hand is far beyond the glass sky.
  const skin = usePS1Material({map: ST.giantSkin(), emissive: 0.42, fog: 0.3, repeat: [2, 5]});
  skin.uniforms.uColor.value.set('#e0ac94');
  const crease = usePS1Material({emissive: 0.3, fog: 0.3});
  crease.uniforms.uColor.value.set('#6e4436');
  const pad = usePS1Material({map: ST.fingerprint(), emissive: 0.3, fog: 0.3, transparent: true, opacity: 0.55, depthWrite: false});
  pad.uniforms.uColor.value.set('#e8b8a4');
  const geos = useMemo(() => {
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14, 4, true);
    const sph = new THREE.SphereGeometry(1, 14, 10);
    const ring = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
    return {cyl, sph, ring};
  }, []);
  if (frame < (p.fingers ?? 1e9)) return null;
  const R = SG.dome;
  return (
    <group>
      {FINGERS.map(([az, el, len, r], i) => {
        // Slow living pressure, different per finger (metres, on a 6 m finger).
        const breathe = 0.12 * Math.sin(t * 0.6 + i * 1.3);
        // The whole finger lies outside the glass; only the pad of the tip touches it.
        const out = R + r * 1.3 + breathe;
        const ks = [0, 0.36, 0.68, 1];
        const pts = ks.map((k) => onDome(az, el + len * k, out + k * r * 0.35));
        const rr = (k: number) => r * (1 - 0.1 * k);
        const segs = [0, 1, 2].map((k) => {
          const a = pts[k], b = pts[k + 1];
          const mid = a.clone().add(b).multiplyScalar(0.5);
          const dir = b.clone().sub(a);
          const L = dir.length();
          const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          return {mid, L, q};
        });
        // The pressed pad: flattened against the inside of the glass under the fingertip.
        const tipIn = onDome(az, el + len * 0.05, R - 0.03);
        const radial = tipIn.clone().normalize();
        const along = pts[1].clone().sub(pts[0]).normalize();
        const side = new THREE.Vector3().crossVectors(radial, along).normalize();
        const fwd = new THREE.Vector3().crossVectors(side, radial).normalize();
        const qPad = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, fwd, radial));
        return (
          <group key={i}>
            {segs.map((sg, k) => (
              <mesh key={k} geometry={geos.cyl} material={skin} position={sg.mid.toArray() as Vec3} quaternion={sg.q} scale={[rr(ks[k] + 0.15), sg.L, rr(ks[k] + 0.15)]} />
            ))}
            {/* knuckles: a slight bulge with deep creases either side */}
            {[1, 2].map((k) => (
              <group key={k}>
                <mesh geometry={geos.sph} material={skin} position={pts[k].toArray() as Vec3} quaternion={segs[k].q} scale={[rr(ks[k]) * 1.06, r * 0.5, rr(ks[k]) * 1.06]} />
                {[-1, 1].map((s) => (
                  <mesh key={s} geometry={geos.ring} material={crease} position={pts[k].clone().addScaledVector(pts[k + (s > 0 ? 1 : -1)].clone().sub(pts[k]).normalize(), r * 0.16).toArray() as Vec3} quaternion={segs[k].q} scale={[rr(ks[k]) * 1.065, r * 0.035, rr(ks[k]) * 1.065]} />
                ))}
              </group>
            ))}
            {/* rounded fingertip and the base disappearing up over the sky */}
            <mesh geometry={geos.sph} material={skin} position={pts[0].toArray() as Vec3} quaternion={segs[0].q} scale={[rr(0) * 0.98, r * 1.0, rr(0) * 0.98]} />
            <mesh geometry={geos.sph} material={skin} position={pts[3].toArray() as Vec3} quaternion={segs[2].q} scale={[rr(1) * 1.04, r * 0.8, rr(1) * 1.04]} />
            <mesh geometry={geos.sph} material={pad} position={tipIn.toArray() as Vec3} quaternion={qPad} scale={[r * 0.78, r * 1.2, 0.02]} renderOrder={5} />
          </group>
        );
      })}
      {/* warm light from the giant's room, far behind the hand */}
      <Glow position={[10, 120, 90]} size={190} color="#ffb070" level={0.06} />
    </group>
  );
};

// ---------------------------------------------------------------- snow

const Snowfall: React.FC = () => {
  const {p, frame} = useT();
  const {camera, fps} = useScene();
  const dens = p.snow?.(frame) ?? 1;
  const st = p.snowTime ? p.snowTime(frame) : frame / fps;
  const tilt = (p.tilt?.(frame) ?? 0) * D2R;
  const MAX = 3600;
  const N = Math.min(MAX, Math.round(1100 * dens));
  const m = usePS1Material({map: ST.flake(), transparent: true, emissive: 1, flat: true, fog: 0.6, depthWrite: false, side: THREE.DoubleSide});
  m.uniforms.uColor.value.set('#e8eef8');
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MAX * 18), 3));
    const uv = new Float32Array(MAX * 12);
    for (let i = 0; i < MAX; i++) uv.set([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], i * 12);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(MAX * 18).fill(0).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    return g;
  }, []);
  const arr = (geo.attributes.position as THREE.BufferAttribute).array as Float32Array;
  const [cx, cy, cz] = camera.position;
  const yaw = Math.atan2(camera.lookAt[0] - cx, camera.lookAt[2] - cz);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const B = 26, BY = 16;
  const heavy = Math.max(0, dens - 1);
  const vy = 1.1 + heavy * 0.8;
  // Gravity in the town's frame tips toward -X when the town tilts.
  const gx = -Math.sin(tilt) * 6;
  const H = SG.hero;
  for (let i = 0; i < MAX; i++) {
    const o = i * 18;
    if (i >= N) {
      arr.fill(0, o, o + 18);
      continue;
    }
    const hx = hash(i * 1.17), hz = hash(i * 2.31), hy = hash(i * 3.73);
    const fall = (st * vy * (0.7 + hz * 0.6) + hy * BY) % BY;
    const wob = Math.sin(st * (0.8 + hx) + i) * 0.4;
    const drift = st * (0.6 + heavy * 2.5) + gx * (fall / vy) * 0.3;
    const x = cx + ((((hx * B + drift + wob - cx) % B) + B) % B) - B / 2;
    const z = cz + ((((hz * B + wob * 0.5 - cz) % B) + B) % B) - B / 2;
    const y = cy + BY / 2 - fall;
    // No snow inside the hero house or under the ground.
    if (y < 0 || (x > H.x0 - 0.1 && x < H.x1 + 0.1 && z > H.z0 - 0.1 && z < H.z1 + 0.1 && y < H.ridge)) {
      arr.fill(0, o, o + 18);
      continue;
    }
    if (p.snowNear !== undefined && Math.hypot(x - cx, y - cy, z - cz) < p.snowNear) {
      arr.fill(0, o, o + 18);
      continue;
    }
    let s = 0.035 + hash(i * 5.9) * 0.04 + heavy * 0.02;
    if (p.snowSize !== undefined) s *= p.snowSize;
    const ax = rx * s, az = rz * s;
    const q = [
      [x - ax, y - s, z - az],
      [x + ax, y - s, z + az],
      [x + ax, y + s, z + az],
      [x - ax, y + s, z - az],
    ];
    const ord = [0, 1, 2, 0, 2, 3];
    for (let k = 0; k < 6; k++) {
      arr[o + k * 3] = q[ord[k]][0];
      arr[o + k * 3 + 1] = q[ord[k]][1];
      arr[o + k * 3 + 2] = q[ord[k]][2];
    }
  }
  (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  geo.computeBoundingSphere();
  return <mesh geometry={geo} material={m} frustumCulled={false} renderOrder={8} />;
};

/** Camera-facing white veils for the whiteout (can't see across the street). */
const Whiteout: React.FC = () => {
  const {p, frame} = useT();
  const {camera} = useScene();
  const w = p.whiteout?.(frame) ?? 0;
  const m = usePS1Material({map: textures.fog(), transparent: true, emissive: 1, flat: true, fog: 0, depthWrite: false, side: THREE.DoubleSide});
  m.uniforms.uColor.value.set('#c8d2e2');
  m.uniforms.uOpacity.value = Math.min(0.9, w * 0.55);
  if (w <= 0.01) return null;
  const [cx, cy, cz] = camera.position;
  const d = new THREE.Vector3(camera.lookAt[0] - cx, camera.lookAt[1] - cy, camera.lookAt[2] - cz).normalize();
  const yaw = Math.atan2(d.x, d.z);
  return (
    <group>
      {[5, 8, 12, 17].map((r, i) => {
        // Veils only outside: inside the house they sit beyond the window.
        const P: Vec3 = [cx + d.x * r, cy + d.y * r, cz + d.z * r];
        return (
          <mesh key={i} position={P} rotation={[0, yaw + Math.PI, 0]} material={m} renderOrder={9}>
            <planeGeometry args={[r * 2.4, r * 2]} />
          </mesh>
        );
      })}
    </group>
  );
};

// ---------------------------------------------------------------- the snow globe prop

const GlobeSnow: React.FC<{ag: number; pose: GlobePose}> = ({ag, pose}) => {
  const {t} = useT();
  const {camera} = useScene();
  // The camera in the globe's own frame: flakes near a macro lens shrink away instead of filling the frame.
  const lc = new THREE.Vector3(camera.position[0] - pose.position[0], camera.position[1] - pose.position[1], camera.position[2] - pose.position[2]).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(...pose.rotation)).invert());
  const N = 260;
  const m = usePS1Material({map: ST.flake(), transparent: true, emissive: 1, flat: true, fog: 0, depthWrite: false, side: THREE.DoubleSide});
  m.uniforms.uColor.value.set('#f4f8ff');
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 18), 3));
    const uv = new Float32Array(N * 12);
    for (let i = 0; i < N; i++) uv.set([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], i * 12);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(N * 18).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    return g;
  }, []);
  const arr = (geo.attributes.position as THREE.BufferAttribute).array as Float32Array;
  const R = SG.globe.r * 0.92;
  const gy = -SG.globe.ground;
  for (let i = 0; i < N; i++) {
    const a0 = hash(i * 1.3) * TAU, r0 = Math.sqrt(hash(i * 2.7)) * 0.085;
    const h = hash(i * 4.1);
    const swirl = a0 + t * (0.2 + ag * 1.4) * (0.6 + hash(i * 6.1));
    // Suspended height: agitation lifts flakes up through the dome; calm lets them settle near the ground.
    const y = gy + 0.003 + (R + SG.globe.ground - 0.01) * h * (0.08 + 0.92 * ag) + Math.sin(t * 1.3 + i) * 0.004 * ag;
    const rr = Math.min(r0, Math.sqrt(Math.max(0, R * R - y * y)) - 0.004);
    const x = Math.cos(swirl) * rr, z = Math.sin(swirl) * rr;
    const dc = Math.hypot(x - lc.x, y - lc.y, z - lc.z);
    const s = (0.0016 + hash(i * 9.3) * 0.0012) * Math.min(1, Math.max(0, (dc - 0.006) / 0.05));
    const q = [
      [x - s, y - s, z],
      [x + s, y - s, z],
      [x + s, y + s, z],
      [x - s, y + s, z],
      [x, y - s, z - s],
      [x, y + s, z + s],
    ];
    const ord = [0, 1, 2, 0, 2, 3];
    for (let k = 0; k < 6; k++) {
      arr[i * 18 + k * 3] = q[ord[k]][0];
      arr[i * 18 + k * 3 + 1] = q[ord[k]][1];
      arr[i * 18 + k * 3 + 2] = q[ord[k]][2];
    }
  }
  (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  geo.computeBoundingSphere();
  return <mesh geometry={geo} material={m} frustumCulled={false} renderOrder={11} />;
};

const SnowGlobe: React.FC<{pose: GlobePose; ag: number}> = ({pose, ag}) => {
  const {p, frame, t} = useT();
  const G = SG.globe;
  const glass = usePS1Material({color: '#cfe0f4', transparent: true, opacity: 0.12, emissive: 0.6, depthWrite: false, flat: true});
  const hi = usePS1Material({map: ST.glassHi(), transparent: true, emissive: 1, flat: true, depthWrite: false, fog: 0});
  const brass = usePS1Material({map: ST.brass()});
  const base = usePS1Material({map: ST.wood('#4a2a18')});
  const baseGeo = useMemo(() => new THREE.CylinderGeometry(0.094, 0.122, 0.07, 18), []);
  const ctx = useMemo(() => ({p, frame, t, mini: true}), [p, frame, t]);
  return (
    <group position={pose.position} rotation={pose.rotation}>
      {/* the miniature town */}
      <group position={[0, -G.ground, 0]} scale={G.scale}>
        <Ctx.Provider value={ctx}>
          <Town />
        </Ctx.Provider>
      </group>
      <GlobeSnow ag={ag} pose={pose} />
      {/* base: turned wood with a brass ring */}
      <mesh geometry={baseGeo} material={base} position={[0, -G.ground - 0.035, 0]} />
      <mesh position={[0, -G.ground - 0.002, 0]} material={brass}>
        <cylinderGeometry args={[0.096, 0.096, 0.008, 18, 1, true]} />
      </mesh>
      <mesh position={[0, -G.ground - 0.073, 0]} material={brass}>
        <cylinderGeometry args={[0.124, 0.124, 0.006, 18, 1, true]} />
      </mesh>
      {/* glass: thin shell + specular window reflection + rim */}
      <mesh material={glass} renderOrder={12}>
        <sphereGeometry args={[G.r, 24, 16]} />
      </mesh>
      <GlassHighlight hi={hi} pose={pose} />
    </group>
  );
};

const GlassHighlight: React.FC<{hi: THREE.Material; pose: GlobePose}> = ({hi, pose}) => {
  const {camera} = useScene();
  const dc = Math.hypot(camera.position[0] - pose.position[0], camera.position[1] - pose.position[1], camera.position[2] - pose.position[2]);
  if (dc < SG.globe.r * 1.3) return null;
  // Billboard toward the camera (world), expressed in the globe's rotated frame.
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(...camera.position), new THREE.Vector3(...pose.position), new THREE.Vector3(0, 1, 0));
  const qWorld = new THREE.Quaternion().setFromRotationMatrix(m);
  const qPose = new THREE.Quaternion().setFromEuler(new THREE.Euler(...pose.rotation));
  const q = qPose.invert().multiply(qWorld);
  return (
    <mesh material={hi} quaternion={q} renderOrder={13}>
      <circleGeometry args={[SG.globe.r * 1.002, 24]} />
    </mesh>
  );
};

// ---------------------------------------------------------------- root

export const SnowTown: React.FC<{params?: SnowTownParams}> = ({params = {}}) => {
  const {frame, t} = useScene();
  const show = params.show ?? ['town', 'interior', 'sky', 'snow'];
  const ctx = useMemo(() => ({p: params, frame, t, mini: false}), [params, frame, t]);
  const pose = params.globe?.pose(frame) ?? null;
  return (
    <Ctx.Provider value={ctx}>
      <Town />
      {show.includes('sky') && (
        <>
          <SkyDome />
          <Clouds />
          <Fingers />
        </>
      )}
      {show.includes('snow') && <Snowfall />}
      <Whiteout />
      {pose && <SnowGlobe pose={pose} ag={params.globe!.agitation(frame)} />}
      {params.extra && <params.extra />}
    </Ctx.Provider>
  );
};

