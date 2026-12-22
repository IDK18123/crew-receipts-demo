import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import {broadcastTexture, houseTextures as HT} from '../ps1/houseTextures';
import {textures} from '../ps1/textures';
import {hash, keyed} from '../timeline';
import type {Vec3} from '../types';
import {Block, Panel} from './blocks';

/**
 * Suburban living room at midnight (~3k triangles). Built for The Emergency
 * Broadcast but generic: TV, couch, curtains, a memorial photo and candle.
 *
 * Layout (metres): x -2.6..2.6, z -2.2 (TV wall) .. 2.2 (street-facing window
 * wall), ceiling 2.6. The window opening is x 0.4..2.0, y 0.9..2.15. The house
 * exterior (Suburb) wraps this room so the street is really outside.
 */
export const ROOM = {
  x0: -2.6,
  x1: 2.6,
  back: -2.2,
  front: 2.2,
  H: 2.6,
  win: {x0: 0.4, x1: 2.0, y0: 0.9, y1: 2.15},
  couch: {x: -0.5, z: 0.25, w: 2.0, d: 0.9, seat: 0.45},
  tv: {x: 0.3, screen: [0.3, 0.79, -1.69] as Vec3},
  console: {x: -2.42, z: -0.6},
  photo: [-2.47, 0.97, -0.78] as Vec3,
  candle: [-2.4, 0.86, -0.42] as Vec3,
};

export interface LivingRoomParams {
  /** TV screen states by frame; `light` drives screen brightness / flashing. */
  tv?: {light?: string; states: {at: number; mode: 'off' | 'static' | 'alert' | 'warning' | 'correction'}[]};
  /** Gap between the curtain panels (m) as [frame, gap] keys. ~1.4 = open, 0 = closed. */
  curtains?: [number, number][];
  /** Red light bleeding through the curtains, [frame, 0..1] keys. */
  curtainGlow?: [number, number][];
  /** Colour of what glows through the curtains / window. */
  glowColor?: string;
  /** Light id for the candle flame flicker. */
  candleLight?: string;
  /** Wall clock time at frame 0, HH:MM:SS. */
  clock?: string;
}

export const pleated = (w: number, h: number, folds: number, depth: number) => {
  const g = new THREE.PlaneGeometry(w, h, folds * 2, 6);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setZ(i, Math.sin(((x + w / 2) / w) * folds * Math.PI * 2) * depth);
  }
  g.computeVertexNormals();
  return g;
};

/** Contact shadow under furniture: a soft dark blob on the floor. */
export const Shadow: React.FC<{position: Vec3; size: [number, number]; opacity?: number}> = ({position, size, opacity = 0.55}) => {
  const mat = usePS1Material({map: textures.glow(), color: '#000000', transparent: true, opacity}, [opacity]);
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size[0], size[1]);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [size[0], size[1]]);
  return <mesh geometry={geo} material={mat} position={[position[0], 0.006, position[2]]} renderOrder={1} />;
};

export const Curtains: React.FC<{gap: number; glow: number; glowColor: string}> = ({gap, glow, glowColor}) => {
  const W = ROOM.win;
  const rail0 = W.x0 - 0.25, rail1 = W.x1 + 0.25;
  const cx = (W.x0 + W.x1) / 2;
  const half = (rail1 - rail0) / 2;
  const h = 2.3;
  const z = ROOM.front - 0.12;
  const fabric = usePS1Material({map: HT.curtain('#46505e'), side: THREE.DoubleSide});
  const glowMat = usePS1Material({map: textures.doorGlow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.2});
  glowMat.uniforms.uColor.value.set(glowColor).multiplyScalar(glow * 0.6);
  const geo = useMemo(() => pleated(1, h, 5, 0.035), []);
  const glowGeo = useMemo(() => new THREE.PlaneGeometry(1, h * 0.95), []);
  const lw = Math.max(0.24, cx - gap / 2 - rail0);
  const rw = Math.max(0.24, rail1 - (cx + gap / 2));
  // Bunched curtains get deeper folds.
  const depth = (w: number) => 1 + (half - w) / half;
  return (
    <group>
      <Block size={[rail1 - rail0 + 0.1, 0.03, 0.03]} position={[cx, 2.3, z]} material={{map: textures.metal('#3a342c')}} />
      <mesh geometry={geo} material={fabric} position={[rail0 + lw / 2, 2.28 - h / 2, z]} scale={[lw, 1, depth(lw)]} />
      <mesh geometry={geo} material={fabric} position={[rail1 - rw / 2, 2.28 - h / 2, z]} scale={[rw, 1, depth(rw)]} />
      {glow > 0.01 && (
        <>
          <mesh geometry={glowGeo} material={glowMat} position={[rail0 + lw / 2, 2.28 - h / 2, z - 0.06]} scale={[lw, 1, 1]} renderOrder={4} />
          <mesh geometry={glowGeo} material={glowMat} position={[rail1 - rw / 2, 2.28 - h / 2, z - 0.06]} scale={[rw, 1, 1]} renderOrder={4} />
        </>
      )}
    </group>
  );
};

const CRT: React.FC<{tv?: LivingRoomParams['tv']}> = ({tv}) => {
  const {frame, lightLevel} = useScene();
  const screen = usePS1Material({emissive: 1, fog: 0.1});
  const stat = textures.tvStatic();
  const state = [...(tv?.states ?? [])].reverse().find((s) => frame >= s.at)?.mode ?? 'off';
  const level = tv?.light ? lightLevel(tv.light) : 1;
  if (state === 'off') {
    screen.uniforms.map.value = HT.glass('#0c0e10');
    screen.uniforms.uColor.value.set('#ffffff');
    screen.uniforms.uEmissive.value = 0;
    screen.uniforms.uRepeat.value.set(1, 1);
    screen.uniforms.uOffset.value.set(0, 0);
  } else if (state === 'static') {
    screen.uniforms.map.value = stat;
    screen.uniforms.uColor.value.set('#b8bcc0');
    screen.uniforms.uEmissive.value = 1;
    screen.uniforms.uRepeat.value.set(1.4, 1.1);
    screen.uniforms.uOffset.value.set(hash(frame * 1.7), hash(frame * 2.9));
  } else {
    screen.uniforms.map.value = broadcastTexture(state, level > 0.72);
    // Kept well under full brightness: red should glow, not clip.
    screen.uniforms.uColor.value.setScalar(0.55 + 0.3 * Math.min(1, level));
    screen.uniforms.uEmissive.value = 1;
    screen.uniforms.uRepeat.value.set(1, 1);
    screen.uniforms.uOffset.value.set(0, 0);
  }
  const g = useMemo(() => ({screen: new THREE.PlaneGeometry(0.56, 0.42)}), []);
  const s = ROOM.tv.screen;
  return (
    <group>
      {/* Wooden TV cabinet + VCR */}
      <Block size={[1.15, 0.5, 0.45]} position={[ROOM.tv.x, 0.25, ROOM.back + 0.25]} material={{map: HT.wood('#4a3220')}} />
      <Block size={[1.05, 0.02, 0.02]} position={[ROOM.tv.x, 0.25, ROOM.back + 0.475]} material={{color: '#1a120a'}} />
      <Block size={[0.42, 0.08, 0.3]} position={[ROOM.tv.x - 0.25, 0.12, ROOM.back + 0.33]} material={{map: textures.plastic('#1c1c1e')}} />
      {/* CRT casing, bezel, screen, knobs, rabbit-ear antenna */}
      <Block size={[0.74, 0.58, 0.5]} position={[s[0], 0.5 + 0.29, ROOM.back + 0.27]} material={{map: textures.plastic('#2a2a2c')}} />
      <Block size={[0.66, 0.5, 0.02]} position={[s[0] - 0.03, s[1], s[2] + 0.018]} material={{map: textures.plastic('#161618')}} />
      <mesh geometry={g.screen} material={screen} position={[s[0] - 0.03, s[1], s[2] + 0.03]} />
      {[0.66, 0.74].map((y) => (
        <Block key={y} size={[0.03, 0.03, 0.02]} position={[s[0] + 0.32, y, s[2] + 0.02]} material={{color: '#8a8a88'}} />
      ))}
      {[-0.5, 0.5].map((a) => (
        <Block key={a} size={[0.008, 0.45, 0.008]} position={[s[0] + a * 0.15, 1.08 + 0.2, ROOM.back + 0.25]} rotation={[0, 0, a]} material={{color: '#9a9a9a'}} />
      ))}
      <Shadow position={[ROOM.tv.x, 0, ROOM.back + 0.3]} size={[1.5, 0.8]} />
    </group>
  );
};

const Couch: React.FC = () => {
  const c = ROOM.couch;
  const fab = {map: HT.upholstery('#3e4a3c')};
  const cush = {map: HT.upholstery('#465444')};
  const zb = c.z + c.d / 2;
  return (
    <group>
      <Block size={[c.w, 0.28, c.d]} position={[c.x, 0.2, c.z]} material={fab} />
      {/* Seat cushions */}
      {[-0.5, 0.5].map((k) => (
        <Block key={k} size={[c.w / 2 - 0.22, 0.12, c.d - 0.25]} position={[c.x + k * (c.w / 2 - 0.2), 0.39, c.z - 0.09]} material={cush} />
      ))}
      {/* Back + back cushions */}
      <Block size={[c.w, 0.55, 0.2]} position={[c.x, 0.6, zb - 0.1]} material={fab} />
      {[-0.5, 0.5].map((k) => (
        <Block key={`b${k}`} size={[c.w / 2 - 0.22, 0.36, 0.14]} position={[c.x + k * (c.w / 2 - 0.2), 0.62, zb - 0.26]} rotation={[0.12, 0, 0]} material={cush} />
      ))}
      {/* Arms */}
      {[-1, 1].map((k) => (
        <Block key={`a${k}`} size={[0.2, 0.32, c.d]} position={[c.x + k * (c.w / 2 - 0.1), 0.5, c.z]} material={fab} />
      ))}
      {/* A thrown cushion and a blanket over the arm */}
      <Block size={[0.36, 0.34, 0.12]} position={[c.x - 0.72, 0.58, c.z + 0.14]} rotation={[0.3, 0.3, 0.2]} material={{map: HT.upholstery('#7a5a34')}} />
      <Block size={[0.24, 0.05, c.d * 0.8]} position={[c.x + c.w / 2 - 0.1, 0.68, c.z]} material={{map: textures.cloth('#6a2e2a')}} />
      {[-1, 1].flatMap((kx) =>
        [-1, 1].map((kz) => (
          <Block key={`l${kx}${kz}`} size={[0.05, 0.06, 0.05]} position={[c.x + kx * (c.w / 2 - 0.08), 0.03, c.z + kz * (c.d / 2 - 0.08)]} material={{color: '#1a1210'}} />
        )),
      )}
      <Shadow position={[c.x, 0, c.z]} size={[c.w + 0.5, c.d + 0.5]} opacity={0.7} />
    </group>
  );
};

const CoffeeTable: React.FC = () => {
  const x = -0.5, z = -0.85;
  const mug = useMemo(() => new THREE.CylinderGeometry(0.04, 0.036, 0.09, 8), []);
  const mugMat = usePS1Material({map: textures.plastic('#8a8274')});
  return (
    <group>
      <Block size={[1.1, 0.05, 0.6]} position={[x, 0.42, z]} material={{map: HT.wood('#3e2a1a')}} />
      <Block size={[1.0, 0.02, 0.5]} position={[x, 0.12, z]} material={{map: HT.wood('#3e2a1a')}} />
      {[-1, 1].flatMap((kx) =>
        [-1, 1].map((kz) => <Block key={`${kx}${kz}`} size={[0.05, 0.4, 0.05]} position={[x + kx * 0.5, 0.2, z + kz * 0.25]} material={{map: HT.wood('#2e1e12')}} />),
      )}
      {/* Remote, magazines, a mug gone cold */}
      <Block size={[0.05, 0.02, 0.16]} position={[x + 0.25, 0.455, z + 0.05]} rotation={[0, 0.4, 0]} material={{color: '#141414'}} />
      <Block size={[0.22, 0.01, 0.28]} position={[x - 0.2, 0.45, z - 0.04]} rotation={[0, -0.2, 0]} material={{map: textures.paper(1)}} />
      <Block size={[0.22, 0.01, 0.28]} position={[x - 0.16, 0.46, z - 0.02]} rotation={[0, 0.15, 0]} material={{map: textures.paper(2)}} />
      <mesh geometry={mug} material={mugMat} position={[x + 0.38, 0.49, z - 0.12]} />
      <Block size={[0.9, 0.06, 0.4]} position={[x, 0.16, z]} material={{map: textures.paper(0)}} />
      <Shadow position={[x, 0, z]} size={[1.4, 0.9]} />
    </group>
  );
};

/** Console table with the framed photo, a memorial candle and dried flowers. */
const Memorial: React.FC<{candleLight?: string}> = ({candleLight}) => {
  const {lightLevel, frame} = useScene();
  const [cx, cz] = [ROOM.console.x, ROOM.console.z];
  const photoMat = usePS1Material({map: HT.portrait()});
  const flame = usePS1Material({emissive: 1, fog: 0.2});
  const halo = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.3});
  const wax = usePS1Material({map: textures.skin('#d8d0bc')});
  const glass = usePS1Material({color: '#8a2a18', transparent: true, opacity: 0.55, emissive: 0.4});
  const lv = candleLight ? lightLevel(candleLight) : 1;
  flame.uniforms.uColor.value.set('#ffd080').multiplyScalar(0.9 + lv * 0.2);
  halo.uniforms.uColor.value.set('#ff9a40').multiplyScalar(0.35 * lv);
  const g = useMemo(
    () => ({
      photo: new THREE.PlaneGeometry(0.2, 0.27),
      candle: new THREE.CylinderGeometry(0.035, 0.035, 0.1, 8),
      jar: new THREE.CylinderGeometry(0.045, 0.042, 0.12, 8, 1, true),
      flame: new THREE.ConeGeometry(0.012, 0.04, 5),
      halo: new THREE.PlaneGeometry(0.35, 0.35),
      vase: new THREE.CylinderGeometry(0.035, 0.05, 0.18, 6),
      stem: new THREE.BoxGeometry(0.005, 0.2, 0.005),
      bloom: new THREE.IcosahedronGeometry(0.025, 0),
    }),
    [],
  );
  const vaseMat = usePS1Material({map: textures.plastic('#4a5a6a')});
  const stemMat = usePS1Material({color: '#3a4024'});
  const bloomMat = usePS1Material({color: '#7a5a4a'});
  const sway = Math.sin(frame * 0.4) * 0.05 + (hash(Math.floor(frame / 3)) - 0.5) * 0.08;
  const [px, py, pz] = ROOM.photo;
  const [kx, ky, kz] = ROOM.candle;
  return (
    <group>
      <Block size={[0.36, 0.04, 1.15]} position={[cx, 0.8, cz]} material={{map: HT.wood('#3a2616')}} />
      {[-1, 1].flatMap((a) => [-1, 1].map((b) => <Block key={`${a}${b}`} size={[0.04, 0.78, 0.04]} position={[cx + a * 0.14, 0.39, cz + b * 0.53]} material={{map: HT.wood('#2a1a0e')}} />))}
      {/* Lace runner */}
      <Block size={[0.26, 0.004, 0.8]} position={[cx, 0.822, cz]} material={{map: textures.paper(0)}} />
      {/* Photo frame, angled into the room, with a black mourning ribbon */}
      <group position={[px, py, pz]} rotation={[0, Math.PI / 2 - 0.25, 0]}>
        <Block size={[0.26, 0.33, 0.025]} position={[0, 0, -0.012]} material={{map: HT.wood('#6a5030')}} />
        <mesh geometry={g.photo} material={photoMat} position={[0, 0, 0.002]} />
        <Block size={[0.03, 0.12, 0.004]} position={[0.1, 0.12, 0.004]} rotation={[0, 0, 0.75]} material={{color: '#060606'}} />
        <Block size={[0.03, 0.12, 0.004]} position={[0.1, 0.12, 0.005]} rotation={[0, 0, -0.75]} material={{color: '#060606'}} />
        <Block size={[0.02, 0.08, 0.04]} position={[0, -0.12, -0.04]} rotation={[0.5, 0, 0]} material={{color: '#2a1a0e'}} />
      </group>
      {/* Memorial candle in a red glass jar */}
      <mesh geometry={g.candle} material={wax} position={[kx, ky - 0.03, kz]} />
      <mesh geometry={g.jar} material={glass} position={[kx, ky - 0.02, kz]} renderOrder={3} />
      <mesh geometry={g.flame} material={flame} position={[kx, ky + 0.05, kz]} rotation={[0, 0, sway]} scale={[1, 0.85 + lv * 0.3, 1]} />
      <mesh geometry={g.halo} material={halo} position={[kx, ky + 0.06, kz]} rotation={[0, Math.PI / 2, 0]} renderOrder={5} />
      {/* Dried flowers */}
      <group position={[cx + 0.03, 0.82, cz + 0.42]}>
        <mesh geometry={g.vase} material={vaseMat} position={[0, 0.09, 0]} />
        {[-0.2, 0, 0.25].map((a, i) => (
          <group key={i} rotation={[a * 0.6, 0, a]}>
            <mesh geometry={g.stem} material={stemMat} position={[0, 0.27, 0]} />
            <mesh geometry={g.bloom} material={bloomMat} position={[0, 0.38, 0]} />
          </group>
        ))}
      </group>
      <Shadow position={[cx, 0, cz]} size={[0.6, 1.4]} />
    </group>
  );
};

const Clock: React.FC<{position: Vec3; clock: string}> = ({position, clock}) => {
  const {t} = useScene();
  const face = usePS1Material({map: textures.clockFace(), emissive: 0.1, alphaTest: 0.5});
  const hand = usePS1Material({color: '#101010'});
  const geo = useMemo(() => {
    const mk = (w: number, l: number) => {
      const g = new THREE.BoxGeometry(w, l, 0.006);
      g.translate(0, l / 2 - 0.01, 0);
      return g;
    };
    return {face: new THREE.PlaneGeometry(0.3, 0.3), hour: mk(0.016, 0.07), min: mk(0.01, 0.11), sec: mk(0.004, 0.12)};
  }, []);
  const [h, m, s] = clock.split(':').map(Number);
  const secs = h * 3600 + m * 60 + s + Math.floor(t);
  const a = (v: number) => -v * Math.PI * 2;
  return (
    <group position={position}>
      <Block size={[0.34, 0.34, 0.03]} position={[0, 0, -0.016]} material={{map: HT.wood('#2a1c10')}} />
      <mesh geometry={geo.face} material={face} position={[0, 0, 0.001]} />
      <mesh geometry={geo.hour} material={hand} position={[0, 0, 0.006]} rotation={[0, 0, a(((secs / 3600) % 12) / 12)]} />
      <mesh geometry={geo.min} material={hand} position={[0, 0, 0.01]} rotation={[0, 0, a(((secs / 60) % 60) / 60)]} />
      <mesh geometry={geo.sec} material={hand} position={[0, 0, 0.014]} rotation={[0, 0, a((secs % 60) / 60)]} />
    </group>
  );
};

const Bookshelf: React.FC<{position: Vec3; rotationY: number}> = ({position, rotationY}) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <Block size={[0.9, 1.9, 0.32]} position={[0, 0.95, 0]} material={{map: HT.wood('#3a2818')}} />
    {[0.25, 0.7, 1.15, 1.6].map((y) => (
      <Panel key={y} size={[0.82, 0.34]} position={[0, y + 0.18, 0.165]} material={{map: HT.books()}} tile={[0.82, 0.34]} />
    ))}
    <Shadow position={[0, 0, 0.1]} size={[1.2, 0.7]} />
  </group>
);

const FloorLamp: React.FC<{position: Vec3}> = ({position}) => {
  const g = useMemo(() => ({shade: new THREE.CylinderGeometry(0.15, 0.24, 0.3, 8, 1, true), pole: new THREE.CylinderGeometry(0.015, 0.015, 1.45, 5)}), []);
  const shade = usePS1Material({map: textures.paper(2), side: THREE.DoubleSide});
  const pole = usePS1Material({map: textures.metal('#2a2620')});
  return (
    <group position={position}>
      <mesh geometry={g.pole} material={pole} position={[0, 0.73, 0]} />
      <Block size={[0.3, 0.03, 0.3]} position={[0, 0.015, 0]} material={{map: textures.metal('#2a2620')}} />
      <mesh geometry={g.shade} material={shade} position={[0, 1.5, 0]} />
    </group>
  );
};

const Plant: React.FC<{position: Vec3}> = ({position}) => {
  const g = useMemo(() => ({pot: new THREE.CylinderGeometry(0.16, 0.12, 0.3, 8), leaf: new THREE.IcosahedronGeometry(0.22, 0)}), []);
  const pot = usePS1Material({map: HT.brick('#7a4a30')});
  const leaf = usePS1Material({map: HT.leaves('#2a3a22')});
  return (
    <group position={position}>
      <mesh geometry={g.pot} material={pot} position={[0, 0.15, 0]} />
      {[
        [0, 0.55, 0, 1.2],
        [0.12, 0.8, 0.05, 0.9],
        [-0.1, 0.9, -0.06, 0.8],
        [0.02, 1.1, 0.02, 0.7],
      ].map(([x, y, z, s], i) => (
        <mesh key={i} geometry={g.leaf} material={leaf} position={[x, y, z]} scale={[s, s * 1.3, s]} rotation={[i, i * 2, 0]} />
      ))}
      <Shadow position={[0, 0, 0]} size={[0.6, 0.6]} />
    </group>
  );
};

export const LivingRoom: React.FC<{params?: LivingRoomParams}> = ({params = {}}) => {
  const {frame} = useScene();
  const R = ROOM;
  const W = R.win;
  const depth = R.front - R.back;
  const midZ = (R.front + R.back) / 2;
  const width = R.x1 - R.x0;
  const wall = {map: HT.plaster('#5e5a48')};
  const gap = params.curtains ? keyed(params.curtains, frame) : 1.4;
  const glow = params.curtainGlow ? keyed(params.curtainGlow, frame) : 0;
  const winGlass = usePS1Material({map: HT.glass('#182030'), transparent: true, opacity: 0.18, fog: 0.3});
  const geoGlass = useMemo(() => new THREE.PlaneGeometry(W.x1 - W.x0, W.y1 - W.y0), []);
  const frameMat = {map: textures.plastic('#c8c4b8')};
  const wx = (W.x0 + W.x1) / 2;
  const wy = (W.y0 + W.y1) / 2;
  return (
    <group>
      {/* Floor, rug, ceiling */}
      <Panel size={[width, depth]} position={[0, 0, midZ]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.2, 1.2]} material={{map: textures.floorboards('#4a3222')}} />
      <Panel size={[2.6, 1.9]} position={[-0.45, 0.004, -0.6]} rotation={[-Math.PI / 2, 0, 0]} tile={[2.6, 1.9]} material={{map: HT.rug()}} />
      <Panel size={[width, depth]} position={[0, R.H, midZ]} rotation={[Math.PI / 2, 0, 0]} tile={[1, 1]} material={{map: textures.ceiling('#5a564c')}} />
      {/* Walls */}
      <Panel size={[depth, R.H]} position={[R.x0, R.H / 2, midZ]} rotation={[0, Math.PI / 2, 0]} tile={[1, 1]} material={wall} />
      <Panel size={[depth, R.H]} position={[R.x1, R.H / 2, midZ]} rotation={[0, -Math.PI / 2, 0]} tile={[1, 1]} material={wall} />
      <Panel size={[width, R.H]} position={[0, R.H / 2, R.back]} tile={[1, 1]} material={wall} />
      {/* Front wall, built around the window opening */}
      <Panel size={[W.x0 - R.x0, R.H]} position={[(R.x0 + W.x0) / 2, R.H / 2, R.front]} rotation={[0, Math.PI, 0]} tile={[1, 1]} material={wall} />
      <Panel size={[R.x1 - W.x1, R.H]} position={[(W.x1 + R.x1) / 2, R.H / 2, R.front]} rotation={[0, Math.PI, 0]} tile={[1, 1]} material={wall} />
      <Panel size={[W.x1 - W.x0, W.y0]} position={[wx, W.y0 / 2, R.front]} rotation={[0, Math.PI, 0]} tile={[1, 1]} material={wall} />
      <Panel size={[W.x1 - W.x0, R.H - W.y1]} position={[wx, (R.H + W.y1) / 2, R.front]} rotation={[0, Math.PI, 0]} tile={[1, 1]} material={wall} />
      {/* Window: reveal (through the wall to the facade), frame, mullions, sill, glass */}
      <Block size={[W.x1 - W.x0, 0.02, 0.17]} position={[wx, W.y0, R.front + 0.075]} material={frameMat} />
      <Block size={[W.x1 - W.x0, 0.02, 0.17]} position={[wx, W.y1, R.front + 0.075]} material={frameMat} />
      <Block size={[0.02, W.y1 - W.y0, 0.17]} position={[W.x0, wy, R.front + 0.075]} material={frameMat} />
      <Block size={[0.02, W.y1 - W.y0, 0.17]} position={[W.x1, wy, R.front + 0.075]} material={frameMat} />
      {/* Three-light picture window: mullions at the thirds, transom high (the middle stays clear). */}
      {[-1, 1].map((k) => (
        <Block key={`mu${k}`} size={[0.04, W.y1 - W.y0, 0.05]} position={[wx + (k * (W.x1 - W.x0)) / 3 / 2 * 1.0, wy, R.front + 0.1]} material={frameMat} />
      ))}
      <Block size={[W.x1 - W.x0, 0.04, 0.05]} position={[wx, W.y0 + (W.y1 - W.y0) * 0.8, R.front + 0.1]} material={frameMat} />
      <Block size={[W.x1 - W.x0 + 0.16, 0.035, 0.16]} position={[wx, W.y0 - 0.015, R.front - 0.06]} material={frameMat} />
      <mesh geometry={geoGlass} material={winGlass} position={[wx, wy, R.front + 0.11]} renderOrder={2} />
      {/* Radiator under the window */}
      <Block size={[1.0, 0.55, 0.1]} position={[wx, 0.4, R.front - 0.08]} material={{map: HT.garage('#9a968a')}} />
      <Curtains gap={gap} glow={glow} glowColor={params.glowColor ?? '#ff3a1a'} />

      {/* Skirting + crown moulding */}
      {[
        [0, R.back + 0.01, width, 0],
        [0, R.front - 0.01, width, 0],
      ].map(([x, z, w], i) => (
        <Block key={`sk${i}`} size={[w, 0.1, 0.02]} position={[x, 0.05, z]} material={{map: textures.plastic('#c0b8a8')}} />
      ))}
      {[R.x0 + 0.01, R.x1 - 0.01].map((x, i) => (
        <Block key={`sx${i}`} size={[0.02, 0.1, depth]} position={[x, 0.05, midZ]} material={{map: textures.plastic('#c0b8a8')}} />
      ))}
      <Block size={[width, 0.06, 0.04]} position={[0, R.H - 0.03, R.back + 0.02]} material={{map: textures.plastic('#c0b8a8')}} />

      <Couch />
      <CoffeeTable />
      <CRT tv={params.tv} />
      <Memorial candleLight={params.candleLight} />
      <Bookshelf position={[R.x0 + 0.17, 0, 1.15]} rotationY={Math.PI / 2} />
      <FloorLamp position={[R.x0 + 0.35, 0, -1.85]} />
      <Plant position={[R.x1 - 0.35, 0, -1.85]} />
      <Clock position={[R.tv.x, 1.95, R.back + 0.03]} clock={params.clock ?? '00:00:00'} />
      {/* Door to the hall */}
      <group position={[R.x1 - 0.02, 0, -0.6]} rotation={[0, -Math.PI / 2, 0]}>
        <Block size={[0.86, 2.05, 0.04]} position={[0, 1.025, 0]} material={{map: textures.door('#6a5a44')}} />
        <Block size={[1.0, 0.07, 0.05]} position={[0, 2.085, 0]} material={frameMat} />
      </group>
      {/* Pictures on the right wall */}
      {[
        [0.8, 1.55, 0.6, 0.45, 2],
        [1.6, 1.7, 0.35, 0.45, 1],
      ].map(([z, y, w, h, s], i) => (
        <group key={i} position={[R.x1 - 0.02, y, z]} rotation={[0, -Math.PI / 2, 0]}>
          <Block size={[w, h, 0.03]} position={[0, 0, 0]} material={{map: HT.wood('#2a1c10')}} />
          <Panel size={[w - 0.08, h - 0.08]} position={[0, 0, 0.017]} tile={[w - 0.08, h - 0.08]} material={{map: textures.paper(s)}} />
        </group>
      ))}
      {/* Ceiling light (off) */}
      <Block size={[0.4, 0.08, 0.4]} position={[-0.3, R.H - 0.04, 0]} material={{map: textures.plastic('#b8b4a8')}} />
    </group>
  );
};
