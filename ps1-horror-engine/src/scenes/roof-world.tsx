import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Creature, CreatureArm, gripReach, LooseHand, type CHand, type CreaturePose, type CreatureVariant} from '../engine/characters/Creature';
import {usePS1Material, useScene} from '../engine/context';
import {Block, Panel} from '../engine/environments/blocks';
import {Car} from '../engine/environments/SnowTown';
import {ST} from '../engine/ps1/snowTextures';
import {makeTexture, texSpeckle, texStain, textures} from '../engine/ps1/textures';
import type {Vec3} from '../engine/types';
import {HERO_CHIMNEY, NB, NB_CHIMNEY, roofY} from './roof-creature';

/**
 * 007 — scene-side additions to the 006 town (SnowTown's opt-in `extra` slot):
 * the neighbour's chimney, the creature, the dents it leaves in the roof snow,
 * the arriving car, the basement, the final present, the dark town beyond.
 * Everything is driven by EPISODE frames through the World description.
 */

export interface World {
  /** Frame offset: shot frame + o = episode frame. */
  o: number;
  creature?: (f: number) => {pose: CreaturePose; variant?: CreatureVariant; scale?: number; noHead?: boolean} | null;
  prints?: (f: number) => {pos: Vec3; hand: boolean}[];
  car?: (f: number) => {x: number; z: number; rot: number; lights: boolean; y?: number} | null;
  /** v2: the flue hands use the 'ancient' look. */
  ancient?: boolean;
  basement?: boolean;
  /** Box lid opened 0..1 by index (basement). */
  boxes?: (f: number) => {open: number[]; held?: {pos: Vec3; rot: Vec3}[]};
  present?: (f: number) => {pos: Vec3; rot: Vec3; soot: number} | null;
  /** Soot falling into the hearth 0..1 progress (null = none). */
  sootFall?: (f: number) => number | null;
  /** Fingers coming down the flue into the firebox, 0..1. */
  flueHand?: (f: number) => number;
  suburbs?: boolean;
  /** Faint lit windows in the dark town (children awake), 0..1. */
  awake?: (f: number) => number;
  /** First-person hands (the rooftop). */
  fpArms?: (f: number) => {elbowL: Vec3; handL: CHand; elbowR: Vec3; handR: CHand} | null;
  /** Front-door present in the snow (the flashback). */
  doorstepGift?: (f: number) => {pos: Vec3; held: boolean} | null;
}

// ---------------------------------------------------------------- textures

const WT = {
  /** Corrugated cardboard, a handwritten year in black marker on the front. */
  box: (label: string, seed: number) =>
    makeTexture(`rf-box${label}`, 64, 48, (g, r) => {
      g.fillStyle = ['#a8875a', '#9c7c52', '#b08f60'][seed % 3];
      g.fillRect(0, 0, 64, 48);
      for (let x = 0; x < 64; x += 2) {
        g.fillStyle = `rgba(80,56,30,${0.05 + r() * 0.05})`;
        g.fillRect(x, 0, 1, 48);
      }
      texStain(g, r, 64, 48, 4, '70,50,25');
      g.fillStyle = 'rgba(200,190,160,0.5)';
      g.fillRect(0, 4, 64, 5); // tape
      g.save();
      g.translate(32, 29);
      g.rotate((r() - 0.5) * 0.12);
      g.fillStyle = '#16120e';
      g.font = 'bold 19px "DejaVu Sans", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      // Marker: draw twice with a slight offset for a thick, uneven stroke.
      g.fillText(label, 0, 0);
      g.globalAlpha = 0.6;
      g.fillText(label, 0.7, 0.6);
      g.restore();
      texSpeckle(g, r, 64, 48, 60, 0.12);
    }, false),
  boxPlain: () =>
    makeTexture('rf-boxplain', 16, 16, (g, r) => {
      g.fillStyle = '#a3835a';
      g.fillRect(0, 0, 16, 16);
      texStain(g, r, 16, 16, 2, '70,50,25');
      texSpeckle(g, r, 16, 16, 20, 0.12);
    }),
  concrete: () =>
    makeTexture('rf-concrete', 32, 32, (g, r) => {
      g.fillStyle = '#6e6a62';
      g.fillRect(0, 0, 32, 32);
      texStain(g, r, 32, 32, 8, '40,38,34');
      g.fillStyle = 'rgba(30,28,26,0.35)';
      g.fillRect(0, 15, 32, 1);
      texSpeckle(g, r, 32, 32, 220, 0.18);
      texSpeckle(g, r, 32, 32, 80, 0.12, false);
    }),
  floorConc: () =>
    makeTexture('rf-floorconc', 32, 32, (g, r) => {
      g.fillStyle = '#5c5952';
      g.fillRect(0, 0, 32, 32);
      texStain(g, r, 32, 32, 10, '30,28,24');
      texSpeckle(g, r, 32, 32, 200, 0.2);
    }),
  /** Wrapping paper (faded red, holly) for the old, unopened presents. */
  wrap: (seed: number) =>
    makeTexture(`rf-wrap${seed}`, 16, 16, (g, r) => {
      const base = ['#7a2420', '#6a1e1c', '#2e4a32', '#7a2420'][seed % 4];
      g.fillStyle = base;
      g.fillRect(0, 0, 16, 16);
      g.fillStyle = 'rgba(220,200,150,0.35)';
      for (let i = 0; i < 5; i++) g.fillRect(Math.floor(r() * 14), Math.floor(r() * 14), 2, 2);
      texStain(g, r, 16, 16, 3, '40,30,20');
      texSpeckle(g, r, 16, 16, 20, 0.2);
    }),
  /** The last present's tag: his name, written by an unsteady hand. */
  tag: (name: string) =>
    makeTexture(`rf-tag${name}`, 64, 32, (g, r) => {
      g.fillStyle = '#e2d8c0';
      g.fillRect(0, 0, 64, 32);
      texStain(g, r, 64, 32, 3, '90,70,40');
      g.save();
      g.translate(32, 17);
      g.rotate(-0.06);
      g.fillStyle = '#2a0e0c';
      g.font = 'italic bold 17px "DejaVu Serif", serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(name, 0, 0);
      g.restore();
      g.fillStyle = '#3a2a1a';
      g.beginPath();
      g.arc(6, 16, 2, 0, Math.PI * 2);
      g.fill();
    }, false),
  soot: () =>
    makeTexture('rf-soot', 16, 16, (g) => {
      const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8);
      gr.addColorStop(0, 'rgba(20,18,16,0.9)');
      gr.addColorStop(1, 'rgba(20,18,16,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 16, 16);
    }, false),
  dent: () =>
    makeTexture('rf-dent', 16, 16, (g) => {
      const gr = g.createRadialGradient(8, 8, 0, 8, 8, 8);
      gr.addColorStop(0, 'rgba(60,72,100,0.75)');
      gr.addColorStop(0.7, 'rgba(90,104,130,0.35)');
      gr.addColorStop(1, 'rgba(120,130,150,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 16, 16);
    }, false),
};

// ---------------------------------------------------------------- the neighbour's chimney

const NeighborChimney: React.FC = () => {
  const c = NB_CHIMNEY;
  const base = roofY(NB, c.z + c.w / 2) - 0.5;
  const h = c.top - base;
  return (
    <group>
      <Block size={[c.w, h, c.w]} position={[c.x, base + h / 2, c.z]} material={{map: ST.brick('#6e3428')}} />
      <Block size={[c.cap, c.capTop - c.top, c.cap]} position={[c.x, (c.top + c.capTop) / 2, c.z]} material={{map: textures.concrete('#8a867e')}} />
      <Block size={[c.cap - 0.04, 0.06, c.cap - 0.04]} position={[c.x, c.capTop + 0.03, c.z]} material={{map: ST.snow('#cfd6e2')}} />
      <Block size={[0.42, 0.012, 0.42]} position={[c.x, c.capTop + 0.066, c.z]} material={{color: '#0c0a0a'}} />
    </group>
  );
};

/** A black flue opening on the family's chimney top (seen from above in the finale). */
const HeroFlue: React.FC = () => (
  <Block size={[0.5, 0.012, 0.9]} position={[(HERO_CHIMNEY.x0 + HERO_CHIMNEY.x1) / 2, HERO_CHIMNEY.top + 0.006, (HERO_CHIMNEY.z0 + HERO_CHIMNEY.z1) / 2]} material={{color: '#0a0808'}} />
);

const Dents: React.FC<{list: {pos: Vec3; hand: boolean}[]}> = ({list}) => {
  const m = usePS1Material({map: WT.dent(), transparent: true, depthWrite: false, layer: -3});
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const n = new THREE.Vector3(0, 1 / Math.hypot(1, NB.slope), (NB.dirZ * NB.slope) / Math.hypot(1, NB.slope));
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  return (
    <group>
      {list.map((d, i) => (
        <mesh key={i} geometry={geo} material={m} position={d.pos} quaternion={q} scale={d.hand ? [0.55, 1, 0.42] : [0.6, 1, 0.3]} renderOrder={4} />
      ))}
    </group>
  );
};

// ---------------------------------------------------------------- the basement

export const BSM = {x0: -4.6, x1: 2.6, z0: -18.2, z1: -10.8, y0: -2.5, y1: -0.1};
/** Stairs down from the living room: x 1.5..2.45, top at z −11.0 (y 0), 12 risers to the floor at z −14.36. */
export const BST = {x0: 1.5, x1: 2.45, top: -11.0, run: 0.28, n: 12};
export const bStairY = (z: number) => -Math.min(1, Math.max(0, (BST.top - z) / (BST.run * BST.n))) * (-BSM.y0);
export const BTABLE = {x: -1.0, z: -14.9, top: BSM.y0 + 0.82};
/** The two boxes on the table that he opens: centres of their tops. */
export const BBOX = [
  {x: -1.42, z: -14.85, label: '2002', w: 0.46, h: 0.3, d: 0.38},
  {x: -0.58, z: -14.95, label: '2003', w: 0.5, h: 0.32, d: 0.4},
];
/** Coats hung along the left wall, growing year by year. */
export const BCOATS = Array.from({length: 10}, (_, i) => ({
  year: 2004 + i,
  z: -12.1 - i * 0.56,
  k: 0.54 + i * 0.062,
}));
/** The two in the boxes on the table (2002, 2003). */
export const BOX_COAT_K = [0.42, 0.48];
/** Years he was away: wrapped, never opened. */
export const BUNOPENED = Array.from({length: 12}, (_, i) => 2014 + i);

/** The wrapped presents, growing every year: stacked on the floor by the back wall, right of the shelves. */
export const UNOPENED_LAYOUT = (() => {
  const out: {yr: number; pos: Vec3; size: Vec3; rot: number}[] = [];
  // Bottom row: the biggest (latest); smaller ones stacked on top.
  const order = [...BUNOPENED].reverse();
  let x = 0.95;
  let i = 0;
  const bottom = order.slice(0, 4);
  const mid = order.slice(4, 8);
  const top = order.slice(8);
  const k = (yr: number) => 0.55 + (yr - 2014) * 0.085;
  const place = (row: number[], y: number, x0: number, zz: number) => {
    let xx = x0;
    let maxH = 0;
    for (const yr of row) {
      const s = k(yr);
      const size: Vec3 = [0.42 * s, 0.32 * s, 0.38 * s];
      out.push({yr, pos: [xx + size[0] / 2, y, zz], size, rot: ((i++ % 3) - 1) * 0.06});
      xx += size[0] + 0.04;
      maxH = Math.max(maxH, size[1]);
    }
    return maxH;
  };
  void x;
  const y0 = BSM.y0;
  const h1 = place(bottom, y0, 0.55, BSM.z0 + 0.75);
  const h2 = place(mid, y0 + h1, 0.65, BSM.z0 + 0.75);
  place(top, y0 + h1 + h2, 0.8, BSM.z0 + 0.75);
  return out;
})();

const CoatMesh: React.FC<{k: number; pos: Vec3; rot: Vec3; hood?: boolean; seed?: number}> = ({k, pos, rot, hood = true, seed = 0}) => {
  const red = ['#5e1c18', '#621e1a', '#581a16'][seed % 3];
  const coat = {map: textures.cloth(red)};
  const fur = {map: textures.cloth('#a49c8a')};
  const H = 0.9 * k;
  return (
    <group position={pos} rotation={rot}>
      {/* hanger */}
      <Block size={[0.36 * k + 0.04, 0.02, 0.02]} position={[0, -0.06, 0]} material={{color: '#2a2622'}} />
      <Block size={[0.012, 0.08, 0.012]} position={[0, -0.02, 0]} material={{color: '#3a3632'}} />
      {/* shoulders and body: wider at the hem */}
      <Block size={[0.42 * k, 0.14 * k, 0.2 * k]} position={[0, -0.08 - 0.07 * k, 0]} material={coat} />
      <mesh position={[0, -0.08 - 0.14 * k - H / 2, 0]} scale={[1, 1, 0.55]}>
        <cylinderGeometry args={[0.2 * k, 0.27 * k, H, 6]} />
        <Mat o={coat} />
      </mesh>
      <mesh position={[0, -0.08 - 0.14 * k - H + 0.03 * k, 0]} scale={[1, 1, 0.57]}>
        <cylinderGeometry args={[0.28 * k, 0.28 * k, 0.07 * k, 6]} />
        <Mat o={fur} />
      </mesh>
      {/* fur down the front */}
      <Block size={[0.06 * k, H, 0.02]} position={[0, -0.08 - 0.14 * k - H / 2, -0.15 * k]} material={fur} />
      {/* empty sleeves hanging */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * 0.23 * k, -0.12 - 0.07 * k, 0]} rotation={[0, 0, sd * 0.12]}>
          <Block size={[0.1 * k, 0.62 * k, 0.11 * k]} position={[0, -0.31 * k, 0]} material={coat} />
          <Block size={[0.12 * k, 0.07 * k, 0.13 * k]} position={[0, -0.62 * k, 0]} material={fur} />
        </group>
      ))}
      {/* hood up, empty: a dark face-shaped hollow */}
      {hood && (
        <group position={[0, -0.02, 0.02 * k]}>
          <Block size={[0.26 * k, 0.3 * k, 0.24 * k]} position={[0, 0.05 * k, 0.02 * k]} material={coat} />
          <Block size={[0.29 * k, 0.32 * k, 0.04 * k]} position={[0, 0.05 * k, -0.11 * k]} material={fur} />
          <Block size={[0.17 * k, 0.21 * k, 0.012]} position={[0, 0.04 * k, -0.132 * k]} material={{color: '#060404'}} />
        </group>
      )}
    </group>
  );
};

const Mat: React.FC<{o: Parameters<typeof usePS1Material>[0]}> = ({o}) => {
  const m = usePS1Material(o, [o.map, o.color]);
  return <primitive object={m} attach="material" />;
};

const Box: React.FC<{label: string; pos: Vec3; size: Vec3; seed: number; open?: number; rotY?: number}> = ({label, pos, size, seed, open = 0, rotY = 0}) => {
  const [w, h, d] = size;
  const flap = {map: WT.boxPlain()};
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      <Block size={[w, h, d]} position={[0, h / 2, 0]} material={{map: WT.boxPlain()}} />
      {label && <Panel size={[w * 0.96, h * 0.92]} tile={[w * 0.96, h * 0.92]} position={[0, h / 2, -d / 2 - 0.003]} rotation={[0, Math.PI, 0]} material={{map: WT.box(label, seed)}} />}
      {label && <Panel size={[w * 0.96, h * 0.92]} tile={[w * 0.96, h * 0.92]} position={[0, h / 2, d / 2 + 0.003]} material={{map: WT.box(label, seed + 1)}} />}
      {open > 0 ? (
        <>
          <Block size={[w * 0.94, 0.01, d * 0.94]} position={[0, h - 0.015, 0]} material={{color: '#1a120a'}} />
          {/* front and back flaps fold out */}
          <group position={[0, h, -d / 2]} rotation={[-open * 2.2, 0, 0]}>
            <Block size={[w, 0.006, d / 2]} position={[0, 0, d / 4]} material={flap} />
          </group>
          <group position={[0, h, d / 2]} rotation={[open * 2.2, 0, 0]}>
            <Block size={[w, 0.006, d / 2]} position={[0, 0, -d / 4]} material={flap} />
          </group>
        </>
      ) : (
        <Block size={[w * 1.01, 0.008, d * 1.01]} position={[0, h + 0.004, 0]} material={flap} />
      )}
    </group>
  );
};

const Wrapped: React.FC<{pos: Vec3; size: Vec3; seed: number; tag?: string; rotY?: number}> = ({pos, size, seed, tag, rotY = 0}) => (
  <group position={pos} rotation={[0, rotY, 0]}>
    <Block size={size} position={[0, size[1] / 2, 0]} material={{map: WT.wrap(seed)}} />
    <Block size={[size[0] + 0.01, size[1] + 0.01, 0.04]} position={[0, size[1] / 2, 0]} material={{color: '#1a1412'}} />
    <Block size={[0.04, size[1] + 0.012, size[2] + 0.01]} position={[0, size[1] / 2, 0]} material={{color: '#1a1412'}} />
    {tag && <Panel size={[0.16, 0.08]} tile={[0.16, 0.08]} position={[size[0] * 0.18, size[1] * 0.55, -size[2] / 2 - 0.004]} rotation={[0, Math.PI, 0.08]} material={{map: WT.tag(tag)}} />}
  </group>
);

const Basement: React.FC<{open: number[]; held?: {pos: Vec3; rot: Vec3}[]}> = ({open, held}) => {
  const {x0, x1, z0, z1, y0, y1} = BSM;
  const W = x1 - x0, D = z1 - z0, H = y1 - y0;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const conc = {map: WT.concrete()};
  const st = BST;
  const len = st.run * st.n;
  const shelfYs = [y0 + 0.05, y0 + 0.62, y0 + 1.19, y0 + 1.76];
  const joists = Array.from({length: Math.floor(D / 0.6)}, (_, k) => z0 + 0.3 + k * 0.6);
  return (
    <group>
      {/* shell */}
      <Panel size={[W, D]} position={[cx, y0, cz]} rotation={[-Math.PI / 2, 0, 0]} tile={[2, 2]} material={{map: WT.floorConc(), layer: 2}} />
      <Panel size={[W, H]} position={[cx, (y0 + y1) / 2, z0]} tile={[2, 2]} material={conc} />
      <Panel size={[W, H]} position={[cx, (y0 + y1) / 2, z1]} rotation={[0, Math.PI, 0]} tile={[2, 2]} material={conc} />
      <Panel size={[D, H]} position={[x0, (y0 + y1) / 2, cz]} rotation={[0, Math.PI / 2, 0]} tile={[2, 2]} material={conc} />
      <Panel size={[D, H]} position={[x1, (y0 + y1) / 2, cz]} rotation={[0, -Math.PI / 2, 0]} tile={[2, 2]} material={conc} />
      {/* subfloor above (boards), with the stair opening */}
      <Panel size={[st.x0 - x0, D]} position={[(x0 + st.x0) / 2, y1, cz]} rotation={[Math.PI / 2, 0, 0]} tile={[1.2, 1.2]} material={{map: ST.wood('#4a3a2a')}} />
      <Panel size={[x1 - st.x1, D]} position={[(st.x1 + x1) / 2, y1, cz]} rotation={[Math.PI / 2, 0, 0]} tile={[1.2, 1.2]} material={{map: ST.wood('#4a3a2a')}} />
      <Panel size={[st.x1 - st.x0, (st.top - 2.2) - z0]} position={[(st.x0 + st.x1) / 2, y1, (z0 + st.top - 2.2) / 2]} rotation={[Math.PI / 2, 0, 0]} tile={[1.2, 1.2]} material={{map: ST.wood('#4a3a2a')}} />
      <Panel size={[st.x1 - st.x0, z1 - st.top]} position={[(st.x0 + st.x1) / 2, y1, (z1 + st.top) / 2]} rotation={[Math.PI / 2, 0, 0]} material={{map: ST.wood('#4a3a2a')}} />
      {/* exposed joists */}
      {joists.map((z) => {
        const inHole = z < st.top && z > st.top - 2.2;
        const a = x0, b = inHole ? st.x0 : x1;
        return <Block key={z} size={[b - a, 0.22, 0.06]} position={[(a + b) / 2, y1 - 0.11, z]} material={{map: ST.wood('#5a4630')}} />;
      })}
      <Block size={[W, 0.2, 0.14]} position={[cx, y1 - 0.1, cz + 0.4]} material={{map: ST.wood('#3e2e1e')}} />
      {/* stairs (open treads, a rail) */}
      {Array.from({length: st.n}, (_, i) => {
        const y = -(i + 1) * ((-y0) / st.n);
        const z = st.top - (i + 0.5) * st.run;
        return <Block key={i} size={[st.x1 - st.x0, 0.05, st.run + 0.02]} position={[(st.x0 + st.x1) / 2, y + 0.025 + (-y0) / st.n, z]} material={{map: ST.wood('#5a4632')}} />;
      })}
      {[st.x0 + 0.03, st.x1 - 0.03].map((x) => (
        <mesh key={x} position={[x, -(-y0) / 2, st.top - len / 2]} rotation={[Math.atan2(-y0, len), 0, 0]}>
          <boxGeometry args={[0.05, 0.22, Math.hypot(len, -y0) + 0.2]} />
          <Mat o={{map: ST.wood('#3e2e1e')}} />
        </mesh>
      ))}
      <mesh position={[st.x0 - 0.02, -(-y0) / 2 + 0.9, st.top - len / 2]} rotation={[Math.atan2(-y0, len), 0, 0]}>
        <boxGeometry args={[0.04, 0.04, Math.hypot(len, -y0)]} />
        <Mat o={{map: ST.wood('#3e2e1e')}} />
      </mesh>
      {/* the bulb */}
      <Block size={[0.012, 0.45, 0.012]} position={[BTABLE.x, y1 - 0.225, BTABLE.z + 0.1]} material={{color: '#1a1a1a'}} />
      <Block size={[0.07, 0.1, 0.07]} position={[BTABLE.x, y1 - 0.5, BTABLE.z + 0.1]} material={{color: '#fff0c8', emissive: 1}} />
      {/* small high window (moonlight) */}
      <Panel size={[0.8, 0.32]} position={[-2.6, y1 - 0.45, z1 - 0.01]} rotation={[0, Math.PI, 0]} material={{color: '#4a5a7a', emissive: 0.55}} />
      {/* shelving along the back wall: the boxes, one per year */}
      {[-4.2, -2.4, -0.6].map((sx, u) => (
        <group key={u}>
          {shelfYs.map((y) => (
            <Block key={y} size={[1.7, 0.035, 0.5]} position={[sx + 0.85, y, z0 + 0.3]} material={{map: ST.wood('#6a5236')}} />
          ))}
          {[sx + 0.02, sx + 1.68].map((x) => (
            <Block key={x} size={[0.05, 2.4, 0.05]} position={[x, y0 + 1.2, z0 + 0.52]} material={{color: '#3a3632'}} />
          ))}
        </group>
      ))}
      {Array.from({length: 12}, (_, i) => {
        // 2002..2013, three shelves of four, left to right, bottom to top (the two on the table are 2002 and 2003: here from 2004).
        const yr = 2004 + i;
        if (yr > 2013) return null;
        const u = i % 3, row = Math.floor(i / 3);
        const x = [-4.2, -2.4, -0.6][u] + 0.45 + (row % 2) * 0.72;
        const y = shelfYs[1 + (row % 3)] + 0.018;
        return <Box key={yr} label={`${yr}`} pos={[x, y, z0 + 0.3]} size={[0.5, 0.34, 0.4]} seed={i} />;
      })}
      {/* older decorations boxes, plain */}
      {[[-3.8, 0], [-1.9, 1], [0.3, 2]].map(([x, s]) => (
        <Box key={x} label="XMAS" pos={[x, shelfYs[0] + 0.018, z0 + 0.3]} size={[0.6, 0.4, 0.42]} seed={s + 5} />
      ))}
      {/* the work table and the two boxes he opens */}
      <Block size={[1.8, 0.06, 0.85]} position={[BTABLE.x, BTABLE.top - 0.03, BTABLE.z]} material={{map: ST.wood('#5a4228')}} />
      {[[-0.85, -0.38], [0.85, -0.38], [-0.85, 0.38], [0.85, 0.38]].map(([dx, dz]) => (
        <Block key={`${dx}${dz}`} size={[0.06, 0.8, 0.06]} position={[BTABLE.x + dx, y0 + 0.4, BTABLE.z + dz]} material={{map: ST.wood('#4a3420')}} />
      ))}
      {BBOX.map((b, i) => (
        <Box key={b.label} label={b.label} pos={[b.x, BTABLE.top, b.z]} size={[b.w, b.h, b.d]} seed={i + 2} open={open[i] ?? 0} rotY={i ? 0.12 : -0.08} />
      ))}
      {/* coats along the left wall, growing year by year, hoods up */}
      <Block size={[0.04, 0.04, 6.2]} position={[x0 + 0.42, y1 - 0.3, -14.85]} material={{color: '#3a3632'}} />
      {BCOATS.map((c, i) => (
        <CoatMesh key={c.year} k={c.k} pos={[x0 + 0.42, y1 - 0.3, c.z]} rot={[0, -Math.PI / 2 - 0.32 - i * 0.012, 0]} seed={i} />
      ))}
      {/* the years he was gone: wrapped, never opened */}
      {UNOPENED_LAYOUT.map((u) => (
        <Wrapped key={u.yr} pos={u.pos} size={u.size} seed={u.yr} tag={`${u.yr}`} rotY={u.rot} />
      ))}
      {/* clutter */}
      <Block size={[0.9, 0.5, 0.5]} position={[x1 - 0.5, y0 + 0.25, -12.0]} material={{map: ST.wood('#4a3a2a')}} />
      <Box label="" pos={[x1 - 0.45, y0 + 0.5, -12.0]} size={[0.5, 0.3, 0.4]} seed={9} />
      <Box label="" pos={[-3.6, y0, -11.4]} size={[0.6, 0.45, 0.5]} seed={10} rotY={0.3} />
      {held?.map((c, i) => <CoatMesh key={`held${i}`} k={BOX_COAT_K[i]} pos={c.pos} rot={c.rot} hood={false} seed={i + 4} />)}
    </group>
  );
};

// ---------------------------------------------------------------- the last present, soot, the hands in the fireplace

export const HEARTH = {x: -4.12, y: 0.06, z: -12.0};
export const OWEN = 'Owen';

const FinalPresent: React.FC<{pos: Vec3; rot: Vec3; soot: number}> = ({pos, rot, soot}) => (
  <group position={pos} rotation={rot}>
    <Block size={[0.36, 0.26, 0.32]} position={[0, 0.13, 0]} material={{map: WT.wrap(1)}} />
    <Block size={[0.37, 0.27, 0.05]} position={[0, 0.13, 0]} material={{color: '#141010'}} />
    <Block size={[0.05, 0.272, 0.33]} position={[0, 0.13, 0]} material={{color: '#141010'}} />
    <Block size={[0.12, 0.05, 0.12]} position={[0, 0.28, 0]} rotation={[0, 0.6, 0]} material={{color: '#141010'}} />
    {/* tag on the face toward the room (+X) */}
    <Panel size={[0.2, 0.1]} tile={[0.2, 0.1]} position={[0.19, 0.12, 0.06]} rotation={[0, Math.PI / 2, -0.06]} material={{map: WT.tag(OWEN), layer: -2}} />
    {soot > 0 && <Panel size={[0.5, 0.5]} position={[0, 0.272, 0]} rotation={[-Math.PI / 2, 0, 0]} material={{map: WT.soot(), transparent: true, opacity: soot * 0.7, depthWrite: false, layer: -3}} />}
  </group>
);

const SootFall: React.FC<{k: number}> = ({k}) => {
  const m = usePS1Material({map: WT.soot(), transparent: true, depthWrite: false, flat: true, side: THREE.DoubleSide});
  const n = 26;
  return (
    <group>
      {Array.from({length: n}, (_, i) => {
        const a = (i * 2.399) % (Math.PI * 2);
        const sp = 0.1 + ((i * 37) % 11) / 11 * 0.35;
        const t = Math.min(1, k * (1.2 + (i % 5) * 0.15));
        const y = 0.85 - t * 0.8 + Math.max(0, t - 0.9) * 2.2 * sp;
        const r = sp * Math.min(1, k * 2);
        const sz = 0.08 + (i % 4) * 0.05 + k * 0.25;
        return (
          <mesh key={i} material={m} position={[HEARTH.x - 0.15 + Math.cos(a) * r * 0.6, Math.max(0.08, y), HEARTH.z + Math.sin(a) * r]} rotation={[0, Math.PI / 2, a]} renderOrder={8}>
            <planeGeometry args={[sz, sz]} />
          </mesh>
        );
      })}
    </group>
  );
};

/** Fingers out of the black firebox, wrapping both jambs of the opening (palms hidden inside it). */
const FlueHands: React.FC<{k: number; t: number; variant?: CreatureVariant}> = ({k, t, variant}) => {
  const s = 1.05;
  const reach = gripReach(s);
  const front = -4.35; // face of the firebox opening
  const slide = 1 - k; // the hands slide out of the dark
  const tw = (o: number): [number, number, number, number] => [0, 1, 2, 3].map((i) => Math.max(0, Math.sin(t * 1.1 + i * 1.7 + o) - 0.6) * 0.5) as [number, number, number, number];
  const hand = (z: number, side: -1 | 1, y: number): CHand => ({
    p: [front - reach - slide * 0.5, y, z],
    dir: [1, 0, 0],
    n: [0, 0, -side],
    joints: [0.05, 0.1 + 1.45 * Math.min(1, k * 1.3), 0.2 + 0.4 * k],
    spread: 0.3,
    twitch: tw(side),
  });
  if (k <= 0) return null;
  return (
    <group>
      <LooseHand h={hand(-11.5 + 0.004, 1, 0.56)} side={1} scale={s} variant={variant} />
      <LooseHand h={hand(-12.5 - 0.004, -1, 0.62)} side={-1} scale={s} variant={variant} />
    </group>
  );
};

// ---------------------------------------------------------------- the dark town beyond

const SUBURB = (() => {
  const out: {x: number; z: number; w: number; d: number; h: number; facing: 1 | -1; c: string; awake?: number}[] = [];
  const rows: [number, number][] = [[24, 42], [33, 36], [42, 26], [-24, 42], [-33, 36], [-42, 26]];
  let i = 0;
  for (const [z, half] of rows) {
    for (let x = -half; x <= half; x += 8.5) {
      i++;
      if (z < 0 && Math.abs(x - 44) < 9) continue;
      const h = 3 + ((i * 7) % 3) * 1.3;
      out.push({x: x + ((i * 13) % 5) - 2, z: z + ((i * 3) % 3) - 1, w: 6.5 + (i % 3), d: 6 + (i % 2), h, facing: z > 0 ? -1 : 1, c: ['#5a6070', '#6a6258', '#585e54', '#70665a', '#4e5662'][i % 5]});
    }
  }
  // Far ring, between the trees.
  for (let k = 0; k < 44; k++) {
    const a = (k / 44) * Math.PI * 2 + 0.05;
    const r = 67 + (k % 3) * 2.4;
    out.push({x: Math.cos(a) * r, z: Math.sin(a) * r, w: 5, d: 5, h: 3, facing: 1, c: '#4a5060'});
  }
  // The children still awake: a few faint windows.
  [3, 11, 19, 27, 36, 44].forEach((j, n) => out[j] && (out[j].awake = n));
  return out;
})();

const Suburbs: React.FC<{awake: number; t: number}> = ({awake, t}) => (
  <group>
    {SUBURB.map((h, i) => (
      <group key={i} position={[h.x, 0, h.z]} rotation={[0, h.facing > 0 ? 0 : Math.PI, 0]}>
        <Block size={[h.w, h.h, h.d]} position={[0, h.h / 2, 0]} material={{map: ST.siding(h.c)}} />
        <mesh position={[0, h.h + 1.1, 0]} rotation={[0, 0, 0]} scale={[h.w / 2 + 0.3, 1.1, h.d / 2 + 0.3]}>
          <cylinderGeometry args={[0, 1.414, 2, 4, 1]} />
          <Mat o={{map: ST.roofSnow()}} />
        </mesh>
        <Panel size={[1.1, 1.1]} tile={[1.1, 1.1]} position={[-h.w / 4, h.h * 0.62, h.d / 2 + 0.01]} material={{map: ST.windowDark(), emissive: 0.12}} />
        <Panel size={[1.1, 1.1]} position={[h.w / 4, h.h * 0.62, h.d / 2 + 0.01]} material={h.awake !== undefined && awake > 0 ? {color: '#ffc47a', emissive: Math.min(1, awake * 1.4 - h.awake * 0.12) * (0.55 + 0.1 * Math.sin(t * 3 + i))} : {map: ST.windowDark(), emissive: 0.12}} />
      </group>
    ))}
  </group>
);

const DoorstepGift: React.FC<{pos: Vec3}> = ({pos}) => <Wrapped pos={pos} size={[0.3, 0.24, 0.28]} seed={0} />;

// ---------------------------------------------------------------- world

export const makeWorld = (w: World): React.FC => {
  const Extra: React.FC = () => {
    const {frame, t} = useScene();
    const f = frame + w.o;
    const cr = w.creature?.(f) ?? null;
    const car = w.car?.(f) ?? null;
    const arms = w.fpArms?.(f) ?? null;
    return (
      <group>
        <NeighborChimney />
        <HeroFlue />
        {w.prints && <Dents list={w.prints(f)} />}
        {w.basement && <Basement {...(w.boxes?.(f) ?? {open: []})} />}
        {(() => {
          const pr = w.present?.(f);
          return pr ? <FinalPresent pos={pr.pos} rot={pr.rot} soot={pr.soot} /> : null;
        })()}
        {(() => {
          const k = w.sootFall?.(f);
          return k !== undefined && k !== null && k > 0 && k < 1 ? <SootFall k={k} /> : null;
        })()}
        {w.flueHand && <FlueHands k={w.flueHand(f)} t={t} variant={w.ancient ? 'ancient' : undefined} />}
        {w.suburbs && <Suburbs awake={w.awake?.(f) ?? 0} t={t} />}
        {(() => {
          const g = w.doorstepGift?.(f);
          return g ? <DoorstepGift pos={g.pos} /> : null;
        })()}
        {cr && <Creature pose={cr.pose} variant={cr.variant} scale={cr.scale} t={t} noHead={cr.noHead} />}
        {car && (car.y ? <group position={[0, car.y, 0]}><Car x={car.x} z={car.z} rot={car.rot} kind="sedan" color="#4a525a" lights={car.lights} /></group> : <Car x={car.x} z={car.z} rot={car.rot} kind="sedan" color="#4a525a" lights={car.lights} />)}
        {arms && (
          <>
            <CreatureArm elbow={arms.elbowL} hand={arms.handL} side={-1} />
            <CreatureArm elbow={arms.elbowR} hand={arms.handR} side={1} />
          </>
        )}
      </group>
    );
  };
  return Extra;
};

