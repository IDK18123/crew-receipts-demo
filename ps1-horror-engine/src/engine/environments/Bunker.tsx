import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import {makeTexture, textures} from '../ps1/textures';
import {houseTextures as HT} from '../ps1/houseTextures';
import {factoryTextures as FT, signTexture} from '../ps1/factoryTextures';
import {hash, keyed, noise1} from '../timeline';
import type {Vec3} from '../types';
import {Block, Panel} from './blocks';
import {CRTMonitor, type FeedCam} from './surveillance';

/**
 * PROJECT SANCTUARY (LostPolygon 004: The Bunker).
 *
 * One world, built from modules. The surface modules share the suburb's
 * coordinates (street along X, road z 9..16): the civil-defence shelter at the
 * east end of the street, and north of the houses a field with the perimeter
 * fence and a maintenance exit. The underground modules sit far to the east,
 * each a separate room. `show` picks which modules are built for a shot.
 */

export type SanctuaryModule = 'shelter' | 'tunnel' | 'field' | 'exit' | 'fence' | 'dorm' | 'cafeteria' | 'greenhouse' | 'classroom' | 'medical' | 'workshop' | 'surveillance';

export const SANCTUARY = {
  shelter: {x: 30, z: 12.5, w: 7, h: 4.2},
  exit: {x: -10, z: -43.5, w: 1.3, h: 2.2, corridor: 26},
  fence: {z: -18, gateX: 4, signX: 0.9},
  dorm: [300, 0, 0] as Vec3,
  cafeteria: [330, 0, 0] as Vec3,
  greenhouse: [360, 0, 0] as Vec3,
  classroom: [390, 0, 0] as Vec3,
  medical: [420, 0, 0] as Vec3,
  workshop: [450, 0, 0] as Vec3,
  surveillance: [480, 0, 0] as Vec3,
};

export interface SanctuaryParams {
  show: SanctuaryModule[];
  /** Blast-door opening 0..1 keys (scene frames). */
  blastDoors?: [number, number][];
  /** Shelter sign text. */
  shelterSign?: string;
  /** Light id the red beacons follow. */
  beacon?: string;
  /** Maintenance exit door opening 0..1 keys. */
  exitDoor?: [number, number][];
  /** Wind strength for the field grass. */
  wind?: number;
  /** Dorm: the questioner's bed is empty. */
  emptyBed?: boolean;
  /** Dorm: night lighting (dim blue lamps). */
  night?: boolean;
  /** Workshop: the old security monitor's feed. */
  monitorFeed?: FeedCam;
  /** Workshop: frame ranges where the old monitor shows only static. */
  monitorStatic?: [number, number][];
  /** Workshop: monitor screen opened up for repair (back panel off). */
  monitorOpen?: boolean;
  /** Surveillance room: feeds for the monitor wall (first = main). */
  feeds?: (FeedCam | undefined)[];
  /** Medical: heart monitor running. */
  heartbeat?: boolean;
}

// ---------------------------------------------------------------- textures

const T = {
  chainLink: () =>
    makeTexture('chainlink', 32, 32, (g) => {
      g.clearRect(0, 0, 32, 32);
      g.strokeStyle = 'rgba(150,156,150,0.9)';
      g.lineWidth = 1;
      for (let i = -32; i < 64; i += 8) {
        g.beginPath();
        g.moveTo(i, 0);
        g.lineTo(i + 32, 32);
        g.stroke();
        g.beginPath();
        g.moveTo(i + 32, 0);
        g.lineTo(i, 32);
        g.stroke();
      }
    }),
  /** Painted, stained bunker concrete. */
  bunkerWall: (base = '#5a5e56', band = '#3e5a4a') =>
    makeTexture(`bwall${base}${band}`, 64, 64, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 64, 64);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(0,0,0,${r() * 0.08})`;
        g.fillRect(r() * 64, r() * 64, 1 + r() * 2, 1 + r() * 2);
      }
      // Painted lower band + water stains running down.
      g.fillStyle = band;
      g.fillRect(0, 40, 64, 24);
      g.fillStyle = 'rgba(20,16,10,0.25)';
      g.fillRect(0, 39, 64, 1);
      for (let i = 0; i < 4; i++) {
        const x = r() * 64;
        g.fillStyle = `rgba(60,46,30,${0.12 + r() * 0.12})`;
        g.fillRect(x, 0, 1 + r() * 2, 20 + r() * 40);
      }
    }),
  floor: (base = '#4a4c46') =>
    makeTexture(`bfloor${base}`, 64, 64, (g, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(0, 0, 64, 1);
      g.fillRect(0, 0, 1, 64);
      for (let i = 0; i < 300; i++) {
        g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.06})`;
        g.fillRect(r() * 64, r() * 64, 1 + r() * 3, 1 + r() * 2);
      }
      for (let i = 0; i < 3; i++) {
        g.fillStyle = `rgba(30,24,16,${0.1 + r() * 0.1})`;
        g.beginPath();
        g.ellipse(r() * 64, r() * 64, 4 + r() * 8, 2 + r() * 5, r() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }),
  blanket: (c: string) =>
    makeTexture(`blanket${c}`, 16, 16, (g, r) => {
      g.fillStyle = c;
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      for (let y = 2; y < 16; y += 5) g.fillRect(0, y, 16, 1);
      for (let i = 0; i < 20; i++) {
        g.fillStyle = `rgba(255,255,255,${r() * 0.05})`;
        g.fillRect(r() * 16, r() * 16, 1, 1);
      }
    }),
  leafBed: () =>
    makeTexture('leafbed', 32, 32, (g, r) => {
      g.fillStyle = '#2c2418';
      g.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = ['#3a6a2c', '#4a7a34', '#2e5a26', '#5a8a3a'][Math.floor(r() * 4)];
        g.fillRect(r() * 32, r() * 32, 2 + r() * 3, 2 + r() * 3);
      }
    }),
  chalk: (lines: string[]) =>
    makeTexture(`chalk${lines.join('/')}`, 128, 64, (g, r) => {
      g.fillStyle = '#1e2a22';
      g.fillRect(0, 0, 128, 64);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(255,255,255,${r() * 0.05})`;
        g.fillRect(r() * 128, r() * 64, 4 + r() * 10, 1);
      }
      g.fillStyle = '#d8d8cc';
      g.font = 'bold 11px monospace';
      g.textAlign = 'center';
      lines.forEach((l, i) => g.fillText(l, 64, 16 + i * 15));
    }),
  ecg: () =>
    makeTexture('ecg', 64, 32, (g) => {
      g.fillStyle = '#041008';
      g.fillRect(0, 0, 64, 32);
      g.strokeStyle = '#5aff8a';
      g.beginPath();
      g.moveTo(0, 20);
      for (let x = 0; x < 64; x += 2) {
        const p = x % 22;
        const y = p === 8 ? 6 : p === 10 ? 26 : p === 12 ? 14 : 20;
        g.lineTo(x, y);
      }
      g.stroke();
    }),
};

// ---------------------------------------------------------------- shared props

/** Fluorescent ceiling tube with halo; brightness follows `light`. */
const Tube: React.FC<{position: Vec3; light?: string; color?: string; len?: number; rotY?: number}> = ({position, light, color = '#e6f0e4', len = 1.5, rotY = 0}) => {
  const {lightLevel} = useScene();
  const tube = usePS1Material({emissive: 1, fog: 0.35});
  const halo = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.5});
  const lv = light ? lightLevel(light) : 1;
  tube.uniforms.uColor.value.set(color).multiplyScalar(0.35 + lv * 0.6);
  halo.uniforms.uColor.value.set(color).multiplyScalar(lv * 0.14);
  const g = useMemo(() => {
    const h = new THREE.PlaneGeometry(len * 1.6, 1.2);
    h.rotateX(Math.PI / 2);
    return {tube: new THREE.BoxGeometry(len, 0.04, 0.1), halo: h};
  }, [len]);
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <Block size={[len + 0.1, 0.06, 0.2]} position={[0, 0.04, 0]} material={{map: textures.metal('#5a5e58')}} />
      <mesh geometry={g.tube} material={tube} />
      <mesh geometry={g.halo} material={halo} position={[0, -0.03, 0]} renderOrder={3} />
    </group>
  );
};

/** Wall-mounted PA horn speaker. `rotY` faces it into the room. */
const Speaker: React.FC<{position: Vec3; rotY?: number}> = ({position, rotY = 0}) => {
  const g = useMemo(() => {
    const c = new THREE.CylinderGeometry(0.16, 0.05, 0.3, 8, 1, true);
    c.rotateX(Math.PI / 2);
    return c;
  }, []);
  const mat = usePS1Material({map: textures.metal('#7a7a6e'), side: THREE.DoubleSide});
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <Block size={[0.12, 0.2, 0.12]} position={[0, 0, -0.08]} material={{map: textures.metal('#4a4a44')}} />
      <mesh geometry={g} material={mat} position={[0, 0, 0.12]} rotation={[0.25, 0, 0]} />
    </group>
  );
};

/** Security camera on a wall bracket, red LED blinking. `rotY` aims it. */
const SecurityCam: React.FC<{position: Vec3; rotY?: number; pitch?: number}> = ({position, rotY = 0, pitch = -0.35}) => {
  const {frame} = useScene();
  const led = usePS1Material({emissive: 1});
  led.uniforms.uColor.value.set(Math.floor(frame / 20) % 2 === 0 ? '#ff2a1a' : '#3a0a08');
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <Block size={[0.06, 0.06, 0.25]} position={[0, 0, -0.12]} material={{map: textures.metal('#3a3a36')}} />
      <group rotation={[pitch, 0, 0]}>
        <Block size={[0.16, 0.14, 0.34]} position={[0, -0.04, 0.12]} material={{map: textures.plastic('#c8c4b4')}} />
        <Block size={[0.09, 0.09, 0.04]} position={[0, -0.04, 0.3]} material={{color: '#101010'}} />
        <mesh material={led} position={[0.05, 0.02, 0.29]}>
          <boxGeometry args={[0.02, 0.02, 0.01]} />
        </mesh>
      </group>
    </group>
  );
};

/** Run of pipe (axis 'x' or 'z'). */
const Pipe: React.FC<{from: Vec3; len: number; axis: 'x' | 'z' | 'y'; r?: number; color?: string}> = ({from, len, axis, r = 0.06, color = '#5a5a52'}) => {
  const size: Vec3 = axis === 'x' ? [len, r * 2, r * 2] : axis === 'z' ? [r * 2, r * 2, len] : [r * 2, len, r * 2];
  const pos: Vec3 = axis === 'x' ? [from[0] + len / 2, from[1], from[2]] : axis === 'z' ? [from[0], from[1], from[2] + len / 2] : [from[0], from[1] + len / 2, from[2]];
  return <Block size={size} position={pos} material={{map: textures.metal(color)}} />;
};

/** Concrete room shell centred on its origin: floor, four walls, ceiling, ceiling pipes, tubes. */
const Room: React.FC<{
  w: number;
  d: number;
  h: number;
  wall?: string;
  band?: string;
  floor?: string;
  tubes?: {x: number; z: number; rotY?: number}[];
  light?: string;
  tubeColor?: string;
  doorZ?: -1 | 1;
}> = ({w, d, h, wall, band, floor, tubes = [], light, tubeColor, doorZ}) => {
  const wm = {map: T.bunkerWall(wall, band)};
  return (
    <group>
      <Panel size={[w, d]} position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: T.floor(floor)}} density={1.4} />
      <Panel size={[w, d]} position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: textures.concrete('#3a3c38')}} density={0.8} />
      <Panel size={[w, h]} position={[0, h / 2, -d / 2]} tile={[3, h]} material={wm} density={1.2} />
      <Panel size={[w, h]} position={[0, h / 2, d / 2]} rotation={[0, Math.PI, 0]} tile={[3, h]} material={wm} density={1.2} />
      <Panel size={[d, h]} position={[-w / 2, h / 2, 0]} rotation={[0, Math.PI / 2, 0]} tile={[3, h]} material={wm} density={1.2} />
      <Panel size={[d, h]} position={[w / 2, h / 2, 0]} rotation={[0, -Math.PI / 2, 0]} tile={[3, h]} material={wm} density={1.2} />
      {/* Ceiling services: two pipe runs and a duct */}
      <Pipe from={[-w / 2, h - 0.2, -d / 2 + 0.3]} len={w} axis="x" r={0.07} color="#6a5a46" />
      <Pipe from={[-w / 2, h - 0.38, -d / 2 + 0.55]} len={w} axis="x" r={0.045} color="#4a5a52" />
      <Block size={[0.6, 0.35, d]} position={[w / 2 - 0.6, h - 0.25, 0]} material={{map: textures.metal('#5e625c')}} />
      {doorZ !== undefined && (
        <group position={[0, 0, (doorZ * d) / 2 - doorZ * 0.03]}>
          <Block size={[1.2, 2.2, 0.08]} position={[0, 1.1, 0]} material={{map: FT.steel('#4a524c')}} />
          <Block size={[1.4, 0.12, 0.12]} position={[0, 2.26, 0]} material={{map: FT.hazard()}} />
        </group>
      )}
      {tubes.map((t, i) => (
        <Tube key={i} position={[t.x, h - 0.06, t.z]} rotY={t.rotY} light={light} color={tubeColor} />
      ))}
    </group>
  );
};

// ---------------------------------------------------------------- surface: shelter

const Shelter: React.FC<{params: SanctuaryParams; tunnel: boolean}> = ({params, tunnel}) => {
  const {frame, lightLevel} = useScene();
  const S = SANCTUARY.shelter;
  const open = params.blastDoors ? keyed(params.blastDoors, frame) : 0;
  const lv = params.beacon ? lightLevel(params.beacon) : 0;
  const beaconMat = usePS1Material({emissive: 1, fog: 0.3});
  beaconMat.uniforms.uColor.value.set('#ff2a1a').multiplyScalar(0.25 + lv * 1.1);
  const halo = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.4});
  halo.uniforms.uColor.value.set('#ff3020').multiplyScalar(lv * 0.5);
  const hill = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    return g;
  }, []);
  const hillMat = usePS1Material({map: HT.grass('#3a4a2a'), repeat: [8, 8]});
  const leaf = S.w / 2;
  const concrete = {map: textures.concrete('#6a6a62')};
  return (
    <group position={[S.x, 0, S.z]}>
      {/* Earth mound over the shelter: a slab over the tunnel, banks either side, a hill behind */}
      <Block size={[24, 2.2, S.w + 3]} position={[14, S.h + 1.3, 0]} material={{map: HT.grass('#3a4a2a')}} />
      {[-1, 1].map((sz) => (
        <mesh key={`bank${sz}`} geometry={hill} material={hillMat} position={[14, -0.2, sz * (S.w / 2 + 7.5)]} scale={[14, 6.6, 7]} />
      ))}
      <mesh geometry={hill} material={hillMat} position={[30, -0.2, 0]} scale={[10, 7.2, 14]} />
      {/* Portal: wing walls, lintel, buttresses (front face at local x = 0, facing -X) */}
      <Block size={[4, 6.2, 5.5]} position={[2, 3.1, -(leaf + 2.75)]} material={concrete} />
      <Block size={[4, 6.2, 5.5]} position={[2, 3.1, leaf + 2.75]} material={concrete} />
      <Block size={[4, 6.2 - S.h, S.w]} position={[2, (6.2 + S.h) / 2, 0]} material={concrete} />
      {[-1, 1].map((s) => (
        <Block key={`bt${s}`} size={[1.2, 5.0, 1.2]} position={[-0.6, 2.5, s * (leaf + 6.2)]} material={concrete} />
      ))}
      {/* Hazard frame */}
      {[-1, 1].map((s) => (
        <Block key={`hz${s}`} size={[0.12, S.h, 0.3]} position={[-0.05, S.h / 2, s * (leaf + 0.15)]} material={{map: FT.hazard()}} />
      ))}
      <Block size={[0.12, 0.3, S.w + 0.6]} position={[-0.05, S.h + 0.15, 0]} material={{map: FT.hazard()}} />
      {/* Sign */}
      <Block size={[0.06, 0.9, 5.2]} position={[-0.06, S.h + 0.95, 0]} rotation={[0, 0, 0]} material={{map: signTexture([params.shelterSign ?? 'CIVIL DEFENSE', 'SHELTER 7'], '#d8d0b8', '#1a1a18', 160, 36)}} />
      {/* Blast doors: two thick leaves sliding into the wing walls */}
      {[-1, 1].map((s) => (
        <group key={`bd${s}`} position={[1.0, 0, s * (leaf / 2 + open * (leaf + 0.1))]}>
          <Block size={[0.7, S.h - 0.05, leaf]} position={[0, (S.h - 0.05) / 2, 0]} material={{map: FT.steel('#5a5e58')}} />
          {[0.8, 1.9, 3.0].map((y) => (
            <Block key={y} size={[0.74, 0.14, leaf - 0.2]} position={[0, y, 0]} material={{map: textures.metal('#6e6a5e')}} />
          ))}
          <Block size={[0.74, S.h - 0.05, 0.16]} position={[0, (S.h - 0.05) / 2, -s * (leaf / 2 - 0.08)]} material={{map: FT.hazard()}} />
        </group>
      ))}
      {/* Red beacons on the buttresses */}
      {[-1, 1].map((s) => (
        <group key={`bc${s}`} position={[-0.6, 5.2, s * (leaf + 6.2)]}>
          <mesh material={beaconMat}>
            <cylinderGeometry args={[0.18, 0.2, 0.3, 8]} />
          </mesh>
          <mesh material={halo} rotation={[0, Math.PI / 2, 0]} renderOrder={3}>
            <planeGeometry args={[2.2, 2.2]} />
          </mesh>
        </group>
      ))}
      {/* Plaza: paving and barriers */}
      <Panel size={[9, 20]} position={[-4.5, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.5, 1.5]} material={{map: HT.paving('#6e6a62')}} />
      {[-7.5, 7.5].map((z) => (
        <Block key={`br${z}`} size={[3.0, 0.9, 0.5]} position={[-5, 0.45, z]} material={{map: textures.concrete('#8a8678')}} />
      ))}
      {/* Siren pole with PA horns */}
      <group position={[-9, 0, -7.2]}>
        <Block size={[0.14, 6.2, 0.14]} position={[0, 3.1, 0]} material={{map: textures.metal('#6a6a64')}} />
        <Speaker position={[0, 5.9, 0.12]} rotY={0.4} />
        <Speaker position={[0, 5.9, -0.12]} rotY={Math.PI - 0.4} />
        <Speaker position={[0.12, 5.5, 0]} rotY={Math.PI / 2} />
        <Block size={[0.3, 0.4, 0.2]} position={[0, 1.4, 0.12]} material={{map: textures.metal('#5a6a5a')}} />
      </group>
      {/* Tunnel behind the doors */}
      {tunnel && (
        <group>
          <Panel size={[24, S.w]} position={[13, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: T.floor('#4a4a44')}} density={1} />
          <Panel size={[24, S.w]} position={[13, S.h + 0.2, 0]} rotation={[Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: textures.concrete('#3a3a36')}} density={0.8} />
          <Panel size={[24, S.h + 0.2]} position={[13, (S.h + 0.2) / 2, -leaf]} tile={[3, 3]} material={{map: T.bunkerWall('#5a5a54', '#5a3a2e')}} density={1} />
          <Panel size={[24, S.h + 0.2]} position={[13, (S.h + 0.2) / 2, leaf]} rotation={[0, Math.PI, 0]} tile={[3, 3]} material={{map: T.bunkerWall('#5a5a54', '#5a3a2e')}} density={1} />
          <Panel size={[S.w, S.h + 0.2]} position={[25, (S.h + 0.2) / 2, 0]} rotation={[0, -Math.PI / 2, 0]} tile={[3, 3]} material={{color: '#0a0a0a'}} />
          {[4, 10, 16, 22].map((x) => (
            <Tube key={x} position={[x, S.h + 0.1, 0]} rotY={Math.PI / 2} color="#ff4a3a" light={params.beacon} />
          ))}
          <Pipe from={[1.5, S.h - 0.2, -leaf + 0.2]} len={23} axis="x" r={0.08} color="#6a5a46" />
          <Block size={[22, 0.04, 0.3]} position={[13, 0.02, 0]} material={{color: '#9a8a30'}} />
        </group>
      )}
    </group>
  );
};

// ---------------------------------------------------------------- surface: field, exit, fence

/** Field grass tufts swaying in the wind. */
const Tufts: React.FC<{x0: number; x1: number; z0: number; z1: number; n: number; wind: number}> = ({x0, x1, z0, z1, n, wind}) => {
  const {t} = useScene();
  const mat = usePS1Material({map: HT.leaves('#5a7a34'), side: THREE.DoubleSide});
  const geo = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 2; i++) {
      const p = new THREE.PlaneGeometry(0.5, 0.35);
      p.translate(0, 0.17, 0);
      p.rotateY(i * Math.PI / 2);
      parts.push(p);
    }
    const g = new THREE.BufferGeometry();
    const pos: number[] = [], uv: number[] = [], nor: number[] = [];
    parts.forEach((p) => {
      const ni = p.toNonIndexed();
      pos.push(...(ni.attributes.position.array as Float32Array));
      uv.push(...(ni.attributes.uv.array as Float32Array));
      nor.push(...(ni.attributes.normal.array as Float32Array));
    });
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return g;
  }, []);
  const items = useMemo(() => Array.from({length: n}, (_, i) => [x0 + hash(i * 1.7) * (x1 - x0), z0 + hash(i * 3.3 + 1) * (z1 - z0), 0.7 + hash(i * 5.1) * 0.7] as const), [x0, x1, z0, z1, n]);
  return (
    <group>
      {items.map(([x, z, s], i) => (
        <mesh key={i} geometry={geo} material={mat} position={[x, 0, z]} scale={[s, s, s]} rotation={[Math.sin(t * 1.7 + x * 0.3 + z * 0.2) * 0.18 * wind, hash(i) * 3, Math.sin(t * 1.3 + z * 0.4) * 0.12 * wind]} />
      ))}
    </group>
  );
};

const Field: React.FC<{params: SanctuaryParams}> = ({params}) => {
  const wind = params.wind ?? 1;
  const F = SANCTUARY.fence;
  return (
    <group>
      <Panel size={[140, 62]} position={[0, 0.01, -49]} rotation={[-Math.PI / 2, 0, 0]} tile={[3, 3]} density={0.5} material={{map: HT.grass('#4a6a2c')}} />
      <Tufts x0={-26} x1={14} z0={-46} z1={F.z - 0.5} n={170} wind={wind} />
      {/* A dirt track from the exit towards the fence */}
      <Panel size={[1.6, 24]} position={[-8, 0.012, -31]} rotation={[-Math.PI / 2, 0, -0.18]} tile={[1.6, 2]} material={{map: textures.concrete('#6a5e48')}} />
    </group>
  );
};

const Exit: React.FC<{params: SanctuaryParams}> = ({params}) => {
  const {frame} = useScene();
  const E = SANCTUARY.exit;
  const open = params.exitDoor ? keyed(params.exitDoor, frame) : 0;
  const L = E.corridor;
  const W = 2.4, H = 2.7;
  const berm = useMemo(() => new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), []);
  const bermMat = usePS1Material({map: HT.grass('#4a6a2c'), repeat: [6, 6]});
  const wall = {map: T.bunkerWall('#545850', '#3a4a40')};
  return (
    <group position={[E.x, 0, E.z]}>
      {/* Grass berm hiding the corridor */}
      <mesh geometry={berm} material={bermMat} position={[0, -0.3, -L / 2 - 2]} scale={[6, 4.2, L / 2 + 1.5]} />
      {/* Headwall with the door (facing +Z) */}
      <Block size={[3.0, 3.4, 0.5]} position={[-(E.w / 2 + 1.5), 1.7, -0.25]} material={{map: textures.concrete('#6a6a62')}} />
      <Block size={[3.0, 3.4, 0.5]} position={[E.w / 2 + 1.5, 1.7, -0.25]} material={{map: textures.concrete('#6a6a62')}} />
      {/* Concrete housing over the first metres of the corridor */}
      <Block size={[W + 0.6, 0.4, 4.5]} position={[0, H + 0.2, -2.75]} material={{map: textures.concrete('#5e5e56')}} />
      {[-1, 1].map((sx) => (
        <Block key={`hs${sx}`} size={[0.3, H + 0.4, 4.5]} position={[sx * (W / 2 + 0.15), (H + 0.4) / 2, -2.75]} material={{map: textures.concrete('#5e5e56')}} />
      ))}
      <Block size={[E.w + 0.2, 3.4 - E.h, 0.5]} position={[0, (3.4 + E.h) / 2, -0.25]} material={{map: textures.concrete('#6a6a62')}} />
      <Block size={[E.w + 0.5, 0.18, 0.6]} position={[0, E.h + 0.1, 0.05]} material={{map: FT.hazard()}} />
      {/* Door: hinged on the left (-X), swings outward to +Z */}
      <group position={[-E.w / 2, 0, 0.02]} rotation={[0, -open * 1.7, 0]}>
        <Block size={[E.w, E.h, 0.1]} position={[E.w / 2, E.h / 2, 0]} material={{map: FT.steel('#56605a')}} />
        <Block size={[0.1, 0.3, 0.06]} position={[E.w - 0.15, 1.05, 0.08]} material={{map: textures.metal('#8a8a80')}} />
        <Block size={[0.14, 0.22, 0.06]} position={[E.w - 0.2, 1.05, -0.08]} material={{map: textures.metal('#9a8a5a')}} />
        <Block size={[0.5, 0.06, 0.05]} position={[E.w / 2, 1.0, -0.08]} material={{map: textures.metal('#6a6a62')}} />
        <Block size={[0.5, 0.3, 0.02]} position={[E.w / 2, 1.6, 0.06]} material={{map: signTexture(['MAINTENANCE', 'NO EXIT'], '#c8a020', '#141210', 64, 32)}} />
      </group>
      {/* Corridor behind the door, running -Z */}
      <Panel size={[W, L]} position={[0, 0.04, -L / 2]} rotation={[-Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: T.floor('#46483f')}} density={1.4} />
      <Panel size={[W, L]} position={[0, H, -L / 2]} rotation={[Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: textures.concrete('#34362f')}} density={1} />
      <Panel size={[L, H]} position={[-W / 2, H / 2, -L / 2]} rotation={[0, Math.PI / 2, 0]} tile={[3, H]} material={wall} density={1.4} />
      <Panel size={[L, H]} position={[W / 2, H / 2, -L / 2]} rotation={[0, -Math.PI / 2, 0]} tile={[3, H]} material={wall} density={1.4} />
      <Panel size={[W, H]} position={[0, H / 2, -L]} tile={[2, H]} material={{color: '#060606'}} />
      {/* Corridor headwall with the door opening (inside face) */}
      <Panel size={[(W - E.w) / 2, H]} position={[-(W + E.w) / 4, H / 2, -0.5]} rotation={[0, Math.PI, 0]} material={wall} />
      <Panel size={[(W - E.w) / 2, H]} position={[(W + E.w) / 4, H / 2, -0.5]} rotation={[0, Math.PI, 0]} material={wall} />
      <Panel size={[E.w, H - E.h]} position={[0, (H + E.h) / 2, -0.5]} rotation={[0, Math.PI, 0]} material={wall} />
      {[-1, 1].map((s) => (
        <Block key={`jb${s}`} size={[0.05, E.h, 0.5]} position={[s * (E.w / 2 + 0.02), E.h / 2, -0.25]} material={{map: FT.steel('#3e4640')}} />
      ))}
      <Pipe from={[-W / 2 + 0.15, H - 0.2, -L]} len={L} axis="z" r={0.06} color="#5a4a3a" />
      <Pipe from={[-W / 2 + 0.32, H - 0.3, -L]} len={L} axis="z" r={0.04} color="#4a5a52" />
      <Pipe from={[W / 2 - 0.15, 0.4, -L]} len={L} axis="z" r={0.07} color="#5a5a52" />
      {[-4, -10, -16, -22].map((z) => (
        <Tube key={z} position={[0, H - 0.06, z]} rotY={Math.PI / 2} light="exitTube" color="#d8e4d4" />
      ))}
      <SecurityCam position={[W / 2 - 0.1, H - 0.25, -6]} rotY={-Math.PI / 2 - 0.4} />
    </group>
  );
};

const Fence: React.FC = () => {
  const F = SANCTUARY.fence;
  const meshL = usePS1Material({map: T.chainLink(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, repeat: [31, 3]});
  const meshR = usePS1Material({map: T.chainLink(), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, repeat: [27, 3]});
  const gl = F.gateX - 1.5 + 60; // left run: -60 .. gate
  const gr = 60 - (F.gateX + 1.5);
  const geoL = useMemo(() => new THREE.PlaneGeometry(gl, 2.6, 30, 2), [gl]);
  const geoR = useMemo(() => new THREE.PlaneGeometry(gr, 2.6, 30, 2), [gr]);
  const posts = useMemo(() => [...Array.from({length: 41}, (_, i) => -60 + i * 3).filter((x) => Math.abs(x - F.gateX) > 1.6), F.gateX - 1.5, F.gateX + 1.5], [F.gateX]);
  return (
    <group>
      {/* Chain-link, with a gap at the gate */}
      <mesh geometry={geoL} material={meshL} position={[-60 + gl / 2, 1.3, F.z]} />
      <mesh geometry={geoR} material={meshR} position={[60 - gr / 2, 1.3, F.z]} />
      {posts.map((x) => (
        <Block key={x} size={[0.07, 2.9, 0.07]} position={[x, 1.45, F.z]} material={{map: textures.metal('#7a7e78')}} />
      ))}
      {/* Barbed wire */}
      {[2.72, 2.84].map((y) => (
        <Block key={y} size={[120, 0.015, 0.015]} position={[0, y, F.z - 0.1]} material={{color: '#5a5a54'}} />
      ))}
      {/* Gate: swung open */}
      <group position={[F.gateX - 1.5, 0, F.z]} rotation={[0, 1.2, 0]}>
        <Block size={[3, 2.4, 0.06]} position={[1.5, 1.25, 0]} material={{map: T.chainLink(), transparent: true, alphaTest: 0.3}} />
        <Block size={[3, 0.06, 0.06]} position={[1.5, 2.45, 0]} material={{map: textures.metal('#7a7e78')}} />
      </group>
      {/* The sign faces the town: you only read it once you are out */}
      <group position={[F.signX, 0, F.z + 0.12]}>
        <Block size={[2.6, 1.5, 0.05]} position={[0, 1.55, 0]} material={{map: signTexture(['PROJECT SANCTUARY', 'HUMAN ISOLATION STUDY', 'EXPERIMENT IN PROGRESS'], '#e4e0d4', '#1a2a4a', 192, 96)}} />
        <Block size={[2.7, 0.08, 0.07]} position={[0, 2.33, 0]} material={{map: textures.metal('#6a6e68')}} />
        <Block size={[0.5, 0.28, 0.02]} position={[-0.9, 0.62, 0.02]} material={{map: signTexture(['RESTRICTED', 'AREA'], '#a82018', '#f0e8d8', 64, 32)}} />
      </group>
    </group>
  );
};

// ---------------------------------------------------------------- underground rooms

const BLANKETS = ['#5a4a3a', '#3a4a5a', '#4a5a3a', '#6a5a4a', '#4a3a3a', '#5a5a4a'];

/** Triple bunk, long axis along X, head end at +X. */
const Bunk: React.FC<{position: Vec3; seed: number; empty?: number[]}> = ({position, seed, empty = []}) => (
  <group position={position}>
    {[-1, 1].map((sx) =>
      [-1, 1].map((sz) => <Block key={`${sx}${sz}`} size={[0.05, 2.4, 0.05]} position={[sx * 0.98, 1.2, sz * 0.44]} material={{map: textures.metal('#5a5e5a')}} />),
    )}
    {[0, 1, 2].map((lv) => {
      const y = 0.32 + lv * 0.78;
      const c = BLANKETS[Math.floor(hash(seed * 3.1 + lv) * BLANKETS.length)];
      const isEmpty = empty.includes(lv);
      return (
        <group key={lv} position={[0, y, 0]}>
          <Block size={[2.0, 0.05, 0.9]} position={[0, 0, 0]} material={{map: textures.metal('#4a4e4a')}} />
          <Block size={[1.94, 0.12, 0.84]} position={[0, 0.085, 0]} material={{map: T.blanket('#8a8676')}} />
          <Block size={[0.32, 0.08, 0.6]} position={[0.75, 0.18, 0]} material={{map: T.blanket('#c8c4b4')}} />
          {isEmpty ? (
            <Block size={[0.4, 0.1, 0.7]} position={[-0.7, 0.19, 0]} material={{map: T.blanket(c)}} />
          ) : (
            <Block size={[1.3, 0.05, 0.86]} position={[-0.28, 0.17, 0]} material={{map: T.blanket(c)}} />
          )}
        </group>
      );
    })}
    <Block size={[0.04, 1.9, 0.3]} position={[-1.02, 1.0, 0]} material={{map: textures.metal('#6a6e6a')}} />
  </group>
);

const Dorm: React.FC<{params: SanctuaryParams}> = ({params}) => {
  const W = 10, D = 14, H = 3;
  const zs = [-5.4, -3.2, -1.0, 1.2, 3.4, 5.6];
  return (
    <group position={SANCTUARY.dorm}>
      <Room w={W} d={D} h={H} wall="#55594f" band="#3e4a56" floor="#3e403a" light="dormTube" tubeColor={params.night ? '#5a6a9a' : '#e6f0e4'} tubes={[{x: 0, z: -4}, {x: 0, z: 0}, {x: 0, z: 4}]} doorZ={1} />
      {zs.map((z, i) => (
        <group key={z}>
          <Bunk position={[-W / 2 + 1.1, 0, z]} seed={i} empty={params.emptyBed && i === 3 ? [0] : []} />
          <group rotation={[0, Math.PI, 0]}>
            <Bunk position={[-W / 2 + 1.1, 0, -z]} seed={i + 9} />
          </group>
        </group>
      ))}
      {/* Lockers at the back */}
      {Array.from({length: 7}, (_, i) => (
        <Block key={i} size={[0.6, 1.9, 0.5]} position={[-2.1 + i * 0.62, 0.95, -D / 2 + 0.3]} material={{map: textures.metal(i % 3 === 0 ? '#5a6a5a' : '#4e5a5a')}} />
      ))}
      {/* Laundry line with hanging clothes */}
      <Block size={[0.01, 0.01, 10]} position={[0, 2.35, 0]} material={{color: '#2a2a2a'}} />
      {[-3.6, -2.2, 0.4, 2.8].map((z, i) => (
        <Block key={z} size={[0.03, 0.55, 0.45]} position={[0, 2.08, z]} material={{map: textures.cloth(['#8a8670', '#6a6a7a', '#7a6a5a', '#9a9688'][i])}} />
      ))}
      <Speaker position={[0, 2.5, -D / 2 + 0.15]} />
      <SecurityCam position={[W / 2 - 0.2, 2.6, D / 2 - 0.3]} rotY={Math.PI + 0.7} />
      {/* Night lamps */}
      {params.night && [-3, 3].map((z) => <Block key={z} size={[0.12, 0.12, 0.05]} position={[0, 2.2, z * 2]} material={{color: '#3a4a7a'}} />)}
    </group>
  );
};

const Cafeteria: React.FC = () => {
  const W = 12, D = 12, H = 3.2;
  return (
    <group position={SANCTUARY.cafeteria}>
      <Room w={W} d={D} h={H} wall="#5e5a4c" band="#5a4a36" floor="#4a463c" light="cafTube" tubes={[{x: -3, z: -2}, {x: 3, z: -2}, {x: -3, z: 3}, {x: 3, z: 3}]} />
      {/* Long tables + benches (along Z) */}
      {[-3.6, -1.2, 1.2, 3.6].map((x) => (
        <group key={x} position={[x, 0, 1]}>
          <Block size={[0.9, 0.05, 6.5]} position={[0, 0.74, 0]} material={{map: textures.laminate('#8a8270')}} />
          {[-2.8, 2.8].map((z) => (
            <Block key={z} size={[0.7, 0.72, 0.06]} position={[0, 0.36, z]} material={{map: textures.metal('#4a4a44')}} />
          ))}
          {[-0.62, 0.62].map((dx) => (
            <Block key={dx} size={[0.3, 0.04, 6.3]} position={[dx, 0.44, 0]} material={{map: textures.laminate('#6a5e4a')}} />
          ))}
          {/* Trays */}
          {[-2.4, -1.2, 0, 1.2, 2.4].map((z, i) => (
            <Block key={z} size={[0.32, 0.02, 0.4]} position={[(i % 2 ? 0.24 : -0.24), 0.775, z]} material={{map: textures.metal('#8a8a84')}} />
          ))}
        </group>
      ))}
      {/* Serving counter at the back */}
      <Block size={[7, 0.95, 0.8]} position={[0, 0.475, -D / 2 + 1.1]} material={{map: textures.metal('#7a7e78')}} />
      <Block size={[6.6, 0.12, 0.6]} position={[0, 0.98, -D / 2 + 1.1]} material={{map: textures.metal('#9a9a92')}} />
      <Block size={[7, 0.05, 0.4]} position={[0, 1.6, -D / 2 + 1.0]} material={{map: textures.metal('#6a6e68')}} />
      <Block size={[3.4, 0.7, 0.04]} position={[0, 2.3, -D / 2 + 0.05]} material={{map: signTexture(['RATIONS ARE LIFE', 'WASTE NOTHING'], '#c8b888', '#2a1e14', 128, 28)}} />
      <Speaker position={[-W / 2 + 0.15, 2.6, 0]} rotY={Math.PI / 2} />
      <SecurityCam position={[W / 2 - 0.2, 2.8, -D / 2 + 0.3]} rotY={-0.7} />
    </group>
  );
};

const Greenhouse: React.FC = () => {
  const W = 12, D = 14, H = 3.2;
  const {t} = useScene();
  const plant = usePS1Material({map: HT.leaves('#3a6a2a')});
  const pg = useMemo(() => new THREE.IcosahedronGeometry(0.22, 0), []);
  const grow = usePS1Material({emissive: 1, fog: 0.3});
  grow.uniforms.uColor.value.set('#ff80e0').multiplyScalar(0.9);
  return (
    <group position={SANCTUARY.greenhouse}>
      <Room w={W} d={D} h={H} wall="#5a5e52" band="#3a5a3a" floor="#3e3a30" light="ghTube" tubeColor="#f0d8f0" tubes={[{x: 0, z: -5}, {x: 0, z: 5}]} />
      {[-3.5, 0, 3.5].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          {/* Raised grow bed */}
          <Block size={[1.4, 0.7, 10]} position={[0, 0.35, 0]} material={{map: textures.metal('#5a5248')}} />
          <Block size={[1.3, 0.04, 9.9]} position={[0, 0.71, 0]} material={{map: T.leafBed()}} />
          {Array.from({length: 18}, (_, i) =>
            [-0.35, 0.35].map((dx) => (
              <mesh key={`${i}${dx}`} geometry={pg} material={plant} position={[dx, 0.85 + hash(x + i + dx) * 0.08, -4.6 + i * 0.54]} scale={[1, 0.8 + hash(i * 2 + x) * 0.6, 1]} rotation={[0, i, Math.sin(t * 0.8 + i) * 0.03]} />
            )),
          )}
          {/* Grow-light bars */}
          <mesh material={grow} position={[0, 2.4, 0]}>
            <boxGeometry args={[0.18, 0.04, 9.6]} />
          </mesh>
          <Block size={[0.24, 0.08, 9.8]} position={[0, 2.45, 0]} material={{map: textures.metal('#3a3a36')}} />
          {/* Irrigation pipe */}
          <Pipe from={[0.6, 0.78, -5]} len={10} axis="z" r={0.025} color="#2a4a6a" />
        </group>
      ))}
      <Block size={[2.6, 0.5, 0.04]} position={[0, 2.4, -D / 2 + 0.05]} material={{map: signTexture(['FOOD PRODUCTION', 'SECTOR C'], '#2a4a2a', '#d8e0c8', 96, 20)}} />
      <Speaker position={[W / 2 - 0.15, 2.6, 0]} rotY={-Math.PI / 2} />
      <SecurityCam position={[-W / 2 + 0.2, 2.8, D / 2 - 0.3]} rotY={Math.PI - 0.7} />
    </group>
  );
};

const Classroom: React.FC = () => {
  const W = 8, D = 8, H = 3;
  return (
    <group position={SANCTUARY.classroom}>
      <Room w={W} d={D} h={H} wall="#5e6050" band="#4a5a4a" floor="#4a4840" light="classTube" tubes={[{x: -1.5, z: 0}, {x: 1.5, z: 0}]} />
      <Block size={[3.6, 1.3, 0.05]} position={[0, 1.55, -D / 2 + 0.05]} material={{map: T.chalk(['THE SURFACE IS DEATH', 'STAY BELOW', 'STAY ALIVE'])}} />
      <Block size={[1.4, 0.8, 0.6]} position={[-2.2, 0.4, -D / 2 + 1.3]} material={{map: textures.laminate('#6a5a46')}} />
      {[-1.5, 0, 1.5].map((x) =>
        [-0.8, 0.6, 2.0].map((z) => (
          <group key={`${x}${z}`} position={[x, 0, z]}>
            <Block size={[0.7, 0.04, 0.5]} position={[0, 0.58, 0]} material={{map: textures.laminate('#8a7a5e')}} />
            <Block size={[0.04, 0.56, 0.04]} position={[0.3, 0.28, 0.2]} material={{map: textures.metal('#4a4a44')}} />
            <Block size={[0.04, 0.56, 0.04]} position={[-0.3, 0.28, 0.2]} material={{map: textures.metal('#4a4a44')}} />
            <Block size={[0.38, 0.04, 0.36]} position={[0, 0.34, 0.5]} material={{map: textures.laminate('#5a4a3a')}} />
          </group>
        )),
      )}
      {/* Gas-mask poster */}
      <Block size={[0.8, 1.0, 0.03]} position={[W / 2 - 0.05, 1.7, -1.5]} rotation={[0, -Math.PI / 2, 0]} material={{map: signTexture(['RADIATION', 'KILLS', 'OBEY THE', 'SPEAKERS'], '#c8b888', '#5a1a14', 64, 80)}} />
      <Speaker position={[-W / 2 + 0.15, 2.5, -2]} rotY={Math.PI / 2} />
    </group>
  );
};

const Medical: React.FC<{params: SanctuaryParams}> = ({params}) => {
  const W = 6, D = 7, H = 3;
  const {frame} = useScene();
  const ecg = usePS1Material({map: T.ecg(), emissive: 1, fog: 0.2});
  ecg.uniforms.uOffset.value.set(params.heartbeat === false ? 0 : (frame / 45) % 1, 0);
  return (
    <group position={SANCTUARY.medical}>
      <Room w={W} d={D} h={H} wall="#646a60" band="#5a6a62" floor="#50544c" light="medTube" tubeColor="#e8eee0" tubes={[{x: 0, z: -1}]} />
      {/* Hospital bed: head at -X, against the wall */}
      <group position={[-0.6, 0, -1.2]}>
        <Block size={[2.1, 0.08, 0.95]} position={[0, 0.55, 0]} material={{map: textures.metal('#8a8e8a')}} />
        <Block size={[2.0, 0.14, 0.88]} position={[0, 0.66, 0]} material={{map: T.blanket('#d8d4c8')}} />
        <Block size={[0.05, 0.9, 0.95]} position={[-1.05, 0.6, 0]} material={{map: textures.metal('#7a7e7a')}} />
        <Block size={[0.05, 0.6, 0.95]} position={[1.05, 0.45, 0]} material={{map: textures.metal('#7a7e7a')}} />
        <Block size={[0.4, 0.1, 0.6]} position={[-0.78, 0.78, 0]} material={{map: T.blanket('#e8e4d8')}} />
        <Block size={[1.3, 0.06, 0.92]} position={[0.3, 0.76, 0]} material={{map: T.blanket('#7a8a9a')}} />
        {[-1, 1].map((sx) => [-1, 1].map((sz) => <Block key={`${sx}${sz}`} size={[0.04, 0.55, 0.04]} position={[sx * 0.98, 0.27, sz * 0.42]} material={{map: textures.metal('#5a5e5a')}} />))}
      </group>
      {/* IV stand */}
      <group position={[-1.8, 0, -0.35]}>
        <Block size={[0.03, 1.9, 0.03]} position={[0, 0.95, 0]} material={{map: textures.metal('#9a9e9a')}} />
        <Block size={[0.12, 0.2, 0.05]} position={[0, 1.75, 0.05]} material={{color: '#c8d8d0'}} />
        <Block size={[0.5, 0.03, 0.5]} position={[0, 0.03, 0]} material={{map: textures.metal('#6a6e6a')}} />
      </group>
      {/* Heart monitor on a cart */}
      <group position={[-2.3, 0, -2.3]}>
        <Block size={[0.5, 0.9, 0.45]} position={[0, 0.45, 0]} material={{map: textures.metal('#5a5e5a')}} />
        <Block size={[0.45, 0.35, 0.3]} position={[0, 1.08, 0]} rotation={[0, 0.7, 0]} material={{map: textures.plastic('#b8b4a4')}} />
        <mesh material={ecg} position={[0.12, 1.1, 0.12]} rotation={[0, 0.7, 0]}>
          <planeGeometry args={[0.32, 0.2]} />
        </mesh>
      </group>
      {/* Curtain partition */}
      <Block size={[0.04, 2.0, 3.2]} position={[1.6, 1.2, -1.2]} material={{map: HT.curtain('#8a9a8a')}} />
      <Block size={[0.03, 0.03, 3.4]} position={[1.6, 2.25, -1.2]} material={{map: textures.metal('#8a8a84')}} />
      {/* Cabinet + stool */}
      <Block size={[1.2, 1.8, 0.45]} position={[2.2, 0.9, -3.2]} material={{map: textures.metal('#c8c8b8')}} />
      <Block size={[0.35, 0.04, 0.35]} position={[-0.3, 0.48, 0.0]} material={{map: textures.laminate('#3a3a36')}} />
      <Block size={[0.04, 0.46, 0.04]} position={[-0.3, 0.23, 0.0]} material={{map: textures.metal('#5a5a54')}} />
      <Block size={[1.0, 0.5, 0.03]} position={[0, 2.2, -D / 2 + 0.05]} material={{map: signTexture(['MEDICAL', 'BAY 2'], '#e4e0d4', '#5a1a14', 64, 32)}} />
    </group>
  );
};

const Workshop: React.FC<{params: SanctuaryParams}> = ({params}) => {
  const W = 10, D = 12, H = 3.4;
  return (
    <group position={SANCTUARY.workshop}>
      <Room w={W} d={D} h={H} wall="#585c52" band="#5a4e36" floor="#42443c" light="wsTube" tubes={[{x: -2, z: -3}, {x: 2, z: -3}, {x: 0, z: 3}]} />
      {/* Ventilation shaft: big duct down the left wall with an access grille at head height */}
      <group position={[-W / 2 + 0.55, 0, -2]}>
        <Block size={[1.0, H, 1.2]} position={[0, H / 2, 0]} material={{map: textures.metal('#6a6e66')}} />
        <Block size={[0.04, 0.7, 0.8]} position={[0.52, 1.6, 0]} material={{map: textures.metal('#3a3c38')}} />
        {Array.from({length: 7}, (_, i) => (
          <Block key={i} size={[0.05, 0.035, 0.76]} position={[0.54, 1.33 + i * 0.09, 0]} material={{map: textures.metal('#8a8e86')}} />
        ))}
        {[-0.38, 0.38].map((z) => (
          <Block key={z} size={[0.06, 0.04, 0.04]} position={[0.55, 1.92, z]} material={{map: textures.metal('#9a9a90')}} />
        ))}
        <Block size={[1.4, 0.8, 0.9]} position={[0.2, H - 0.4, 1.2]} material={{map: textures.metal('#5e625c')}} />
        <Block size={[0.6, 0.3, 0.03]} position={[0.52, 2.4, 0.1]} rotation={[0, Math.PI / 2, 0]} material={{map: signTexture(['VENT SHAFT 4', 'AIR INTAKE'], '#c8a020', '#141210', 64, 24)}} />
      </group>
      {/* Workbench with tools along the back wall */}
      <group position={[0.5, 0, -D / 2 + 0.6]}>
        <Block size={[3.6, 0.08, 0.9]} position={[0, 0.9, 0]} material={{map: HT.wood('#6a5236')}} />
        {[-1.7, 1.7].map((x) => (
          <Block key={x} size={[0.08, 0.9, 0.8]} position={[x, 0.45, 0]} material={{map: textures.metal('#4a4a44')}} />
        ))}
        <Block size={[3.6, 1.2, 0.04]} position={[0, 1.7, -0.42]} material={{map: textures.cork()}} />
        {[-1.4, -1.0, -0.6, 0.6, 1.0].map((x, i) => (
          <Block key={x} size={[0.05, 0.3 + (i % 2) * 0.1, 0.02]} position={[x, 1.75, -0.38]} material={{map: textures.metal('#8a8a84')}} />
        ))}
        <Block size={[0.5, 0.25, 0.3]} position={[-1.2, 1.06, 0.1]} material={{map: textures.metal('#8a2a1a')}} />
      </group>
      {/* Old security monitor on a side bench (right wall), facing into the room (-X) */}
      <group position={[W / 2 - 0.7, 0, 1.0]}>
        <Block size={[0.9, 0.06, 1.6]} position={[0, 0.85, 0]} material={{map: HT.wood('#5a4630')}} />
        <Block size={[0.85, 0.82, 1.5]} position={[0, 0.41, 0]} material={{map: textures.metal('#4a4a44')}} />
        <CRTMonitor position={[-0.05, 0.88, 0]} rotationY={-Math.PI / 2} feed={params.monitorFeed} fullStatic={params.monitorStatic} label="CAM 41" clock="07:12:00" noise={0.2} tint="#c8d4c0" scale={1.15} />
        {params.monitorOpen && <Block size={[0.4, 0.04, 0.5]} position={[0.1, 0.9, -0.55]} material={{map: textures.plastic('#5e5c52')}} />}
        <Block size={[0.3, 0.06, 0.2]} position={[-0.1, 0.9, 0.6]} material={{map: textures.metal('#9a9a90')}} />
      </group>
      {/* Storage shelving: a private aisle at the right-back corner */}
      {[2.0, 3.6].map((x) => (
        <group key={x} position={[x, 0, -1.6]}>
          {[-1, 1].map((sz) => <Block key={sz} size={[0.05, 2.4, 0.05]} position={[0, 1.2, sz * 1.0]} material={{map: textures.metal('#5a5e5a')}} />)}
          {[0.3, 1.0, 1.7, 2.35].map((y) => (
            <group key={y}>
              <Block size={[0.6, 0.04, 2.0]} position={[0, y, 0]} material={{map: textures.metal('#6a6a62')}} />
              <Block size={[0.45, 0.3, 0.5]} position={[0, y + 0.17, -0.5 + hash(x + y) * 0.6]} material={{map: textures.cloth('#7a6a4a')}} />
              <Block size={[0.4, 0.22, 0.4]} position={[0.05, y + 0.13, 0.55]} material={{map: textures.metal('#5a6a5a')}} />
            </group>
          ))}
        </group>
      ))}
      {/* Pipes and valves on the right wall */}
      <Pipe from={[W / 2 - 0.12, 0.5, -D / 2]} len={D} axis="z" r={0.08} color="#6a4a36" />
      <Pipe from={[W / 2 - 0.12, 2.6, -D / 2]} len={D} axis="z" r={0.06} color="#4a5a52" />
      {[-4, -1, 4].map((z) => (
        <Block key={z} size={[0.1, 0.28, 0.28]} position={[W / 2 - 0.2, 0.5, z]} material={{map: textures.metal('#8a2a1a')}} />
      ))}
      <SecurityCam position={[-W / 2 + 0.25, 2.9, 2.6]} rotY={Math.PI / 2 + 0.6} />
      <Speaker position={[0, 2.9, D / 2 - 0.15]} rotY={Math.PI} />
      <Block size={[1.2, 0.4, 0.03]} position={[-1.6, 2.6, -D / 2 + 0.05]} material={{map: signTexture(['MAINTENANCE', 'AUTHORIZED ONLY'], '#c8a020', '#141210', 96, 28)}} />
    </group>
  );
};

const SurveillanceRoom: React.FC<{params: SanctuaryParams}> = ({params}) => {
  const W = 6, D = 6, H = 2.8;
  const feeds = params.feeds ?? [];
  const labels = ['SURFACE 03', 'DORM B', 'CAFETERIA', 'GREENHOUSE', 'SHAFT 4', 'CORRIDOR 9'];
  return (
    <group position={SANCTUARY.surveillance}>
      <Room w={W} d={D} h={H} wall="#3a3e3c" band="#2a2e30" floor="#2e302c" light="survTube" tubeColor="#c8d8e0" tubes={[{x: 0, z: 1.5}]} />
      {/* Desk */}
      <Block size={[4.4, 0.06, 1.0]} position={[0, 0.76, -1.7]} material={{map: textures.laminate('#4a4a46')}} />
      <Block size={[4.4, 0.72, 0.05]} position={[0, 0.38, -2.15]} material={{map: textures.metal('#3a3a36')}} />
      {/* Monitor wall: 3 x 2 */}
      {([[0, 0.8, -2.1, 1.6], [-1.1, 0.8, -2.1, 1.1], [1.1, 0.8, -2.1, 1.1], [-1.1, 1.36, -2.15, 1.1], [0, 1.5, -2.15, 1.1], [1.1, 1.36, -2.15, 1.1]] as const).map(([x, y, z, sc], i) => {
        return (
          <CRTMonitor
            key={i}
            position={[x, y, z]}
            feed={feeds[i]}
            label={labels[i]}
            clock="09:41:00"
            noise={i === 0 ? 0.06 : 0.12}
            tint={i === 0 ? '#d8e0d0' : '#b4c4bc'}
            scale={sc}
          />
        );
      })}
      {/* Clipboard + mug */}
      <Block size={[0.24, 0.02, 0.32]} position={[1.4, 0.8, -1.4]} material={{map: textures.paper()}} />
      <Block size={[0.08, 0.1, 0.08]} position={[-1.5, 0.84, -1.4]} material={{color: '#e8e4dc'}} />
      <Block size={[1.2, 0.4, 0.03]} position={[0, 2.35, -D / 2 + 0.05]} material={{map: signTexture(['OBSERVATION', 'SANCTUARY-7'], '#2a2e30', '#c8d0d0', 96, 28)}} />
    </group>
  );
};

// ---------------------------------------------------------------- environment

export const Sanctuary: React.FC<{params?: SanctuaryParams}> = ({params = {show: []}}) => {
  const s = new Set(params.show);
  void noise1;
  return (
    <group>
      {(s.has('shelter') || s.has('tunnel')) && <Shelter params={params} tunnel={s.has('tunnel')} />}
      {s.has('field') && <Field params={params} />}
      {s.has('exit') && <Exit params={params} />}
      {s.has('fence') && <Fence />}
      {s.has('dorm') && <Dorm params={params} />}
      {s.has('cafeteria') && <Cafeteria />}
      {s.has('greenhouse') && <Greenhouse />}
      {s.has('classroom') && <Classroom />}
      {s.has('medical') && <Medical params={params} />}
      {s.has('workshop') && <Workshop params={params} />}
      {s.has('surveillance') && <SurveillanceRoom params={params} />}
    </group>
  );
};
