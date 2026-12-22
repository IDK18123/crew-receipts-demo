import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import {houseTextures as HT} from '../ps1/houseTextures';
import {phoneNotifyTexture} from '../ps1/phoneTextures';
import {textures} from '../ps1/textures';
import {hash, keyed} from '../timeline';
import type {Vec3} from '../types';
import {Block, Panel} from './blocks';
import {Curtains, ROOM, Shadow} from './LivingRoom';

/**
 * Bedroom at midnight (Stay Asleep). Same shell and street-facing window as the
 * Emergency Broadcast living room, so it sits inside the Suburb house and the
 * street is really outside. Double bed against the back wall, foot toward the
 * window.
 *
 * Lying people: feet `at` = [x, BED.top + 0.11, headZ + height - 0.11], heading 180.
 */
export const BED = {
  x: 0,
  w: 1.6,
  head: ROOM.back,
  foot: ROOM.back + 2.1,
  top: 0.56,
  sides: {left: -0.4, right: 0.4},
  headZ: ROOM.back + 0.35,
};
export const TABLES = {left: [-1.18, 0, ROOM.back + 0.25] as Vec3, right: [1.18, 0, ROOM.back + 0.25] as Vec3, top: 0.58};

export interface BedroomParams {
  /** Curtain gap keys [frame, metres]; ~1.4 open, 0 closed. */
  curtains?: [number, number][];
  /** Duvet cover per side, [frame, 0..1] keys (1 = pulled up to the shoulders, 0 = folded at the foot). */
  coverLeft?: [number, number][];
  coverRight?: [number, number][];
  /** Phones lying in the room (bedside table, mattress). */
  phones?: {
    position: Vec3;
    rotY?: number;
    /** Screen states by frame: lines = notification, null = lock screen, 'off' = dark. */
    states: {at: number; lines: string[] | null | 'off'}[];
    /** Vibration windows [start, end]: the phone rattles on the surface. */
    buzz?: [number, number][];
  }[];
  wall?: string;
}

const PhoneProp: React.FC<{p: NonNullable<BedroomParams['phones']>[number]}> = ({p}) => {
  const {frame} = useScene();
  const body = usePS1Material({map: textures.plastic('#151517')});
  const screen = usePS1Material({emissive: 1, fog: 0.05});
  const state = [...p.states].reverse().find((s) => frame >= s.at)?.lines ?? 'off';
  const on = state !== 'off';
  screen.uniforms.map.value = on ? phoneNotifyTexture(state as string[] | null) : textures.plastic('#050608');
  screen.uniforms.uColor.value.set(on ? '#b8bcc0' : '#101214');
  const buzzing = p.buzz?.some(([a, b]) => frame >= a && frame <= b);
  // Hard rattle: a few mm of jitter + a little spin while vibrating.
  const jx = buzzing ? (hash(frame * 3.1) - 0.5) * 0.008 : 0;
  const jz = buzzing ? (hash(frame * 5.7) - 0.5) * 0.008 : 0;
  const jr = buzzing ? (hash(frame * 2.3) - 0.5) * 0.06 : 0;
  const g = useMemo(() => ({body: new THREE.BoxGeometry(0.072, 0.009, 0.15), screen: new THREE.PlaneGeometry(0.064, 0.136)}), []);
  return (
    <group position={[p.position[0] + jx, p.position[1] + 0.0045, p.position[2] + jz]} rotation={[0, (p.rotY ?? 0) + jr, 0]}>
      <mesh geometry={g.body} material={body} />
      <mesh geometry={g.screen} material={screen} position={[0, 0.0047, 0]} rotation={[-Math.PI / 2, 0, 0]} />
    </group>
  );
};

/** Duvet half: pulled up (1) or folded at the foot (0). */
const Cover: React.FC<{x: number; amount: number; color: string}> = ({x, amount, color}) => {
  const z1 = BED.foot - 0.02;
  const z0 = THREE.MathUtils.lerp(BED.foot - 0.45, BED.head + 0.62, amount);
  const thick = THREE.MathUtils.lerp(0.2, 0.28, amount);
  return <Block size={[BED.w / 2 + 0.03, thick, z1 - z0]} position={[x, BED.top + thick / 2 - 0.02, (z0 + z1) / 2]} material={{map: HT.upholstery(color)}} />;
};

const Lamp: React.FC<{at: Vec3}> = ({at}) => (
  <group position={at}>
    <Block size={[0.12, 0.03, 0.12]} position={[0, TABLES.top + 0.015, 0]} material={{map: textures.metal('#3a3632')}} />
    <Block size={[0.03, 0.28, 0.03]} position={[0, TABLES.top + 0.17, 0]} material={{map: textures.metal('#3a3632')}} />
    <mesh position={[0, TABLES.top + 0.36, 0]} material={usePS1Material({map: HT.curtain('#b8ac90')})}>
      <cylinderGeometry args={[0.1, 0.15, 0.2, 8, 1, true]} />
    </mesh>
  </group>
);

const Table: React.FC<{at: Vec3}> = ({at}) => (
  <group position={at}>
    <Block size={[0.5, TABLES.top, 0.42]} position={[0, TABLES.top / 2, 0]} material={{map: HT.wood('#5a3e28')}} />
    <Block size={[0.44, 0.015, 0.02]} position={[0, TABLES.top * 0.62, 0.212]} material={{color: '#2a1c10'}} />
    <Block size={[0.06, 0.02, 0.02]} position={[0, TABLES.top * 0.78, 0.222]} material={{map: textures.metal('#8a8070')}} />
    <Shadow position={[0, 0, 0]} size={[0.8, 0.7]} />
  </group>
);

export const Bedroom: React.FC<{params?: BedroomParams}> = ({params = {}}) => {
  const {frame} = useScene();
  const R = ROOM;
  const W = R.win;
  const depth = R.front - R.back;
  const midZ = (R.front + R.back) / 2;
  const width = R.x1 - R.x0;
  const wall = {map: HT.plaster(params.wall ?? '#4c5260')};
  const gap = params.curtains ? keyed(params.curtains, frame) : 0.5;
  const winGlass = usePS1Material({map: HT.glass('#182030'), transparent: true, opacity: 0.16, fog: 0.3});
  const geoGlass = useMemo(() => new THREE.PlaneGeometry(W.x1 - W.x0, W.y1 - W.y0), []);
  const frameMat = {map: textures.plastic('#c8c4b8')};
  const wx = (W.x0 + W.x1) / 2;
  const wy = (W.y0 + W.y1) / 2;
  const sheet = {map: HT.curtain('#c8c4bc')};
  return (
    <group>
      {/* Floor, rug, ceiling */}
      <Panel size={[width, depth]} position={[0, 0, midZ]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.2, 1.2]} material={{map: textures.floorboards('#43301f')}} />
      <Panel size={[2.4, 1.5]} position={[0, 0.004, 0.75]} rotation={[-Math.PI / 2, 0, 0]} tile={[2.4, 1.5]} material={{map: HT.rug()}} />
      <Panel size={[width, depth]} position={[0, R.H, midZ]} rotation={[Math.PI / 2, 0, 0]} tile={[1, 1]} material={{map: textures.ceiling('#4e4c48')}} />
      {/* Walls */}
      <Panel size={[depth, R.H]} position={[R.x0, R.H / 2, midZ]} rotation={[0, Math.PI / 2, 0]} tile={[1, 1]} material={wall} />
      <Panel size={[depth, R.H]} position={[R.x1, R.H / 2, midZ]} rotation={[0, -Math.PI / 2, 0]} tile={[1, 1]} material={wall} />
      <Panel size={[width, R.H]} position={[0, R.H / 2, R.back]} tile={[1, 1]} material={wall} />
      {/* Front wall around the window */}
      <Panel size={[W.x0 - R.x0, R.H]} position={[(R.x0 + W.x0) / 2, R.H / 2, R.front]} rotation={[0, Math.PI, 0]} tile={[1, 1]} material={wall} />
      <Panel size={[R.x1 - W.x1, R.H]} position={[(W.x1 + R.x1) / 2, R.H / 2, R.front]} rotation={[0, Math.PI, 0]} tile={[1, 1]} material={wall} />
      <Panel size={[W.x1 - W.x0, W.y0]} position={[wx, W.y0 / 2, R.front]} rotation={[0, Math.PI, 0]} tile={[1, 1]} material={wall} />
      <Panel size={[W.x1 - W.x0, R.H - W.y1]} position={[wx, (R.H + W.y1) / 2, R.front]} rotation={[0, Math.PI, 0]} tile={[1, 1]} material={wall} />
      {/* Window frame (two lights, transom high), sill, glass */}
      <Block size={[W.x1 - W.x0, 0.02, 0.17]} position={[wx, W.y0, R.front + 0.075]} material={frameMat} />
      <Block size={[W.x1 - W.x0, 0.02, 0.17]} position={[wx, W.y1, R.front + 0.075]} material={frameMat} />
      <Block size={[0.02, W.y1 - W.y0, 0.17]} position={[W.x0, wy, R.front + 0.075]} material={frameMat} />
      <Block size={[0.02, W.y1 - W.y0, 0.17]} position={[W.x1, wy, R.front + 0.075]} material={frameMat} />
      <Block size={[0.04, W.y1 - W.y0, 0.05]} position={[wx + 0.4, wy, R.front + 0.1]} material={frameMat} />
      <Block size={[W.x1 - W.x0, 0.04, 0.05]} position={[wx, W.y0 + (W.y1 - W.y0) * 0.82, R.front + 0.1]} material={frameMat} />
      <Block size={[W.x1 - W.x0 + 0.16, 0.035, 0.16]} position={[wx, W.y0 - 0.015, R.front - 0.06]} material={frameMat} />
      <mesh geometry={geoGlass} material={winGlass} position={[wx, wy, R.front + 0.11]} renderOrder={2} />
      <Curtains gap={gap} glow={0} glowColor="#000000" />
      {/* Skirting */}
      <Block size={[width, 0.1, 0.02]} position={[0, 0.05, R.back + 0.01]} material={{map: textures.plastic('#b8b0a0')}} />
      <Block size={[width, 0.1, 0.02]} position={[0, 0.05, R.front - 0.01]} material={{map: textures.plastic('#b8b0a0')}} />
      {[R.x0 + 0.01, R.x1 - 0.01].map((x) => (
        <Block key={x} size={[0.02, 0.1, depth]} position={[x, 0.05, midZ]} material={{map: textures.plastic('#b8b0a0')}} />
      ))}

      {/* Bed: frame, headboard, mattress + sheet, pillows, duvet halves */}
      <Block size={[BED.w + 0.1, 0.3, BED.foot - BED.head]} position={[BED.x, 0.2, (BED.head + BED.foot) / 2]} material={{map: HT.wood('#3e2a1a')}} />
      <Block size={[BED.w + 0.16, 1.05, 0.08]} position={[BED.x, 0.525, BED.head + 0.04]} material={{map: HT.upholstery('#4a3e46')}} />
      <Block size={[BED.w + 0.2, 0.06, 0.1]} position={[BED.x, 1.08, BED.head + 0.05]} material={{map: HT.wood('#3e2a1a')}} />
      <Block size={[BED.w, 0.2, BED.foot - BED.head - 0.1]} position={[BED.x, 0.45, (BED.head + BED.foot) / 2 + 0.03]} material={sheet} />
      <Block size={[BED.w + 0.1, 0.42, 0.06]} position={[BED.x, 0.35, BED.foot + 0.0]} material={{map: HT.wood('#3e2a1a')}} />
      {[BED.sides.left, BED.sides.right].map((x) => (
        <Block key={`p${x}`} size={[0.62, 0.1, 0.36]} position={[BED.x + x, BED.top + 0.03, BED.head + 0.3]} material={{map: HT.curtain('#d8d4cc')}} />
      ))}
      <Cover x={BED.x + BED.sides.left} amount={params.coverLeft ? keyed(params.coverLeft, frame) : 1} color="#6a5a6e" />
      <Cover x={BED.x + BED.sides.right} amount={params.coverRight ? keyed(params.coverRight, frame) : 1} color="#6a5a6e" />
      <Shadow position={[BED.x, 0, (BED.head + BED.foot) / 2]} size={[2.3, 2.7]} opacity={0.6} />

      <Table at={TABLES.left} />
      <Table at={TABLES.right} />
      <Lamp at={[TABLES.left[0] - 0.08, 0, TABLES.left[2] - 0.05]} />
      <Lamp at={[TABLES.right[0] + 0.08, 0, TABLES.right[2] - 0.05]} />
      {/* A glass of water on her side */}
      <mesh position={[TABLES.left[0] - 0.17, TABLES.top + 0.06, TABLES.left[2] + 0.12]} material={usePS1Material({map: HT.glass('#9ab0c0'), transparent: true, opacity: 0.5})}>
        <cylinderGeometry args={[0.03, 0.026, 0.12, 8]} />
      </mesh>
      {params.phones?.map((p, i) => <PhoneProp key={i} p={p} />)}

      {/* Wardrobe (left wall) and dresser (right wall) */}
      <group position={[R.x0 + 0.32, 0, 0.55]}>
        <Block size={[0.6, 2.1, 1.3]} position={[0, 1.05, 0]} material={{map: HT.wood('#4e3622')}} />
        <Block size={[0.02, 2.0, 0.01]} position={[0.305, 1.05, 0]} material={{color: '#1e140c'}} />
        {[-0.08, 0.08].map((z) => (
          <Block key={z} size={[0.03, 0.18, 0.03]} position={[0.32, 1.1, z]} material={{map: textures.metal('#9a9080')}} />
        ))}
        <Shadow position={[0, 0, 0]} size={[1.0, 1.7]} />
      </group>
      <group position={[R.x1 - 0.25, 0, -0.75]}>
        <Block size={[0.48, 0.85, 1.1]} position={[0, 0.425, 0]} material={{map: HT.wood('#5a3e28')}} />
        {[0.22, 0.5, 0.75].map((y) => (
          <Block key={y} size={[0.01, 0.015, 1.0]} position={[-0.245, y, 0]} material={{color: '#2a1c10'}} />
        ))}
        <Block size={[0.04, 0.7, 0.55]} position={[0.2, 1.3, 0]} material={{map: HT.glass('#3a4250')}} />
        <Block size={[0.18, 0.12, 0.14]} position={[0, 0.91, 0.3]} material={{map: textures.plastic('#2a2a2c')}} />
        <Shadow position={[0, 0, 0]} size={[0.9, 1.5]} />
      </group>
      {/* Door (right wall) */}
      <group position={[R.x1 - 0.02, 0, 1.15]} rotation={[0, -Math.PI / 2, 0]}>
        <Block size={[0.86, 2.05, 0.04]} position={[0, 1.025, 0]} material={{map: textures.door('#6a5a44')}} />
        <Block size={[1.0, 0.07, 0.05]} position={[0, 2.085, 0]} material={frameMat} />
        <Block size={[0.03, 0.03, 0.08]} position={[0.32, 1.0, 0.04]} material={{map: textures.metal('#a09880')}} />
      </group>
      {/* Pictures over the bed, laundry basket */}
      {[
        [-0.45, 1.55, 0.55, 0.4],
        [0.45, 1.6, 0.4, 0.5],
      ].map(([x, y, w, h], i) => (
        <group key={i} position={[x, y, R.back + 0.02]}>
          <Block size={[w + 0.05, h + 0.05, 0.02]} position={[0, 0, 0]} material={{color: '#2a2018'}} />
          <Block size={[w, h, 0.01]} position={[0, 0, 0.012]} material={i === 0 ? {map: HT.portrait()} : {map: HT.glass('#3a4a3a')}} />
        </group>
      ))}
      <mesh position={[R.x0 + 0.4, 0.22, 1.6]} material={usePS1Material({map: HT.wood('#8a7a5a')})}>
        <cylinderGeometry args={[0.2, 0.17, 0.44, 8, 1, true]} />
      </mesh>
      {/* Ceiling light (off) */}
      <mesh position={[0, R.H - 0.06, 0]} material={usePS1Material({map: HT.glass('#c8c0b0')})}>
        <cylinderGeometry args={[0.18, 0.1, 0.1, 8]} />
      </mesh>
    </group>
  );
};
