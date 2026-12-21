import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useScene} from '../context';
import {createPS1Material} from '../ps1/material';
import {textures} from '../ps1/textures';
import {hash, noise1} from '../timeline';
import type {FogSpec, Vec3} from '../types';

/**
 * Drifting fog: a handful of large, yaw-billboarded, alpha-textured quads that
 * slide through a volume and wrap around. Each sheet fades out near the volume
 * edges so wrapping is invisible. Costs a few transparent quads, no shaders
 * beyond the standard PS1 one.
 */
export const FogSheets: React.FC<{fog: FogSpec}> = ({fog}) => {
  const {shared, t, camera} = useScene();
  const count = fog.sheets ?? 0;
  const [min, max]: [Vec3, Vec3] = fog.volume ?? [[-1.5, 0, -8], [1.5, 2.2, 2]];
  const drift = fog.drift ?? [0.05, 0.25];

  const sheets = useMemo(
    () =>
      Array.from({length: count}, (_, i) => {
        const mat = createPS1Material(shared, {
          map: textures.fog(),
          color: fog.color,
          transparent: true,
          flat: true,
          fog: 0.6,
          emissive: 0.22,
          side: THREE.DoubleSide,
        });
        mat.uniforms.uColor.value.set('#8c8e92');
        return {
          mat,
          geo: new THREE.PlaneGeometry(2.4 + hash(i * 3.3) * 2, 1.2 + hash(i * 5.1) * 1.2),
          base: [hash(i * 1.7), hash(i * 2.9), hash(i * 4.3)] as Vec3,
          speed: 0.6 + hash(i * 9.1) * 0.8,
          spin: (hash(i * 6.2) - 0.5) * 0.3,
        };
      }),
    [count, shared, fog.color],
  );

  const span = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
  const wrap = (v: number, lo: number, len: number) => lo + ((((v - lo) % len) + len) % len);
  const edge = (v: number, lo: number, len: number) => Math.min(1, Math.min(v - lo, lo + len - v) / (len * 0.2));

  return (
    <group>
      {sheets.map((s, i) => {
        const x = wrap(min[0] + s.base[0] * span[0] + drift[0] * t * s.speed, min[0], span[0]);
        const y = min[1] + s.base[1] * span[1] + Math.sin(t * 0.4 + i) * 0.1;
        const z = wrap(min[2] + s.base[2] * span[2] + drift[1] * t * s.speed, min[2], span[2]);
        const fade = Math.max(0, edge(x, min[0], span[0]) * 0.5 + 0.5) * edge(z, min[2], span[2]);
        s.mat.uniforms.uOpacity.value = (fog.sheetOpacity ?? 0.25) * fade * (0.6 + noise1(t * 0.5 + i * 7) * 0.4);
        s.mat.uniforms.uOffset.value.set(t * 0.02 * s.speed + s.base[0], t * 0.01);
        const yaw = Math.atan2(camera.position[0] - x, camera.position[2] - z);
        return <mesh key={i} geometry={s.geo} material={s.mat} position={[x, y, z]} rotation={[0, yaw, s.spin + t * 0.02]} renderOrder={10} />;
      })}
    </group>
  );
};
