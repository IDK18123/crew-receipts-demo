import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useScene} from '../context';
import {createPS1Material} from '../ps1/material';
import {textures} from '../ps1/textures';
import type {CharacterProp, Vec3} from '../types';

/**
 * Opt-in hand props (009 The Last City): a letter, an envelope, a suitcase, a flashlight.
 * Placed in the hand's frame (origin at the wrist end of the forearm, -y toward the fingers).
 * Paper props take their face texture from `screen(frame)` (null = blank paper).
 */
export const CITY_PROPS = ['letter', 'envelope', 'suitcase', 'flashlight'] as const;
export type CityPropItem = (typeof CITY_PROPS)[number];
export const isCityProp = (item: string): item is CityPropItem => (CITY_PROPS as readonly string[]).includes(item);

export const HandCityProp: React.FC<{prop: CharacterProp}> = ({prop}) => {
  const {shared, frame} = useScene();
  const tex = prop.screen ? prop.screen(frame) : null;
  const m = useMemo(
    () => ({
      paper: createPS1Material(shared, {map: textures.paper(3)}),
      env: createPS1Material(shared, {map: textures.plastic(prop.color ?? '#b8ae94')}),
      case: createPS1Material(shared, {map: textures.cloth(prop.color ?? '#5a4632')}),
      trim: createPS1Material(shared, {map: textures.metal('#7a6a4a')}),
      handle: createPS1Material(shared, {map: textures.plastic('#1e1a16')}),
      torch: createPS1Material(shared, {map: textures.metal('#2a2c2e')}),
      lens: createPS1Material(shared, {color: '#fff4d8', emissive: 1}),
      beam: createPS1Material(shared, {map: textures.glow(), color: '#ffe8c0', transparent: true, additive: true, emissive: 1, flat: true, opacity: 0.22}),
    }),
    [shared, prop.color],
  );
  const face = useMemo(() => (tex ? createPS1Material(shared, {map: tex, flat: true}) : null), [shared, tex]);
  if (prop.active && !prop.active.some(([a, b]) => frame >= a && frame <= b)) return null;
  const pl = prop.place?.(frame);
  const off: Vec3 = pl?.offset ?? prop.offset ?? [0, -0.06, -0.03];
  const tilt: Vec3 = pl?.tilt ?? prop.tilt ?? [0, 0, 0];
  const item = prop.item as unknown as CityPropItem;
  if (item === 'letter') {
    // A sheet held at one edge between thumb and fingers: face toward -z of the hand (the palm side).
    return (
      <group position={off} rotation={tilt}>
        <mesh material={m.paper} position={[0, -0.1, 0]}>
          <boxGeometry args={[0.15, 0.21, 0.002]} />
        </mesh>
        {face && (
          <mesh material={face} position={[0, -0.1, -0.0015]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.148, 0.208]} />
          </mesh>
        )}
      </group>
    );
  }
  if (item === 'envelope') {
    return (
      <group position={off} rotation={tilt}>
        <mesh material={m.env} position={[0, -0.06, 0]}>
          <boxGeometry args={[0.22, 0.12, 0.006]} />
        </mesh>
        {face && (
          <mesh material={face} position={[0, -0.06, -0.0035]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.218, 0.118]} />
          </mesh>
        )}
      </group>
    );
  }
  if (item === 'suitcase') {
    // Hangs below the fist by its handle; the body sits clear of the leg (offset outward by the caller).
    return (
      <group position={off} rotation={tilt}>
        <mesh material={m.handle} position={[0, -0.035, 0]}>
          <boxGeometry args={[0.11, 0.02, 0.025]} />
        </mesh>
        <mesh material={m.case} position={[0, -0.23, 0]}>
          <boxGeometry args={[0.14, 0.34, 0.46]} />
        </mesh>
        <mesh material={m.trim} position={[0, -0.06, 0]}>
          <boxGeometry args={[0.145, 0.02, 0.47]} />
        </mesh>
        <mesh material={m.trim} position={[0, -0.4, 0]}>
          <boxGeometry args={[0.145, 0.02, 0.47]} />
        </mesh>
      </group>
    );
  }
  // Flashlight: barrel along the fingers, lens forward (+z of the hand after tilt), soft beam cone.
  return (
    <group position={off} rotation={tilt}>
      <mesh material={m.torch} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.03, 0.06]}>
        <cylinderGeometry args={[0.018, 0.016, 0.2, 8]} />
      </mesh>
      <mesh material={m.torch} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.03, 0.17]}>
        <cylinderGeometry args={[0.026, 0.02, 0.04, 8]} />
      </mesh>
      <mesh material={m.lens} rotation={[Math.PI / 2, 0, 0]} position={[0, -0.03, 0.191]}>
        <circleGeometry args={[0.022, 8]} />
      </mesh>
      <mesh material={m.beam} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0.191 + 0.9]}>
        <coneGeometry args={[0.32, 1.8, 10, 1, true]} />
      </mesh>
    </group>
  );
};
export const _unused = THREE;
