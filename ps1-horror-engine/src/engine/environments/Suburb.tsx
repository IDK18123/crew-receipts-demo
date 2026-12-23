import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import {houseTextures as HT} from '../ps1/houseTextures';
import {textures} from '../ps1/textures';
import {flicker, hash, keyed} from '../timeline';
import type {Vec3} from '../types';
import {Block, Panel} from './blocks';

/**
 * Suburban street (~12k triangles): road, kerbs, pavements, lawns, houses with
 * gable roofs, parked cars, trees, street lamps, power lines.
 *
 * World layout (matches LivingRoom at the origin):
 *   z  2.35        protagonist's house facade (faces +Z, the street)
 *   z  7.4 .. 9    pavement, kerb
 *   z  9 .. 16     road (centre line z 12.5)
 *   z 16 .. 17.6   pavement
 *   z 23           houses across the street (facing -Z)
 */
export const STREET = {facade: 2.35, walk0: 7.4, road0: 9, road1: 16, walk1: 17.6, across: 23};

export interface HouseSpec {
  x: number;
  z: number;
  /** +1: front faces +Z. -1: front faces -Z. */
  facing: 1 | -1;
  w?: number;
  d?: number;
  h?: number;
  siding?: string;
  roof?: string;
  trim?: string;
  /** Door x (local, from centre). */
  door?: number;
  /** Front windows: local x centre and width. `lit` glows warm, `hole` is a real opening. */
  windows?: {x: number; w?: number; lit?: boolean; hole?: boolean; y0?: number; y1?: number}[];
  garage?: boolean;
  chimney?: boolean;
  porchLight?: string;
}

export interface CarSpec {
  x: number;
  z: number;
  /** Heading (radians) of the car's front, 0 = +X. */
  rot: number;
  color: string;
  /** Light id that drives flashing hazard / headlights (car alarm). */
  alarm?: string;
  /** Police car: roof light bar flashing red/blue (silent), white doors. */
  police?: boolean;
  /** Driving: [frame, x] keys along the car's lane (overrides x). */
  drive?: [number, number][];
}

export interface SuburbParams {
  houses?: HouseSpec[];
  cars?: CarSpec[];
  trees?: {x: number; z: number; s?: number; pine?: boolean}[];
  lamps?: {x: number; z: number; side: 1 | -1; light?: string}[];
  /** Overall window-glass tint seen from outside (night blue vs. dawn red reflections). */
  glassTint?: string;
  /** Daytime look (opt-in): lawn and foliage colours, and wind in the trees (0 = still). */
  grass?: string;
  leaves?: string;
  wind?: number;
}

// ---------------------------------------------------------------- house

const gable = (w: number, rise: number) => {
  const g = new THREE.BufferGeometry();
  const v = new Float32Array([-w / 2, 0, 0, w / 2, 0, 0, 0, rise, 0]);
  g.setAttribute('position', new THREE.BufferAttribute(v, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, w / 2, 0, w / 4, rise / 2]), 2));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  return g;
};

const House: React.FC<{spec: HouseSpec; glassTint: string}> = ({spec, glassTint}) => {
  const {lightLevel} = useScene();
  const w = spec.w ?? 9;
  const d = spec.d ?? 9;
  const h = spec.h ?? 2.9;
  const rise = 2.2;
  const side = {map: HT.siding(spec.siding ?? '#8a8c84')};
  const trim = {map: textures.plastic(spec.trim ?? '#d0ccc0')};
  const roofMat = {map: HT.shingles(spec.roof ?? '#3a3230')};
  const glass = usePS1Material({map: HT.glass(glassTint)});
  const lit = usePS1Material({map: HT.litWindow('#c89a58'), emissive: 1, fog: 0.6});
  const porch = usePS1Material({emissive: 1, fog: 0.5});
  porch.uniforms.uColor.value.set('#ffd8a0').multiplyScalar(spec.porchLight ? lightLevel(spec.porchLight) : 0.15);
  const gableGeo = useMemo(() => gable(w, rise), [w]);
  const sideMat = usePS1Material({map: HT.siding(spec.siding ?? '#8a8c84'), repeat: [w / 1.2, rise / 1.2]});
  const roofLen = Math.hypot(d / 2 + 0.4, rise);
  const roofAng = Math.atan2(rise, d / 2 + 0.4);
  const holes = spec.windows?.filter((wi) => wi.hole) ?? [];
  // Front wall pieces around one optional real opening.
  const hole = holes[0];
  const hy0 = hole?.y0 ?? 0.9, hy1 = hole?.y1 ?? 2.15;
  const hx0 = hole ? hole.x - (hole.w ?? 1.4) / 2 : 0;
  const hx1 = hole ? hole.x + (hole.w ?? 1.4) / 2 : 0;
  const winY = 1.5;

  return (
    <group position={[spec.x, 0, spec.z]} rotation={[0, spec.facing > 0 ? 0 : Math.PI, 0]}>
      {/* Foundation band */}
      <Block size={[w + 0.06, 0.3, d + 0.06]} position={[0, 0.15, -d / 2]} material={{map: textures.concrete('#5a5852')}} />
      {/* Front wall */}
      {hole ? (
        <>
          <Panel size={[hx0 + w / 2, h]} position={[(-w / 2 + hx0) / 2, h / 2, 0]} tile={[1.2, 1.2]} material={side} />
          <Panel size={[w / 2 - hx1, h]} position={[(hx1 + w / 2) / 2, h / 2, 0]} tile={[1.2, 1.2]} material={side} />
          <Panel size={[hx1 - hx0, hy0]} position={[(hx0 + hx1) / 2, hy0 / 2, 0]} tile={[1.2, 1.2]} material={side} />
          <Panel size={[hx1 - hx0, h - hy1]} position={[(hx0 + hx1) / 2, (h + hy1) / 2, 0]} tile={[1.2, 1.2]} material={side} />
        </>
      ) : (
        <Panel size={[w, h]} position={[0, h / 2, 0]} tile={[1.2, 1.2]} material={side} />
      )}
      {/* Side + back walls */}
      <Panel size={[d, h]} position={[-w / 2, h / 2, -d / 2]} rotation={[0, -Math.PI / 2, 0]} tile={[1.2, 1.2]} material={side} />
      <Panel size={[d, h]} position={[w / 2, h / 2, -d / 2]} rotation={[0, Math.PI / 2, 0]} tile={[1.2, 1.2]} material={side} />
      <Panel size={[w, h]} position={[0, h / 2, -d]} rotation={[0, Math.PI, 0]} tile={[1.2, 1.2]} material={side} />
      {/* Gable roof: ridge along x. Gables at front and back. */}
      <mesh geometry={gableGeo} material={sideMat} position={[0, h, 0]} />
      <mesh geometry={gableGeo} material={sideMat} position={[0, h, -d]} rotation={[0, Math.PI, 0]} />
      <Panel size={[w + 0.6, roofLen]} position={[0, h + rise / 2, -d / 2 + (d / 2 + 0.4) / 2 - 0.0]} rotation={[-(Math.PI / 2 - roofAng), 0, 0]} tile={[1.5, 1.5]} material={roofMat} />
      <Panel size={[w + 0.6, roofLen]} position={[0, h + rise / 2, -d / 2 - (d / 2 + 0.4) / 2]} rotation={[-(Math.PI / 2 + roofAng), 0, 0]} tile={[1.5, 1.5]} material={roofMat} />
      {/* Fascia boards + gutters */}
      <Block size={[w + 0.6, 0.12, 0.06]} position={[0, h - 0.02, 0.38]} material={trim} />
      <Block size={[w + 0.6, 0.12, 0.06]} position={[0, h - 0.02, -d - 0.38]} material={trim} />
      {/* Corner boards */}
      {[-1, 1].map((k) => (
        <Block key={k} size={[0.1, h, 0.1]} position={[k * (w / 2), h / 2, -0.0]} material={trim} />
      ))}
      {spec.chimney && <Block size={[0.7, 2.8, 0.7]} position={[-w / 2 + 1.2, h + 1.4, -d / 2 - 1.2]} material={{map: HT.brick()}} />}

      {/* Windows */}
      {spec.windows?.map((wi, i) => {
        const ww = wi.w ?? 1.4;
        const y0 = wi.y0 ?? 0.9, y1 = wi.y1 ?? 2.15;
        const wh = y1 - y0;
        const cy = (y0 + y1) / 2;
        return (
          <group key={i} position={[wi.x, 0, 0.02]}>
            {!wi.hole && (
              <mesh material={wi.lit ? lit : glass} position={[0, cy, 0.0]}>
                <planeGeometry args={[ww, wh]} />
              </mesh>
            )}
            <Block size={[ww + 0.16, 0.08, 0.08]} position={[0, y1 + 0.04, 0.02]} material={trim} />
            <Block size={[ww + 0.2, 0.06, 0.12]} position={[0, y0 - 0.03, 0.04]} material={trim} />
            <Block size={[0.07, wh, 0.07]} position={[-ww / 2 - 0.035, cy, 0.02]} material={trim} />
            <Block size={[0.07, wh, 0.07]} position={[ww / 2 + 0.035, cy, 0.02]} material={trim} />
            {!wi.hole && <Block size={[0.04, wh, 0.03]} position={[0, cy, 0.02]} material={trim} />}
            {!wi.hole && <Block size={[ww, 0.04, 0.03]} position={[0, y0 + wh * 0.6, 0.02]} material={trim} />}
            {/* Shutters */}
            {[-1, 1].map((k) => (
              <Block key={k} size={[0.36, wh + 0.1, 0.04]} position={[k * (ww / 2 + 0.28), cy, 0.03]} material={{map: textures.door('#26303a')}} />
            ))}
          </group>
        );
      })}

      {/* Front door, porch, steps, porch light */}
      {spec.door !== undefined && (
        <group position={[spec.door, 0, 0]}>
          <Block size={[0.95, 2.1, 0.06]} position={[0, 0.35 + 1.05, 0.02]} material={{map: textures.door('#4a1e1a')}} />
          <Block size={[1.15, 0.1, 0.1]} position={[0, 2.5, 0.05]} material={trim} />
          <Block size={[1.8, 0.35, 1.4]} position={[0, 0.175, 0.7]} material={{map: HT.brick('#5a4a40')}} />
          <Block size={[1.8, 0.18, 0.35]} position={[0, 0.09, 1.55]} material={{map: HT.brick('#5a4a40')}} />
          <Block size={[2.0, 0.08, 1.5]} position={[0, 2.75, 0.75]} material={roofMat} />
          {[-1, 1].map((k) => (
            <Block key={k} size={[0.1, 2.4, 0.1]} position={[k * 0.85, 0.35 + 1.2, 1.35]} material={trim} />
          ))}
          <mesh material={porch} position={[0.65, 2.05, 0.09]}>
            <boxGeometry args={[0.12, 0.18, 0.1]} />
          </mesh>
        </group>
      )}

      {/* Attached garage on the right */}
      {spec.garage && (
        <group position={[w / 2 + 1.8, 0, -1.2]}>
          <Block size={[3.6, 2.6, 5.4]} position={[0, 1.3, -1.5]} material={side} />
          <Block size={[3.9, 0.15, 5.8]} position={[0, 2.66, -1.5]} material={roofMat} />
          <Panel size={[2.6, 2.1]} position={[0, 1.05, 1.21]} tile={[2.6, 2.1]} material={{map: HT.garage('#a8a49a')}} />
        </group>
      )}

      {/* Shrubs along the front */}
      {[-w / 2 + 0.8, -w / 2 + 1.8, w / 2 - 1.4, w / 2 - 0.6].map((x, i) => (
        <Bush key={i} position={[x, 0, 0.6]} s={0.8 + hash(spec.x + i) * 0.4} />
      ))}
    </group>
  );
};

// ---------------------------------------------------------------- vegetation

const VegColor = React.createContext<string | undefined>(undefined);
const Wind = React.createContext(0);

const useVeg = () => {
  const leafColor = React.useContext(VegColor);
  const leaf = usePS1Material({map: HT.leaves(leafColor ?? '#24321c')}, [leafColor]);
  const bark = usePS1Material({map: HT.bark()});
  const pine = usePS1Material({map: HT.leaves('#1a281a')});
  const geo = useMemo(() => {
    const trunk = new THREE.CylinderGeometry(0.1, 0.17, 2.6, 6);
    trunk.translate(0, 1.3, 0);
    const blob = new THREE.IcosahedronGeometry(1, 1);
    const cone = new THREE.ConeGeometry(1, 2.2, 7);
    const bush = new THREE.IcosahedronGeometry(0.5, 1);
    return {trunk, blob, cone, bush};
  }, []);
  return {leaf, bark, pine, geo};
};

const Bush: React.FC<{position: Vec3; s?: number}> = ({position, s = 1}) => {
  const {leaf, geo} = useVeg();
  return <mesh geometry={geo.bush} material={leaf} position={[position[0], 0.32 * s, position[2]]} scale={[s, s * 0.75, s]} />;
};

const Tree: React.FC<{x: number; z: number; s?: number; pine?: boolean}> = ({x, z, s = 1, pine}) => {
  const {leaf, bark, pine: pineMat, geo} = useVeg();
  const k = hash(x * 3.1 + z * 7.7);
  if (pine)
    return (
      <group position={[x, 0, z]} scale={s}>
        <mesh geometry={geo.trunk} material={bark} />
        {[0, 1, 2].map((i) => (
          <mesh key={i} geometry={geo.cone} material={pineMat} position={[0, 2.2 + i * 1.1, 0]} scale={[1.6 - i * 0.4, 1, 1.6 - i * 0.4]} />
        ))}
      </group>
    );
  const wind = React.useContext(Wind);
  const {t} = useScene();
  const sway = wind ? Math.sin(t * 1.1 + k * 9) * 0.035 * wind + Math.sin(t * 2.7 + k * 3) * 0.012 * wind : 0;
  return (
    <group position={[x, 0, z]} scale={s} rotation={[0, k * 6, 0]}>
      <mesh geometry={geo.trunk} material={bark} />
      <group rotation={[sway * 0.6, 0, sway]} position={[0, 0, 0]}>
      <mesh geometry={geo.trunk} material={bark} position={[0.2, 1.6, 0]} rotation={[0, 0, -0.6]} scale={[0.6, 0.5, 0.6]} />
      {[
        [0, 3.4, 0, 1.6],
        [0.9, 3.0, 0.3, 1.15],
        [-0.8, 3.1, -0.2, 1.2],
        [0.2, 4.2, -0.4, 1.1],
        [-0.3, 3.0, 0.8, 1.0],
      ].map(([bx, by, bz, bs], i) => (
        <mesh key={i} geometry={geo.blob} material={leaf} position={[bx, by, bz]} scale={[bs, bs * 0.85, bs]} rotation={[i, i * 1.3, 0]} />
      ))}
      </group>
    </group>
  );
};

// ---------------------------------------------------------------- car

/** Silent light bar: alternating red / blue flash pairs, with halos. */
const PoliceBar: React.FC = () => {
  const {frame} = useScene();
  const t = frame / 30;
  const red = usePS1Material({emissive: 1, fog: 0.3});
  const blue = usePS1Material({emissive: 1, fog: 0.3});
  const haloR = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.3});
  const haloB = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.3});
  const r = flicker('police', t, 0);
  const b = flicker('police', t, 0.5);
  red.uniforms.uColor.value.set('#ff1a10').multiplyScalar(0.2 + r);
  blue.uniforms.uColor.value.set('#1a40ff').multiplyScalar(0.2 + b * 1.2);
  haloR.uniforms.uColor.value.set('#ff2010').multiplyScalar(r * 0.8);
  haloB.uniforms.uColor.value.set('#2050ff').multiplyScalar(b * 0.9);
  const halo = useMemo(() => new THREE.PlaneGeometry(2.6, 2.6), []);
  return (
    <group position={[-0.2, 1.53, 0]}>
      <Block size={[0.3, 0.06, 1.2]} position={[0, -0.03, 0]} material={{color: '#141414'}} />
      <mesh material={red} position={[0, 0.04, 0.3]}>
        <boxGeometry args={[0.26, 0.1, 0.5]} />
      </mesh>
      <mesh material={blue} position={[0, 0.04, -0.3]}>
        <boxGeometry args={[0.26, 0.1, 0.5]} />
      </mesh>
      {/* Billboards facing the street both ways */}
      {[0, Math.PI / 2, -Math.PI / 2, Math.PI].map((ry) => (
        <group key={ry} rotation={[0, ry, 0]}>
          {r > 0.5 && <mesh geometry={halo} material={haloR} position={[0, 0.05, 0.3]} renderOrder={5} />}
          {b > 0.5 && <mesh geometry={halo} material={haloB} position={[0, 0.05, -0.3]} renderOrder={5} />}
        </group>
      ))}
    </group>
  );
};

const Car: React.FC<{car: CarSpec}> = ({car}) => {
  const {lightLevel, frame} = useScene();
  const paint = {map: HT.carPaint(car.color)};
  const glass = usePS1Material({map: HT.glass('#0c1218')});
  const tyre = usePS1Material({map: HT.tyre()});
  const head = usePS1Material({emissive: 1, fog: 0.5});
  const tail = usePS1Material({emissive: 1, fog: 0.5});
  const blink = usePS1Material({emissive: 1, fog: 0.4});
  const halo = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.4});
  const a = car.alarm ? lightLevel(car.alarm) : 0;
  head.uniforms.uColor.value.set('#e8e4d0').multiplyScalar(0.25 + a * 0.9);
  tail.uniforms.uColor.value.set('#c01810').multiplyScalar(0.35 + a * 0.8);
  blink.uniforms.uColor.value.set('#ff9a20').multiplyScalar(0.15 + a);
  halo.uniforms.uColor.value.set('#ff8a20').multiplyScalar(a * 0.5);
  const geo = useMemo(() => {
    const cabin = new THREE.BoxGeometry(2.3, 0.62, 1.5, 2, 1, 2);
    const p = cabin.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) {
        p.setX(i, p.getX(i) * 0.66 - 0.12);
        p.setZ(i, p.getZ(i) * 0.86);
      }
    }
    cabin.computeVertexNormals();
    const wheel = new THREE.CylinderGeometry(0.33, 0.33, 0.24, 10);
    wheel.rotateX(Math.PI / 2);
    const win = new THREE.BoxGeometry(2.0, 0.42, 1.52);
    const wp = win.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wp.count; i++) if (wp.getY(i) > 0) wp.setX(i, wp.getX(i) * 0.66 - 0.12);
    win.computeVertexNormals();
    return {cabin, wheel, win, halo: new THREE.PlaneGeometry(1.4, 1.4)};
  }, []);
  return (
    <group position={[car.drive ? keyed(car.drive, frame) : car.x, 0, car.z]} rotation={[0, -car.rot, 0]}>
      <Block size={[4.3, 0.55, 1.76]} position={[0, 0.6, 0]} material={paint} />
      {car.police && <PoliceBar />}
      {car.police && [-1, 1].map((k) => <Block key={`pd${k}`} size={[1.5, 0.5, 0.02]} position={[0.1, 0.62, k * 0.885]} material={{color: '#d8d8d4'}} />)}
      <mesh geometry={geo.cabin} material={usePS1Material(paint)} position={[-0.15, 1.18, 0]} />
      <mesh geometry={geo.win} material={glass} position={[-0.15, 1.17, 0]} scale={[1, 1, 1.005]} />
      {/* Bumpers, grille, lights */}
      <Block size={[0.12, 0.22, 1.7]} position={[2.18, 0.45, 0]} material={{color: '#1a1a1a'}} />
      <Block size={[0.12, 0.22, 1.7]} position={[-2.18, 0.45, 0]} material={{color: '#1a1a1a'}} />
      {[-1, 1].map((k) => (
        <group key={k}>
          <mesh material={head} position={[2.16, 0.72, k * 0.62]}>
            <boxGeometry args={[0.04, 0.14, 0.36]} />
          </mesh>
          <mesh material={tail} position={[-2.16, 0.74, k * 0.66]}>
            <boxGeometry args={[0.04, 0.14, 0.3]} />
          </mesh>
          <mesh material={blink} position={[2.0, 0.72, k * 0.9]}>
            <boxGeometry args={[0.14, 0.06, 0.03]} />
          </mesh>
          <mesh material={blink} position={[-2.0, 0.74, k * 0.9]}>
            <boxGeometry args={[0.14, 0.06, 0.03]} />
          </mesh>
          {/* Wing mirrors */}
          <Block size={[0.12, 0.1, 0.16]} position={[0.65, 1.0, k * 0.95]} material={paint} />
        </group>
      ))}
      {a > 0.1 && (
        <>
          <mesh geometry={geo.halo} material={halo} position={[2.4, 0.75, 0]} rotation={[0, Math.PI / 2, 0]} renderOrder={4} />
          <mesh geometry={geo.halo} material={halo} position={[-2.4, 0.75, 0]} rotation={[0, -Math.PI / 2, 0]} renderOrder={4} />
        </>
      )}
      {[-1.35, 1.35].flatMap((x) => [-0.8, 0.8].map((z) => <mesh key={`${x}${z}`} geometry={geo.wheel} material={tyre} position={[x, 0.33, z]} />))}
      {/* Shadow */}
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={usePS1Material({map: textures.glow(), color: '#000000', transparent: true, opacity: 0.8})} renderOrder={1}>
        <planeGeometry args={[5.4, 2.6]} />
      </mesh>
    </group>
  );
};

// ---------------------------------------------------------------- street furniture

const StreetLamp: React.FC<{x: number; z: number; side: 1 | -1; light?: string}> = ({x, z, side, light}) => {
  const {lightLevel, camera} = useScene();
  const lens = usePS1Material({emissive: 1, fog: 0.35});
  const halo = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.35});
  const pool = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.6});
  const lv = light ? lightLevel(light) : 0;
  lens.uniforms.uColor.value.set('#ffc880').multiplyScalar(0.1 + lv);
  halo.uniforms.uColor.value.set('#ffb060').multiplyScalar(lv * 0.45);
  pool.uniforms.uColor.value.set('#ffa850').multiplyScalar(lv * 0.18);
  const armZ = side * 1.3;
  const hx = x, hz = z + armZ;
  const yaw = Math.atan2(camera.position[0] - hx, camera.position[2] - hz);
  return (
    <group>
      <Block size={[0.14, 5.2, 0.14]} position={[x, 2.6, z]} material={{map: textures.metal('#3a3c3e')}} />
      <Block size={[0.08, 0.08, 1.4]} position={[x, 5.1, z + armZ / 2]} material={{map: textures.metal('#3a3c3e')}} />
      <Block size={[0.4, 0.14, 0.6]} position={[hx, 5.05, hz]} material={{map: textures.metal('#2a2c2e')}} />
      <mesh material={lens} position={[hx, 4.97, hz]}>
        <boxGeometry args={[0.3, 0.03, 0.5]} />
      </mesh>
      <mesh material={halo} position={[hx, 4.9, hz]} rotation={[0, yaw, 0]} renderOrder={4}>
        <planeGeometry args={[2.2, 2.2]} />
      </mesh>
      <mesh material={pool} position={[hx, 0.03, hz]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <planeGeometry args={[7, 7]} />
      </mesh>
    </group>
  );
};

const PowerLines: React.FC<{z: number; xs: number[]}> = ({z, xs}) => {
  const wire = usePS1Material({color: '#0a0a0a'});
  return (
    <group>
      {xs.map((x) => (
        <group key={x}>
          <Block size={[0.24, 8.5, 0.24]} position={[x, 4.25, z]} material={{map: HT.bark()}} />
          <Block size={[1.8, 0.12, 0.12]} position={[x, 7.9, z]} material={{map: HT.bark()}} />
        </group>
      ))}
      {xs.slice(1).flatMap((x, i) =>
        [-0.75, 0, 0.75].map((o) => {
          const x0 = xs[i];
          const len = x - x0;
          return (
            <mesh key={`${x}${o}`} material={wire} position={[(x0 + x) / 2, 7.75, z + o * 0.02]}>
              <boxGeometry args={[len, 0.025, 0.025]} />
            </mesh>
          );
        }),
      )}
    </group>
  );
};

const Mailbox: React.FC<{x: number; z: number}> = ({x, z}) => (
  <group position={[x, 0, z]}>
    <Block size={[0.08, 1.0, 0.08]} position={[0, 0.5, 0]} material={{map: HT.wood('#4a3a2a')}} />
    <Block size={[0.24, 0.24, 0.45]} position={[0, 1.1, 0]} material={{map: textures.metal('#2a3a2a')}} />
  </group>
);

const Fence: React.FC<{x: number; z0: number; z1: number}> = ({x, z0, z1}) => {
  const n = Math.floor(Math.abs(z1 - z0) / 0.18);
  const pick = usePS1Material({map: textures.plastic('#b8b4a8')});
  const geo = useMemo(() => new THREE.BoxGeometry(0.08, 0.95, 0.03), []);
  return (
    <group>
      {Array.from({length: n}, (_, i) => (
        <mesh key={i} geometry={geo} material={pick} position={[x, 0.48, z0 + ((z1 - z0) * i) / n]} rotation={[0, Math.PI / 2, 0]} />
      ))}
      <Block size={[0.04, 0.06, Math.abs(z1 - z0)]} position={[x, 0.75, (z0 + z1) / 2]} material={{map: textures.plastic('#a8a498')}} />
      <Block size={[0.04, 0.06, Math.abs(z1 - z0)]} position={[x, 0.3, (z0 + z1) / 2]} material={{map: textures.plastic('#a8a498')}} />
    </group>
  );
};

// ---------------------------------------------------------------- suburb

export const Suburb: React.FC<{params?: SuburbParams}> = ({params = {}}) => {
  const S = STREET;
  const L = 120;
  const dash = usePS1Material({color: '#b8a858', fog: 1});
  const dashes = useMemo(() => Array.from({length: 30}, (_, i) => -58 + i * 4), []);
  const glassTint = params.glassTint ?? '#141c28';
  return (
    <VegColor.Provider value={params.leaves}>
    <Wind.Provider value={params.wind ?? 0}>
    <group>
      {/* Lawns everywhere, then hard surfaces on top */}
      <Panel size={[L, 80]} position={[0, -0.005, 8]} rotation={[-Math.PI / 2, 0, 0]} tile={[2, 2]} density={0.6} material={{map: HT.grass(params.grass ?? '#28341e')}} />
      <Panel size={[L, S.road1 - S.road0]} position={[0, 0.01, (S.road0 + S.road1) / 2]} rotation={[-Math.PI / 2, 0, 0]} tile={[3, 3]} density={1} material={{map: HT.asphalt()}} />
      {dashes.map((x) => (
        <mesh key={x} material={dash} position={[x, 0.016, (S.road0 + S.road1) / 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2, 0.12]} />
        </mesh>
      ))}
      {/* Pavements + kerbs */}
      {[
        [S.walk0, S.road0],
        [S.road1, S.walk1],
      ].map(([z0, z1], i) => (
        <group key={i}>
          <Panel size={[L, z1 - z0]} position={[0, 0.13, (z0 + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.5, 1.5]} density={1} material={{map: HT.paving()}} />
          <Block size={[L, 0.13, 0.15]} position={[0, 0.065, i === 0 ? S.road0 - 0.075 : S.road1 + 0.075]} material={{map: textures.concrete('#7a7870')}} />
        </group>
      ))}
      {/* Driveways and front paths */}
      {params.houses?.flatMap((h, i) => {
        const f = h.facing;
        const front = h.z;
        const walk = f > 0 ? S.walk0 : S.walk1;
        const len = Math.abs(walk - front);
        const mid = (walk + front) / 2;
        const gx = h.x + f * ((h.w ?? 9) / 2 + 1.8);
        const items = [
          <Panel key={`p${i}`} size={[1.2, len]} position={[h.x + f * (h.door ?? 0), 0.012, mid]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.2, 1.2]} material={{map: HT.paving('#76726a')}} />,
        ];
        if (h.garage)
          items.push(
            <Panel key={`d${i}`} size={[3.2, len + 1.2]} position={[gx, 0.012, mid + f * 0.6]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.5, 1.5]} material={{map: textures.concrete('#5e5c56')}} />,
          );
        items.push(<Mailbox key={`m${i}`} x={h.x + f * ((h.door ?? 0) + 1.2)} z={walk - f * 0.3} />);
        return items;
      })}
      {params.houses?.map((h, i) => <House key={i} spec={h} glassTint={glassTint} />)}
      {/* Fences between plots */}
      {[-7.2, 7.2].map((x) => (
        <Fence key={x} x={x} z0={-2} z1={S.walk0 - 0.3} />
      ))}
      {[-7.2, 7.8].map((x) => (
        <Fence key={`a${x}`} x={x} z0={S.walk1 + 0.3} z1={S.across + 2} />
      ))}
      {params.trees?.map((t, i) => <Tree key={i} {...t} />)}
      {params.cars?.map((c, i) => <Car key={i} car={c} />)}
      {params.lamps?.map((l, i) => <StreetLamp key={i} {...l} />)}
      <PowerLines z={S.walk1 - 0.4} xs={[-40, -20, 0, 20, 40]} />
      {/* Hydrant + bins */}
      <Block size={[0.22, 0.6, 0.22]} position={[3.6, 0.43, S.walk0 + 0.4]} material={{map: textures.metal('#8a2a1a')}} />
      {[-4.4, -3.8].map((x) => (
        <Block key={x} size={[0.55, 1.0, 0.6]} position={[x, 0.63, S.walk0 + 0.5]} material={{map: textures.plastic(x < -4 ? '#2a3a2a' : '#2a2c34')}} />
      ))}
    </group>
    </Wind.Provider>
    </VegColor.Provider>
  );
};
