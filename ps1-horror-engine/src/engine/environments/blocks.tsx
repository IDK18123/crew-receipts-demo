import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import type {PS1Material, PS1MaterialOptions} from '../ps1/material';
import {textures} from '../ps1/textures';
import type {Vec3} from '../types';

/**
 * Reusable environment building blocks. Environments are composed from these,
 * so a new location is usually 30–80 lines of layout code.
 *
 * Surfaces are subdivided (~0.5 m) because lighting is per-vertex: the
 * subdivision is what lets a light pool show up on a floor or wall.
 */

const seg = (size: number, density = 2) => Math.max(1, Math.ceil(size * density));

/** A subdivided textured quad. `size` is [width, height]; texture repeats every `tile` metres. */
export const Panel: React.FC<{
  size: [number, number];
  position: Vec3;
  rotation?: Vec3;
  tile?: [number, number];
  material: PS1MaterialOptions;
  density?: number;
}> = ({size, position, rotation = [0, 0, 0], tile = [1, 1], material, density}) => {
  const geo = useMemo(() => new THREE.PlaneGeometry(size[0], size[1], seg(size[0], density), seg(size[1], density)), [size[0], size[1], density]);
  const mat = usePS1Material({...material, repeat: [size[0] / tile[0], size[1] / tile[1]]}, [size[0], size[1], tile[0], tile[1], material.map, material.color]);
  return <mesh geometry={geo} material={mat} position={position} rotation={rotation} />;
};

/** Simple solid box prop (furniture, radiators, frames). */
export const Block: React.FC<{
  size: Vec3;
  position: Vec3;
  rotation?: Vec3;
  material: PS1MaterialOptions;
}> = ({size, position, rotation = [0, 0, 0], material}) => {
  const geo = useMemo(() => new THREE.BoxGeometry(...size), [size[0], size[1], size[2]]);
  const mat = usePS1Material(material, [material.map, material.color]);
  return <mesh geometry={geo} material={mat} position={position} rotation={rotation} />;
};

/** Hook: set a material's brightness from a scene light's flicker level each frame. */
const useLevel = (mat: PS1Material, lightId: string | undefined, base: THREE.ColorRepresentation, gain = 1, opacity?: number) => {
  const {lightLevel} = useScene();
  const level = lightId ? lightLevel(lightId) : 1;
  mat.uniforms.uColor.value.set(base).multiplyScalar(level * gain);
  if (opacity !== undefined) mat.uniforms.uOpacity.value = opacity * level;
  return level;
};

/**
 * A door opening in a wall at `position` (centre of the opening on the floor),
 * facing +Z, with a lit room behind it whose brightness follows `light`.
 */
export const GlowingDoorway: React.FC<{
  position: Vec3;
  width?: number;
  height?: number;
  light?: string;
  glowColor?: string;
  doorOpen?: number;
}> = ({position, width = 1, height = 2.1, light, glowColor = '#ffe8b8', doorOpen = 1.1}) => {
  const glowMat = usePS1Material({map: textures.doorGlow(), emissive: 1, fog: 0.35});
  const spillMat = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.5});
  const shaftMat = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.3, side: THREE.DoubleSide});
  const doorMat = usePS1Material({map: textures.door()});
  const frameMat = usePS1Material({color: '#2a1e14'});
  useLevel(glowMat, light, glowColor);
  useLevel(spillMat, light, glowColor, 0.55);
  useLevel(shaftMat, light, glowColor, 0.22);

  const geos = useMemo(() => {
    const back = new THREE.PlaneGeometry(width * 2.2, height * 1.3, 2, 2);
    const side = new THREE.PlaneGeometry(1.6, height * 1.3, 2, 2);
    const door = new THREE.BoxGeometry(width * 0.95, height * 0.98, 0.05);
    door.translate(width * 0.475, height * 0.49, 0);
    const spill = new THREE.PlaneGeometry(width * 2.2, 3.2);
    spill.rotateX(-Math.PI / 2);
    const shaft = new THREE.PlaneGeometry(width * 1.4, height * 1.1);
    const post = new THREE.BoxGeometry(0.08, height + 0.08, 0.14);
    const lintel = new THREE.BoxGeometry(width + 0.16, 0.08, 0.14);
    return {back, side, door, spill, shaft, post, lintel};
  }, [width, height]);

  const [x, y, z] = position;
  return (
    <group position={[x, y, z]}>
      {/* The bright room beyond: just three self-lit planes. */}
      <mesh geometry={geos.back} material={glowMat} position={[0, height * 0.65, -1.6]} />
      <mesh geometry={geos.side} material={glowMat} position={[-width * 1.1, height * 0.65, -0.8]} rotation={[0, Math.PI / 2, 0]} />
      <mesh geometry={geos.side} material={glowMat} position={[width * 1.1, height * 0.65, -0.8]} rotation={[0, -Math.PI / 2, 0]} />
      {/* Half-open door, hinged on the left. */}
      <mesh geometry={geos.door} material={doorMat} position={[-width / 2, 0, -0.04]} rotation={[0, doorOpen, 0]} />
      {/* Frame. */}
      <mesh geometry={geos.post} material={frameMat} position={[-width / 2 - 0.04, height / 2, 0]} />
      <mesh geometry={geos.post} material={frameMat} position={[width / 2 + 0.04, height / 2, 0]} />
      <mesh geometry={geos.lintel} material={frameMat} position={[0, height + 0.04, 0]} />
      {/* Fake light: a pool on the floor and a faint volumetric shaft. */}
      <mesh geometry={geos.spill} material={spillMat} position={[0, 0.015, 1.4]} renderOrder={2} />
      <mesh geometry={geos.shaft} material={shaftMat} position={[0, height * 0.5, 0.5]} rotation={[-0.35, 0, 0]} renderOrder={3} />
    </group>
  );
};

/** A bare bulb on a cord. Its glow follows the linked light. */
export const HangingBulb: React.FC<{position: Vec3; light?: string; cord?: number; color?: string}> = ({
  position,
  light,
  cord = 0.4,
  color = '#fff0c8',
}) => {
  const bulbMat = usePS1Material({emissive: 1, fog: 0.4});
  const haloMat = usePS1Material({map: textures.glow(), transparent: true, additive: true, emissive: 1, flat: true, fog: 0.5});
  const cordMat = usePS1Material({color: '#111111'});
  useLevel(bulbMat, light, color);
  useLevel(haloMat, light, color, 0.5);
  const {camera} = useScene();
  const geos = useMemo(
    () => ({bulb: new THREE.OctahedronGeometry(0.06, 0), cord: new THREE.BoxGeometry(0.01, cord, 0.01), halo: new THREE.PlaneGeometry(0.8, 0.8)}),
    [cord],
  );
  // Yaw-billboard the halo towards the camera.
  const yaw = Math.atan2(camera.position[0] - position[0], camera.position[2] - position[2]);
  return (
    <group position={position}>
      <mesh geometry={geos.cord} material={cordMat} position={[0, cord / 2, 0]} />
      <mesh geometry={geos.bulb} material={bulbMat} />
      <mesh geometry={geos.halo} material={haloMat} rotation={[0, yaw, 0]} renderOrder={4} />
    </group>
  );
};

/** Closed side door set into a wall (facing +X if side = -1, -X if side = 1). */
export const WallDoor: React.FC<{x: number; z: number; side: -1 | 1; height?: number}> = ({x, z, side, height = 2.05}) => (
  <group position={[x - side * 0.02, 0, z]} rotation={[0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
    <Block size={[0.9, height, 0.04]} position={[0, height / 2, 0]} material={{map: textures.door('#2e241a')}} />
    <Block size={[1.04, 0.07, 0.06]} position={[0, height + 0.035, 0]} material={{color: '#22180f'}} />
  </group>
);

/** Picture frame / notice board on a wall. */
export const WallFrame: React.FC<{x: number; y: number; z: number; side: -1 | 1; w?: number; h?: number; color?: string}> = ({
  x,
  y,
  z,
  side,
  w = 0.5,
  h = 0.6,
  color = '#1a1410',
}) => (
  <group position={[x - side * 0.02, y, z]} rotation={[0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
    <Block size={[w, h, 0.03]} position={[0, 0, 0]} material={{color: '#2a2016'}} />
    <Block size={[w * 0.8, h * 0.8, 0.01]} position={[0, 0, 0.02]} material={{color}} />
  </group>
);
