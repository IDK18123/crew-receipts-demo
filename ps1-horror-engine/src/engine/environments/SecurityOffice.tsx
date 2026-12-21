import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import {textures} from '../ps1/textures';
import {hash} from '../timeline';
import type {Vec3} from '../types';
import {Block, Panel} from './blocks';
import {CRTMonitor, clockString, type FeedCam} from './surveillance';

/**
 * Industrial night-shift security office (~2.5k triangles).
 *
 * Layout (metres): room x -2..2, z -1.9..2.2, height 2.7. The desk runs along
 * the -Z wall with a two-row CRT monitor bank (3 + 3). The guard's chair is at
 * (0, -0.2) facing the monitors. Fluorescent fixture overhead.
 */
export interface MonitorSpec {
  /** Column -1, 0, 1 and row 0 (desk) or 1 (shelf). */
  col: -1 | 0 | 1;
  row: 0 | 1;
  label: string;
  feed?: FeedCam;
  noise?: number;
  glitches?: [number, number][];
  fullStatic?: [number, number][];
  tint?: string;
}

export interface SecurityOfficeParams {
  monitors?: MonitorSpec[];
  /** Clock time at frame 0, HH:MM:SS (drives the wall clock and monitor OSDs). */
  clock?: string;
  /** Light id that drives the fluorescent tube's brightness. */
  tubeLight?: string;
  /** Radio LED behaviour: crackle = rapid flicker, active = solid (transmitting). Default: idle blink. */
  radio?: {crackle?: [number, number][]; active?: [number, number][]};
  /** Animate the door handle: rattles from `start`, turns down to `turn` radians by `end`. */
  doorHandle?: {start: number; end: number; turn?: number};
  /** Light id glowing faintly through the door's wired-glass window (only used with doorHandle). */
  doorWindowLight?: string;
  /** Desk radio present (default true). False when a character has taken it. */
  radioOnDesk?: boolean;
  /**
   * Door swings open outward (into the corridor) between frames, eased.
   * Also cuts a real doorway into the back wall so the space beyond is visible.
   */
  doorOpen?: {start: number; end: number; angle?: number};
  /** Chair placement (should match the seated character). */
  chair?: {x: number; z: number; heading?: number};
  /** Empty chair left spinning: `turns` full rotations between start and end, slowing to a stop. */
  chairSpin?: {start: number; end: number; turns: number};
  /** Light id that drives the second (normally dead) ceiling tube. */
  frontTubeLight?: string;
  /**
   * Timed state changes, e.g. a hard cut to the next morning. From frame `at`
   * the given params override the base params. A phase `clock` is the time
   * shown at frame `at`.
   */
  phases?: {at: number; params: Omit<SecurityOfficeParams, 'phases'>}[];
}

// Shared layout constants (exported so scenes can aim cameras at monitors).
export const OFFICE = {
  W: 4,
  back: -1.9,
  front: 2.2,
  H: 2.7,
  deskTop: 0.74,
  deskZ: -1.4,
  deskDepth: 1.0,
  deskWidth: 2.6,
  monitorZ: -1.58,
  shelfY: 1.18,
  colX: 0.56,
  /** Screen centre of a monitor: [x, y, z-front]. */
  screen: (col: number, row: number): Vec3 => [col * 0.56, row === 0 ? 0.74 + 0.42 * 0.53 : 1.2 + 0.42 * 0.53, -1.58 + 0.16],
};

const Chair: React.FC<{x: number; z: number; heading?: number}> = ({x, z, heading = 0}) => {
  const fabric = usePS1Material({map: textures.cloth('#26282c')});
  const metal = usePS1Material({map: textures.metal('#2c2c2e')});
  const geo = useMemo(() => {
    const leg = new THREE.BoxGeometry(0.035, 0.03, 0.3);
    leg.translate(0, 0, 0.15);
    return {leg, pole: new THREE.CylinderGeometry(0.025, 0.025, 0.36, 6), seat: new THREE.BoxGeometry(0.48, 0.07, 0.46), back: new THREE.BoxGeometry(0.44, 0.5, 0.06)};
  }, []);
  return (
    <group position={[x, 0, z]} rotation={[0, heading, 0]}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} geometry={geo.leg} material={metal} position={[0, 0.05, 0]} rotation={[0, (i / 5) * Math.PI * 2 + 0.3, 0]} />
      ))}
      <mesh geometry={geo.pole} material={metal} position={[0, 0.23, 0]} />
      <mesh geometry={geo.seat} material={fabric} position={[0, 0.43, 0.02]} />
      <mesh geometry={geo.back} material={fabric} position={[0, 0.8, 0.27]} rotation={[-0.12, 0, 0]} />
      <Block size={[0.04, 0.32, 0.04]} position={[0, 0.58, 0.26]} material={{map: textures.metal('#2c2c2e')}} />
    </group>
  );
};

const WallClock: React.FC<{position: Vec3; clock: string}> = ({position, clock}) => {
  const {t} = useScene();
  const face = usePS1Material({map: textures.clockFace(), emissive: 0.15, alphaTest: 0.5});
  const hand = usePS1Material({color: '#101010'});
  const red = usePS1Material({color: '#901010'});
  const rim = usePS1Material({map: textures.plastic('#2a2a28')});
  const geo = useMemo(() => {
    const mk = (w: number, l: number) => {
      const g = new THREE.BoxGeometry(w, l, 0.006);
      g.translate(0, l / 2 - 0.01, 0);
      return g;
    };
    const rimG = new THREE.CylinderGeometry(0.17, 0.17, 0.04, 12);
    rimG.rotateX(Math.PI / 2);
    return {face: new THREE.PlaneGeometry(0.32, 0.32), rim: rimG, hour: mk(0.018, 0.08), min: mk(0.012, 0.12), sec: mk(0.005, 0.13)};
  }, []);
  const [h, m, s] = clock.split(':').map(Number);
  const secs = h * 3600 + m * 60 + s + Math.floor(t); // ticking second hand
  const a = (v: number) => -v * Math.PI * 2;
  return (
    <group position={position} rotation={[0, Math.PI / 2, 0]}>
      <mesh geometry={geo.rim} material={rim} position={[0, 0, -0.02]} />
      <mesh geometry={geo.face} material={face} position={[0, 0, 0.002]} />
      <mesh geometry={geo.hour} material={hand} position={[0, 0, 0.008]} rotation={[0, 0, a(((secs / 3600) % 12) / 12)]} />
      <mesh geometry={geo.min} material={hand} position={[0, 0, 0.012]} rotation={[0, 0, a(((secs / 60) % 60) / 60)]} />
      <mesh geometry={geo.sec} material={red} position={[0, 0, 0.016]} rotation={[0, 0, a((secs % 60) / 60)]} />
    </group>
  );
};

/** Fluorescent ceiling fixture whose diffuser follows a scene light (or stays dead). */
export const Fluorescent: React.FC<{position: Vec3; light?: string; dead?: boolean}> = ({position, light, dead}) => {
  const {lightLevel} = useScene();
  const housing = usePS1Material({map: textures.metal('#6a6a66')});
  const tube = usePS1Material({emissive: 1, fog: 0.3});
  const halo = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.4});
  const level = dead ? 0.06 : light ? lightLevel(light) : 1;
  tube.uniforms.uColor.value.set('#e4ecd8').multiplyScalar(level);
  halo.uniforms.uColor.value.set('#c8d4c0').multiplyScalar(level * 0.25);
  const geo = useMemo(() => {
    const h = new THREE.PlaneGeometry(1.8, 0.9);
    h.rotateX(Math.PI / 2);
    return {housing: new THREE.BoxGeometry(1.3, 0.06, 0.3), tube: new THREE.BoxGeometry(1.2, 0.02, 0.22), halo: h};
  }, []);
  return (
    <group position={position}>
      <mesh geometry={geo.housing} material={housing} />
      <mesh geometry={geo.tube} material={tube} position={[0, -0.035, 0]} />
      {!dead && <mesh geometry={geo.halo} material={halo} position={[0, -0.02, 0]} renderOrder={3} />}
    </group>
  );
};

const within = (f: number, ranges?: [number, number][]) => !!ranges?.some(([a, b]) => f >= a && f <= b);

const Radio: React.FC<{position: Vec3; rotationY?: number; radio?: SecurityOfficeParams['radio']}> = ({position, rotationY = 0, radio}) => {
  const {frame} = useScene();
  const ledMat = usePS1Material({emissive: 1});
  const on = within(frame, radio?.active)
    ? true
    : within(frame, radio?.crackle)
      ? hash(frame * 3.7) > 0.4
      : Math.floor(frame / 20) % 3 === 0;
  ledMat.uniforms.uColor.value.set(on ? '#ff3020' : '#401008');
  const led = useMemo(() => new THREE.BoxGeometry(0.012, 0.012, 0.008), []);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Charger base + handset + antenna + speaker grille */}
      <Block size={[0.11, 0.04, 0.09]} position={[0, 0.02, 0]} material={{map: textures.plastic('#1c1c1c')}} />
      <Block size={[0.07, 0.19, 0.04]} position={[0, 0.135, 0]} material={{map: textures.plastic('#222222')}} />
      <Block size={[0.012, 0.13, 0.012]} position={[0.02, 0.29, 0]} material={{color: '#111111'}} />
      <Block size={[0.05, 0.06, 0.004]} position={[0, 0.1, 0.022]} material={{map: textures.metal('#3a3a3a')}} />
      <mesh geometry={led} material={ledMat} position={[-0.022, 0.215, 0.022]} />
    </group>
  );
};

/** Wired-glass window with a faint, flickering light somewhere beyond it. */
const DoorWindow: React.FC<{light?: string}> = ({light}) => {
  const {lightLevel} = useScene();
  const glass = usePS1Material({emissive: 1, fog: 0.2});
  const wire = usePS1Material({color: '#050505'});
  glass.uniforms.uColor.value.set('#3a444c').multiplyScalar(0.5 + (light ? lightLevel(light) : 1) * 0.7);
  const geo = useMemo(() => ({pane: new THREE.PlaneGeometry(0.3, 0.4), h: new THREE.BoxGeometry(0.3, 0.006, 0.004), v: new THREE.BoxGeometry(0.006, 0.4, 0.004)}), []);
  return (
    <group position={[0, 1.55, 0.03]}>
      <mesh geometry={geo.pane} material={glass} position={[0, 0, 0.004]} />
      {[-0.12, -0.04, 0.04, 0.12].map((y) => (
        <mesh key={`h${y}`} geometry={geo.h} material={wire} position={[0, y, 0.008]} />
      ))}
      {[-0.1, 0, 0.1].map((x) => (
        <mesh key={`v${x}`} geometry={geo.v} material={wire} position={[x, 0, 0.008]} />
      ))}
    </group>
  );
};

/** Door lever. With no `anim` it is the static Part-1 handle, pixel for pixel. */
const DoorHandle: React.FC<{anim?: SecurityOfficeParams['doorHandle']; mirror?: boolean}> = ({anim, mirror}) => {
  const {frame} = useScene();
  let angle = 0;
  let shake = 0;
  if (anim && frame >= anim.start) {
    const p = Math.min(1, (frame - anim.start) / Math.max(1, anim.end - anim.start));
    // Jerky, tentative turning: rattles, partial turns, then a slow full press.
    const rattle = (hash(Math.floor(frame / 2) * 1.37) - 0.5) * 0.18 * (1 - p * 0.5);
    angle = -(Math.pow(p, 1.6) * (anim.turn ?? 0.75) + Math.max(0, rattle));
    shake = (hash(frame * 2.1) - 0.5) * 0.004;
  }
  if (!anim) {
    return (
      <group position={[0.36, 1.06, 0.04]}>
        <Block size={[0.04, 0.12, 0.05]} position={[0, -0.06, 0]} material={{color: '#8a8a86'}} />
      </group>
    );
  }
  // Animated: a lever handle on a rose plate, pivoting down.
  return (
    <group position={[(mirror ? -0.36 : 0.36) + shake, 1.0, 0.03]} scale={[mirror ? -1 : 1, 1, 1]}>
      <Block size={[0.07, 0.16, 0.012]} position={[0, -0.02, 0]} material={{map: textures.metal('#5e5e5a')}} />
      <group rotation={[0, 0, -angle]}>
        <Block size={[0.03, 0.03, 0.05]} position={[0, 0, 0.03]} material={{color: '#9a9a94'}} />
        <Block size={[0.14, 0.024, 0.026]} position={[-0.07, 0, 0.055]} material={{color: '#a4a49c'}} />
      </group>
    </group>
  );
};

/** Door opening: x 0.54..1.46 on the back wall (z = 2.2), 2.05 m high, hinge at x = 1.46. */
export const OFFICE_DOOR = {x0: 0.54, x1: 1.46, h: 2.05, z: 2.2, hingeX: 1.46};

const BackWallWithDoorway: React.FC<{wall: {map: THREE.Texture}}> = ({wall}) => {
  const O = OFFICE;
  const D = OFFICE_DOOR;
  const left = D.x0 + O.W / 2;
  const right = O.W / 2 - D.x1;
  return (
    <>
      <Panel size={[left, O.H]} position={[-O.W / 2 + left / 2, O.H / 2, O.front]} rotation={[0, Math.PI, 0]} tile={[0.8, 0.8]} material={wall} />
      <Panel size={[right, O.H]} position={[D.x1 + right / 2, O.H / 2, O.front]} rotation={[0, Math.PI, 0]} tile={[0.8, 0.8]} material={wall} />
      <Panel size={[D.x1 - D.x0, O.H - D.h]} position={[(D.x0 + D.x1) / 2, D.h + (O.H - D.h) / 2, O.front]} rotation={[0, Math.PI, 0]} tile={[0.8, 0.8]} material={wall} />
      {/* Steel frame */}
      <Block size={[0.06, D.h + 0.06, 0.12]} position={[D.x0 - 0.03, (D.h + 0.06) / 2, O.front]} material={{map: textures.metal('#3a3c3e')}} />
      <Block size={[0.06, D.h + 0.06, 0.12]} position={[D.x1 + 0.03, (D.h + 0.06) / 2, O.front]} material={{map: textures.metal('#3a3c3e')}} />
      <Block size={[D.x1 - D.x0 + 0.12, 0.06, 0.12]} position={[(D.x0 + D.x1) / 2, D.h + 0.03, O.front]} material={{map: textures.metal('#3a3c3e')}} />
    </>
  );
};

/** The office door on a hinge, swinging out into the corridor. Same panel, window and handle as the closed door. */
const SwingingDoor: React.FC<{anim: NonNullable<SecurityOfficeParams['doorOpen']>; windowLight?: string}> = ({anim, windowLight}) => {
  const {frame} = useScene();
  const p = Math.min(1, Math.max(0, (frame - anim.start) / Math.max(1, anim.end - anim.start)));
  // Cautious: a crack, a pause, then a slow push.
  const e = p < 0.35 ? (p / 0.35) * 0.18 : p < 0.55 ? 0.18 : 0.18 + ((p - 0.55) / 0.45) ** 1.4 * 0.82;
  const angle = e * (anim.angle ?? 1.5);
  const D = OFFICE_DOOR;
  return (
    <group position={[D.hingeX, 0, OFFICE.front - 0.02]} rotation={[0, Math.PI, 0]}>
      <group rotation={[0, angle, 0]}>
        <group position={[0.46, 0, 0]}>
          <Block size={[0.92, 2.05, 0.05]} position={[0, 1.025, 0]} material={{map: textures.metal('#4a4e50')}} />
          <DoorWindow light={windowLight} />
          <DoorHandle anim={{start: 1e9, end: 1e9 + 1}} />
          {/* Outside handle (corridor side) */}
          <group rotation={[0, Math.PI, 0]}>
            <DoorHandle anim={{start: 1e9, end: 1e9 + 1}} mirror />
          </group>
        </group>
      </group>
    </group>
  );
};

export const SecurityOffice: React.FC<{params?: SecurityOfficeParams}> = ({params: base = {}}) => {
  const {frame, fps} = useScene();
  let params = base;
  for (const ph of base.phases ?? []) {
    if (frame < ph.at) continue;
    params = {...params, ...ph.params};
    // Shift the phase clock so it reads `ph.params.clock` at frame `ph.at`.
    if (ph.params.clock) params.clock = clockString(ph.params.clock, -ph.at / fps);
  }
  const O = OFFICE;
  const clock = params.clock ?? '03:07:12';
  const depth = O.front - O.back;
  const midZ = (O.front + O.back) / 2;
  const wall = {map: textures.blockWall()};
  const chair = params.chair ?? {x: 0, z: -0.2};

  const papers = useMemo(
    () =>
      Array.from({length: 7}, (_, i) => ({
        x: -0.9 + hash(i * 3.7) * 1.0 + (i > 4 ? 1.2 : 0),
        z: -0.98 - hash(i * 5.3) * 0.22,
        r: (hash(i * 7.1) - 0.5) * 0.9,
        y: O.deskTop + 0.002 + i * 0.0015,
        seed: i % 3,
      })),
    [],
  );
  const paperGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.21, 0.28);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const paperMats = [
    usePS1Material({map: textures.paper(0)}),
    usePS1Material({map: textures.paper(1)}),
    usePS1Material({map: textures.paper(2)}),
  ];
  const mug = useMemo(() => ({body: new THREE.CylinderGeometry(0.04, 0.037, 0.1, 8), coffee: new THREE.CircleGeometry(0.036, 8)}), []);
  const mugMat = usePS1Material({map: textures.plastic('#9a9488')});
  const coffeeMat = usePS1Material({color: '#1a0e06'});
  const binGeo = useMemo(() => new THREE.CylinderGeometry(0.15, 0.12, 0.36, 8, 1, true), []);
  const binMat = usePS1Material({map: textures.metal('#3c3e40'), side: THREE.DoubleSide});
  const extGeo = useMemo(() => new THREE.CylinderGeometry(0.075, 0.075, 0.45, 8), []);
  const extMat = usePS1Material({map: textures.metal('#8a1a14')});
  const btnGeo = useMemo(() => new THREE.BoxGeometry(0.018, 0.008, 0.018), []);
  const btnMats = [usePS1Material({emissive: 0.8, color: '#c03020'}), usePS1Material({emissive: 0.8, color: '#30a040'}), usePS1Material({color: '#b0b0a0'})];

  return (
    <group>
      {/* Shell */}
      <Panel size={[O.W, depth]} position={[0, 0, midZ]} rotation={[-Math.PI / 2, 0, 0]} tile={[0.6, 0.6]} material={{map: textures.linoleum()}} />
      <Panel size={[O.W, depth]} position={[0, O.H, midZ]} rotation={[Math.PI / 2, 0, 0]} tile={[0.6, 0.6]} material={{map: textures.ceilingTiles()}} />
      <Panel size={[depth, O.H]} position={[-O.W / 2, O.H / 2, midZ]} rotation={[0, Math.PI / 2, 0]} tile={[0.8, 0.8]} material={wall} />
      <Panel size={[depth, O.H]} position={[O.W / 2, O.H / 2, midZ]} rotation={[0, -Math.PI / 2, 0]} tile={[0.8, 0.8]} material={wall} />
      <Panel size={[O.W, O.H]} position={[0, O.H / 2, O.back]} tile={[0.8, 0.8]} material={wall} />
      {params.doorOpen ? (
        <BackWallWithDoorway wall={wall} />
      ) : (
        <Panel size={[O.W, O.H]} position={[0, O.H / 2, O.front]} rotation={[0, Math.PI, 0]} tile={[0.8, 0.8]} material={wall} />
      )}
      {/* Skirting */}
      <Block size={[O.W, 0.1, 0.02]} position={[0, 0.05, O.back + 0.01]} material={{color: '#1e1e1c'}} />

      {/* Desk */}
      <Block size={[O.deskWidth, 0.04, O.deskDepth]} position={[0, O.deskTop - 0.02, O.deskZ]} material={{map: textures.laminate()}} />
      <Block size={[O.deskWidth - 0.1, 0.62, 0.03]} position={[0, 0.38, O.deskZ - 0.1]} material={{map: textures.metal('#3e3c38')}} />
      {[-1, 1].map((s) => (
        <Block key={s} size={[0.04, O.deskTop - 0.04, O.deskDepth - 0.05]} position={[s * (O.deskWidth / 2 - 0.04), (O.deskTop - 0.04) / 2, O.deskZ]} material={{map: textures.metal('#3e3c38')}} />
      ))}
      {/* Drawer pedestal */}
      <Block size={[0.42, 0.66, 0.7]} position={[-0.95, 0.35, O.deskZ + 0.1]} material={{map: textures.metal('#46443e')}} />
      {[0.18, 0.4, 0.6].map((y) => (
        <Block key={y} size={[0.12, 0.015, 0.02]} position={[-0.95, y, O.deskZ + 0.46]} material={{color: '#8a8a80'}} />
      ))}

      {/* Monitor shelf (steel uprights + board) */}
      <Block size={[2.0, 0.03, 0.5]} position={[0, O.shelfY, O.monitorZ]} material={{map: textures.metal('#4a4c4c')}} />
      {[-1.03, 1.03].map((x) => (
        <Block key={x} size={[0.04, 1.1, 0.04]} position={[x, O.deskTop + 0.55, O.monitorZ]} material={{map: textures.metal('#3a3c3c')}} />
      ))}

      {/* CRT bank */}
      {params.monitors?.map((mon, i) => (
        <CRTMonitor
          key={i}
          position={[mon.col * O.colX, mon.row === 0 ? O.deskTop : O.shelfY + 0.015, O.monitorZ]}
          rotationY={-mon.col * 0.08}
          label={mon.label}
          feed={mon.feed}
          clock={clock}
          noise={mon.noise}
          glitches={mon.glitches}
          fullStatic={mon.fullStatic}
          tint={mon.tint}
        />
      ))}

      {/* CCTV switcher / joystick console */}
      <group position={[0.05, O.deskTop, -1.08]} rotation={[-0.15, 0, 0]}>
        <Block size={[0.42, 0.05, 0.17]} position={[0, 0.025, 0]} material={{map: textures.plastic('#2e2e2c')}} />
        {Array.from({length: 8}, (_, i) => (
          <mesh key={i} geometry={btnGeo} material={btnMats[i === 2 ? 0 : i === 5 ? 1 : 2]} position={[-0.17 + i * 0.03, 0.054, 0.04]} />
        ))}
        <Block size={[0.02, 0.07, 0.02]} position={[0.15, 0.08, -0.02]} material={{color: '#151515'}} />
        <Block size={[0.035, 0.03, 0.035]} position={[0.15, 0.12, -0.02]} material={{color: '#a01010'}} />
      </group>

      {/* Paperwork, logbook, clipboard, mug */}
      {papers.map((p, i) => (
        <mesh key={i} geometry={paperGeo} material={paperMats[p.seed]} position={[p.x, p.y, p.z]} rotation={[0, p.r, 0]} />
      ))}
      <Block size={[0.24, 0.025, 0.32]} position={[-0.45, O.deskTop + 0.013, -1.1]} rotation={[0, 0.2, 0]} material={{map: textures.cloth('#1e3326')}} />
      <group position={[0.62, O.deskTop + 0.006, -1.04]} rotation={[0, -0.3, 0]}>
        <Block size={[0.23, 0.008, 0.32]} position={[0, 0, 0]} material={{map: textures.laminate('#6a4a2a')}} />
        <mesh geometry={paperGeo} material={paperMats[1]} position={[0, 0.006, 0.01]} scale={[0.95, 1, 0.95]} />
        <Block size={[0.08, 0.02, 0.025]} position={[0, 0.012, -0.14]} material={{map: textures.metal('#9a9a96')}} />
      </group>
      <group position={[0.98, O.deskTop, -1.12]}>
        <mesh geometry={mug.body} material={mugMat} position={[0, 0.05, 0]} />
        <mesh geometry={mug.coffee} material={coffeeMat} position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      </group>
      {params.radioOnDesk !== false && <Radio position={[-0.98, O.deskTop, -1.15]} rotationY={0.35} radio={params.radio} />}

      {/* Chair + bin */}
      <Chair
        x={chair.x}
        z={chair.z}
        heading={
          params.chairSpin
            ? (chair.heading ?? 0) +
              params.chairSpin.turns * Math.PI * 2 * (1 - (1 - Math.min(1, Math.max(0, (frame - params.chairSpin.start) / (params.chairSpin.end - params.chairSpin.start)))) ** 2)
            : chair.heading
        }
      />
      <mesh geometry={binGeo} material={binMat} position={[1.05, 0.18, -0.6]} />

      {/* Lighting fixtures: one working tube, one dead */}
      <Fluorescent position={[0, O.H - 0.04, -0.35]} light={params.tubeLight} />
      {params.frontTubeLight ? (
        <Fluorescent position={[0, O.H - 0.04, 1.4]} light={params.frontTubeLight} />
      ) : (
        <Fluorescent position={[0, O.H - 0.04, 1.4]} dead />
      )}

      {/* Left wall: clock, calendar, extinguisher */}
      <WallClock position={[-O.W / 2 + 0.03, 2.05, -0.5]} clock={clock} />
      <Panel size={[0.3, 0.42]} position={[-O.W / 2 + 0.01, 1.55, 0.3]} rotation={[0, Math.PI / 2, 0]} material={{map: textures.paper(2)}} />
      <mesh geometry={extGeo} material={extMat} position={[-O.W / 2 + 0.1, 0.6, 1.5]} />
      <Block size={[0.03, 0.08, 0.03]} position={[-O.W / 2 + 0.1, 0.87, 1.5]} material={{color: '#111111'}} />

      {/* Right wall: filing cabinet, cork board with notices */}
      <group position={[O.W / 2 - 0.32, 0, -1.2]}>
        <Block size={[0.5, 1.32, 0.62]} position={[0, 0.66, 0]} material={{map: textures.metal('#55585a')}} />
        {[0.32, 0.64, 0.96, 1.22].map((y) => (
          <Block key={y} size={[0.02, 0.012, 0.16]} position={[-0.26, y, 0]} material={{color: '#9a9a96'}} />
        ))}
      </group>
      <group position={[O.W / 2 - 0.01, 1.6, 0.2]} rotation={[0, -Math.PI / 2, 0]}>
        <Block size={[0.9, 0.6, 0.02]} position={[0, 0, 0]} material={{map: textures.cork()}} />
        {[
          [-0.28, 0.1, 0.1],
          [0.05, 0.12, -0.08],
          [0.3, -0.08, 0.15],
          [-0.12, -0.14, -0.05],
        ].map(([x, y, r], i) => (
          <Panel key={i} size={[0.18, 0.24]} position={[x, y, 0.012]} rotation={[0, 0, r]} material={{map: textures.paper(i % 3)}} />
        ))}
      </group>

      {/* Back wall: door with wired-glass window, air vent */}
      {params.doorOpen ? (
        <SwingingDoor anim={params.doorOpen} windowLight={params.doorWindowLight} />
      ) : (
      <group position={[1.0, 0, O.front - 0.02]} rotation={[0, Math.PI, 0]}>
        <Block size={[0.92, 2.05, 0.05]} position={[0, 1.025, 0]} material={{map: textures.metal('#4a4e50')}} />
        {params.doorHandle ? (
          <DoorWindow light={params.doorWindowLight} />
        ) : (
          <Block size={[0.3, 0.4, 0.01]} position={[0, 1.55, 0.03]} material={{color: '#0a0c10'}} />
        )}
        <DoorHandle anim={params.doorHandle} />
      </group>
      )}
      <group position={[-0.9, O.H - 0.25, O.front - 0.02]} rotation={[0, Math.PI, 0]}>
        <Block size={[0.6, 0.3, 0.03]} position={[0, 0, 0]} material={{map: textures.metal('#5a5c5c')}} />
        {[-0.09, -0.03, 0.03, 0.09].map((y) => (
          <Block key={y} size={[0.54, 0.02, 0.02]} position={[0, y, 0.02]} material={{color: '#141414'}} />
        ))}
      </group>
    </group>
  );
};
