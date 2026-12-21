import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material} from '../context';
import {hash} from '../timeline';
import {textures} from '../ps1/textures';
import {HangingBulb, Panel} from './blocks';

export interface ExteriorParams {
  size?: number;
  ground?: string;
  trees?: number;
  treeColor?: string;
  /** Keep trees out of a corridor of this half-width along the z axis (a path / road). */
  clearing?: number;
  lamps?: {x: number; z: number; light?: string}[];
  seed?: number;
}

/** Foggy outdoor ground with scattered low-poly pines. Pair with dense fog. */
export const Exterior: React.FC<{params?: ExteriorParams}> = ({params = {}}) => {
  const size = params.size ?? 40;
  const n = params.trees ?? 40;
  const clearing = params.clearing ?? 2;
  const seed = params.seed ?? 1;
  const trunkMat = usePS1Material({color: '#2a2018'});
  const leafMat = usePS1Material({color: params.treeColor ?? '#1e2a1e', map: textures.cloth('#888888')});
  const poleMat = usePS1Material({color: '#202020'});
  const {trunk, crown, pole, trees} = useMemo(() => {
    const trunk = new THREE.CylinderGeometry(0.08, 0.12, 2, 5);
    trunk.translate(0, 1, 0);
    const crown = new THREE.ConeGeometry(1, 3, 6, 1);
    crown.translate(0, 3, 0);
    const pole = new THREE.CylinderGeometry(0.05, 0.06, 4, 5);
    pole.translate(0, 2, 0);
    const trees: {x: number; z: number; s: number}[] = [];
    for (let i = 0; trees.length < n && i < n * 10; i++) {
      const x = (hash(i * 3.1 + seed) - 0.5) * size;
      const z = (hash(i * 7.7 + seed) - 0.5) * size;
      if (Math.abs(x) < clearing) continue;
      trees.push({x, z, s: 0.7 + hash(i * 1.3 + seed) * 0.8});
    }
    return {trunk, crown, pole, trees};
  }, [n, size, clearing, seed]);
  return (
    <group>
      <Panel size={[size, size]} position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} tile={[1.5, 1.5]} density={1}
        material={{map: textures.concrete(params.ground ?? '#2e3328')}} />
      {trees.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]} scale={t.s}>
          <mesh geometry={trunk} material={trunkMat} />
          <mesh geometry={crown} material={leafMat} />
        </group>
      ))}
      {params.lamps?.map((l, i) => (
        <group key={`l${i}`}>
          <mesh geometry={pole} material={poleMat} position={[l.x, 0, l.z]} />
          <HangingBulb position={[l.x, 3.9, l.z]} light={l.light} cord={0.1} />
        </group>
      ))}
    </group>
  );
};
