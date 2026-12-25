import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import type {PS1MaterialOptions} from '../ps1/material';
import {textures} from '../ps1/textures';
import * as TT from '../ps1/trainTextures';
import type {Vec3} from '../types';
import {Block, Panel} from './blocks';

/**
 * 008 The Last Train: a subway carriage that never ends.
 *
 * Layout (metres): the carriage runs along Z from z = -9 (front, toward the driver's cab) to
 * z = +9 (rear); the aisle is x = 0, side walls at x = ±1.4, floor y = 0, ceiling 2.3 in the
 * middle. Three double doors per side (z = -5.6, 0, 5.6), longitudinal benches between them,
 * poles, grab rails, swaying straps, fluorescent strips, advertising frames, an LED clock over
 * each end door. Beyond the front door: either the next (identical) carriage or the driver's
 * cab. Outside: a tunnel that scrolls past (walls at x = ±5.6, lamps every 14 m), or, when
 * `station` is set, a deserted tiled platform on the +x side.
 *
 * Reflections: the windows are dark tinted glass with a mirrored copy of the interior behind
 * them (the PS1-era trick: geometry mirrored across the window plane). Characters are mirrored
 * by the scene, which lets a reflection disagree with the person it belongs to.
 */
export interface SubwayParams {
  /** Metres travelled at frame f (the tunnel scrolls by this). */
  dist?: (f: number) => number;
  /** Platform-side (+x) doors opening 0..1. */
  doors?: (f: number) => number;
  /** Front / rear connecting doors swing 0..1. */
  front?: (f: number) => number;
  rear?: (f: number) => number;
  /** The driver's cab is beyond the front door (otherwise the next carriage). */
  cab?: boolean;
  /** Deserted platform on the +x side (the train has stopped). */
  station?: boolean;
  /** Fraction of advertisements replaced by funeral notices 0..1. */
  ads?: (f: number) => number;
  /** Window reflections (default true). */
  mirror?: boolean;
  /** A motionless figure standing in the tunnel: z in tunnel space (scrolls with dist), side. */
  figure?: {z: number; side: -1 | 1} | null;
  /** Cab master controller 0 (coast) .. 1 (full power), moving by itself. */
  lever?: (f: number) => number;
  /** Scene light ids that drive the ceiling strips, front to back (4). */
  strips?: string[];
  /** Scene light id for the cab desk glow. */
  cabLight?: string;
  /** Draw the neighbouring carriages through the end doors (default true). */
  neighbours?: boolean;
  /** Newspaper on the cab desk. */
  paper?: boolean;
  /** Platform z offset at frame f (slides it past while the train comes to a stop). */
  platformZ?: (f: number) => number;
  /** Strap sway amplitude (radians). */
  sway?: number;
}

export const SUB = {L: 18, HW: 1.4, H: 2.3, DOORS: [-5.6, 0, 5.6], DOOR_W: 1.3, DOOR_H: 1.95, WIN0: 0.92, WIN1: 1.72, WALL_TOP: 2.05, GAP: 0.8, TUNNEL: 5.6, CAB0: -9, CAB1: -11.8};

const M = (o: PS1MaterialOptions) => o;
const sideRot = (s: number): Vec3 => [0, s < 0 ? Math.PI / 2 : -Math.PI / 2, 0];

/** Bench sections between doors: [z0, z1]. */
const benches = (): [number, number][] => {
  const {L, DOORS, DOOR_W} = SUB;
  const edges = [-L / 2 + 0.15, ...DOORS.flatMap((d) => [d - DOOR_W / 2 - 0.25, d + DOOR_W / 2 + 0.25]), L / 2 - 0.15];
  const out: [number, number][] = [];
  for (let i = 0; i < edges.length; i += 2) out.push([edges[i], edges[i + 1]]);
  return out;
};
/** Wall stretches between door openings (for the window band). */
const wallRuns = (): [number, number][] => {
  const {L, DOORS, DOOR_W} = SUB;
  const edges = [-L / 2, ...DOORS.flatMap((d) => [d - DOOR_W / 2, d + DOOR_W / 2]), L / 2];
  const out: [number, number][] = [];
  for (let i = 0; i < edges.length; i += 2) out.push([edges[i], edges[i + 1]]);
  return out;
};

// ---------------------------------------------------------------- static carriage (memoised; drawn up to 5x)

const Shell: React.FC = React.memo(() => {
  const {L, HW, H, WIN0, WIN1, WALL_TOP, DOOR_H} = SUB;
  const lam = TT.laminate();
  const out: React.ReactNode[] = [];
  // Floor and the yellow strips at the doors.
  out.push(<Panel key="floor" size={[HW * 2, L]} position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} tile={[1, 1]} material={M({map: TT.rubberFloor()})} density={2} />);
  for (const d of SUB.DOORS)
    for (const s of [-1, 1])
      out.push(<Block key={`ys${d}${s}`} size={[0.12, 0.006, SUB.DOOR_W]} position={[s * (HW - 0.08), 0.004, d]} material={M({color: '#8a7a30'})} />);
  // Ceiling: flat middle, sloped sides.
  out.push(<Panel key="ceil" size={[1.5, L]} position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]} tile={[1.5, 1]} material={M({map: TT.ceiling()})} density={2} />);
  const slope = Math.atan2(H - WALL_TOP, HW - 0.75);
  const sl = Math.hypot(H - WALL_TOP, HW - 0.75);
  for (const s of [-1, 1])
    out.push(
      <Panel key={`cs${s}`} size={[sl, L]} position={[s * (0.75 + (HW - 0.75) / 2), (H + WALL_TOP) / 2, 0]} rotation={[Math.PI / 2, s * slope, 0]} tile={[sl, 1]} material={M({map: lam})} density={2} />,
    );
  // Side walls: below windows, above windows, pillars between windows, door headers.
  for (const s of [-1, 1]) {
    const x = s * HW;
    for (const [z0, z1] of wallRuns()) {
      const len = z1 - z0, zc = (z0 + z1) / 2;
      out.push(<Panel key={`wl${s}${z0}`} size={[len, WIN0]} position={[x, WIN0 / 2, zc]} rotation={sideRot(s)} tile={[1, WIN0]} material={M({map: lam})} density={2} />);
      out.push(<Panel key={`wu${s}${z0}`} size={[len, WALL_TOP - WIN1]} position={[x, (WIN1 + WALL_TOP) / 2, zc]} rotation={sideRot(s)} tile={[1, WALL_TOP - WIN1]} material={M({map: lam})} />);
      // Window pillars: at the run ends and every ~1.3 m.
      const n = Math.max(1, Math.round(len / 1.35));
      for (let k = 0; k <= n; k++) {
        const z = z0 + (k * len) / n;
        out.push(<Block key={`wp${s}${z0}${k}`} size={[0.05, WIN1 - WIN0 + 0.02, 0.12]} position={[x - s * 0.025, (WIN0 + WIN1) / 2, z]} material={M({map: TT.steel('#6e7472')})} />);
      }
      // Window frame rails.
      out.push(<Block key={`wr0${s}${z0}`} size={[0.06, 0.04, len]} position={[x - s * 0.03, WIN0, zc]} material={M({map: TT.steel('#6e7472')})} />);
      out.push(<Block key={`wr1${s}${z0}`} size={[0.06, 0.04, len]} position={[x - s * 0.03, WIN1, zc]} material={M({map: TT.steel('#6e7472')})} />);
    }
    for (const d of SUB.DOORS) {
      out.push(<Panel key={`dh${s}${d}`} size={[SUB.DOOR_W, WALL_TOP - DOOR_H]} position={[x, (DOOR_H + WALL_TOP) / 2, d]} rotation={sideRot(s)} material={M({map: lam})} />);
      // Door frame posts.
      for (const e of [-1, 1])
        out.push(<Block key={`df${s}${d}${e}`} size={[0.08, DOOR_H, 0.07]} position={[x - s * 0.04, DOOR_H / 2, d + e * (SUB.DOOR_W / 2 + 0.035)]} material={M({map: TT.steel('#5a605e')})} />);
    }
  }
  return <>{out}</>;
});

const Seats: React.FC = React.memo(() => {
  const {HW} = SUB;
  const out: React.ReactNode[] = [];
  benches().forEach(([z0, z1], bi) => {
    const len = z1 - z0, zc = (z0 + z1) / 2;
    for (const s of [-1, 1]) {
      const moq = TT.moquette(bi % 2 ? '#2c3846' : '#2e3644');
      out.push(<Block key={`sc${s}${bi}`} size={[0.5, 0.1, len]} position={[s * (HW - 0.27), 0.42, zc]} material={M({map: moq})} />);
      out.push(<Block key={`sk${s}${bi}`} size={[0.03, 0.37, len]} position={[s * (HW - 0.52), 0.185, zc]} material={M({map: TT.steel('#5e6462')})} />);
      out.push(<Block key={`sb${s}${bi}`} size={[0.1, 0.46, len]} position={[s * (HW - 0.09), 0.72, zc]} rotation={[0, 0, s * 0.1]} material={M({map: moq})} />);
      // Seat seams every ~0.5 m so the bench reads as individual places.
      const n = Math.round(len / 0.5);
      for (let k = 1; k < n; k++) {
        const z = z0 + (k * len) / n;
        out.push(<Block key={`ss${s}${bi}${k}`} size={[0.48, 0.012, 0.014]} position={[s * (HW - 0.27), 0.472, z]} material={M({color: '#141a20'})} />);
      }
      // Draft screens at the door ends (tinted perspex in a steel frame) + stanchion.
      for (const [e, ze] of [
        [-1, z0],
        [1, z1],
      ] as const) {
        const isDoorEnd = !(ze < -SUB.L / 2 + 0.3 || ze > SUB.L / 2 - 0.3);
        if (!isDoorEnd) continue;
        out.push(<Block key={`dsf${s}${bi}${e}`} size={[0.5, 0.03, 0.03]} position={[s * (HW - 0.27), 1.32, ze + e * 0.02]} material={M({map: TT.steel()})} />);
        out.push(<Block key={`dsp${s}${bi}${e}`} size={[0.48, 0.8, 0.01]} position={[s * (HW - 0.27), 0.92, ze + e * 0.02]} material={M({color: '#3a4a44', transparent: true, opacity: 0.35})} />);
        out.push(<Block key={`dst${s}${bi}${e}`} size={[0.035, 1.9 - 0.5, 0.035]} position={[s * (HW - 0.52), 0.5 + 0.7, ze + e * 0.02]} material={M({map: TT.steel()})} />);
      }
    }
  });
  return <>{out}</>;
});

const Rails: React.FC = React.memo(() => {
  const {L, HW} = SUB;
  const out: React.ReactNode[] = [];
  for (const s of [-1, 1]) {
    out.push(<Block key={`gr${s}`} size={[0.035, 0.035, L - 0.4]} position={[s * (HW - 0.55), 1.9, 0]} material={M({map: TT.steel()})} />);
    // Brackets up to the ceiling.
    for (let z = -8; z <= 8; z += 2.6)
      out.push(<Block key={`gb${s}${z}`} size={[0.02, 0.32, 0.02]} position={[s * (HW - 0.55), 2.06, z]} material={M({map: TT.steel()})} />);
  }
  // Vertical poles in each door vestibule, offset so the aisle stays clear for symmetric shots.
  for (const d of SUB.DOORS)
    for (const s of [-1, 1])
      out.push(<Block key={`vp${d}${s}`} size={[0.04, SUB.H, 0.04]} position={[s * 0.42, SUB.H / 2, d]} material={M({map: TT.steel()})} />);
  return <>{out}</>;
});

/** Ceiling fittings: CCTV domes, speaker grilles, vents, the line map strip, ad frames (frame only). */
const Fittings: React.FC = React.memo(() => {
  const {L, HW, H, WALL_TOP} = SUB;
  const out: React.ReactNode[] = [];
  const slope = Math.atan2(H - WALL_TOP, HW - 0.75);
  for (const s of [-1, 1]) {
    // Line map strips over the windows.
    for (const z of [-7.3, 2.8])
      out.push(
        <Panel key={`rm${s}${z}`} size={[1.6, 0.25]} position={[s * (HW - 0.012), 1.88, z]} rotation={sideRot(s)} tile={[1.6, 0.25]} material={M({map: TT.routeMap()})} density={1} />,
      );
  }
  for (const z of [-6.8, 2.8]) {
    out.push(
      <mesh key={`cctv${z}`} position={[0, H - 0.01, z]}>
        <sphereGeometry args={[0.07, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshBasicMaterial color="#0a0a0a" />
      </mesh>,
    );
  }
  for (const z of [-3, 3, -8.2, 8.2])
    out.push(<Block key={`spk${z}`} size={[0.3, 0.01, 0.12]} position={[0, H - 0.004, z]} material={M({map: textures.metal('#3a3c3a')})} />);
  return <>{out}</>;
});

/** End wall with the connecting door opening (the door leaf is dynamic). end = -1 front, +1 rear. */
const EndWall: React.FC<{end: -1 | 1}> = React.memo(({end}) => {
  const {L, HW, H} = SUB;
  const z = (end * L) / 2;
  const rot: Vec3 = [0, end < 0 ? 0 : Math.PI, 0];
  const lam = TT.laminate('#949888');
  const dw = 0.84, dh = 1.95;
  const side = (HW * 2 - dw) / 2;
  return (
    <group position={[0, 0, z]} rotation={rot}>
      <Panel size={[side, H]} position={[-(dw / 2 + side / 2), H / 2, 0]} tile={[1, 1.2]} material={M({map: lam})} />
      <Panel size={[side, H]} position={[dw / 2 + side / 2, H / 2, 0]} tile={[1, 1.2]} material={M({map: lam})} />
      <Panel size={[dw, H - dh]} position={[0, (dh + H) / 2, 0]} material={M({map: lam})} />
      <Block size={[0.06, dh, 0.08]} position={[-dw / 2 - 0.03, dh / 2, 0.02]} material={M({map: TT.steel('#5a605e')})} />
      <Block size={[0.06, dh, 0.08]} position={[dw / 2 + 0.03, dh / 2, 0.02]} material={M({map: TT.steel('#5a605e')})} />
      <Block size={[dw + 0.12, 0.06, 0.08]} position={[0, dh + 0.03, 0.02]} material={M({map: TT.steel('#5a605e')})} />
      {/* LED clock (stuck at 03:17), notice, emergency intercom. */}
      <Block size={[0.4, 0.13, 0.05]} position={[0, 2.13, 0.03]} material={M({color: '#141414'})} />
      <Panel size={[0.34, 0.1]} position={[0, 2.13, 0.056]} tile={[0.34, 0.1]} material={M({map: TT.ledClock(), emissive: 1, fog: 0.2})} density={1} />
      <Panel size={[0.32, 0.24]} position={[0.85, 1.45, 0.01]} tile={[0.32, 0.24]} material={M({map: TT.doorNotice()})} density={1} />
      <Block size={[0.12, 0.2, 0.04]} position={[-0.72, 1.35, 0.02]} material={M({map: textures.metal('#5a5c58')})} />
      <Block size={[0.05, 0.05, 0.02]} position={[-0.72, 1.4, 0.05]} material={M({color: '#c02818', emissive: 0.7})} />
      <Block size={[0.14, 0.4, 0.14]} position={[-1.15, 0.2, 0.08]} material={M({color: '#8a1e18'})} />
    </group>
  );
});

const StaticCarriage: React.FC = React.memo(() => (
  <>
    <Shell />
    <Seats />
    <Rails />
    <Fittings />
    <EndWall end={-1} />
    <EndWall end={1} />
  </>
));

// ---------------------------------------------------------------- dynamic parts

/** Fluorescent tube strips; each quarter of the carriage follows one scene light. */
const Strips: React.FC<{ids?: string[]}> = ({ids}) => {
  const {lightLevel} = useScene();
  const {L, H} = SUB;
  const mats = [0, 1, 2, 3].map((i) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const m = usePS1Material({emissive: 1, fog: 0.3});
    const lv = ids?.[i] ? lightLevel(ids[i]) : 1;
    m.uniforms.uColor.value.set('#d4ecc8').multiplyScalar(0.25 + 0.75 * Math.min(1.2, lv));
    return m;
  });
  const geo = useMemo(() => new THREE.BoxGeometry(0.1, 0.03, L / 4 - 0.25), [L]);
  const out: React.ReactNode[] = [];
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) out.push(<mesh key={`${i}${s}`} geometry={geo} material={mats[i]} position={[s * 0.58, H - 0.018, -L / 2 + (L / 4) * (i + 0.5)]} />);
  return <>{out}</>;
};

/** Hanging straps along both grab rails; they sway together with the carriage. */
const Straps: React.FC<{sway: number}> = ({sway}) => {
  const {t} = useScene();
  const {HW} = SUB;
  const m = usePS1Material({color: '#c8c4b0'});
  const band = usePS1Material({color: '#2a2a2a'});
  const g = useMemo(() => ({band: new THREE.BoxGeometry(0.03, 0.2, 0.012), loop: new THREE.TorusGeometry(0.06, 0.012, 3, 6)}), []);
  const out: React.ReactNode[] = [];
  const a = Math.sin(t * 2.1) * sway + Math.sin(t * 5.3) * sway * 0.25;
  for (const s of [-1, 1])
    for (let z = -8.3; z <= 8.3; z += 0.62) {
      if (SUB.DOORS.some((d) => Math.abs(z - d) < 0.5)) continue;
      out.push(
        <group key={`${s}${z}`} position={[s * (HW - 0.55), 1.9, z]} rotation={[a, 0, 0]}>
          <mesh geometry={g.band} material={band} position={[0, -0.1, 0]} />
          <mesh geometry={g.loop} material={m} position={[0, -0.26, 0]} />
        </group>,
      );
    }
  return <>{out}</>;
};

/** Ad cards in the ceiling frames: some become funeral notices as `phase` rises. */
const Ads: React.FC<{phase: number}> = ({phase}) => {
  const {L, HW, H, WALL_TOP} = SUB;
  const slope = Math.atan2(H - WALL_TOP, HW - 0.75);
  const out: React.ReactNode[] = [];
  let k = 0;
  for (const s of [-1, 1])
    for (let z = -L / 2 + 0.9; z < L / 2 - 0.5; z += 1.05) {
      // Deterministic replacement order (scattered, not front to back).
      const order = (k * 7 + 3) % 16;
      const funeral = order / 16 < phase;
      out.push(
        <AdCard key={`${s}${z}`} funeral={funeral} i={k} position={[s * (HW - 0.335), (H + WALL_TOP) / 2 - 0.02, z]} rotation={[0, s < 0 ? Math.PI / 2 : -Math.PI / 2, 0]} tilt={slope} />,
      );
      k++;
    }
  return <>{out}</>;
};
const AdCard: React.FC<{funeral: boolean; i: number; position: Vec3; rotation: Vec3; tilt: number}> = ({funeral, i, position, rotation, tilt}) => {
  const map = funeral ? TT.funeralCard(i) : TT.adCard(i);
  const m = usePS1Material({map}, [map]);
  const frame = usePS1Material({map: TT.steel('#4a504e')});
  const geo = useMemo(() => ({card: new THREE.PlaneGeometry(0.9, 0.3), frame: new THREE.PlaneGeometry(0.96, 0.36)}), []);
  // Facing the aisle, then tipped down to lie on the sloped ceiling panel.
  return (
    <group position={position} rotation={rotation}>
      <group rotation={[Math.PI / 2 - tilt, 0, 0]}>
        <mesh geometry={geo.frame} material={frame} />
        <mesh geometry={geo.card} material={m} position={[0, 0, 0.004]} />
      </group>
    </group>
  );
};

/** Sliding door leaves (both sides); +x side opens with `open`. */
const SideDoors: React.FC<{open: number}> = ({open}) => {
  const {HW, DOOR_W, DOOR_H} = SUB;
  const leaf = usePS1Material({map: TT.doorLeaf()});
  const glass = usePS1Material({color: '#080b0a', transparent: true, opacity: 0.45, depthWrite: false, fog: 0});
  // Each leaf is a frame around a real glazed opening (0.7 m tall, from y = 0.98).
  const g = useMemo(() => {
    const lw = DOOR_W / 2, ww = lw - 0.16, w0 = 0.98, w1 = 1.68;
    const piece = (h: number, w: number, y: number, z: number) => {
      const b = new THREE.BoxGeometry(0.04, h, w);
      b.translate(0, y - DOOR_H / 2, z);
      return b;
    };
    return {
      parts: [piece(w0, lw, w0 / 2, 0), piece(DOOR_H - w1, lw, (w1 + DOOR_H) / 2, 0), piece(w1 - w0, 0.08, (w0 + w1) / 2, -(ww + 0.08) / 2), piece(w1 - w0, 0.08, (w0 + w1) / 2, (ww + 0.08) / 2)],
      win: new THREE.PlaneGeometry(ww, w1 - w0),
    };
  }, [DOOR_H, DOOR_W]);
  const out: React.ReactNode[] = [];
  for (const d of SUB.DOORS)
    for (const s of [-1, 1]) {
      const o = s > 0 ? open : 0;
      for (const e of [-1, 1]) {
        const z = d + e * (DOOR_W / 4 + o * (DOOR_W / 2 - 0.02));
        out.push(
          <group key={`${d}${s}${e}`} position={[s * (HW - 0.03), DOOR_H / 2, z]}>
            {g.parts.map((pg, i) => (
              <mesh key={i} geometry={pg} material={leaf} />
            ))}
            <mesh geometry={g.win} material={glass} position={[0, 0.355, 0]} rotation={sideRot(s)} renderOrder={5} />
          </group>,
        );
      }
    }
  return <>{out}</>;
};

/** Hinged connecting door in an end wall (swings into the carriage). */
const EndDoor: React.FC<{end: -1 | 1; open: number}> = ({end, open}) => {
  const z = (end * SUB.L) / 2;
  const leaf = usePS1Material({map: TT.doorLeaf()});
  const glass = usePS1Material({color: '#0c1210', transparent: true, opacity: 0.5});
  const handle = usePS1Material({map: TT.steel()});
  const dw = 0.82, dh = 1.93;
  const g = useMemo(() => {
    const l = new THREE.BoxGeometry(dw, dh, 0.045);
    l.translate(dw / 2, dh / 2, 0);
    return {leaf: l, win: new THREE.PlaneGeometry(0.44, 0.62), handle: new THREE.BoxGeometry(0.03, 0.18, 0.05)};
  }, []);
  // Hinge on the -x side of the opening, swinging toward the carriage interior.
  const yaw = (end < 0 ? 1 : -1) * open * 1.45;
  return (
    <group position={[-dw / 2, 0, z - end * 0.03]} rotation={[0, end < 0 ? yaw : Math.PI + yaw, 0]}>
      <group position={end < 0 ? [0, 0, 0] : [-dw, 0, 0]}>
        <mesh geometry={g.leaf} material={leaf} />
        <mesh geometry={g.win} material={glass} position={[dw / 2, 1.38, 0.024]} />
        <mesh geometry={g.win} material={glass} position={[dw / 2, 1.38, -0.024]} rotation={[0, Math.PI, 0]} />
        <mesh geometry={g.handle} material={handle} position={[dw - 0.08, 1.0, 0.04]} />
        <mesh geometry={g.handle} material={handle} position={[dw - 0.08, 1.0, -0.04]} />
      </group>
    </group>
  );
};

/** Tinted glass over every window, with grime. */
const Windows: React.FC<{skip?: number}> = React.memo(({skip}) => {
  const {HW, WIN0, WIN1} = SUB;
  const tint = usePS1Material({color: '#080b0a', transparent: true, opacity: 0.5, depthWrite: false, fog: 0});
  const dirt = usePS1Material({map: TT.dirtyGlass(), color: '#a8b0a0', transparent: true, opacity: 0.9, depthWrite: false, fog: 0.2});
  const out: React.ReactNode[] = [];
  for (const s of [-1, 1]) {
    if (s === skip) continue;
    for (const [z0, z1] of wallRuns()) {
      const len = z1 - z0;
      const geo = new THREE.PlaneGeometry(len, WIN1 - WIN0);
      out.push(<mesh key={`t${s}${z0}`} geometry={geo} material={tint} position={[s * (HW + 0.01), (WIN0 + WIN1) / 2, (z0 + z1) / 2]} rotation={sideRot(s)} renderOrder={5} />);
      out.push(<mesh key={`d${s}${z0}`} geometry={geo} material={dirt} position={[s * (HW - 0.005), (WIN0 + WIN1) / 2, (z0 + z1) / 2]} rotation={sideRot(s)} renderOrder={6} />);
    }
  }
  return <>{out}</>;
});

/** The tunnel beside the train: concrete walls scrolling past, bulkhead lamps every 14 m, cables. */
const Tunnel: React.FC<{dist: number; skip?: number; figure?: SubwayParams['figure']}> = ({dist, skip, figure}) => {
  const {TUNNEL} = SUB;
  const span = 84;
  const wall = usePS1Material({map: TT.tunnelWall(), fog: 0.6}, []);
  wall.uniforms.uOffset.value.set(-dist / 6, 0);
  const lamp = usePS1Material({color: '#e8d8a0', emissive: 1, fog: 0.4});
  const halo = usePS1Material({map: textures.glow(), color: '#c8b880', transparent: true, additive: true, emissive: 1, flat: true, fog: 0.5, depthWrite: false});
  const cable = usePS1Material({color: '#0e0e0c'});
  const fig = usePS1Material({color: '#020202'});
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(span, 6, 40, 4);
    return {wall: g, lamp: new THREE.BoxGeometry(0.08, 0.14, 0.3), halo: new THREE.PlaneGeometry(1.4, 1.4), cable: new THREE.BoxGeometry(0.06, 0.06, span)};
  }, []);
  const out: React.ReactNode[] = [];
  for (const s of [-1, 1]) {
    if (s === skip) continue;
    const x = s * TUNNEL;
    // Repeat UVs across the span so the texture scrolls (6 m per tile).
    out.push(<mesh key={`w${s}`} geometry={geo.wall} material={wall} position={[x, 1.2, 0]} rotation={sideRot(s)} />);
    for (const y of [0.4, 0.55, 2.6])
      out.push(<mesh key={`c${s}${y}`} geometry={geo.cable} material={cable} position={[x - s * 0.08, y, 0]} />);
    for (let k = 0; k < span / 14; k++) {
      const z = ((((k * 14 + dist) % span) + span) % span) - span / 2;
      out.push(<mesh key={`l${s}${k}`} geometry={geo.lamp} material={lamp} position={[x - s * 0.06, 1.6, z]} />);
      out.push(<mesh key={`h${s}${k}`} geometry={geo.halo} material={halo} position={[x - s * 0.15, 1.6, z]} rotation={sideRot(s)} renderOrder={4} />);
    }
  }
  if (figure && figure.side !== skip) {
    const z = ((((figure.z + dist) % span) + span) % span) - span / 2;
    if (Math.abs(z) < 30) {
      const x = figure.side * (TUNNEL - 0.35);
      out.push(
        <group key="fig" position={[x, -0.15, z]}>
          <mesh material={fig} position={[0, 0.85, 0]}>
            <boxGeometry args={[0.18, 1.0, 0.42]} />
          </mesh>
          <mesh material={fig} position={[0, 1.55, 0]}>
            <boxGeometry args={[0.16, 0.42, 0.3]} />
          </mesh>
          <mesh material={fig} position={[0, 1.88, 0]}>
            <sphereGeometry args={[0.12, 6, 4]} />
          </mesh>
          <mesh material={fig} position={[0, 0.2, 0]}>
            <boxGeometry args={[0.16, 0.5, 0.3]} />
          </mesh>
        </group>,
      );
    }
  }
  return <>{out}</>;
};

/** Deserted platform on the +x side: tiled back wall, pillars, a painted-out sign, failing lights, no exits. */
const Platform: React.FC = React.memo(() => {
  const out: React.ReactNode[] = [];
  const x0 = SUB.HW + 0.06, x1 = 7.6;
  out.push(<Panel key="pf" size={[x1 - x0, 80]} position={[(x0 + x1) / 2, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.2, 1.2]} material={M({map: textures.concrete('#4a4a46')})} density={1.5} />);
  out.push(<Block key="edge" size={[0.35, 0.02, 80]} position={[x0 + 0.2, -0.005, 0]} material={M({color: '#8a7a2a'})} />);
  out.push(<Panel key="bw" size={[80, 4.4]} position={[x1, 2.2, 0]} rotation={[0, -Math.PI / 2, 0]} tile={[0.8, 0.8]} material={M({map: TT.stationTiles()})} density={1.5} />);
  out.push(<Panel key="pc" size={[x1 - x0 + 2, 80]} position={[(x0 + x1) / 2, 4.4, 0]} rotation={[Math.PI / 2, 0, 0]} tile={[2, 2]} material={M({map: textures.concrete('#2a2a28')})} density={1} />);
  for (let z = -36; z <= 36; z += 6) {
    out.push(<Block key={`p${z}`} size={[0.5, 4.4, 0.5]} position={[4.6, 2.2, z]} material={M({map: TT.stationTiles()})} />);
  }
  for (const z of [-15, 3, 21])
    out.push(<Panel key={`sg${z}`} size={[2.2, 0.55]} position={[x1 - 0.02, 2.6, z]} rotation={[0, -Math.PI / 2, 0]} tile={[2.2, 0.55]} material={M({map: TT.blankSign()})} density={1} />);
  return <>{out}</>;
});

/** Light fittings on the platform ceiling; follow the scene light ids (some long dead). */
const PlatformLamps: React.FC = () => {
  const {lightLevel} = useScene();
  const m = usePS1Material({emissive: 1, fog: 0.5});
  m.uniforms.uColor.value.set('#c8e0b8').multiplyScalar(0.3 + 0.7 * Math.min(1, lightLevel('plat')));
  const dead = usePS1Material({color: '#1a1c1a'});
  const g = useMemo(() => new THREE.BoxGeometry(0.2, 0.06, 1.6), []);
  const out: React.ReactNode[] = [];
  let i = 0;
  for (let z = -33; z <= 33; z += 8) out.push(<mesh key={z} geometry={g} material={i++ % 3 === 1 ? dead : m} position={[3.2, 4.3, z]} />);
  return <>{out}</>;
};

// ---------------------------------------------------------------- driver's cab

const Cab: React.FC<{lever: number; paper: boolean; dist: number}> = ({lever, paper, dist}) => {
  const {HW, CAB0, CAB1} = SUB;
  const len = CAB0 - CAB1;
  const zc = (CAB0 + CAB1) / 2;
  const dark = M({map: TT.laminate('#4a4e48')});
  const glow = usePS1Material({map: TT.cabScreen(), emissive: 1, fog: 0.1});
  const out: React.ReactNode[] = [];
  out.push(<Panel key="cf" size={[HW * 2, len]} position={[0, 0, zc]} rotation={[-Math.PI / 2, 0, 0]} material={M({map: TT.rubberFloor()})} />);
  out.push(<Panel key="cc" size={[HW * 2, len]} position={[0, 2.2, zc]} rotation={[Math.PI / 2, 0, 0]} material={M({map: TT.ceiling()})} />);
  for (const s of [-1, 1]) out.push(<Panel key={`cw${s}`} size={[len, 2.2]} position={[s * HW, 1.1, zc]} rotation={sideRot(s)} material={dark} />);
  // Front: lower wall, windscreen frame (the glass is drawn with the windows pass).
  out.push(<Panel key="cfl" size={[HW * 2, 1.05]} position={[0, 0.525, CAB1]} material={dark} />);
  out.push(<Panel key="cfu" size={[HW * 2, 0.3]} position={[0, 2.05, CAB1]} material={dark} />);
  for (const s of [-1, 1]) out.push(<Block key={`cfp${s}`} size={[0.28, 0.85, 0.08]} position={[s * (HW - 0.14), 1.47, CAB1]} material={dark} />);
  // Control desk: a sloped console across the front.
  out.push(<Block key="desk" size={[HW * 2 - 0.1, 0.9, 0.55]} position={[0, 0.45, CAB1 + 0.32]} material={dark} />);
  out.push(<Block key="deskTop" size={[HW * 2 - 0.1, 0.05, 0.62]} position={[0, 0.98, CAB1 + 0.36]} rotation={[0.3, 0, 0]} material={M({map: textures.plastic('#1e201e')})} />);
  out.push(<mesh key="scr" material={glow} position={[0, 1.08, CAB1 + 0.25]} rotation={[-1.27, 0, 0]}><planeGeometry args={[0.36, 0.18]} /></mesh>);
  for (const [i, lbl] of ['km/h', 'bar', 'kV'].entries())
    out.push(<GaugeDial key={lbl} label={lbl} position={[-0.55 + i * 0.2, 1.05, CAB1 + 0.27]} needle={lbl === 'km/h' ? Math.min(1, 0.35 + dist * 0) : 0.55 + i * 0.08} />);
  // Buttons.
  for (let k = 0; k < 6; k++)
    out.push(<Block key={`bt${k}`} size={[0.03, 0.015, 0.03]} position={[0.32 + (k % 3) * 0.06, 1.0 + Math.floor(k / 3) * 0.03, CAB1 + 0.42 - Math.floor(k / 3) * 0.08]} rotation={[0.3, 0, 0]} material={M({color: ['#30c030', '#c03020', '#c0a020'][k % 3], emissive: 0.8})} />);
  // Master controller: lever on the left, moving on its own.
  out.push(
    <group key="lever" position={[-0.85, 1.02, CAB1 + 0.5]} rotation={[0.3 - lever * 0.9, 0, 0]}>
      <mesh position={[0, 0.12, 0]}>
        <boxGeometry args={[0.025, 0.24, 0.025]} />
        <meshBasicMaterial color="#1a1a1a" />
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <boxGeometry args={[0.07, 0.04, 0.05]} />
        <meshBasicMaterial color="#2a2a2a" />
      </mesh>
    </group>,
  );
  // Empty driver's seat.
  out.push(<Block key="seat" size={[0.5, 0.1, 0.5]} position={[-0.6, 0.52, CAB1 + 1.35]} material={M({map: TT.moquette('#2a2a2e')})} />);
  out.push(<Block key="seatB" size={[0.5, 0.6, 0.1]} position={[-0.6, 0.9, CAB1 + 1.62]} rotation={[-0.1, 0, 0]} material={M({map: TT.moquette('#2a2a2e')})} />);
  out.push(<Block key="seatP" size={[0.06, 0.47, 0.06]} position={[-0.6, 0.235, CAB1 + 1.35]} material={M({map: TT.steel()})} />);
  if (paper) out.push(<Newspaper key="paper" position={[0.5, 1.025, CAB1 + 0.62]} />);
  // The track ahead in the headlights: walls close in, rails and sleepers rushing toward the cab.
  out.push(<TrackAhead key="track" dist={dist} />);
  return <>{out}</>;
};

const GaugeDial: React.FC<{label: string; position: Vec3; needle: number}> = ({label, position, needle}) => {
  const face = usePS1Material({map: TT.gauge(label), emissive: 1, fog: 0.1});
  const nm = usePS1Material({color: '#e0f0c0', emissive: 1});
  return (
    <group position={position} rotation={[-1.27, 0, 0]}>
      <mesh material={face}>
        <planeGeometry args={[0.13, 0.13]} />
      </mesh>
      <mesh material={nm} position={[0, -0.01, 0.003]} rotation={[0, 0, Math.PI * 0.7 - needle * Math.PI * 1.4]}>
        <planeGeometry args={[0.004, 0.09]} />
      </mesh>
    </group>
  );
};

const TrackAhead: React.FC<{dist: number}> = ({dist}) => {
  const {CAB1} = SUB;
  const wall = usePS1Material({map: TT.tunnelWall(), fog: 1});
  wall.uniforms.uOffset.value.set(-dist / 6, 0);
  const rail = usePS1Material({map: TT.steel('#8a8a84'), fog: 1});
  const sleeper = usePS1Material({color: '#2a2622', fog: 1});
  const bal = usePS1Material({map: TT.ballast(), fog: 1});
  bal.uniforms.uOffset.value.set(0, dist / 2);
  const beam = usePS1Material({map: textures.glow(), color: '#e8e0c0', transparent: true, additive: true, emissive: 1, flat: true, fog: 0.6, depthWrite: false});
  const g = useMemo(() => ({sl: new THREE.BoxGeometry(2.4, 0.08, 0.22)}), []);
  const z0 = CAB1 - 0.2, len = 70, zc = z0 - len / 2;
  const out: React.ReactNode[] = [];
  out.push(<Panel key="bal" size={[4.4, len]} position={[0, -1.1, zc]} rotation={[-Math.PI / 2, 0, 0]} tile={[2, 2]} material={M({map: TT.ballast(), fog: 1})} density={0.6} />);
  for (const s of [-1, 1]) {
    out.push(<Panel key={`tw${s}`} size={[len, 5]} position={[s * 2.3, 1.2, zc]} rotation={sideRot(s)} tile={[6, 6]} material={M({map: TT.tunnelWall(), fog: 1})} density={0.6} />);
    out.push(<Block key={`r${s}`} size={[0.07, 0.12, len]} position={[s * 0.72, -0.98, zc]} material={M({map: TT.steel('#8a8a84'), fog: 1})} />);
  }
  for (let k = 0; k < 60; k++) {
    const z = z0 - ((((k * 0.7 - dist) % 42) + 42) % 42);
    out.push(<mesh key={`s${k}`} geometry={g.sl} material={sleeper} position={[0, -1.06, z]} />);
  }
  out.push(<mesh key="beam" material={beam} position={[0, -0.6, z0 - 6]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[3, 12]} /></mesh>);
  void wall;
  void rail;
  void bal;
  return <>{out}</>;
};

/** Folded newspaper on the cab desk (the printed page itself is drawn by trainPaper.ts). */
import {newspaperTexture} from '../ps1/trainPaper';
const Newspaper: React.FC<{position: Vec3}> = ({position}) => {
  const m = usePS1Material({map: newspaperTexture()});
  return (
    <group position={position} rotation={[0.3, 0.25, 0]}>
      <mesh material={m} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.38, 0.52]} />
      </mesh>
    </group>
  );
};

// ---------------------------------------------------------------- the whole thing

export const Subway: React.FC<{params?: SubwayParams}> = ({params = {}}) => {
  const {frame} = useScene();
  const p = params;
  const dist = p.dist?.(frame) ?? 0;
  const mirror = p.mirror ?? true;
  const station = !!p.station;
  const front = p.front?.(frame) ?? 0;
  const rear = p.rear?.(frame) ?? 0;
  const doors = p.doors?.(frame) ?? 0;
  const ads = p.ads?.(frame) ?? 0;
  const { L, HW, GAP } = SUB;
  const step = L + GAP;
  const reflect = (s: -1 | 1) => (
    <group key={`mir${s}`} position={[s * 2 * HW, 0, 0]} scale={[-1, 1, 1]}>
      <StaticCarriage />
      <Strips ids={p.strips} />
      <Ads phase={ads} />
    </group>
  );
  return (
    <group>
      <StaticCarriage />
      <Strips ids={p.strips} />
      <Straps sway={p.sway ?? 0.05} />
      <Ads phase={ads} />
      <SideDoors open={doors} />
      <EndDoor end={-1} open={front} />
      <EndDoor end={1} open={rear} />
      <Windows skip={station ? 1 : undefined} />
      {mirror && reflect(-1)}
      {mirror && !station && reflect(1)}
      <Tunnel dist={dist} skip={station ? 1 : undefined} figure={p.figure} />
      {station && (
        <>
          <group position={[0, 0, p.platformZ?.(frame) ?? 0]}>
            <Platform />
            <PlatformLamps />
          </group>
        </>
      )}
      {(p.neighbours ?? true) && (
        <>
          {!p.cab && (
            <group position={[0, 0, -step]}>
              <StaticCarriage />
              <Strips ids={p.strips} />
              <Ads phase={ads} />
            </group>
          )}
          <group position={[0, 0, step]}>
            <StaticCarriage />
            <Strips ids={p.strips} />
            <Ads phase={ads} />
          </group>
          <Gangway z={-L / 2 - GAP / 2} />
          <Gangway z={L / 2 + GAP / 2} />
        </>
      )}
      {p.cab && <Cab lever={p.lever?.(frame) ?? 0.4} paper={p.paper ?? true} dist={dist} />}
    </group>
  );
};

/** Dark bellows passage between carriages. */
const Gangway: React.FC<{z: number}> = React.memo(({z}) => {
  const g = SUB.GAP;
  const out: React.ReactNode[] = [];
  for (const s of [-1, 1]) out.push(<Block key={`gw${s}`} size={[0.05, 2.0, g]} position={[s * 0.5, 1.0, z]} material={M({map: textures.plastic('#161616')})} />);
  out.push(<Block key="gc" size={[1.0, 0.05, g]} position={[0, 2.0, z]} material={M({map: textures.plastic('#161616')})} />);
  out.push(<Block key="gf" size={[1.0, 0.02, g]} position={[0, 0.0, z]} material={M({map: TT.steel('#4a4c4a')})} />);
  return <>{out}</>;
});
