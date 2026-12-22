import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import {factoryTextures as FT, signTexture, terminalTexture} from '../ps1/factoryTextures';
import {textures} from '../ps1/textures';
import {hash, keyed} from '../timeline';
import type {Vec3} from '../types';
import {Block, Panel} from './blocks';

/**
 * HALCYON WORKS: a night-shift manufacturing plant (003: The Factory).
 *
 * Main hall: x -14..14, z -30 (back wall) .. 12 (entrance wall), roof 9 m.
 * Two conveyors run along +Z (A at x = 0, B at x = -6), packing gantry, presses,
 * electrical cabinets, conduit, cable trays, steel columns and roof trusses.
 * The restricted manufacturing room lies behind the back wall
 * (x -9..9, z -30.4 .. -60, 7 m high), reached through a sliding security door:
 * rows of lit chambers, assembly arms and the personnel terminal.
 *
 * The conveyor runs on its own clock (`clock0` + scene frame) so a film can
 * loop: the last shot can show exactly the moment before frame 0.
 */
export const FACTORY = {
  x0: -14,
  x1: 14,
  back: -30,
  front: 12,
  H: 9,
  belt: {x: 0, z0: -26, z1: 10, top: 0.9, w: 0.8, speed: 0.55, spacing: 2.2},
  beltB: {x: -6},
  door: {x: 0, w: 2.4, h: 2.7},
  room: {x0: -9, x1: 9, z0: -30.4, z1: -60, H: 7},
  chambers: {xs: [-2.4, 2.4, -5.6, 5.6], z0: -35, step: 2.4, n: 10},
  terminal: [3.5, 1.06, -30.78] as Vec3,
  crate: [0.6, 0.6, 0.7] as Vec3,
  personnelDoor: {x: 8, z: 12},
};

export interface FactoryParams {
  /** Conveyor clock at scene frame 0 (in frames). Default 0. */
  clock0?: number;
  /** Belt crate index that shakes, and the clock windows in which it does. */
  shake?: {index: number; windows: [number, number][]; strength?: number; frames?: [number, number][]};
  /** Conveyor clock keys [frame, clock] (overrides clock0): lets the line stop and restart. */
  clockKeys?: [number, number][];
  /** Belt crate indices not drawn (e.g. the one that fell). */
  hide?: number[];
  /** A loose crate: transform keys [frame, x, y, z, rotX, rotY, rotZ]; lid knocks in `knock` windows. */
  loose?: {keys: [number, number, number, number, number, number, number][]; knock?: [number, number][]; shake?: [number, number][]};
  /** Security door opening 0..1 keys. */
  door?: [number, number][];
  /** Terminal screen states. */
  terminal?: {at: number; mode: 'off' | 'login' | 'list' | 'file' | 'file2' | 'defect'; stage?: number}[];
  /**
   * Feed layout (opt-in): belt A runs at `x` all the way to the back wall, out of a
   * hatch from the manufacturing room, with a short feed belt inside the room and a
   * "keep sealed" sign over the line.
   */
  feed?: {x: number};
  /** Faint light shafts under the hall fixtures (0 = none). */
  haze?: number;
  /** Light ids that drive fixture brightness. */
  hallLight?: string;
  roomLight?: string;
  beacon?: string;
  spark?: string;
}

/** Belt A start when it runs into the back wall (feed layout). */
const FEED_Z0 = -30.3;
const mod = (a: number, n: number) => ((a % n) + n) % n;

// ---------------------------------------------------------------- pieces

/** Long industrial fluorescent fixture hanging on two rods. */
const Fixture: React.FC<{position: Vec3; light?: string; drop?: number; haze?: number}> = ({position, light, drop = 1.6, haze = 0}) => {
  const {lightLevel} = useScene();
  const tube = usePS1Material({emissive: 1, fog: 0.35});
  const halo = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.5});
  const lv = light ? lightLevel(light) : 1;
  tube.uniforms.uColor.value.set('#e6f0e4').multiplyScalar(0.6 + lv * 0.5);
  halo.uniforms.uColor.value.set('#b8ccbc').multiplyScalar(lv * 0.16);
  const g = useMemo(() => {
    const h = new THREE.PlaneGeometry(3.4, 1.4);
    h.rotateX(Math.PI / 2);
    const beam = new THREE.CylinderGeometry(0.9, 2.4, position[1] - 0.05, 10, 1, true);
    beam.scale(1, 1, 0.55);
    beam.translate(0, -(position[1] - 0.05) / 2, 0);
    return {tube: new THREE.BoxGeometry(2.3, 0.03, 0.16), halo: h, beam};
  }, [position[1]]);
  const beamMat = usePS1Material({map: FT.beam(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.6});
  beamMat.uniforms.uColor.value.set('#b8ccbc').multiplyScalar(lv * haze);
  beamMat.side = THREE.DoubleSide;
  beamMat.depthWrite = false;
  return (
    <group position={position}>
      <Block size={[2.4, 0.08, 0.3]} position={[0, 0.03, 0]} material={{map: textures.metal('#5a605a')}} />
      <mesh geometry={g.tube} material={tube} position={[0, -0.02, 0]} />
      <mesh geometry={g.halo} material={halo} position={[0, -0.05, 0]} renderOrder={3} />
      {haze > 0 && <mesh geometry={g.beam} material={beamMat} position={[0, -0.04, 0]} renderOrder={4} />}
      {[-0.9, 0.9].map((x) => (
        <Block key={x} size={[0.015, drop, 0.015]} position={[x, drop / 2, 0]} material={{color: '#2a2c2a'}} />
      ))}
    </group>
  );
};

/** Rotating amber warning beacon. */
const Beacon: React.FC<{position: Vec3; light?: string}> = ({position, light}) => {
  const {lightLevel} = useScene();
  const lamp = usePS1Material({emissive: 1, fog: 0.3});
  const halo = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.3});
  const lv = light ? lightLevel(light) : 0.5;
  lamp.uniforms.uColor.value.set('#ffa020').multiplyScalar(0.25 + lv);
  halo.uniforms.uColor.value.set('#ff9020').multiplyScalar(lv * 0.5);
  const h = useMemo(() => new THREE.PlaneGeometry(0.9, 0.9), []);
  return (
    <group position={position}>
      <Block size={[0.14, 0.05, 0.14]} position={[0, -0.03, 0]} material={{color: '#1a1a1a'}} />
      <mesh material={lamp} position={[0, 0.06, 0]}>
        <cylinderGeometry args={[0.06, 0.07, 0.13, 8]} />
      </mesh>
      {[0, Math.PI / 2].map((r) => (
        <mesh key={r} geometry={h} material={halo} position={[0, 0.06, 0]} rotation={[0, r, 0]} renderOrder={4} />
      ))}
    </group>
  );
};

/** Sealed black container; the lid lifts a little when knocked from inside. */
export const Crate: React.FC<{position: Vec3; rotation?: Vec3; lid?: number}> = ({position, rotation = [0, 0, 0], lid = 0}) => {
  const [w, h, d] = FACTORY.crate;
  return (
    <group position={position} rotation={rotation}>
      <Block size={[w, h - 0.06, d]} position={[0, -0.03, 0]} material={{map: FT.crate()}} />
      <Block size={[w + 0.03, 0.06, d + 0.03]} position={[0, h / 2 - 0.03 + lid, 0]} material={{map: FT.crate()}} />
      {/* Corner straps */}
      {[-1, 1].map((s) => (
        <Block key={s} size={[w + 0.02, 0.05, 0.05]} position={[0, -h / 2 + 0.05, (s * d) / 2]} material={{map: textures.metal('#3a3e3c')}} />
      ))}
      <Block size={[0.12, 0.08, 0.01]} position={[0, 0.05, d / 2 + 0.006]} material={{map: signTexture(['SEALED'], '#c8c0a8', '#141210', 32, 16)}} />
    </group>
  );
};

const Conveyor: React.FC<{x: number; clock: number; crates?: boolean; shake?: FactoryParams['shake']; hide?: number[]; frame: number; z0?: number; z1?: number; motor?: boolean}> = ({x, clock, crates = true, shake, hide, frame, z0, z1, motor = true}) => {
  const B = {...FACTORY.belt, z0: z0 ?? FACTORY.belt.z0, z1: z1 ?? FACTORY.belt.z1};
  const len = B.z1 - B.z0;
  const t = clock / 30;
  const slats = Math.round(len / 0.5);
  const slatGeo = useMemo(() => new THREE.BoxGeometry(B.w - 0.04, 0.012, 0.06), []);
  const slatMat = usePS1Material({map: textures.metal('#2e322e')});
  const n = Math.ceil(len / B.spacing);
  return (
    <group>
      {/* Belt bed + side rails + legs */}
      <Block size={[B.w, 0.08, len]} position={[x, B.top - 0.05, (B.z0 + B.z1) / 2]} material={{map: FT.belt()}} />
      {[-1, 1].map((s) => (
        <Block key={s} size={[0.08, 0.2, len]} position={[x + s * (B.w / 2 + 0.04), B.top - 0.02, (B.z0 + B.z1) / 2]} material={{map: FT.steel('#56605a')}} />
      ))}
      {Array.from({length: Math.floor(len / 2) + 1}, (_, i) => B.z0 + i * 2).map((z) =>
        [-1, 1].map((s) => <Block key={`${z}${s}`} size={[0.06, B.top - 0.1, 0.06]} position={[x + s * (B.w / 2 + 0.02), (B.top - 0.1) / 2, z]} material={{map: FT.steel('#3e4640')}} />),
      )}
      {/* Moving slats (sell the motion) */}
      {Array.from({length: slats}, (_, i) => (
        <mesh key={i} geometry={slatGeo} material={slatMat} position={[x, B.top + 0.001, B.z0 + mod(i * 0.5 + t * B.speed, len)]} />
      ))}
      {/* Motor housing at the end */}
      {motor && <Block size={[1.1, 0.7, 0.6]} position={[x + 0.2, 0.75, B.z1 + 0.35]} material={{map: FT.steel('#3a4a40')}} />}
      {crates &&
        Array.from({length: n}, (_, i) => {
          if (hide?.includes(i)) return null;
          const z = B.z0 + mod(i * B.spacing + t * B.speed, len);
          const h = FACTORY.crate[1];
          let pos: Vec3 = [x, B.top + h / 2, z];
          let rot: Vec3 = [0, 0, 0];
          let lid = 0;
          if (shake && shake.index === i && (shake.windows.some(([a, b]) => clock >= a && clock <= b) || shake.frames?.some(([a, b]) => frame >= a && frame <= b))) {
            const k = shake.strength ?? 1;
            const j = (q: number) => (hash(frame * q + i) - 0.5) * 2;
            pos = [x + j(3.1) * 0.025 * k, B.top + h / 2 + Math.abs(j(5.3)) * 0.03 * k, z + j(7.7) * 0.02 * k];
            rot = [j(2.3) * 0.08 * k, j(4.1) * 0.1 * k, j(6.7) * 0.08 * k];
            lid = Math.max(0, j(9.1)) * 0.025 * k;
          }
          return <Crate key={i} position={pos} rotation={rot} lid={lid} />;
        })}
    </group>
  );
};

/** Packing gantry straddling a conveyor: a stamp head cycles down onto passing crates. */
const Gantry: React.FC<{x: number; z: number; t: number; beacon?: string}> = ({x, z, t, beacon}) => {
  const B = FACTORY.belt;
  const ph = mod(t * 0.55, 1);
  const drop = ph < 0.2 ? Math.sin((ph / 0.2) * Math.PI) * 0.35 : 0;
  return (
    <group position={[x, 0, z]}>
      {[-1, 1].map((s) =>
        [-0.5, 0.5].map((dz) => <Block key={`${s}${dz}`} size={[0.14, 3.0, 0.14]} position={[s * 1.0, 1.5, dz]} material={{map: FT.hazard()}} />),
      )}
      <Block size={[2.3, 0.4, 1.3]} position={[0, 3.1, 0]} material={{map: FT.steel('#4a5a4e')}} />
      <Block size={[0.12, 1.2, 0.12]} position={[0, 2.3 - drop, 0]} material={{map: textures.metal('#8a8e88')}} />
      <Block size={[0.7, 0.18, 0.8]} position={[0, B.top + 0.95 - drop, 0]} material={{map: FT.steel('#3a3e3a')}} />
      <Block size={[0.5, 0.35, 0.05]} position={[0.7, 2.2, 0.67]} material={{map: FT.cabinet()}} />
      <Beacon position={[0.9, 3.35, 0.5]} light={beacon} />
    </group>
  );
};

/** Hydraulic press: frame + piston cycling. */
const Press: React.FC<{position: Vec3; t: number; seed: number}> = ({position, t, seed}) => {
  const ph = mod(t * 0.4 + seed, 1);
  const y = ph < 0.25 ? Math.sin((ph / 0.25) * Math.PI) : 0;
  return (
    <group position={position}>
      <Block size={[2.2, 0.5, 1.8]} position={[0, 0.25, 0]} material={{map: FT.steel('#46524a')}} />
      <Block size={[1.4, 0.3, 1.2]} position={[0, 0.65, 0]} material={{map: textures.metal('#6a6e6a')}} />
      {[-1, 1].map((s) => (
        <Block key={s} size={[0.3, 3.6, 1.4]} position={[s * 0.95, 2.1, 0]} material={{map: FT.steel('#46524a')}} />
      ))}
      <Block size={[2.2, 0.8, 1.6]} position={[0, 4.1, 0]} material={{map: FT.steel('#3e4a42')}} />
      <Block size={[0.3, 1.6, 0.3]} position={[0, 3.0 - y * 1.2, 0]} material={{map: textures.metal('#9a9e98')}} />
      <Block size={[1.3, 0.3, 1.1]} position={[0, 2.1 - y * 1.2, 0]} material={{map: FT.hazard()}} />
      <Block size={[0.5, 0.7, 0.08]} position={[1.3, 1.4, 0.6]} material={{map: FT.cabinet()}} />
    </group>
  );
};

/** Floor-mounted assembly arm (base, two links, tool head). */
const Arm: React.FC<{position: Vec3; yaw: number; t: number; seed: number; spark?: string; reach?: number}> = ({position, yaw, t, seed, spark, reach = 1}) => {
  const {lightLevel} = useScene();
  const a = Math.sin(t * 1.3 + seed) * 0.35;
  const b = 0.9 + Math.sin(t * 1.7 + seed * 2) * 0.25;
  const c = -0.6 + Math.sin(t * 2.3 + seed) * 0.3;
  const sparkMat = usePS1Material({emissive: 1, fog: 0.2});
  const sp = spark ? lightLevel(spark) : 0;
  sparkMat.uniforms.uColor.value.set('#fff0c0').multiplyScalar(sp);
  return (
    <group position={position} rotation={[0, yaw + a, 0]}>
      <mesh material={usePS1Material({map: FT.steel('#c8a030')})} position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.32, 0.4, 0.5, 8]} />
      </mesh>
      <group position={[0, 0.55, 0]} rotation={[-b * reach, 0, 0]}>
        <Block size={[0.2, 1.2, 0.2]} position={[0, 0.6, 0]} material={{map: FT.steel('#c8a030')}} />
        <group position={[0, 1.2, 0]} rotation={[c - 0.9, 0, 0]}>
          <Block size={[0.16, 1.0, 0.16]} position={[0, 0.5, 0]} material={{map: FT.steel('#c8a030')}} />
          <group position={[0, 1.0, 0]}>
            <Block size={[0.14, 0.22, 0.14]} position={[0, 0.1, 0]} material={{map: textures.metal('#3a3a3a')}} />
            {sp > 0.4 && (
              <mesh material={sparkMat} position={[0, 0.25, 0]}>
                <boxGeometry args={[0.07, 0.07, 0.07]} />
              </mesh>
            )}
          </group>
        </group>
      </group>
    </group>
  );
};

/** Bank of electrical cabinets with blinking indicators. */
const Cabinets: React.FC<{position: Vec3; n: number; rotY: number; t: number}> = ({position, n, rotY, t}) => {
  const led = usePS1Material({emissive: 1, fog: 0.3});
  led.uniforms.uColor.value.set('#80ff90');
  const ledR = usePS1Material({emissive: 1, fog: 0.3});
  ledR.uniforms.uColor.value.set('#ff5030');
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {Array.from({length: n}, (_, i) => (
        <group key={i} position={[i * 0.85, 0, 0]}>
          <Block size={[0.8, 2.1, 0.5]} position={[0, 1.05, 0]} material={{map: FT.cabinet()}} />
          {[0, 1, 2].map((k) => (
            <mesh key={k} material={hash(i * 7 + k + Math.floor(t * 2)) > 0.3 ? led : ledR} position={[-0.2 + k * 0.08, 1.6, 0.255]}>
              <boxGeometry args={[0.03, 0.03, 0.01]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Conduit rising from the cabinets */}
      {Array.from({length: n}, (_, i) => (
        <Block key={`c${i}`} size={[0.06, 2.4, 0.06]} position={[i * 0.85 - 0.25, 3.3, -0.15]} material={{map: textures.metal('#7a7e78')}} />
      ))}
    </group>
  );
};

/** Overhead cable tray running along Z. */
const CableTray: React.FC<{x: number; y: number; z0: number; z1: number}> = ({x, y, z0, z1}) => (
  <group>
    <Block size={[0.5, 0.04, z1 - z0]} position={[x, y, (z0 + z1) / 2]} material={{map: textures.metal('#6a6e68')}} />
    {[-1, 1].map((s) => (
      <Block key={s} size={[0.02, 0.1, z1 - z0]} position={[x + s * 0.25, y + 0.05, (z0 + z1) / 2]} material={{map: textures.metal('#6a6e68')}} />
    ))}
    <Block size={[0.4, 0.08, z1 - z0]} position={[x, y + 0.06, (z0 + z1) / 2]} material={{color: '#1e1e1c'}} />
    {Array.from({length: Math.floor((z1 - z0) / 4)}, (_, i) => z0 + 2 + i * 4).map((z) => (
      <Block key={z} size={[0.02, FACTORY.H - y, 0.02]} position={[x, (FACTORY.H + y) / 2, z]} material={{color: '#2a2a28'}} />
    ))}
  </group>
);

/** Operator console: pedestal with slanted panel, buttons, small screen. */
const Console: React.FC<{position: Vec3; rotY: number; t: number}> = ({position, rotY, t}) => {
  const scr = usePS1Material({emissive: 1, fog: 0.3, map: terminalTexture('login')});
  scr.uniforms.uColor.value.set('#90b098');
  const btn = usePS1Material({emissive: 1, fog: 0.3});
  btn.uniforms.uColor.value.set(mod(t, 1) < 0.5 ? '#40ff60' : '#208030');
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <Block size={[0.7, 0.9, 0.5]} position={[0, 0.45, 0]} material={{map: FT.steel('#56605a')}} />
      <Block size={[0.72, 0.06, 0.5]} position={[0, 0.98, 0.02]} rotation={[0.45, 0, 0]} material={{map: FT.steel('#3e463f')}} />
      <mesh material={scr} position={[-0.15, 1.02, 0.03]} rotation={[-Math.PI / 2 + 0.45, 0, 0]}>
        <planeGeometry args={[0.24, 0.18]} />
      </mesh>
      {[0.08, 0.16, 0.24].map((x, i) => (
        <mesh key={x} material={i === 1 ? btn : usePS1Material({color: i ? '#c02020' : '#c0a020'})} position={[x, 1.0, 0.0]} rotation={[0.45, 0, 0]}>
          <boxGeometry args={[0.04, 0.03, 0.04]} />
        </mesh>
      ))}
    </group>
  );
};

/** Glass chamber with a lit back panel; the body inside is a scene character (or a dark proxy). */
const Chamber: React.FC<{position: Vec3; face: number; open?: boolean; proxy?: boolean; light?: string}> = ({position, face, open, proxy, light}) => {
  const {lightLevel} = useScene();
  const glow = usePS1Material({emissive: 1, fog: 0.25, map: textures.glow()});
  const ring = usePS1Material({emissive: 1, fog: 0.25});
  const glass = usePS1Material({map: textures.glow(), color: '#8affb0', transparent: true, opacity: 0.12, fog: 0.4});
  const lv = light ? lightLevel(light) : 1;
  glow.uniforms.uColor.value.set('#4aff8a').multiplyScalar(0.45 + 0.35 * lv);
  ring.uniforms.uColor.value.set('#a8ffc8').multiplyScalar(0.6 + 0.4 * lv);
  return (
    <group position={position} rotation={[0, face, 0]}>
      <mesh material={usePS1Material({map: textures.metal('#4a4e4a')})} position={[0, 0.15, 0]}>
        <cylinderGeometry args={[0.72, 0.8, 0.3, 10]} />
      </mesh>
      <mesh material={usePS1Material({map: textures.metal('#3a3e3a')})} position={[0, 2.75, 0]}>
        <cylinderGeometry args={[0.72, 0.72, 0.3, 10]} />
      </mesh>
      <mesh material={ring} position={[0, 2.58, 0]}>
        <cylinderGeometry args={[0.66, 0.66, 0.04, 10]} />
      </mesh>
      {/* Back panel glow behind the body (toward local +Z = away from the aisle) */}
      <mesh material={glow} position={[0, 1.45, 0.5]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.0, 2.2]} />
      </mesh>
      <Block size={[1.1, 2.3, 0.06]} position={[0, 1.45, 0.58]} material={{map: textures.metal('#2a2e2a')}} />
      {!open && (
        <mesh material={glass} position={[0, 1.45, 0]} renderOrder={2}>
          <cylinderGeometry args={[0.62, 0.62, 2.3, 10, 1, true]} />
        </mesh>
      )}
      {/* Tubes feeding the chamber */}
      {[-0.5, 0.5].map((x) => (
        <Block key={x} size={[0.05, 3.6, 0.05]} position={[x, 4.6, 0.4]} material={{color: '#1a1c1a'}} />
      ))}
      {proxy && (
        <group position={[0, 0.3, 0.05]}>
          <Block size={[0.36, 0.95, 0.2]} position={[0, 1.05, 0]} material={{color: '#7a7c74'}} />
          <mesh material={usePS1Material({color: '#8a8a82'})} position={[0, 1.68, 0]}>
            <sphereGeometry args={[0.12, 6, 4]} />
          </mesh>
          {[-0.1, 0.1].map((x) => (
            <Block key={x} size={[0.12, 0.85, 0.14]} position={[x, 0.43, 0]} material={{color: '#6a6c64'}} />
          ))}
        </group>
      )}
    </group>
  );
};

const Terminal: React.FC<{states?: FactoryParams['terminal']; frame: number}> = ({states, frame}) => {
  const T = FACTORY.terminal;
  const scr = usePS1Material({emissive: 1, fog: 0.1});
  const st = states ? [...states].reverse().find((s) => frame >= s.at) : undefined;
  const on = st && st.mode !== 'off';
  scr.uniforms.map.value = on ? terminalTexture(st!.mode as 'login' | 'list' | 'file' | 'file2' | 'defect', st!.stage ?? 3, Math.floor(frame / 12) % 2 === 0) : textures.plastic('#030504');
  scr.uniforms.uColor.value.set(on ? '#c8e8d0' : '#101210');
  return (
    <group>
      {/* Desk against the wall, CRT facing into the room (-Z) */}
      <Block size={[1.4, 0.06, 0.7]} position={[T[0], 0.76, T[2] - 0.1]} material={{map: FT.steel('#3e4640')}} />
      {[-0.62, 0.62].map((x) => (
        <Block key={x} size={[0.06, 0.76, 0.6]} position={[T[0] + x, 0.38, T[2] - 0.1]} material={{map: FT.steel('#2e3430')}} />
      ))}
      <Block size={[0.62, 0.5, 0.5]} position={[T[0], T[1], T[2] + 0.2]} material={{map: textures.plastic('#8a8e84')}} />
      <mesh material={scr} position={[T[0], T[1], T[2] - 0.056]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.48, 0.36]} />
      </mesh>
      <Block size={[0.5, 0.03, 0.18]} position={[T[0], 0.8, T[2] - 0.32]} material={{map: textures.plastic('#6a6e64')}} />
    </group>
  );
};

// ---------------------------------------------------------------- the plant

export const Factory: React.FC<{params?: FactoryParams}> = ({params = {}}) => {
  const {frame} = useScene();
  const F = FACTORY;
  const clock = frame + (params.clock0 ?? 0);
  /** Line A's own clock (it can stop while the rest of the plant keeps running). */
  const lineClock = params.clockKeys ? keyed(params.clockKeys, frame) : clock;
  const feed = params.feed;
  const beltX = feed ? feed.x : F.belt.x;
  const t = clock / 30;
  const R = F.room;
  const W = F.x1 - F.x0;
  const D = F.front - F.back;
  const midZ = (F.front + F.back) / 2;
  const concrete = {map: textures.concrete('#4a4e4a')};
  const wall = {map: textures.concrete('#3e4440')};
  const doorOpen = params.door ? keyed(params.door, frame) : 0;
  const dw = F.door.w;
  const winGlow = usePS1Material({emissive: 1, fog: 0.3, map: textures.glow()});
  winGlow.uniforms.uColor.value.set('#3a9a5a');
  const loose = params.loose;
  const lk = loose ? (i: number) => keyed(loose.keys.map((k) => [k[0], k[i]] as [number, number]), frame) : null;
  const knocking = loose?.knock?.some(([a, b]) => frame >= a && frame <= b);
  const lshake = loose?.shake?.some(([a, b]) => frame >= a && frame <= b);
  const kn = knocking ? Math.max(0, Math.sin(frame * 1.9) * Math.sin(frame * 0.37 + 1)) : 0;
  const js = (q: number) => (lshake || knocking ? (hash(frame * q) - 0.5) * (lshake ? 0.06 : 0.025) : 0);
  return (
    <group>
      {/* ---------------- hall shell */}
      <Panel size={[W, D]} position={[0, 0, midZ]} rotation={[-Math.PI / 2, 0, 0]} tile={[2, 2]} material={concrete} density={0.7} />
      {/* Painted walkway lines */}
      {[-1.3, 1.3, -7.3, -4.7].map((x) => (
        <Block key={x} size={[0.08, 0.004, D - 4]} position={[x, 0.003, midZ + 1]} material={{color: '#8a7a30'}} />
      ))}
      <Panel size={[W, F.H]} position={[0, F.H / 2, F.front]} rotation={[0, Math.PI, 0]} tile={[3, 3]} material={wall} density={0.6} />
      <Panel size={[D, F.H]} position={[F.x0, F.H / 2, midZ]} rotation={[0, Math.PI / 2, 0]} tile={[3, 3]} material={wall} density={0.6} />
      <Panel size={[D, F.H]} position={[F.x1, F.H / 2, midZ]} rotation={[0, -Math.PI / 2, 0]} tile={[3, 3]} material={wall} density={0.6} />
      <Panel size={[W, D]} position={[0, F.H, midZ]} rotation={[Math.PI / 2, 0, 0]} tile={[3, 3]} material={{map: textures.metal('#2a2e2c')}} density={0.4} />
      {/* Back wall around the security door */}
      <Panel size={[F.door.x - dw / 2 - F.x0, F.H]} position={[(F.x0 + F.door.x - dw / 2) / 2, F.H / 2, F.back]} tile={[3, 3]} material={wall} density={0.6} />
      <Panel size={[F.x1 - F.door.x - dw / 2, F.H]} position={[(F.x1 + F.door.x + dw / 2) / 2, F.H / 2, F.back]} tile={[3, 3]} material={wall} density={0.6} />
      <Panel size={[dw, F.H - F.door.h]} position={[F.door.x, (F.H + F.door.h) / 2, F.back]} tile={[3, 3]} material={wall} />
      {/* Green glow strip high on the back wall (what's behind it) */}
      <mesh material={winGlow} position={[0, 4.6, F.back + 0.02]}>
        <planeGeometry args={[14, 0.7]} />
      </mesh>
      {[-6, -3, 0, 3, 6].map((x) => (
        <Block key={x} size={[0.12, 0.8, 0.08]} position={[x, 4.6, F.back + 0.05]} material={{map: FT.steel('#2e3430')}} />
      ))}
      {/* Security door: hazard frame, sliding leaf, sign, keypad */}
      {[-1, 1].map((s) => (
        <Block key={s} size={[0.2, F.door.h + 0.2, 0.3]} position={[F.door.x + s * (dw / 2 + 0.1), (F.door.h + 0.2) / 2, F.back]} material={{map: FT.hazard()}} />
      ))}
      <Block size={[dw + 0.6, 0.2, 0.3]} position={[F.door.x, F.door.h + 0.1, F.back]} material={{map: FT.hazard()}} />
      <Block size={[dw, F.door.h, 0.12]} position={[F.door.x + doorOpen * (dw + 0.1), F.door.h / 2, F.back + 0.2]} material={{map: FT.steel('#5a625c')}} />
      <Block size={[0.5, 0.4, 0.01]} position={[F.door.x + doorOpen * (dw + 0.1), 1.65, F.back + 0.265]} material={{map: signTexture(['NO', 'ENTRY'], '#a82018', '#f0e8d8', 48, 40)}} />
      <Block size={[2.6, 0.7, 0.04]} position={[F.door.x, F.door.h + 0.75, F.back + 0.05]} material={{map: signTexture(['MANUFACTURING', 'RESTRICTED'], '#a82018', '#f0e8d8', 128, 36)}} />
      <Block size={[0.18, 0.26, 0.06]} position={[F.door.x + dw / 2 + 0.45, 1.3, F.back + 0.05]} material={{map: FT.cabinet()}} />
      <Beacon position={[F.door.x - dw / 2 - 0.3, F.door.h + 0.3, F.back + 0.2]} light={params.beacon} />

      {/* Entrance wall: personnel door + sign */}
      <group position={[F.personnelDoor.x, 0, F.front - 0.02]}>
        <Block size={[1.0, 2.1, 0.06]} position={[0, 1.05, 0]} material={{map: textures.door('#4a5a52')}} />
        <Block size={[1.2, 0.08, 0.1]} position={[0, 2.14, 0]} material={{map: textures.metal('#7a7e78')}} />
        <Block size={[1.8, 0.45, 0.03]} position={[0, 2.7, -0.03]} material={{map: signTexture(['HALCYON WORKS', 'STAFF ENTRANCE'], '#d8d4c4', '#1e2a22', 128, 32)}} />
      </group>
      <Block size={[3.2, 0.5, 0.03]} position={[-4, 3.2, F.front - 0.04]} material={{map: signTexture(['SAFETY FIRST', '0 DAYS SINCE INCIDENT'], '#2a4a36', '#e8e4d4', 128, 24)}} />

      {/* Columns + roof trusses */}
      {[-10, 10].map((x) =>
        Array.from({length: 8}, (_, i) => F.back + 3 + i * 5.6).map((z) => (
          <group key={`${x}${z}`}>
            <Block size={[0.4, F.H, 0.4]} position={[x, F.H / 2, z]} material={{map: FT.steel('#56605a')}} />
            <Block size={[0.5, 1.0, 0.5]} position={[x, 0.5, z]} material={{map: FT.hazard()}} />
          </group>
        )),
      )}
      {Array.from({length: 8}, (_, i) => F.back + 3 + i * 5.6).map((z) => (
        <group key={`tr${z}`}>
          <Block size={[W, 0.35, 0.25]} position={[0, F.H - 0.6, z]} material={{map: FT.steel('#3e4640')}} />
          <Block size={[W, 0.12, 0.12]} position={[0, F.H - 1.4, z]} material={{map: FT.steel('#3e4640')}} />
          {Array.from({length: 9}, (_, k) => k).map((k) => -12 + k * 3).map((x, k) => (
            <Block key={x} size={[0.08, 0.9, 0.08]} position={[x, F.H - 1.0, z]} rotation={[0, 0, k % 2 ? 0.6 : -0.6]} material={{map: FT.steel('#3e4640')}} />
          ))}
        </group>
      ))}
      {/* Light rows */}
      {[-3, 3, -9, 9].map((x) =>
        Array.from({length: 7}, (_, i) => F.back + 4 + i * 6).map((z) => <Fixture key={`f${x}${z}`} position={[x, 6.2, z]} light={params.hallLight} drop={F.H - 6.2 - 0.4} haze={params.haze ?? 0} />),
      )}
      <CableTray x={2.4} y={5.2} z0={F.back + 1} z1={F.front - 1} />
      <CableTray x={-8.6} y={5.0} z0={F.back + 1} z1={F.front - 1} />
      {/* Wall conduit */}
      {[2.8, 3.05, 3.3].map((y) => (
        <group key={y}>
          <Block size={[0.05, 0.05, D]} position={[F.x1 - 0.1, y, midZ]} material={{map: textures.metal('#7a7e78')}} />
          <Block size={[0.05, 0.05, D]} position={[F.x0 + 0.1, y, midZ]} material={{map: textures.metal('#7a7e78')}} />
        </group>
      ))}

      {/* ---------------- production lines */}
      <Conveyor x={beltX} clock={lineClock} shake={params.shake} hide={params.hide} frame={frame} z0={feed ? FEED_Z0 : undefined} />
      <Conveyor x={F.beltB.x} clock={clock + 37} frame={frame} />
      <Gantry x={beltX} z={-8} t={t} beacon={params.beacon} />
      {feed && (
        <group>
          {/* Hatch where the line comes out of the manufacturing room */}
          <Block size={[1.3, 1.25, 0.04]} position={[beltX, F.belt.top + 0.55, F.back + 0.02]} material={{color: '#050806'}} />
          {[-1, 1].map((s) => (
            <Block key={`hp${s}`} size={[0.14, 1.45, 0.12]} position={[beltX + s * 0.72, F.belt.top + 0.5, F.back + 0.06]} material={{map: FT.hazard()}} />
          ))}
          <Block size={[1.58, 0.14, 0.12]} position={[beltX, F.belt.top + 1.24, F.back + 0.06]} material={{map: FT.hazard()}} />
          {/* Strip curtain */}
          {Array.from({length: 7}, (_, i) => (
            <Block key={`st${i}`} size={[0.15, 0.5, 0.01]} position={[beltX - 0.48 + i * 0.16, F.belt.top + 0.92, F.back + 0.08]} material={{color: '#26362c'}} />
          ))}
          <Block size={[1.6, 0.42, 0.03]} position={[beltX, F.belt.top + 1.62, F.back + 0.05]} material={{map: signTexture(['LINE 3 FEED', 'FROM MANUFACTURING'], '#c8a020', '#141210', 128, 34)}} />
          {/* Hanging rule sign over the line */}
          <Block size={[2.0, 0.62, 0.04]} position={[beltX, 3.45, -2.6]} material={{map: signTexture(['CONTAINERS MUST', 'REMAIN SEALED'], '#e2dccb', '#9a1c14', 128, 40)}} />
          {[-0.85, 0.85].map((dx) => (
            <Block key={`sc${dx}`} size={[0.015, F.H - 3.76, 0.015]} position={[beltX + dx, (F.H + 3.76) / 2 - 0.3, -2.6]} material={{color: '#2a2c2a'}} />
          ))}
        </group>
      )}
      <Gantry x={F.beltB.x} z={-14} t={t + 0.4} beacon={params.beacon} />
      <Press position={[8.4, 0, -4]} t={t} seed={0} />
      <Press position={[8.4, 0, -11]} t={t} seed={0.33} />
      <Press position={[8.4, 0, -18]} t={t} seed={0.66} />
      <Arm position={[-3.2, 0, -4]} yaw={-Math.PI / 2} t={t} seed={1} />
      <Arm position={[-3.2, 0, -20]} yaw={-Math.PI / 2} t={t} seed={2.4} />
      <Cabinets position={[F.x1 - 0.3, 0, -22]} n={10} rotY={-Math.PI / 2} t={t} />
      <Cabinets position={[F.x0 + 0.3, 0, 4]} n={8} rotY={Math.PI / 2} t={t + 3} />
      <Console position={[0.78, 0, 2.4]} rotY={Math.PI / 2} t={t} />
      <Console position={[-4.4, 0, -2]} rotY={Math.PI / 2} t={t + 0.3} />
      <Console position={[4.8, 0, -4]} rotY={Math.PI / 2} t={t + 0.6} />
      <Console position={[4.8, 0, -18]} rotY={Math.PI / 2} t={t + 1.2} />
      <Console position={[4.8, 0, -11]} rotY={Math.PI / 2} t={t + 0.9} />
      {/* Pallets of finished crates */}
      {[[9.5, 6], [11.0, 6], [9.5, 7.6]].map(([x, z]) => (
        <group key={`${x}${z}`}>
          <Block size={[1.3, 0.14, 1.1]} position={[x, 0.07, z]} material={{map: textures.floorboards('#5a4a32')}} />
          <Crate position={[x - 0.32, 0.44, z]} />
          <Crate position={[x + 0.32, 0.44, z]} />
          <Crate position={[x, 1.04, z]} />
        </group>
      ))}

      {/* The loose crate (fell off the line) */}
      {loose && lk && <Crate position={[lk(1) + js(3.3), lk(2) + Math.abs(js(5.1)), lk(3) + js(7.9)]} rotation={[lk(4) + js(2.2) * 2, lk(5), lk(6) + js(4.4) * 2]} lid={kn * 0.035} />}

      {/* ---------------- manufacturing room */}
      <Panel size={[R.x1 - R.x0, F.back - R.z1]} position={[0, 0.002, (F.back + R.z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.5, 1.5]} material={{map: textures.tiles('#2e3632', '#262c28')}} density={0.7} />
      <Panel size={[R.x1 - R.x0, R.z0 - R.z1]} position={[0, R.H, (R.z0 + R.z1) / 2]} rotation={[Math.PI / 2, 0, 0]} tile={[3, 3]} material={{map: textures.metal('#1e2220')}} density={0.4} />
      <Panel size={[R.z0 - R.z1, R.H]} position={[R.x0, R.H / 2, (R.z0 + R.z1) / 2]} rotation={[0, Math.PI / 2, 0]} tile={[3, 3]} material={{map: textures.concrete('#2e3430')}} density={0.5} />
      <Panel size={[R.z0 - R.z1, R.H]} position={[R.x1, R.H / 2, (R.z0 + R.z1) / 2]} rotation={[0, -Math.PI / 2, 0]} tile={[3, 3]} material={{map: textures.concrete('#2e3430')}} density={0.5} />
      <Panel size={[R.x1 - R.x0, R.H]} position={[0, R.H / 2, R.z1]} tile={[3, 3]} material={{map: textures.concrete('#2e3430')}} density={0.5} />
      {/* Inner face of the shared wall */}
      <Panel size={[R.x1 - F.door.x - dw / 2, R.H]} position={[(R.x1 + dw / 2) / 2, R.H / 2, R.z0]} rotation={[0, Math.PI, 0]} tile={[3, 3]} material={{map: textures.concrete('#2e3430')}} density={0.5} />
      <Panel size={[F.door.x - dw / 2 - R.x0, R.H]} position={[(R.x0 - dw / 2) / 2, R.H / 2, R.z0]} rotation={[0, Math.PI, 0]} tile={[3, 3]} material={{map: textures.concrete('#2e3430')}} density={0.5} />
      <Panel size={[dw + 0.4, R.H - F.door.h]} position={[F.door.x, (R.H + F.door.h) / 2, R.z0]} rotation={[0, Math.PI, 0]} tile={[3, 3]} material={{map: textures.concrete('#2e3430')}} />
      {/* Door reveal through the wall thickness */}
      {[-1, 1].map((s) => (
        <Block key={`rv${s}`} size={[0.06, F.door.h, F.back - R.z0]} position={[F.door.x + s * (dw / 2 + 0.03), F.door.h / 2, (F.back + R.z0) / 2]} material={{map: FT.steel('#3e4640')}} />
      ))}
      {F.chambers.xs.map((x) =>
        Array.from({length: F.chambers.n}, (_, i) => F.chambers.z0 - i * F.chambers.step).map((z, i) => (
          <Chamber key={`ch${x}${z}`} position={[x, 0, z]} face={x < 0 ? -Math.PI / 2 : Math.PI / 2} open={Math.abs(x) < 3 && i < 2} proxy={Math.abs(x) > 3 || i >= 6} light={params.roomLight} />
        )),
      )}
      {/* Assembly arms working on the open chambers near the door */}
      {[0, 1].map((i) =>
        [-1, 1].map((s) => (
          <Arm key={`ra${i}${s}`} position={[s * 1.15, 0, F.chambers.z0 - i * F.chambers.step + 0.8]} yaw={s < 0 ? Math.PI / 2 : -Math.PI / 2} t={t} seed={i * 1.7 + s} spark={params.spark} reach={0.85} />
        )),
      )}
      {/* Overhead pipes along the aisle */}
      {[-1.2, 1.2].map((x) => (
        <Block key={x} size={[0.12, 0.12, R.z0 - R.z1]} position={[x, 5.6, (R.z0 + R.z1) / 2]} material={{map: textures.metal('#4a4e4a')}} />
      ))}
      {Array.from({length: 6}, (_, i) => R.z0 - 3 - i * 5).map((z) => <Fixture key={`rf${z}`} position={[0, 5.2, z]} light={params.roomLight} drop={R.H - 5.2 - 0.2} />)}
      {feed && <Conveyor x={beltX} clock={lineClock + 11} frame={frame} z0={-33.4} z1={R.z0 - 0.05} motor={false} />}
      {feed && <Block size={[1.4, 1.3, 0.8]} position={[beltX, 0.65, -33.85]} material={{map: FT.steel('#3a4a40')}} />}
      <Terminal states={params.terminal} frame={frame} />
      <Cabinets position={[R.x0 + 0.3, 0, -32]} n={3} rotY={Math.PI / 2} t={t} />
    </group>
  );
};
