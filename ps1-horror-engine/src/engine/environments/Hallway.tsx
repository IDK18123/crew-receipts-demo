import React from 'react';
import {textures} from '../ps1/textures';
import {Block, GlowingDoorway, HangingBulb, Panel, WallDoor, WallFrame} from './blocks';

export interface HallwayParams {
  /** Hallway runs from z = start to z = -length. */
  length?: number;
  start?: number;
  width?: number;
  height?: number;
  wallpaper?: [string, string];
  floor?: 'boards' | 'tiles' | 'concrete';
  /** End-wall doorway with a lit room behind; links to a scene light id. */
  endDoor?: {light?: string; width?: number; open?: number} | null;
  sideDoors?: {side: -1 | 1; z: number}[];
  frames?: {side: -1 | 1; z: number; y?: number}[];
  bulbs?: {z: number; light?: string; x?: number}[];
  radiators?: {side: -1 | 1; z: number}[];
}

/**
 * Long domestic / institutional corridor. ~1k triangles.
 */
export const Hallway: React.FC<{params?: HallwayParams}> = ({params = {}}) => {
  const L = params.length ?? 9;
  const S = params.start ?? 2.5;
  const W = params.width ?? 2.2;
  const H = params.height ?? 2.7;
  const [wpA, wpB] = params.wallpaper ?? ['#5c5a44', '#4a4835'];
  const total = L + S;
  const midZ = (S - L) / 2;
  const floorTex =
    params.floor === 'tiles' ? textures.tiles() : params.floor === 'concrete' ? textures.concrete() : textures.floorboards();
  const wall = {map: textures.wallpaper(wpA, wpB)};
  const door = params.endDoor === undefined ? {} : params.endDoor;
  const dw = door?.width ?? 1;
  const dh = 2.1;

  return (
    <group>
      {/* Floor and ceiling */}
      <Panel size={[W, total]} position={[0, 0, midZ]} rotation={[-Math.PI / 2, 0, 0]} tile={[0.8, 0.8]} material={{map: floorTex}} />
      <Panel size={[W, total]} position={[0, H, midZ]} rotation={[Math.PI / 2, 0, 0]} tile={[1, 1]} material={{map: textures.ceiling()}} />
      {/* Side walls (wallpaper texture is 1 m wide x 2 m tall) */}
      <Panel size={[total, H]} position={[-W / 2, H / 2, midZ]} rotation={[0, Math.PI / 2, 0]} tile={[0.8, H]} material={wall} />
      <Panel size={[total, H]} position={[W / 2, H / 2, midZ]} rotation={[0, -Math.PI / 2, 0]} tile={[0.8, H]} material={wall} />
      {/* Wall behind the start (visible in reverse shots) */}
      <Panel size={[W, H]} position={[0, H / 2, S]} rotation={[0, Math.PI, 0]} tile={[0.8, H]} material={wall} />

      {/* End wall, built around the door opening */}
      {door ? (
        <>
          <Panel size={[(W - dw) / 2, H]} position={[-(W + dw) / 4, H / 2, -L]} tile={[0.8, H]} material={wall} />
          <Panel size={[(W - dw) / 2, H]} position={[(W + dw) / 4, H / 2, -L]} tile={[0.8, H]} material={wall} />
          <Panel size={[dw, H - dh]} position={[0, dh + (H - dh) / 2, -L]} tile={[0.8, H]} material={wall} />
          <GlowingDoorway position={[0, 0, -L]} width={dw} height={dh} light={door.light} doorOpen={door.open} />
        </>
      ) : (
        <Panel size={[W, H]} position={[0, H / 2, -L]} tile={[0.8, H]} material={wall} />
      )}

      {/* Dressing */}
      {params.sideDoors?.map((d, i) => <WallDoor key={`d${i}`} x={(d.side * W) / 2} z={d.z} side={d.side} />)}
      {params.frames?.map((f, i) => (
        <WallFrame key={`f${i}`} x={(f.side * W) / 2} y={f.y ?? 1.5} z={f.z} side={f.side} />
      ))}
      {params.radiators?.map((r, i) => (
        <Block key={`r${i}`} size={[0.12, 0.55, 0.9]} position={[(r.side * W) / 2 - r.side * 0.08, 0.4, r.z]} material={{color: '#6a6458'}} />
      ))}
      {params.bulbs?.map((b, i) => (
        <HangingBulb key={`b${i}`} position={[b.x ?? 0, H - 0.45, b.z]} light={b.light} cord={0.45} />
      ))}
    </group>
  );
};
