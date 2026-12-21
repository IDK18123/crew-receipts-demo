import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import {houseTextures as HT, skyTexture} from '../ps1/houseTextures';
import {textures} from '../ps1/textures';
import {keyed, noise1} from '../timeline';
import type {Vec3} from '../types';

/**
 * Sky dome that travels with the camera, so it is always just inside the far
 * plane. Colours are keyframed for a night → unnatural dawn transition.
 */
export interface SkyParams {
  /** Dome radius (keep below the scene's fog.far + 2). */
  radius?: number;
  keys: {at: number; top: string; horizon: string; stars?: number; glow?: number; clouds?: string}[];
  /** Direction of the red glow on the horizon (world, from the camera). */
  glowDir?: Vec3;
  glowColor?: string;
}

const mix = (a: string, b: string, p: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), p).getHexString();

export const Sky: React.FC<{params?: SkyParams}> = ({params}) => {
  const {frame, camera} = useScene();
  const R = params?.radius ?? 30;
  const dome = usePS1Material({emissive: 1, fog: 0, side: THREE.BackSide, depthWrite: false});
  const cloud = usePS1Material({map: textures.fog(), transparent: true, emissive: 1, flat: true, fog: 0, side: THREE.DoubleSide, depthWrite: false});
  const glow = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0, depthWrite: false});
  const keys = params?.keys ?? [{at: 0, top: '#05070d', horizon: '#121826', stars: 1}];
  // Find the current pair of keys and blend (quantised so textures stay cached).
  let i = keys.findIndex((k) => k.at > frame);
  if (i < 0) i = keys.length;
  const k0 = keys[Math.max(0, i - 1)];
  const k1 = keys[Math.min(keys.length - 1, i)];
  const raw = k1 === k0 ? 0 : (frame - k0.at) / Math.max(1, k1.at - k0.at);
  const p = Math.round(Math.min(1, Math.max(0, raw)) * 24) / 24;
  const top = mix(k0.top, k1.top, p);
  const hor = mix(k0.horizon, k1.horizon, p);
  const stars = (k0.stars ?? 0) * (1 - p) + (k1.stars ?? 0) * p;
  dome.uniforms.map.value = skyTexture(top, hor, Math.round(stars * 12) / 12);
  const g = (k0.glow ?? 0) * (1 - raw) + (k1.glow ?? 0) * Math.min(1, Math.max(0, raw));
  glow.uniforms.uColor.value.set(params?.glowColor ?? '#ff2a10').multiplyScalar(g);
  cloud.uniforms.uColor.value.set(mix(k0.clouds ?? hor, k1.clouds ?? hor, p));
  cloud.uniforms.uOpacity.value = 0.5;
  cloud.uniforms.uOffset.value.set(frame * 0.0004, 0);
  const geo = useMemo(() => {
    const s = new THREE.SphereGeometry(1, 16, 12);
    const c = new THREE.PlaneGeometry(1, 1);
    c.rotateX(Math.PI / 2);
    return {s, c, glow: new THREE.PlaneGeometry(1, 1)};
  }, []);
  const gd = new THREE.Vector3(...(params?.glowDir ?? [0, 0.12, -1])).normalize().multiplyScalar(R * 0.9);
  const cp = camera.position;
  return (
    <group position={cp}>
      <mesh geometry={geo.s} material={dome} scale={R} renderOrder={-10} />
      {/* High cloud deck, drifting */}
      <mesh geometry={geo.c} material={cloud} position={[0, R * 0.45, 0]} scale={[R * 1.6, 1, R * 1.6]} renderOrder={-9} />
      {g > 0.01 && (
        <mesh
          geometry={geo.glow}
          material={glow}
          position={[gd.x, gd.y, gd.z]}
          scale={R * 1.1}
          rotation={[0, Math.atan2(-gd.x, -gd.z), 0]}
          renderOrder={-8}
        />
      )}
    </group>
  );
};

/**
 * The thing in the sky: an enormous eye, partly hidden behind heavy lids and
 * cloud. Faces `target`. Fog-free so it reads at any distance.
 */
export interface SkyEyeParams {
  position: Vec3;
  radius: number;
  target: Vec3;
  /** Lid opening 0..1 as [frame, open] keys. */
  open?: [number, number][];
}

export const SkyEye: React.FC<{params?: SkyEyeParams}> = ({params}) => {
  const {frame, t} = useScene();
  const P = params!;
  const sclera = usePS1Material({map: HT.sclera(), emissive: 0.55, fog: 0});
  const iris = usePS1Material({map: HT.iris(), emissive: 0.7, fog: 0, alphaTest: 0.5});
  const lid = usePS1Material({map: HT.flesh(), emissive: 0.25, fog: 0});
  const wisp = usePS1Material({map: textures.fog(), transparent: true, emissive: 1, flat: true, fog: 0, color: '#5a1a12', opacity: 0.85, depthWrite: false});
  const open = P.open ? keyed(P.open, frame) : 0.62;
  const geo = useMemo(() => {
    const ball = new THREE.SphereGeometry(1, 24, 16);
    const irisG = new THREE.CircleGeometry(0.46, 20);
    // Lids: thick shells covering the top / bottom of the ball.
    const upper = new THREE.SphereGeometry(1.06, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
    const lower = new THREE.SphereGeometry(1.06, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
    return {ball, irisG, upper, lower, wisp: new THREE.PlaneGeometry(1, 1)};
  }, []);
  const look = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(...P.position);
    o.lookAt(...P.target);
    return o.quaternion.clone();
  }, [P.position[0], P.position[1], P.position[2], P.target[0], P.target[1], P.target[2]]);
  // Tiny saccades.
  const sx = (noise1(t * 0.7) - 0.5) * 0.06;
  const sy = (noise1(t * 0.5 + 9) - 0.5) * 0.04;
  // Lids rotate about X: open = how far they are pulled back.
  const lidAng = (1 - open) * 0.95;
  return (
    <group position={P.position} quaternion={look} scale={P.radius}>
      <group rotation={[sy, sx, 0]}>
        <mesh geometry={geo.ball} material={sclera} />
        <mesh geometry={geo.irisG} material={iris} position={[0, 0, 1.0]} scale={[1, 1, 1]} />
      </group>
      {/* Upper lid pivots down towards the front, lower lid up. */}
      <mesh geometry={geo.upper} material={lid} rotation={[-0.55 + lidAng, 0, 0]} />
      <mesh geometry={geo.lower} material={lid} rotation={[0.55 - lidAng, 0, 0]} />
      {/* Cloud wisps drifting across */}
      {[
        [-0.6, 0.55, 1.4, 1.8, 0.9],
        [0.7, -0.5, 1.5, 2.2, 0.7],
        [0.2, 0.95, 1.3, 2.6, 0.8],
      ].map(([x, y, z, w, h], i) => (
        <mesh key={i} geometry={geo.wisp} material={wisp} position={[x + Math.sin(t * 0.2 + i) * 0.15, y, z]} scale={[w, h, 1]} renderOrder={6} />
      ))}
    </group>
  );
};
