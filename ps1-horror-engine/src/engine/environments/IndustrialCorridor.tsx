import React, {useMemo} from 'react';
import * as THREE from 'three';
import {usePS1Material, useScene} from '../context';
import {textures} from '../ps1/textures';
import type {Vec3} from '../types';
import {Block, Panel} from './blocks';
import {Fluorescent} from './SecurityOffice';

/**
 * Industrial service corridor (~1.5k triangles). Runs along +Z from a wall at
 * z = `start` (with an optional doorway cut into it) to fire doors at z = `end`.
 * Built to attach to the outside of the security office door, but usable
 * anywhere.
 */
export interface IndustrialCorridorParams {
  /** Centre line x. */
  x?: number;
  width?: number;
  height?: number;
  start?: number;
  end?: number;
  /** Doorway in the start wall: [x0, x1, height]. */
  doorway?: [number, number, number];
  /** Ceiling tubes: z position and the scene light id that drives each one. */
  fixtures?: {z: number; light?: string}[];
  /** Twin-head emergency light on a side wall (stays on in a blackout). */
  emergency?: {side: -1 | 1; z: number; light?: string};
  sideDoors?: {side: -1 | 1; z: number}[];
}

const EmergencyLight: React.FC<{position: Vec3; side: -1 | 1; light?: string}> = ({position, side, light}) => {
  const {lightLevel} = useScene();
  const box = usePS1Material({map: textures.plastic('#b8b4a4')});
  const lamp = usePS1Material({emissive: 1});
  lamp.uniforms.uColor.value.set('#e8e4d0').multiplyScalar(light ? lightLevel(light) : 1);
  const g = useMemo(() => ({head: new THREE.BoxGeometry(0.07, 0.05, 0.07)}), []);
  return (
    <group position={position} rotation={[0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
      <Block size={[0.32, 0.12, 0.08]} position={[0, 0, 0.04]} material={{map: textures.plastic('#b8b4a4')}} />
      {[-0.12, 0.12].map((x) => (
        <mesh key={x} geometry={g.head} material={lamp} position={[x, -0.08, 0.1]} rotation={[0.5, 0, 0]} />
      ))}
      <mesh geometry={g.head} material={box} position={[0, 0.0, 0.085]} scale={[0.4, 0.4, 0.2]} />
    </group>
  );
};

export const IndustrialCorridor: React.FC<{params?: IndustrialCorridorParams}> = ({params = {}}) => {
  const cx = params.x ?? 1.0;
  const W = params.width ?? 2.4;
  const H = params.height ?? 3.0;
  const z0 = params.start ?? 2.2;
  const z1 = params.end ?? 15;
  const L = z1 - z0;
  const zm = (z0 + z1) / 2;
  const lowerH = 1.2;
  const lower = {map: textures.blockWall('#34403a')};
  const upper = {map: textures.blockWall('#55595a')};
  const pipeMat = usePS1Material({map: textures.metal('#4e5254')});
  const pipeRed = usePS1Material({map: textures.metal('#6a2a22')});
  const pipes = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.06, 0.06, L, 6);
    g.rotateX(Math.PI / 2);
    const g2 = new THREE.CylinderGeometry(0.035, 0.035, L, 6);
    g2.rotateX(Math.PI / 2);
    return {big: g, small: g2};
  }, [L]);

  const wallsAt = (side: -1 | 1) => {
    const x = cx + (side * W) / 2;
    const rot: Vec3 = [0, side < 0 ? Math.PI / 2 : -Math.PI / 2, 0];
    return (
      <group key={side}>
        <Panel size={[L, lowerH]} position={[x, lowerH / 2, zm]} rotation={rot} tile={[0.8, 0.8]} material={lower} />
        <Panel size={[L, H - lowerH]} position={[x, lowerH + (H - lowerH) / 2, zm]} rotation={rot} tile={[0.8, 0.8]} material={upper} />
        {/* Yellow dado stripe between the two paints */}
        <Block size={[0.02, 0.05, L]} position={[x - side * 0.01, lowerH, zm]} material={{color: '#8a7420'}} />
      </group>
    );
  };

  const dw = params.doorway;
  return (
    <group>
      {/* Floor with painted safety lines, ceiling */}
      <Panel size={[W, L]} position={[cx, 0, zm]} rotation={[-Math.PI / 2, 0, 0]} tile={[0.9, 0.9]} material={{map: textures.concrete('#4a4a46')}} />
      {[-1, 1].map((s) => (
        <Block key={s} size={[0.08, 0.004, L]} position={[cx + s * (W / 2 - 0.2), 0.002, zm]} material={{color: '#8a7a28'}} />
      ))}
      <Panel size={[W, L]} position={[cx, H, zm]} rotation={[Math.PI / 2, 0, 0]} tile={[1, 1]} material={{map: textures.concrete('#3a3a38')}} />
      {wallsAt(-1)}
      {wallsAt(1)}

      {/* Start wall (corridor side), with the doorway cut out */}
      {dw ? (
        <>
          <Panel size={[dw[0] - (cx - W / 2), H]} position={[(cx - W / 2 + dw[0]) / 2, H / 2, z0 + 0.01]} tile={[0.8, 0.8]} material={upper} />
          <Panel size={[cx + W / 2 - dw[1], H]} position={[(dw[1] + cx + W / 2) / 2, H / 2, z0 + 0.01]} tile={[0.8, 0.8]} material={upper} />
          <Panel size={[dw[1] - dw[0], H - dw[2]]} position={[(dw[0] + dw[1]) / 2, dw[2] + (H - dw[2]) / 2, z0 + 0.01]} tile={[0.8, 0.8]} material={upper} />
        </>
      ) : (
        <Panel size={[W, H]} position={[cx, H / 2, z0 + 0.01]} tile={[0.8, 0.8]} material={upper} />
      )}

      {/* Far end: double fire doors with push bars and wired windows */}
      <Panel size={[W, H]} position={[cx, H / 2, z1]} rotation={[0, Math.PI, 0]} tile={[0.8, 0.8]} material={upper} />
      {[-1, 1].map((s) => (
        <group key={s} position={[cx + s * 0.46, 0, z1 - 0.03]}>
          <Block size={[0.9, 2.1, 0.05]} position={[0, 1.05, 0]} material={{map: textures.metal('#5a3a2a')}} />
          <Block size={[0.22, 0.32, 0.01]} position={[0, 1.55, -0.03]} material={{color: '#0a0c0e'}} />
          <Block size={[0.7, 0.05, 0.06]} position={[0, 1.0, -0.05]} material={{map: textures.metal('#9a9a94')}} />
        </group>
      ))}

      {/* Overhead services: pipes and a cable tray */}
      <mesh geometry={pipes.big} material={pipeMat} position={[cx - W / 2 + 0.25, H - 0.18, zm]} />
      <mesh geometry={pipes.small} material={pipeRed} position={[cx - W / 2 + 0.45, H - 0.14, zm]} />
      <mesh geometry={pipes.small} material={pipeMat} position={[cx + W / 2 - 0.2, H - 0.25, zm]} />
      <Block size={[0.3, 0.05, L]} position={[cx + W / 2 - 0.45, H - 0.12, zm]} material={{map: textures.metal('#444646')}} />

      {/* Fluorescent fixtures (each can be switched off by its light) */}
      {params.fixtures?.map((f, i) => (
        <group key={i} rotation={[0, Math.PI / 2, 0]} position={[cx, 0, f.z]}>
          <Fluorescent position={[0, H - 0.04, 0]} light={f.light} />
        </group>
      ))}
      {params.emergency && (
        <EmergencyLight
          position={[cx + (params.emergency.side * W) / 2 - params.emergency.side * 0.01, 2.35, params.emergency.z]}
          side={params.emergency.side}
          light={params.emergency.light}
        />
      )}

      {/* Wall dressing: side doors, fire hose cabinet, electrical panel, warning sign, a CCTV camera */}
      {params.sideDoors?.map((d, i) => (
        <group key={i} position={[cx + (d.side * W) / 2 - d.side * 0.03, 0, d.z]} rotation={[0, d.side < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
          <Block size={[0.95, 2.1, 0.05]} position={[0, 1.05, 0]} material={{map: textures.metal('#3e4448')}} />
          <Block size={[0.04, 0.12, 0.05]} position={[0.36, 1.0, 0.04]} material={{color: '#8a8a86'}} />
        </group>
      ))}
      <group position={[cx - W / 2 + 0.06, 0, z0 + 6.2]} rotation={[0, Math.PI / 2, 0]}>
        <Block size={[0.6, 0.75, 0.12]} position={[0, 1.25, 0]} material={{map: textures.metal('#7a1c14')}} />
        <Block size={[0.45, 0.5, 0.01]} position={[0, 1.27, 0.065]} material={{color: '#1a0c0a'}} />
      </group>
      <group position={[cx + W / 2 - 0.06, 0, z0 + 8.6]} rotation={[0, -Math.PI / 2, 0]}>
        <Block size={[0.5, 0.7, 0.12]} position={[0, 1.5, 0]} material={{map: textures.metal('#6a6c66')}} />
        <Block size={[0.3, 0.22, 0.01]} position={[0, 1.95, 0.0]} material={{color: '#9a8420'}} />
      </group>
      <group position={[cx + W / 2 - 0.12, H - 0.35, z0 + 10.5]} rotation={[0.35, -Math.PI / 2 - 0.5, 0]}>
        <Block size={[0.08, 0.08, 0.2]} position={[0, 0, 0]} material={{map: textures.plastic('#c8c4b4')}} />
        <Block size={[0.03, 0.15, 0.03]} position={[0, 0.1, 0.06]} material={{color: '#222222'}} />
      </group>
    </group>
  );
};
