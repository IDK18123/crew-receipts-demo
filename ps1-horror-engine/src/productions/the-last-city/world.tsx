import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../../engine/context';
import {makeTexture, textures} from '../../engine/ps1/textures';
import {factoryTextures as FT} from '../../engine/ps1/factoryTextures';
import {Block, Panel} from '../../engine/environments/blocks';
import type {Vec3} from '../../engine/types';
import {Creature009, type CreatureState} from './creature';
import {cityTex as CT} from './textures';

/**
 * 009 THE LAST CITY: one world, built from modules (LostPolygon Studios).
 *
 * City coordinates: north is -Z. The perimeter wall's inner face runs along z = -300, the gate is
 * at x = 0, the field and the ridges lie beyond it. District 6's towers fill z -40..-270. The
 * protagonist's apartment and the observation room are hollowed out of real buildings at their
 * real positions, so their windows look at the real city. The power station and the greenhouse
 * (memories) are separate rooms far to the east.
 */

export type CityModule = 'city' | 'street' | 'wall' | 'field' | 'apartment' | 'obs' | 'station' | 'greenhouse' | 'farewell';

export const CITY = {
  wallZ: -300,
  wallH: 34,
  wallT: 10,
  gateW: 16,
  gateH: 12,
  ramp: {x: 0, z: -232},
  street: {x: -30, w: 12},
  apt: {x0: -50, x1: -44.5, z0: -126.85, z1: -122, y: 24, h: 2.7, door: -46.2},
  aptTower: {x0: -56, x1: -40, z0: -127, z1: -113},
  obsTower: {x0: 24, x1: 44, z0: -262, z1: -248, h: 82},
  obs: {x0: 25, x1: 43, z0: -261.4, z1: -252.2, y: 78, h: 3.4, doorX: 30.4},
  station: [1000, 0, 0] as Vec3,
  greenhouse: [3000, 0, 0] as Vec3,
  display: {x: -30, y: 7.2, z: -96},
};

export interface Bus {
  x: number;
  z: number;
  y?: number;
  /** Heading in radians (0 = driving toward -Z). */
  rot: number;
  /** Distance driven (wheel spin). */
  dist: number;
  lights: number;
  /** Door open 0..1. */
  door?: number;
  sign?: string;
}

export interface Paper {p: Vec3; r: Vec3; w: number; h: number; tex: 'letter' | 'envelope' | 'selected' | 'blank'}

export interface CityParams {
  show: CityModule[];
  /** Night (lit windows, lamps) vs day. */
  night?: boolean;
  /** Per-tower window light level (0 off .. 1 on) at a frame. Default: all on at night. */
  windows?: (f: number, tower: number, x: number, z: number) => number;
  /** Display clock text at a frame, e.g. '23:59'. */
  clock?: (f: number) => string;
  /** Display content override (relocation list etc.). */
  displayMode?: (f: number) => 'blackout' | 'relocation' | 'assignment' | 'off';
  /** Suitcases left standing in the field: [x, z, rotY]. */
  leftCases?: [number, number, number][];
  /** Gate opening 0..1. */
  gate?: (f: number) => number;
  buses?: (f: number) => Bus[];
  creature?: (f: number) => CreatureState | null;
  /** Ground tremble amplitude (metres) for the observation room's loose objects and dust. */
  tremble?: (f: number) => number;
  /** Apartment: letters on the desk (count), door opening 0..1, envelope on the corridor floor. */
  letters?: number;
  aptDoor?: (f: number) => number;
  envelopeOnFloor?: (f: number) => boolean;
  /** Apartment: morning light. */
  morning?: boolean;
  /** Station: terminal screen state. */
  terminal?: (f: number) => 'grid' | 'query' | 'result';
  /** Warm memory version of a set. */
  memory?: boolean;
  /** Street lamps level (0..1) at a frame. */
  lamps?: (f: number) => number;
  /** Paper held in a scene (letters, the envelope, the card): world placement per frame. */
  papers?: (f: number) => Paper[];
  /** Desk letters count per frame (overrides `letters`). */
  lettersAt?: (f: number) => number;
  /** Wall searchlights level at a frame. */
  wallLights?: (f: number) => number;
}

// ---------------------------------------------------------------- deterministic layout

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface Tower {
  i: number;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  tone: number;
}

/** District 6: towers on a grid, leaving the avenue (bus route), the street and the wall zone clear. */
export const TOWERS: Tower[] = (() => {
  const out: Tower[] = [];
  let i = 0;
  for (let gx = -7; gx <= 7; gx++) {
    for (let gz = 0; gz < 10; gz++) {
      const x = gx * 25 + (hash(gx * 7 + gz) - 0.5) * 3;
      const z = -52 - gz * 23 + (hash(gx + gz * 13) - 0.5) * 2;
      const w = 14 + Math.floor(hash(i * 3 + 1) * 3) * 2;
      const d = 11 + Math.floor(hash(i * 3 + 2) * 2) * 2;
      if (Math.abs(x) - w / 2 < 11) continue; // avenue
      if (Math.abs(x - CITY.street.x) - w / 2 < CITY.street.w / 2 + 1 && z > -215) continue; // street
      if (z - d / 2 < -278) continue; // wall zone
      if (Math.abs(x - 34) - w / 2 < 14 && Math.abs(z + 255) - d / 2 < 12) continue; // the old control tower
      const ap = CITY.aptTower;
      if (Math.abs(x - (ap.x0 + ap.x1) / 2) < 20 && Math.abs(z - (ap.z0 + ap.z1) / 2) < 16) continue; // apartment tower slot
      const h = 24 + Math.floor(hash(i * 5 + 3) * 12) * 3.5;
      out.push({i, x, z, w, d, h, tone: hash(i * 11)});
      i++;
    }
  }
  // The protagonist's tower.
  const ap = CITY.aptTower;
  out.push({i: i++, x: (ap.x0 + ap.x1) / 2, z: (ap.z0 + ap.z1) / 2, w: ap.x1 - ap.x0, d: ap.z1 - ap.z0, h: 45, tone: 0.4});
  return out;
})();
export const APT_TOWER = TOWERS.length - 1;

// ---------------------------------------------------------------- towers

const TowerBox: React.FC<{t: Tower; lit: number; night: boolean; hollow?: {y0: number; y1: number}}> = ({t, lit, night, hollow}) => {
  const floors = Math.round(t.h / 3);
  const conc = useMemo(() => CT.facade(t.tone, floors, Math.round(t.w / 2.5)), [t.tone, floors, t.w]);
  const concD = useMemo(() => CT.facade(t.tone, floors, Math.round(t.d / 2.5)), [t.tone, floors, t.d]);
  const winW = useMemo(() => CT.windows(t.i * 2, floors, Math.round(t.w / 2.5)), [t.i, floors, t.w]);
  const winD = useMemo(() => CT.windows(t.i * 2 + 1, floors, Math.round(t.d / 2.5)), [t.i, floors, t.d]);
  const mF = usePS1Material({map: conc}, [conc]);
  const mS = usePS1Material({map: concD}, [concD]);
  const roof = usePS1Material({map: textures.concrete('#3e3d3a')});
  const gW = usePS1Material({map: winW, transparent: true, additive: true, emissive: 1, flat: true, fog: 0.55, depthWrite: false}, [winW]);
  const gD = usePS1Material({map: winD, transparent: true, additive: true, emissive: 1, flat: true, fog: 0.55, depthWrite: false}, [winD]);
  const k = night ? lit : 0;
  gW.uniforms.uColor.value.setRGB(1, 0.86, 0.6).multiplyScalar(k);
  gD.uniforms.uColor.value.setRGB(1, 0.86, 0.6).multiplyScalar(k);
  const box = useMemo(() => new THREE.BoxGeometry(t.w, t.h, t.d), [t.w, t.h, t.d]);
  // Materials per face: +x, -x, +y, -y, +z, -z.
  const mats = useMemo(() => [mS, mS, roof, roof, mF, mF], [mS, mF, roof]);
  const plane = (w: number, h: number) => new THREE.PlaneGeometry(w, h);
  const pW = useMemo(() => plane(t.w, t.h), [t.w, t.h]);
  const pD = useMemo(() => plane(t.d, t.h), [t.d, t.h]);
  const e = 0.06;
  return (
    <group position={[t.x, 0, t.z]}>
      {hollow ? (
        <>
          <mesh material={mats} position={[0, (hollow.y0 - 0.04) / 2, 0]} scale={[1, (hollow.y0 - 0.04) / t.h, 1]} geometry={box} />
          <mesh material={mats} position={[0, (hollow.y1 + 0.04 + t.h) / 2, 0]} scale={[1, (t.h - hollow.y1 - 0.04) / t.h, 1]} geometry={box} />
        </>
      ) : (
        <mesh material={mats} position={[0, t.h / 2, 0]} geometry={box} />
      )}
      {k > 0.001 && (
        <>
          <mesh geometry={pW} material={gW} position={[0, t.h / 2, t.d / 2 + e]} />
          <mesh geometry={pW} material={gW} position={[0, t.h / 2, -t.d / 2 - e]} rotation={[0, Math.PI, 0]} />
          <mesh geometry={pD} material={gD} position={[t.w / 2 + e, t.h / 2, 0]} rotation={[0, Math.PI / 2, 0]} />
          <mesh geometry={pD} material={gD} position={[-t.w / 2 - e, t.h / 2, 0]} rotation={[0, -Math.PI / 2, 0]} />
        </>
      )}
      {/* Roof clutter: water tank, vents, an aerial */}
      <Block size={[3, 2.4, 3]} position={[t.w * 0.22, t.h + 1.2, -t.d * 0.15]} material={{map: textures.metal('#4a4c4a')}} />
      <Block size={[1.2, 1.4, 1.2]} position={[-t.w * 0.3, t.h + 0.7, t.d * 0.2]} material={{map: textures.metal('#3a3c3a')}} />
      <Block size={[0.12, 6, 0.12]} position={[-t.w * 0.1, t.h + 3, -t.d * 0.3]} material={{color: '#2a2a2a'}} />
    </group>
  );
};

// ---------------------------------------------------------------- the public display

export const BlackoutDisplay: React.FC<{params: CityParams; position: Vec3; rotY?: number; scale?: number}> = ({params, position, rotY = 0, scale = 1}) => {
  const {frame} = useScene();
  const mode = params.displayMode?.(frame) ?? 'blackout';
  const clock = params.clock?.(frame) ?? '23:58';
  const tex = mode === 'off' ? null : mode === 'relocation' ? CT.relocationBoard(Math.floor(frame / 45) % 4) : mode === 'assignment' ? CT.assignmentBoard(Math.floor(frame / 40) % 3) : CT.blackoutBoard(clock);
  const screen = usePS1Material({map: tex ?? CT.darkScreen(), emissive: mode === 'off' ? 0 : 1, fog: 0.5}, [tex]);
  const frameM = usePS1Material({map: textures.metal('#2e302e')});
  return (
    <group position={position} rotation={[0, rotY, 0]} scale={scale}>
      <Block size={[6.4, 3.8, 0.4]} position={[0, 0, -0.22]} material={{map: textures.metal('#2e302e')}} />
      <mesh material={screen} position={[0, 0, 0.0]}>
        <planeGeometry args={[6, 3.4]} />
      </mesh>
      <mesh material={frameM} position={[0, -3.9, -0.3]}>
        <boxGeometry args={[0.35, 4.2, 0.35]} />
      </mesh>
      {/* Camera on top */}
      <Block size={[0.5, 0.3, 0.7]} position={[2.6, 2.1, 0.1]} material={{map: textures.plastic('#b8b4a8')}} />
    </group>
  );
};

// ---------------------------------------------------------------- street furniture

const Pole: React.FC<{x: number; z: number; h?: number; lamp?: number; night: boolean}> = ({x, z, h = 8, lamp = 1, night}) => {
  const head = usePS1Material({color: '#ffd9a0', emissive: 1, fog: 0.4});
  head.uniforms.uColor.value.set(night ? '#ffd9a0' : '#5a5a56').multiplyScalar(night ? lamp : 1);
  return (
    <group position={[x, 0, z]}>
      <Block size={[0.22, h, 0.22]} position={[0, h / 2, 0]} material={{map: textures.metal('#3a3a38')}} />
      <Block size={[1.6, 0.12, 0.14]} position={[x < CITY.street.x ? 0.7 : -0.7, h - 0.2, 0]} material={{map: textures.metal('#3a3a38')}} />
      <mesh material={head} position={[x < CITY.street.x ? 1.4 : -1.4, h - 0.35, 0]}>
        <boxGeometry args={[0.5, 0.18, 0.3]} />
      </mesh>
      {/* Wire insulators */}
      <Block size={[1.2, 0.08, 0.08]} position={[0, h + 0.3, 0]} material={{color: '#222'}} />
    </group>
  );
};

/** A sagging overhead wire between two points (a few straight segments). */
const Wire: React.FC<{a: Vec3; b: Vec3; sag?: number}> = ({a, b, sag = 0.8}) => {
  const geo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      pts.push(new THREE.Vector3(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - Math.sin(Math.PI * u) * sag, a[2] + (b[2] - a[2]) * u));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [a, b, sag]);
  const mat = useMemo(() => new THREE.LineBasicMaterial({color: '#0e0f10'}), []);
  return <primitive object={new THREE.Line(geo, mat)} />;
};

const SirenHorn: React.FC<{position: Vec3; rotY?: number}> = ({position, rotY = 0}) => (
  <group position={position} rotation={[0, rotY, 0]}>
    <Block size={[0.3, 3, 0.3]} position={[0, 1.5, 0]} material={{map: textures.metal('#4a4a46')}} />
    {[-0.55, 0, 0.55].map((dx) => (
      <mesh key={dx} position={[dx, 3.2, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.24, 0.08, 0.8, 6, 1, true]} />
        <meshBasicMaterial color="#3a3a36" side={THREE.DoubleSide} />
      </mesh>
    ))}
  </group>
);

const Camera: React.FC<{position: Vec3; rotY?: number}> = ({position, rotY = 0}) => (
  <group position={position} rotation={[0, rotY, 0]}>
    <Block size={[0.08, 0.5, 0.08]} position={[0, -0.25, 0]} material={{color: '#2a2a2a'}} />
    <Block size={[0.26, 0.2, 0.5]} position={[0, -0.5, 0.15]} rotation={[0.35, 0, 0]} material={{map: textures.plastic('#c0bcb0')}} />
  </group>
);

const Street: React.FC<{params: CityParams}> = ({params}) => {
  const {frame} = useScene();
  const night = !!params.night;
  const lamp = params.lamps?.(frame) ?? 1;
  const S = CITY.street;
  const poles = [-50, -72, -94, -116, -138, -160, -182];
  return (
    <group>
      {/* Pavements and kerbs either side of the street */}
      {[-1, 1].map((s) => (
        <Panel key={s} size={[3, 170]} position={[S.x + s * (S.w / 2 + 1.5), 0.12, -125]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.5, 1.5]} material={{map: textures.tiles('#5a5954', '#4c4b47')}} />
      ))}
      {[-1, 1].map((s) => (
        <Block key={`k${s}`} size={[0.25, 0.14, 170]} position={[S.x + s * (S.w / 2), 0.07, -125]} material={{map: textures.concrete('#6a6862')}} />
      ))}
      {/* Road markings */}
      {Array.from({length: 24}, (_, i) => (
        <Panel key={`m${i}`} size={[0.15, 2.5]} position={[S.x, 0.015, -44 - i * 7]} rotation={[-Math.PI / 2, 0, 0]} material={{color: '#9a9682', layer: -1}} />
      ))}
      {poles.map((z, i) => (
        <Pole key={z} x={S.x + (i % 2 ? 1 : -1) * (S.w / 2 + 0.6)} z={z} lamp={lamp} night={night} />
      ))}
      {/* Overhead wires along the street and across it */}
      {[-1, 1].map((s) => (
        <Wire key={`w${s}`} a={[S.x + s * (S.w / 2 + 0.6), 8.3, -40]} b={[S.x + s * (S.w / 2 + 0.6), 8.3, -190]} sag={0.4} />
      ))}
      {poles.map((z) => (
        <Wire key={`x${z}`} a={[S.x - S.w / 2 - 0.6, 8.3, z]} b={[S.x + S.w / 2 + 0.6, 8.3, z + 3]} sag={0.9} />
      ))}
      {/* Gantry with the public display across the street */}
      <Block size={[S.w + 2, 0.4, 0.4]} position={[S.x, 9.3, CITY.display.z - 0.3]} material={{map: textures.metal('#30322f')}} />
      {[-1, 1].map((s) => (
        <Block key={`g${s}`} size={[0.4, 9.3, 0.4]} position={[S.x + s * (S.w / 2 + 1), 4.65, CITY.display.z - 0.3]} material={{map: textures.metal('#30322f')}} />
      ))}
      <BlackoutDisplay params={params} position={[CITY.display.x, CITY.display.y, CITY.display.z]} />
      {/* Government notices, cameras, a ration kiosk, a tram shelter */}
      {[-58, -103, -147].map((z, i) => (
        <Panel key={`n${z}`} size={[1.6, 2.2]} position={[S.x - S.w / 2 - 3.02 + 0.01, 2.1, z]} rotation={[0, Math.PI / 2, 0]} material={{map: CT.notice(i), layer: -1}} />
      ))}
      {[-66, -120, -170].map((z, i) => (
        <Camera key={`c${z}`} position={[S.x + (i % 2 ? 1 : -1) * (S.w / 2 + 3), 6, z]} rotY={i % 2 ? -Math.PI / 2 : Math.PI / 2} />
      ))}
      <group position={[S.x + S.w / 2 + 1.6, 0, -84]}>
        <Block size={[2.4, 2.6, 0.12]} position={[0, 1.3, -0.9]} material={{map: textures.metal('#3e423e')}} />
        <Block size={[2.6, 0.12, 2]} position={[0, 2.66, 0]} material={{map: textures.metal('#3e423e')}} />
        <Block size={[2.2, 0.08, 0.5]} position={[0, 0.5, -0.5]} material={{map: textures.metal('#555')}} />
        <Panel size={[1.4, 0.4]} position={[0, 2.35, 0.95]} material={{map: CT.sign(['TRAM 6', 'DISTRICT LINE'], '#c8c2a8', '#1a1a18'), layer: -1}} />
      </group>
      <SirenHorn position={[S.x - S.w / 2 - 2.2, 0, -128]} rotY={Math.PI / 2} />
    </group>
  );
};

// ---------------------------------------------------------------- the wall, gate, ramp, field

/** Ramp pitch: the cutting drops 4 m over 34 m from the avenue (z -232) to the depot portal (z -198). */
export const RAMP_A = Math.atan2(4, 34);
/** Road height at z on the avenue / ramp (buses ride it). */
export const roadY = (z: number) => (z > -232 && z < -198 ? (-4 * (z + 232)) / 34 : z >= -198 ? -4 : 0);

/** City ground: one slab with a hole cut for the depot ramp. */
const Ground: React.FC = () => {
  const pieces: [number, number, number, number][] = [
    // x0, x1, z0, z1
    [-450, 450, -198, 150],
    [-450, 450, -300, -232],
    [-450, -5.8, -232, -198],
    [5.8, 450, -232, -198],
  ];
  return (
    <>
      {pieces.map(([x0, x1, z0, z1], i) => (
        <Panel key={i} size={[x1 - x0, z1 - z0]} position={[(x0 + x1) / 2, 0, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} tile={[5, 5]} material={{map: textures.concrete('#3a3934')}} density={0.1} />
      ))}
    </>
  );
};


const Wall: React.FC<{params: CityParams}> = ({params}) => {
  const {frame} = useScene();
  const W = CITY;
  const open = params.gate?.(frame) ?? 0;
  const light = params.wallLights?.(frame) ?? 1;
  const conc = {map: CT.wallConcrete()};
  const half = W.gateW / 2;
  const span = 620;
  const z = W.wallZ - W.wallT / 2;
  const beam = usePS1Material({map: textures.glow(), color: '#c8d4dc', transparent: true, additive: true, emissive: 1, flat: true, fog: 0.3, depthWrite: false});
  beam.uniforms.uColor.value.set('#b4c2cc').multiplyScalar(0.35 * light);
  const lampM = usePS1Material({color: '#e8f0f4', emissive: 1, fog: 0.2});
  lampM.uniforms.uColor.value.set('#e8f0f4').multiplyScalar(0.2 + 0.8 * light);
  return (
    <group>
      {/* Two wall runs either side of the gate, and the lintel over it */}
      {[-1, 1].map((s) => (
        <Block key={s} size={[span - half, W.wallH, W.wallT]} position={[s * (half + (span - half) / 2), W.wallH / 2, z]} material={conc} />
      ))}
      <Block size={[W.gateW, W.wallH - W.gateH, W.wallT]} position={[0, (W.wallH + W.gateH) / 2, z]} material={conc} />
      {/* Buttresses on the inner face */}
      {Array.from({length: 25}, (_, i) => -300 + i * 25).map((x) =>
        Math.abs(x) < 14 ? null : <Block key={`b${x}`} size={[3, W.wallH - 4, 3]} position={[x, (W.wallH - 4) / 2, W.wallZ + 1.5]} material={conc} />,
      )}
      {/* Parapet, watchtowers with searchlights */}
      <Block size={[span * 2, 1.4, 1]} position={[0, W.wallH + 0.7, W.wallZ - 0.5]} material={conc} />
      {[-240, -140, -60, 60, 140, 240].map((x) => (
        <group key={`t${x}`} position={[x, W.wallH, z]}>
          <Block size={[4, 7, 4]} position={[0, 3.5, 0]} material={conc} />
          <Block size={[5, 2.4, 5]} position={[0, 8.2, 0]} material={{map: CT.towerCab()}} />
          <Block size={[5.6, 0.4, 5.6]} position={[0, 9.6, 0]} material={{map: textures.metal('#2a2c2a')}} />
          <mesh material={lampM} position={[0, 8.6, -2.7]}>
            <boxGeometry args={[0.8, 0.6, 0.4]} />
          </mesh>
          <mesh material={beam} position={[0, 2, -40]} rotation={[-Math.PI / 2 + 0.22, 0, 0]}>
            <coneGeometry args={[9, 78, 10, 1, true]} />
          </mesh>
        </group>
      ))}
      {/* Gate: two steel leaves sliding into the wall */}
      {[-1, 1].map((s) => (
        <group key={`gl${s}`} position={[s * (half / 2 + open * (half + 0.2)), 0, W.wallZ - 1.5]}>
          <Block size={[half, W.gateH, 1.2]} position={[0, W.gateH / 2, 0]} material={{map: FT.steel('#4e524e')}} />
          {[2.5, 6, 9.5].map((y) => (
            <Block key={y} size={[half, 0.3, 1.3]} position={[0, y, 0]} material={{map: FT.hazard()}} />
          ))}
        </group>
      ))}
      <Panel size={[10, 1.6]} position={[0, W.gateH + 2.2, W.wallZ + 0.02]} material={{map: CT.sign(['PERIMETER GATE 1', 'AUTHORISED VEHICLES ONLY'], '#b8b29a', '#161614'), layer: -1}} />
      {/* Floodlights on the inner face over the gate */}
      {[-1, 1].map((s) => (
        <mesh key={`fl${s}`} material={lampM} position={[s * 11, W.gateH + 4, W.wallZ + 0.6]}>
          <boxGeometry args={[1.2, 0.7, 0.6]} />
        </mesh>
      ))}
      {/* The garage ramp: a cutting down into the ground with a portal */}
      <group position={[CITY.ramp.x, 0, CITY.ramp.z]}>
        {/* Retaining walls (inner faces), parapets, the portal at the low (south) end */}
        {[-1, 1].map((s) => (
          <group key={`rw${s}`}>
            <Block size={[0.8, 5.6, 34]} position={[s * 5.4, -1.6, 17]} material={conc} />
          </group>
        ))}
        <Block size={[12, 4.5, 2]} position={[0, 3.75, 35]} material={conc} />
        <Block size={[12, 6, 6]} position={[0, -1.5, 39]} material={conc} />
        <Panel size={[10, 5.5]} position={[0, -1.25, 34.02]} rotation={[0, Math.PI, 0]} material={{color: '#050505', emissive: 0}} />
        <Panel size={[10, 34.24]} position={[0, -2, 17]} rotation={[-Math.PI / 2 + RAMP_A, 0, 0]} tile={[3, 3]} material={{map: textures.concrete('#3a3a36')}} />
        <Panel size={[7, 1.1]} position={[0, 4.6, 33.98]} rotation={[0, Math.PI, 0]} material={{map: CT.sign(['MUNICIPAL TRANSPORT', 'DEPOT B'], '#9e9a86', '#161614'), layer: -1}} />
        {/* Portal lamps */}
        {[-1, 1].map((s) => (
          <mesh key={`pl${s}`} material={lampM} position={[s * 4, 1.9, 33.6]}>
            <boxGeometry args={[0.6, 0.3, 0.3]} />
          </mesh>
        ))}
      </group>
      {/* Avenue from the ramp to the gate */}
      <Panel size={[16, 68]} position={[0, 0.02, -266]} rotation={[-Math.PI / 2, 0, 0]} tile={[4, 4]} material={{map: textures.concrete('#34332f'), layer: 1}} />
    </group>
  );
};

const Field: React.FC = () => {
  const ridge = useMemo(() => {
    // Low ridges and distant hills: displaced strips.
    const g = new THREE.PlaneGeometry(2400, 900, 60, 24);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const d = (y + 450) / 900; // local +y maps to world -z after the rotation: 0 near .. 1 far
      const h = Math.max(0, d - 0.25) * (18 + 38 * Math.sin(x * 0.004 + 1.3) * Math.sin(x * 0.0021 + 0.4) + 22 * Math.sin(x * 0.011)) + (hash(i) - 0.5) * 2;
      p.setZ(i, Math.max(0, h));
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const ground = usePS1Material({map: CT.fieldGround(), repeat: [60, 24], fog: 1});
  return (
    <group>
      <Panel size={[1400, 340]} position={[0, 0, -480]} rotation={[-Math.PI / 2, 0, 0]} tile={[8, 8]} material={{map: CT.fieldGround()}} density={0.08} />
      <mesh geometry={ridge} material={ground} position={[0, -0.5, -1050]} rotation={[-Math.PI / 2, 0, 0]} />
      {/* A dirt track from the gate to the drop-off point */}
      <Panel size={[9, 90]} position={[0, 0.03, -350]} rotation={[-Math.PI / 2, 0, 0]} tile={[3, 3]} material={{map: CT.track(), layer: -1}} />
      {/* Dead posts of an old fence line across the field */}
      {Array.from({length: 30}, (_, i) => -290 + i * 20).map((x) => (
        <Block key={x} size={[0.25, 1.6, 0.25]} position={[x, 0.8, -420 + Math.sin(x) * 3]} rotation={[0, 0, (hash(x) - 0.5) * 0.4]} material={{color: '#1e1c18'}} />
      ))}
    </group>
  );
};

// ---------------------------------------------------------------- buses

export const BusMesh: React.FC<{b: Bus}> = ({b}) => {
  const body = usePS1Material({map: CT.busSide(b.sign ?? 'RELOCATION SERVICE')});
  const plain = usePS1Material({map: textures.metal('#5e6458')});
  const glass = usePS1Material({map: CT.busGlass(), fog: 0.8});
  const tyre = usePS1Material({map: textures.plastic('#141414')});
  const head = usePS1Material({color: '#fff0d0', emissive: 1, fog: 0.2});
  head.uniforms.uColor.value.set('#fff0d0').multiplyScalar(0.15 + 0.85 * b.lights);
  const tail = usePS1Material({color: '#8a2a20', emissive: 1, fog: 0.2});
  tail.uniforms.uColor.value.set('#b03a28').multiplyScalar(0.2 + 0.8 * b.lights);
  const beam = usePS1Material({map: textures.glow(), color: '#fff0d0', transparent: true, additive: true, emissive: 1, flat: true, fog: 0.4, depthWrite: false});
  beam.uniforms.uColor.value.set('#ffe8c0').multiplyScalar(0.28 * b.lights);
  const L = 11.5, Wd = 2.5, H = 3.1, wr = 0.5;
  const spin = -b.dist / wr;
  const door = b.door ?? 0;
  // Bus local frame: front toward -z. Materials per face for the body box: +x,-x,+y,-y,+z,-z.
  const mats = useMemo(() => [body, body, plain, plain, plain, glass], [body, plain, glass]);
  return (
    <group position={[b.x, b.y ?? 0, b.z]} rotation={[0, b.rot, 0]}>
      <mesh material={mats} position={[0, wr + H / 2 + 0.05, 0]}>
        <boxGeometry args={[Wd, H, L]} />
      </mesh>
      {/* Doors: front right, sliding back when open */}
      <Block size={[0.06, 2.2, 1.0]} position={[Wd / 2 + 0.03, wr + 1.25, -L / 2 + 1.4 + door * 1.0]} material={{map: CT.busGlass()}} />
      {door > 0.05 && <Panel size={[0.9 * door, 2.1]} position={[Wd / 2 + 0.005, wr + 1.2, -L / 2 + 1.4]} rotation={[0, Math.PI / 2, 0]} material={{color: '#2a2820', emissive: 0.3, layer: -1}} />}
      {[-1, 1].map((s) =>
        [-L / 2 + 2.2, L / 2 - 2.4].map((zz) => (
          <mesh key={`${s}${zz}`} material={tyre} position={[s * (Wd / 2 - 0.15), wr, zz]} rotation={[spin, 0, Math.PI / 2]}>
            <cylinderGeometry args={[wr, wr, 0.32, 10]} />
          </mesh>
        )),
      )}
      {[-1, 1].map((s) => (
        <group key={`hl${s}`}>
          <mesh material={head} position={[s * 0.85, wr + 0.55, -L / 2 - 0.03]}>
            <boxGeometry args={[0.32, 0.22, 0.05]} />
          </mesh>
          <mesh material={tail} position={[s * 0.95, wr + 0.7, L / 2 + 0.03]}>
            <boxGeometry args={[0.24, 0.32, 0.05]} />
          </mesh>
        </group>
      ))}
      {b.lights > 0.05 && (
        <mesh material={beam} position={[0, wr + 0.4, -L / 2 - 9]} rotation={[Math.PI / 2 + 0.06, 0, 0]}>
          <coneGeometry args={[3.2, 18, 10, 1, true]} />
        </mesh>
      )}
      <Panel size={[1.8, 0.35]} position={[0, wr + H - 0.25, -L / 2 - 0.04]} rotation={[0, Math.PI, 0]} material={{map: CT.sign([b.sign === 'DISTRICT 6' ? 'DISTRICT 6' : 'RELOCATION'], '#1a1a16', '#e8c070', 96, 18), emissive: 0.8, layer: -1}} />
    </group>
  );
};

// ---------------------------------------------------------------- interiors in place

/** The protagonist's apartment: floor 8 of his tower, window facing north over the city. */
const Apartment: React.FC<{params: CityParams}> = ({params}) => {
  const {frame} = useScene();
  const A = CITY.apt;
  const T = CITY.aptTower;
  const y = A.y;
  const door = params.aptDoor?.(frame) ?? 0;
  const env = params.envelopeOnFloor?.(frame) ?? false;
  const wall = {map: CT.aptWall()};
  const cx = (A.x0 + A.x1) / 2, cz = (A.z0 + A.z1) / 2;
  const W = A.x1 - A.x0, D = A.z1 - A.z0;
  const corr = {z0: A.z1, z1: A.z1 + 2.2};
  const n = params.lettersAt ? params.lettersAt(frame) : params.letters ?? 0;
  const winX0 = cx - 1.1, winX1 = cx + 1.1, winY0 = y + 0.95, winY1 = y + 2.2;
  return (
    <group>
      {/* Floor slab, ceiling */}
      <Panel size={[W, D]} position={[cx, y + 0.002, cz]} rotation={[-Math.PI / 2, 0, 0]} tile={[1, 1]} material={{map: textures.linoleum('#4e4a40', '#46433a')}} />
      <Panel size={[W, D]} position={[cx, y + A.h, cz]} rotation={[Math.PI / 2, 0, 0]} tile={[1.5, 1.5]} material={{map: textures.ceiling('#5a574e')}} />
      {/* North wall with the window */}
      <Panel size={[winX0 - A.x0, A.h]} position={[(A.x0 + winX0) / 2, y + A.h / 2, A.z0 + 0.001]} material={wall} tile={[1.2, A.h]} />
      <Panel size={[A.x1 - winX1, A.h]} position={[(winX1 + A.x1) / 2, y + A.h / 2, A.z0 + 0.001]} material={wall} tile={[1.2, A.h]} />
      <Panel size={[winX1 - winX0, winY0 - y]} position={[cx, y + (winY0 - y) / 2, A.z0 + 0.001]} material={wall} tile={[1.2, A.h]} />
      <Panel size={[winX1 - winX0, y + A.h - winY1]} position={[cx, (winY1 + y + A.h) / 2, A.z0 + 0.001]} material={wall} tile={[1.2, A.h]} />
      <Block size={[winX1 - winX0 + 0.12, 0.06, 0.25]} position={[cx, winY0 - 0.03, A.z0 + 0.1]} material={{map: textures.plastic('#8a8678')}} />
      {[winX0, cx, winX1].map((x) => (
        <Block key={x} size={[0.06, winY1 - winY0, 0.08]} position={[x, (winY0 + winY1) / 2, A.z0 + 0.02]} material={{map: textures.plastic('#6a675c')}} />
      ))}
      <Panel size={[winX1 - winX0, winY1 - winY0]} position={[cx, (winY0 + winY1) / 2, A.z0 - 0.02]} material={{map: CT.dirtyGlass(), transparent: true, opacity: 0.35, flat: true}} />
      {/* Side walls, south wall with the door */}
      <Panel size={[D, A.h]} position={[A.x0 + 0.001, y + A.h / 2, cz]} rotation={[0, Math.PI / 2, 0]} material={wall} tile={[1.2, A.h]} />
      <Panel size={[D, A.h]} position={[A.x1 - 0.001, y + A.h / 2, cz]} rotation={[0, -Math.PI / 2, 0]} material={wall} tile={[1.2, A.h]} />
      <Panel size={[A.door - 0.45 - A.x0, A.h]} position={[(A.x0 + A.door - 0.45) / 2, y + A.h / 2, A.z1 - 0.001]} rotation={[0, Math.PI, 0]} material={wall} tile={[1.2, A.h]} />
      <Panel size={[A.x1 - (A.door + 0.45), A.h]} position={[(A.door + 0.45 + A.x1) / 2, y + A.h / 2, A.z1 - 0.001]} rotation={[0, Math.PI, 0]} material={wall} tile={[1.2, A.h]} />
      <Panel size={[0.9, A.h - 2.05]} position={[A.door, y + (A.h + 2.05) / 2, A.z1 - 0.001]} rotation={[0, Math.PI, 0]} material={wall} tile={[1.2, A.h]} />
      {/* Door, hinged at its west edge, opening inward */}
      <group position={[A.door - 0.45, y, A.z1 - 0.02]} rotation={[0, door * 1.45, 0]}>
        <Block size={[0.88, 2.03, 0.045]} position={[0.44, 1.015, 0]} material={{map: textures.door('#5a5448')}} />
        <Block size={[0.04, 0.04, 0.08]} position={[0.8, 1.0, -0.05]} material={{map: textures.metal('#9a9480')}} />
        <Panel size={[0.24, 0.1]} position={[0.44, 1.65, 0.025]} material={{map: CT.sign(['6-1147'], '#c8c0a8', '#1a1a18', 64, 24), layer: -1}} />
      </group>
      {/* Corridor outside: floor, walls, a dim ceiling tube */}
      <Panel size={[T.x1 - T.x0 - 1, corr.z1 - corr.z0]} position={[(T.x0 + T.x1) / 2, y + 0.002, (corr.z0 + corr.z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={{map: textures.linoleum('#3e3c36', '#383630')}} />
      <Panel size={[T.x1 - T.x0 - 1, A.h]} position={[(T.x0 + T.x1) / 2, y + A.h / 2, corr.z1]} rotation={[0, Math.PI, 0]} material={{map: CT.corridorWall()}} tile={[2, A.h]} />
      <Panel size={[T.x1 - T.x0 - 1, corr.z1 - corr.z0]} position={[(T.x0 + T.x1) / 2, y + A.h, (corr.z0 + corr.z1) / 2]} rotation={[Math.PI / 2, 0, 0]} material={{map: textures.ceiling('#4a4840')}} />
      <Block size={[1.2, 0.06, 0.1]} position={[A.door + 1.5, y + A.h - 0.05, (corr.z0 + corr.z1) / 2]} material={{color: '#e8ecd8', emissive: 1}} />
      {env && (
        <group position={[A.door + 0.05, y + 0.006, A.z1 + 0.45]} rotation={[-Math.PI / 2, 0, 0.12]}>
          <mesh>
            <planeGeometry args={[0.22, 0.12]} />
            <meshBasicMaterial map={CT.envelopeFace()} />
          </mesh>
        </group>
      )}
      {/* Kitchenette along the west wall: counter, hot plate, kettle, small fridge */}
      <Block size={[0.6, 0.9, 1.6]} position={[A.x0 + 0.3, y + 0.45, A.z1 - 1.2]} material={{map: textures.laminate('#6a6252')}} />
      <Block size={[0.62, 0.04, 1.62]} position={[A.x0 + 0.31, y + 0.92, A.z1 - 1.2]} material={{map: textures.plastic('#8a8474')}} />
      <Block size={[0.4, 0.06, 0.3]} position={[A.x0 + 0.3, y + 0.97, A.z1 - 0.8]} material={{map: textures.metal('#2e2e2c')}} />
      <Block size={[0.14, 0.2, 0.14]} position={[A.x0 + 0.32, y + 1.04, A.z1 - 1.4]} material={{map: textures.metal('#7a7a72')}} />
      <Block size={[0.6, 1.3, 0.6]} position={[A.x0 + 0.3, y + 0.65, A.z1 - 2.4]} material={{map: CT.stateFridge()}} />
      {/* Desk under the window: lamp, the letters, the photograph */}
      <Block size={[1.4, 0.05, 0.62]} position={[cx + 0.2, y + 0.74, A.z0 + 0.4]} material={{map: textures.laminate('#5a4a38')}} />
      {[-0.62, 0.62].map((dx) => (
        <Block key={dx} size={[0.05, 0.72, 0.56]} position={[cx + 0.2 + dx, y + 0.36, A.z0 + 0.4]} material={{map: textures.laminate('#4e4030')}} />
      ))}
      <Block size={[0.44, 0.44, 0.44]} position={[cx + 0.2, y + 0.22, A.z0 + 1.07]} material={{map: textures.laminate('#4a3c2c')}} />
      <Block size={[0.44, 0.5, 0.05]} position={[cx + 0.2, y + 0.69, A.z0 + 1.28]} material={{map: textures.laminate('#4a3c2c')}} />
      <group position={[cx + 0.75, y + 0.77, A.z0 + 0.35]}>
        <Block size={[0.12, 0.02, 0.12]} position={[0, 0, 0]} material={{map: textures.metal('#3a3a36')}} />
        <Block size={[0.02, 0.34, 0.02]} position={[0, 0.17, 0]} material={{map: textures.metal('#3a3a36')}} />
        <Block size={[0.16, 0.1, 0.16]} position={[0, 0.36, 0.04]} material={{color: '#e8d8a8', emissive: 0.9}} />
      </group>
      {Array.from({length: Math.min(n, 40)}, (_, i) => (
        <Block key={`l${i}`} size={[0.15, 0.004, 0.22]} position={[cx - 0.2 + Math.sin(i * 2.7) * 0.012, y + 0.77 + i * 0.0045, A.z0 + 0.42 + Math.cos(i * 1.9) * 0.01]} rotation={[0, Math.sin(i * 4.1) * 0.08, 0]} material={{map: CT.envelopeSmall(i % 3)}} />
      ))}
      {/* Family photograph in a frame, propped on the desk */}
      <group position={[cx + 0.42, y + 0.77, A.z0 + 0.3]} rotation={[-0.2, -0.25, 0]}>
        <Block size={[0.2, 0.15, 0.015]} position={[0, 0.075, 0]} material={{map: textures.laminate('#3a2a1c')}} />
        <Panel size={[0.17, 0.12]} position={[0, 0.075, 0.009]} material={{map: CT.familyPhoto(), emissive: 0.15, layer: -1}} />
      </group>
      {/* Bed against the east wall, a worn armchair, a radiator */}
      <Block size={[0.95, 0.42, 2.0]} position={[A.x1 - 0.5, y + 0.21, A.z1 - 1.3]} material={{map: textures.cloth('#4a4a40')}} />
      <Block size={[0.95, 0.12, 0.6]} position={[A.x1 - 0.5, y + 0.48, A.z1 - 0.5]} material={{map: textures.cloth('#8a8676')}} />
      <Block size={[0.95, 0.7, 0.06]} position={[A.x1 - 0.5, y + 0.55, A.z1 - 0.28]} material={{map: textures.laminate('#3e3428')}} />
      <group position={[A.x0 + 1.4, y, A.z0 + 1.3]} rotation={[0, 0.7, 0]}>
        <Block size={[0.75, 0.42, 0.7]} position={[0, 0.21, 0]} material={{map: textures.cloth('#5a4434')}} />
        <Block size={[0.75, 0.6, 0.16]} position={[0, 0.65, 0.28]} material={{map: textures.cloth('#5a4434')}} />
      </group>
      <Block size={[1.0, 0.55, 0.1]} position={[cx - 1.5, y + 0.4, A.z0 + 0.08]} material={{map: textures.metal('#7a786e')}} />
      {/* Wall calendar, a government radio speaker */}
      <Panel size={[0.32, 0.45]} position={[A.x1 - 0.002, y + 1.6, A.z0 + 1.1]} rotation={[0, -Math.PI / 2, 0]} material={{map: CT.calendar(), layer: -1}} />
      <Block size={[0.3, 0.2, 0.08]} position={[A.x0 + 0.04, y + 2.2, cz - 0.4]} material={{map: CT.speakerGrille()}} />
      {/* Walls of the hollowed storey around the flat and corridor (closes the floor) */}
      <Block size={[A.x0 - T.x0 - 0.03, A.h, T.z1 - T.z0]} position={[(T.x0 + A.x0 - 0.03) / 2, y + A.h / 2, (T.z0 + T.z1) / 2]} material={wall} />
      <Block size={[T.x1 - A.x1 - 0.03, A.h, T.z1 - T.z0]} position={[(A.x1 + 0.03 + T.x1) / 2, y + A.h / 2, (T.z0 + T.z1) / 2]} material={wall} />
      <Block size={[A.x1 - A.x0, A.h, T.z1 - corr.z1 - 0.03]} position={[cx, y + A.h / 2, (corr.z1 + 0.03 + T.z1) / 2]} material={wall} />
      {/* Outside skin of the hollow storey (north face keeps the window open) */}
      {(() => {
        const fm = {map: CT.facade(0.4, 1, 6)};
        const tw = T.x1 - T.x0, td = T.z1 - T.z0, tcx = (T.x0 + T.x1) / 2, tcz = (T.z0 + T.z1) / 2;
        return (
          <>
            <Panel size={[winX0 - T.x0, A.h]} position={[(T.x0 + winX0) / 2, y + A.h / 2, T.z0]} rotation={[0, Math.PI, 0]} material={fm} tile={[2.5, A.h]} />
            <Panel size={[T.x1 - winX1, A.h]} position={[(winX1 + T.x1) / 2, y + A.h / 2, T.z0]} rotation={[0, Math.PI, 0]} material={fm} tile={[2.5, A.h]} />
            <Panel size={[winX1 - winX0, winY0 - y]} position={[cx, y + (winY0 - y) / 2, T.z0]} rotation={[0, Math.PI, 0]} material={fm} tile={[2.5, A.h]} />
            <Panel size={[winX1 - winX0, y + A.h - winY1]} position={[cx, (winY1 + y + A.h) / 2, T.z0]} rotation={[0, Math.PI, 0]} material={fm} tile={[2.5, A.h]} />
            <Panel size={[tw, A.h]} position={[tcx, y + A.h / 2, T.z1]} material={fm} tile={[2.5, A.h]} />
            <Panel size={[td, A.h]} position={[T.x0, y + A.h / 2, tcz]} rotation={[0, -Math.PI / 2, 0]} material={fm} tile={[2.5, A.h]} />
            <Panel size={[td, A.h]} position={[T.x1, y + A.h / 2, tcz]} rotation={[0, Math.PI / 2, 0]} material={fm} tile={[2.5, A.h]} />
            {/* Window reveal */}
            <Block size={[winX1 - winX0, 0.02, T.z0 - A.z0 < 0 ? A.z0 - T.z0 : 0.1]} position={[cx, winY1 + 0.01, (T.z0 + A.z0) / 2]} material={fm} />
          </>
        );
      })()}
    </group>
  );
};

/** The abandoned observation room at the top of the old wall-control building. */
const ObsRoom: React.FC<{params: CityParams}> = ({params}) => {
  const {frame} = useScene();
  const O = CITY.obs;
  const T = CITY.obsTower;
  const y = O.y;
  const tr = params.tremble?.(frame) ?? 0;
  const jit = (k: number) => (tr > 0 ? (Math.sin(frame * 2.3 + k * 1.7) + Math.sin(frame * 3.7 + k)) * tr * 0.5 : 0);
  const cx = (O.x0 + O.x1) / 2;
  const W = O.x1 - O.x0;
  const D = O.z1 - O.z0;
  const cz = (O.z0 + O.z1) / 2;
  const wall = {map: CT.darkConcrete()};
  const wy0 = y + 0.42, wy1 = y + 2.9;
  const corr = {z0: O.z1 + 0.2, z1: O.z1 + 3};
  return (
    <group>
      {/* The building: shaft below, cap above, the hollow top storey */}
      <Block size={[T.x1 - T.x0, y - 0.04, T.z1 - T.z0]} position={[(T.x0 + T.x1) / 2, (y - 0.04) / 2, (T.z0 + T.z1) / 2]} material={{map: CT.facade(0.15, 15, 8)}} />
      <Block size={[T.x1 - T.x0, T.h - y - O.h - 0.04, T.z1 - T.z0]} position={[(T.x0 + T.x1) / 2, (T.h + y + O.h + 0.04) / 2, (T.z0 + T.z1) / 2]} material={{map: textures.concrete('#3a3a36')}} />
      {/* Floor, ceiling */}
      <Panel size={[W, D + 3.2]} position={[cx, y + 0.002, cz + 1.6]} rotation={[-Math.PI / 2, 0, 0]} tile={[1, 1]} material={{map: CT.dustyFloor()}} />
      <Panel size={[W, D + 3.2]} position={[cx, y + O.h, cz + 1.6]} rotation={[Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: CT.darkConcrete()}} />
      {/* The north window band: frame, mullions, dirty glass */}
      <Panel size={[W, wy0 - y]} position={[cx, y + (wy0 - y) / 2, O.z0]} material={wall} tile={[2, 2]} />
      <Panel size={[W, y + O.h - wy1]} position={[cx, (wy1 + y + O.h) / 2, O.z0]} material={wall} tile={[2, 2]} />
      <Block size={[W, 0.12, 0.5]} position={[cx, wy0 - 0.06, O.z0 + 0.15]} material={{map: textures.concrete('#4a4844')}} />
      {Array.from({length: 9}, (_, i) => O.x0 + (i * W) / 8).map((x) => (
        <Block key={x} size={[0.14, wy1 - wy0, 0.16]} position={[x, (wy0 + wy1) / 2, O.z0 + 0.02]} material={{map: textures.metal('#26282a')}} />
      ))}
      <Panel size={[W, wy1 - wy0]} position={[cx, (wy0 + wy1) / 2, O.z0 - 0.03]} material={{map: CT.dirtyGlass(), transparent: true, opacity: 0.45, flat: true}} />
      {/* One pane broken out */}
      {/* Side walls, back wall with the doorway into the corridor */}
      <Panel size={[D + 3.2, O.h]} position={[O.x0 + 0.001, y + O.h / 2, cz + 1.6]} rotation={[0, Math.PI / 2, 0]} material={wall} tile={[2, 2]} />
      <Panel size={[D + 3.2, O.h]} position={[O.x1 - 0.001, y + O.h / 2, cz + 1.6]} rotation={[0, -Math.PI / 2, 0]} material={wall} tile={[2, 2]} />
      <Panel size={[O.doorX - 0.5 - O.x0, O.h]} position={[(O.x0 + O.doorX - 0.5) / 2, y + O.h / 2, O.z1]} rotation={[0, Math.PI, 0]} material={wall} tile={[2, 2]} />
      <Panel size={[O.x1 - (O.doorX + 0.5), O.h]} position={[(O.doorX + 0.5 + O.x1) / 2, y + O.h / 2, O.z1]} rotation={[0, Math.PI, 0]} material={wall} tile={[2, 2]} />
      <Panel size={[1.0, O.h - 2.1]} position={[O.doorX, y + (O.h + 2.1) / 2, O.z1]} rotation={[0, Math.PI, 0]} material={wall} tile={[2, 2]} />
      <Panel size={[O.doorX - 0.5 - O.x0, O.h]} position={[(O.x0 + O.doorX - 0.5) / 2, y + O.h / 2, O.z1 + 0.2]} material={wall} tile={[2, 2]} />
      <Panel size={[O.x1 - (O.doorX + 0.5), O.h]} position={[(O.doorX + 0.5 + O.x1) / 2, y + O.h / 2, O.z1 + 0.2]} material={wall} tile={[2, 2]} />
      <Panel size={[W, O.h]} position={[cx, y + O.h / 2, corr.z1]} rotation={[0, Math.PI, 0]} material={wall} tile={[2, 2]} />
      {/* Abandoned consoles along the window, dust sheets, a fallen chair, old monitors */}
      {[27.5, 41].map((x, i) => (
        <group key={x} position={[x + jit(i) * 0.2, y, O.z0 + 0.75]}>
          <Block size={[2.6, 0.8, 0.8]} position={[0, 0.4, 0]} material={{map: CT.console(i)}} />
          <Block size={[2.6, 0.06, 0.95]} position={[0, 0.83, 0.05]} rotation={[0.18, 0, 0]} material={{map: CT.consoleTop(i)}} />
          {i % 2 === 0 && (
            <group position={[0.5 + jit(i + 3) * 0.3, 0.86, 0.1]}>
              <Block size={[0.5, 0.42, 0.45]} position={[0, 0.21, 0]} material={{map: textures.plastic('#4a4a44')}} />
              <Panel size={[0.38, 0.28]} position={[0, 0.23, 0.226]} material={{map: CT.deadScreen(), layer: -1}} />
            </group>
          )}
          {i === 3 && <Block size={[2.2, 0.03, 0.9]} position={[0, 0.9, 0.05]} rotation={[0.2, 0, 0.02]} material={{map: textures.cloth('#6a665a')}} />}
        </group>
      ))}
      <group position={[36.2, y + 0.22, O.z0 + 2.4]} rotation={[0, 0.8, Math.PI / 2]}>
        <Block size={[0.45, 0.04, 0.45]} position={[0, 0, 0]} material={{map: textures.metal('#3a3a36')}} />
        <Block size={[0.45, 0.45, 0.04]} position={[0, 0.22, -0.2]} material={{map: textures.metal('#3a3a36')}} />
      </group>
      {/* Loose things that rattle when the ground shakes: a mug, a clipboard, a hanging lamp */}
      {/* Low railing along the glass, a mug and a clipboard on the sill ledge */}
      <Block size={[W - 5.6, 0.05, 0.05]} position={[cx, y + 0.95, O.z0 + 0.35]} material={{map: textures.metal('#2e3030')}} />
      {[29.5, 32, 34.5, 37, 39.5].map((x) => (
        <Block key={`rp${x}`} size={[0.05, 0.95, 0.05]} position={[x, y + 0.475, O.z0 + 0.35]} material={{map: textures.metal('#2e3030')}} />
      ))}
      <Block size={[W - 5.6, 0.04, 0.3]} position={[cx, wy0 - 0.02, O.z0 + 0.15]} material={{map: textures.concrete('#4a4844')}} />
      <Block size={[0.08, 0.1, 0.08]} position={[36.9 + jit(7) * 0.4, wy0 + 0.05 + Math.abs(jit(8)) * 0.3, O.z0 + 0.18]} material={{map: textures.plastic('#7a7468')}} />
      <Block size={[0.24, 0.015, 0.32]} position={[30.6 + jit(9) * 0.3, y + 0.9, O.z0 + 2.0]} rotation={[0.0, jit(10) * 2, 0]} material={{map: textures.paper(5)}} />
      <group position={[34, y + O.h, cz + 0.8]} rotation={[jit(11) * 3, 0, jit(12) * 3]}>
        <Block size={[0.02, 0.6, 0.02]} position={[0, -0.3, 0]} material={{color: '#1a1a1a'}} />
        <Block size={[0.4, 0.14, 0.4]} position={[0, -0.66, 0]} material={{map: textures.metal('#3e3e3a')}} />
      </group>
      {/* Dust shaken loose from the ceiling */}
      {tr > 0.0005 && <Dust x0={O.x0 + 0.5} x1={O.x1 - 0.5} z0={O.z0 + 0.4} z1={O.z1 - 0.4} y0={y} y1={y + O.h} k={Math.min(1, tr * 60)} />}
      {/* Corridor: dead tubes, pipes */}
      <Block size={[W, 0.12, 0.12]} position={[cx, y + O.h - 0.3, corr.z1 - 0.2]} material={{map: textures.metal('#3a3c3a')}} />
      {/* Close the rest of the storey */}
      <Block size={[T.x1 - T.x0, O.h, T.z1 - corr.z1 - 0.03]} position={[(T.x0 + T.x1) / 2, y + O.h / 2, (corr.z1 + 0.03 + T.z1) / 2]} material={{map: CT.facade(0.15, 1, 8)}} />
      <Block size={[O.x0 - T.x0 - 0.03, O.h, T.z1 - T.z0]} position={[(T.x0 + O.x0 - 0.03) / 2, y + O.h / 2, (T.z0 + T.z1) / 2]} material={{map: CT.facade(0.15, 1, 8)}} />
      <Block size={[T.x1 - O.x1 - 0.03, O.h, T.z1 - T.z0]} position={[(O.x1 + 0.03 + T.x1) / 2, y + O.h / 2, (T.z0 + T.z1) / 2]} material={{map: CT.facade(0.15, 1, 8)}} />
      <Block size={[T.x1 - T.x0, wy0 - y, O.z0 - T.z0 - 0.03]} position={[(T.x0 + T.x1) / 2, y + (wy0 - y) / 2, (T.z0 + O.z0 - 0.03) / 2]} material={{map: textures.concrete('#3a3a36')}} />
      <Block size={[T.x1 - T.x0, y + O.h - wy1, O.z0 - T.z0 - 0.03]} position={[(T.x0 + T.x1) / 2, (wy1 + y + O.h) / 2, (T.z0 + O.z0 - 0.03) / 2]} material={{map: textures.concrete('#3a3a36')}} />
    </group>
  );
};

const Dust: React.FC<{x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; k: number}> = ({x0, x1, z0, z1, y0, y1, k}) => {
  const {frame} = useScene();
  const m = usePS1Material({color: '#b8b4a4', emissive: 0.6, transparent: true, opacity: 0.8, flat: true, fog: 0.5, depthWrite: false});
  m.uniforms.uOpacity.value = 0.75 * k;
  const N = 90;
  return (
    <group>
      {Array.from({length: N}, (_, i) => {
        const h = y1 - y0;
        const sp = 0.25 + hash(i * 3.3) * 0.5;
        const yy = y1 - ((frame / 30) * sp + hash(i * 7.1) * h) % h;
        const x = x0 + hash(i * 1.7) * (x1 - x0) + Math.sin(frame * 0.05 + i) * 0.05;
        const z = z0 + hash(i * 5.9) * (z1 - z0);
        const sz = 0.012 + hash(i * 9.2) * 0.02;
        return (
          <mesh key={i} material={m} position={[x, yy, z]}>
            <boxGeometry args={[sz, sz * 2.5, sz]} />
          </mesh>
        );
      })}
    </group>
  );
};

const PaperMesh: React.FC<{q: Paper}> = ({q}) => {
  const tex = q.tex === 'letter' ? CT.letterPage(1, ['My dearest,', 'The new apartment has', 'two windows and a', 'balcony. I grow tomatoes', 'there. You would love it.', 'All my love, Mum']) : q.tex === 'envelope' ? CT.envelopeFace() : q.tex === 'selected' ? CT.selectedNotice() : null;
  const face = usePS1Material({map: tex ?? textures.paper(3), flat: true}, [tex]);
  const back = usePS1Material({map: textures.paper(3)});
  return (
    <group position={q.p} rotation={q.r}>
      <mesh material={face} position={[0, 0, 0.0015]}>
        <planeGeometry args={[q.w, q.h]} />
      </mesh>
      <mesh material={back} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[q.w, q.h]} />
      </mesh>
    </group>
  );
};

/** A suitcase standing on the ground (left behind). */
const CaseOnGround: React.FC<{x: number; z: number; r: number}> = ({x, z, r}) => (
  <group position={[x, 0, z]} rotation={[0, r, 0]}>
    <Block size={[0.46, 0.34, 0.14]} position={[0, 0.17, 0]} material={{map: textures.cloth(hash(x * 3 + z) > 0.5 ? '#5a4632' : '#3e4440')}} />
    <Block size={[0.11, 0.02, 0.025]} position={[0, 0.35, 0]} material={{map: textures.plastic('#1e1a16')}} />
  </group>
);

// ---------------------------------------------------------------- the power station (separate room)

const Station: React.FC<{params: CityParams}> = ({params}) => {
  const {frame} = useScene();
  const term = params.terminal?.(frame) ?? 'grid';
  const screen = usePS1Material({map: CT.terminal(term), emissive: 1}, [term]);
  const screen2 = usePS1Material({map: CT.terminal('grid'), emissive: 1});
  const tube = usePS1Material({color: params.memory ? '#ffe2b0' : '#e4ecd8', emissive: 1});
  const S = CITY.station;
  const L = 32, Wd = 16, H = 7;
  return (
    <group position={S}>
      <Panel size={[Wd, L]} position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: CT.stationFloor()}} />
      <Panel size={[Wd, L]} position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]} tile={[4, 4]} material={{map: textures.concrete('#3e403c')}} />
      {[-1, 1].map((s) => (
        <Panel key={s} size={[L, H]} position={[s * Wd / 2, H / 2, 0]} rotation={[0, -s * Math.PI / 2, 0]} tile={[3, H]} material={{map: CT.stationWall()}} />
      ))}
      <Panel size={[Wd, H]} position={[0, H / 2, -L / 2]} tile={[3, H]} material={{map: CT.stationWall()}} />
      <Panel size={[Wd, H]} position={[0, H / 2, L / 2]} rotation={[0, Math.PI, 0]} tile={[3, H]} material={{map: CT.stationWall()}} />
      {/* Two long rows of switchgear cubicles facing the central aisle */}
      {[-1, 1].map((s) =>
        Array.from({length: 11}, (_, i) => -13 + i * 2.1).map((z, i) => (
          <group key={`${s}${z}`} position={[s * 4.2, 0, z]} rotation={[0, -s * Math.PI / 2, 0]}>
            <Block size={[2.0, 2.3, 0.9]} position={[0, 1.15, 0]} material={{map: CT.switchgear(i + (s > 0 ? 11 : 0))}} />
            <Block size={[2.02, 0.12, 0.95]} position={[0, 2.36, 0]} material={{map: textures.metal('#3a3e3a')}} />
          </group>
        )),
      )}
      {/* Cable trays over the rows, conduit drops into each cubicle */}
      {[-1, 1].map((s) => (
        <group key={`ct${s}`}>
          <Block size={[0.7, 0.1, 24]} position={[s * 4.2, 3.6, -2.5]} material={{map: CT.cableTray()}} />
          {Array.from({length: 11}, (_, i) => -13 + i * 2.1).map((z) => (
            <Block key={z} size={[0.07, 1.2, 0.07]} position={[s * 4.2, 3.0, z]} material={{map: textures.metal('#5a5c58')}} />
          ))}
        </group>
      ))}
      {Array.from({length: 4}, (_, i) => i).map((i) => (
        <Block key={`cd${i}`} size={[0.08, 0.08, L - 1]} position={[-Wd / 2 + 0.1, 4.6 + i * 0.18, 0]} material={{map: textures.metal('#4e504c')}} />
      ))}
      {/* Fluorescent fittings */}
      {[-12, -6, 0, 6, 12].map((z) => (
        <group key={`ft${z}`} position={[0, H - 0.6, z]}>
          <Block size={[0.04, 0.6, 0.04]} position={[0, 0.3, 0]} material={{color: '#222'}} />
          <mesh material={tube}>
            <boxGeometry args={[0.18, 0.06, 2.4]} />
          </mesh>
        </group>
      ))}
      {/* Control desk at the north end: terminals, logbooks, chairs */}
      <group position={[0, 0, -11.5]}>
        <Block size={[6, 0.8, 1.0]} position={[0, 0.4, 0]} material={{map: CT.console(7)}} />
        <Block size={[6, 0.06, 1.1]} position={[0, 0.83, 0.05]} rotation={[0.12, 0, 0]} material={{map: CT.consoleTop(7)}} />
        {[-1.6, 0, 1.6].map((x, i) => (
          <group key={x} position={[x, 0.86, -0.15]}>
            <Block size={[0.62, 0.5, 0.55]} position={[0, 0.25, 0]} material={{map: textures.plastic('#b0ac9c')}} />
            <mesh material={i === 1 ? screen : screen2} position={[0, 0.27, 0.276]}>
              <planeGeometry args={[0.48, 0.36]} />
            </mesh>
            <Block size={[0.5, 0.03, 0.2]} position={[0, 0.01, 0.42]} material={{map: textures.plastic('#9a9688')}} />
          </group>
        ))}
        <Block size={[0.3, 0.04, 0.22]} position={[2.4, 0.88, 0.2]} material={{map: CT.logbook()}} />
        {/* Mimic panel on the wall behind: the grid map */}
        <Panel size={[8, 3]} position={[0, 3.2, -4.45]} material={{map: CT.mimicPanel(), emissive: 0.6, layer: -1}} />
      </group>
      {/* David's office: glazed box in the south-east corner */}
      <group position={[5.2, 0, 12]}>
        <Block size={[5.4, 0.1, 0.1]} position={[0, 2.6, -2.5]} material={{map: textures.metal('#3a3a36')}} />
        <Block size={[5.4, 1.0, 0.12]} position={[0, 0.5, -2.5]} material={{map: CT.stationWall()}} />
        <Panel size={[5.4, 1.5]} position={[0, 1.8, -2.5]} material={{map: CT.dirtyGlass(), transparent: true, opacity: 0.3, flat: true}} />
        <Block size={[0.12, 2.65, 5]} position={[-2.7, 1.32, 0]} material={{map: CT.stationWall()}} />
        <Block size={[1.6, 0.05, 0.8]} position={[0.8, 0.74, 0.6]} material={{map: textures.laminate('#4e4030')}} />
        <Block size={[1.5, 0.7, 0.7]} position={[0.8, 0.36, 0.6]} material={{map: textures.metal('#5a5a52')}} />
        <Block size={[0.5, 1.3, 0.6]} position={[2.3, 0.65, 1.6]} material={{map: textures.metal('#6a6a5e')}} />
        {/* David's chair */}
        <Block size={[0.5, 0.44, 0.5]} position={[0.8, 0.22, 1.5]} material={{map: textures.cloth('#3a3a34')}} />
        <Block size={[0.5, 0.6, 0.08]} position={[0.8, 0.74, 1.76]} material={{map: textures.cloth('#3a3a34')}} />
        <group position={[1.35, 0.77, 0.5]} rotation={[-0.25, 0.4, 0]}>
          <Block size={[0.16, 0.12, 0.012]} position={[0, 0.06, 0]} material={{map: textures.laminate('#2a2018')}} />
          <Panel size={[0.13, 0.095]} position={[0, 0.06, 0.007]} material={{map: CT.wifePhoto(), emissive: 0.1, layer: -1}} />
        </group>
        <Block size={[0.22, 0.03, 0.3]} position={[0.35, 0.78, 0.55]} material={{map: CT.envelopeSmall(1)}} />
        <Block size={[0.22, 0.03, 0.3]} position={[0.37, 0.81, 0.57]} rotation={[0, 0.2, 0]} material={{map: CT.envelopeSmall(2)}} />
        <mesh material={tube} position={[0.5, 2.6, 0.5]}>
          <boxGeometry args={[0.15, 0.05, 1.2]} />
        </mesh>
      </group>
      {/* Records archive: shelving bay along the west wall, south end (Facility 004 box on the middle shelf) */}
      <group position={[-5.6, 0, 10.5]}>
        {[0, 1.6, 3.2].map((dz, k) => (
          <group key={dz} position={[0, 0, dz]}>
            <Block size={[0.5, 2.3, 1.4]} position={[0, 1.15, 0]} material={{map: textures.metal('#4a4c48')}} />
            {[0.35, 0.95, 1.55, 2.1].map((y, j) => (
              <Panel key={y} size={[1.3, 0.42]} position={[0.26, y, 0]} rotation={[0, Math.PI / 2, 0]} material={{map: CT.archiveShelf(k * 4 + j), layer: -1}} />
            ))}
          </group>
        ))}
      </group>
    </group>
  );
};

/** The mother's greenhouse (memory). */
const Greenhouse: React.FC = () => {
  const G = CITY.greenhouse;
  const L = 24, Wd = 9, H = 4.2;
  return (
    <group position={G}>
      <Panel size={[Wd, L]} position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: CT.soil()}} />
      {[-1, 1].map((s) => (
        <Panel key={s} size={[L, H]} position={[s * Wd / 2, H / 2, 0]} rotation={[0, -s * Math.PI / 2, 0]} tile={[2, H]} material={{map: CT.greenhouseGlass(), emissive: 0.35}} />
      ))}
      <Panel size={[Wd, H]} position={[0, H / 2, -L / 2]} tile={[2, H]} material={{map: CT.greenhouseGlass(), emissive: 0.35}} />
      {Array.from({length: 9}, (_, i) => -L / 2 + i * 3).map((z) => (
        <Block key={z} size={[Wd, 0.1, 0.1]} position={[0, H, z]} material={{map: textures.metal('#5a5e56')}} />
      ))}
      <Panel size={[Wd, L]} position={[0, H + 0.05, 0]} rotation={[Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: CT.greenhouseGlass(), emissive: 0.5}} />
      {/* Raised beds with rows of crops */}
      {[-2.6, 0, 2.6].map((x) =>
        <group key={x}>
          <Block size={[1.4, 0.4, L - 4]} position={[x, 0.2, 0]} material={{map: textures.laminate('#4a3a28')}} />
          {Array.from({length: 26}, (_, i) => -L / 2 + 2.6 + i * 0.75).map((z, i) => (
            <Block key={z} size={[0.3 + (i % 3) * 0.05, 0.35 + ((i * 7) % 5) * 0.06, 0.3]} position={[x + (i % 2 ? 0.3 : -0.3), 0.55, z]} material={{map: CT.leaves(i % 3)}} />
          ))}
        </group>,
      )}
      <Panel size={[3, 1.2]} position={[0, 3.0, -L / 2 + 0.02]} material={{map: CT.sign(['AGRICULTURE UNIT 3', 'DISTRICT 6'], '#c8c2a4', '#1e1e1a'), layer: -1}} />
    </group>
  );
};

// ---------------------------------------------------------------- composition

export const LastCity: React.FC<{params?: CityParams}> = ({params}) => {
  const p = params ?? {show: ['city']};
  const {frame} = useScene();
  const show = new Set(p.show);
  const night = !!p.night;
  const buses = p.buses?.(frame) ?? [];
  const cr = p.creature?.(frame) ?? null;
  const ap = CITY.apt;
  const sky = usePS1Material({map: CT.skyGlow(), emissive: 1, flat: true, fog: 0, depthWrite: false});
  return (
    <group>
      {(show.has('city') || show.has('street') || show.has('apartment') || show.has('obs') || show.has('wall') || show.has('farewell')) && (
        <>
          <Ground />
          {TOWERS.map((t) => (
            <TowerBox key={t.i} t={t} night={night} lit={p.windows ? p.windows(frame, t.i, t.x, t.z) : 1} hollow={t.i === APT_TOWER && show.has('apartment') ? {y0: ap.y, y1: ap.y + ap.h} : undefined} />
          ))}
          <Wall params={p} />
          <Field />
          {/* Horizon haze behind the ridges, so silhouettes read against it */}
          <mesh material={sky} position={[0, 160, -1500]}>
            <planeGeometry args={[4200, 520]} />
          </mesh>
        </>
      )}
      {(show.has('street') || show.has('farewell')) && <Street params={p} />}
      {show.has('apartment') && <Apartment params={p} />}
      {(show.has('obs') || show.has('city') || show.has('wall')) && <ObsRoom params={p} />}
      {show.has('station') && <Station params={p} />}
      {show.has('greenhouse') && <Greenhouse />}
      {buses.map((b, i) => (
        <BusMesh key={i} b={b} />
      ))}
      {cr && <Creature009 s={cr} />}
      {p.papers?.(frame).map((q, i) => <PaperMesh key={`pp${i}`} q={q} />)}
      {p.leftCases?.map(([x, z, r], i) => <CaseOnGround key={`lc${i}`} x={x} z={z} r={r} />)}
    </group>
  );
};
