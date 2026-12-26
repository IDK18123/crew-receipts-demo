import React, {useMemo} from 'react';
import * as THREE from 'three';
import {useScene} from '../../engine/context';
import {createPS1Material} from '../../engine/ps1/material';

/**
 * 009: the entity beyond the wall. Original design: a colossal, hunched, many-jointed figure with
 * stilt legs, a long spine bowed forward, arms that reach the ground, and a head that is only a
 * narrow vertical crest. It is never lit: a near-black silhouette against the horizon haze, with a
 * faint cold rim. Proportions are deliberately wrong (arms longer than legs, no face, extra joints).
 */
export interface CreatureState {
  x: number;
  z: number;
  /** How far above its standing height (negative = hidden below the ridge line). Metres. */
  rise: number;
  /** Heading (radians, 0 faces +Z, toward the city). */
  rot: number;
  /** Walk cycle phase (radians), advancing slowly. */
  phase: number;
  /** Torso bow 0..1: 1 = bent down toward the field. */
  bow: number;
  /** Overall height multiplier (1 = ~140 m). */
  scale?: number;
  /** Silhouette darkness 0..1 (fades in from the haze). */
  presence?: number;
}

type Seg = {from: THREE.Vector3; to: THREE.Vector3; r0: number; r1: number};

export const Creature009: React.FC<{s: CreatureState}> = ({s}) => {
  const {shared} = useScene();
  const mat = useMemo(() => createPS1Material(shared, {color: '#07080a', flat: true, fog: 0.35}), [shared]);
  const k = s.scale ?? 1;
  const pres = s.presence ?? 1;
  mat.uniforms.uColor.value.setRGB(0.028, 0.03, 0.036).lerp(new THREE.Color('#2a3038'), 1 - pres);
  const segs = useMemo(() => {
    const out: Seg[] = [];
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const ph = s.phase;
    // Hips at 70 m; stilt legs with a backward middle joint.
    const hip = v(0, 70, 0);
    const legs: [number, number][] = [[-1, 0], [1, Math.PI]];
    for (const [side, off] of legs) {
      const sw = Math.sin(ph + off);
      const lift = Math.max(0, Math.cos(ph + off)) * 6;
      const h = v(side * 9, 70, 0);
      const knee = v(side * 14, 42 + lift * 0.5, 10 + sw * 8);
      const hock = v(side * 13, 18 + lift, -12 + sw * 14);
      const foot = v(side * 12, lift * 0.6, 2 + sw * 20);
      out.push({from: h, to: knee, r0: 3.2, r1: 2.0}, {from: knee, to: hock, r0: 2.0, r1: 1.4}, {from: hock, to: foot, r0: 1.4, r1: 0.7});
    }
    // Spine: bowed forward, several vertebra segments.
    const bow = 0.35 + s.bow * 0.55;
    let p = hip.clone();
    const spine: THREE.Vector3[] = [p.clone()];
    for (let i = 0; i < 6; i++) {
      const a = (i / 5) * bow * 1.4;
      const q = p.clone().add(v(0, Math.cos(a) * 13, Math.sin(a) * 13));
      out.push({from: p, to: q, r0: 7 - i * 0.7, r1: 6.3 - i * 0.7});
      p = q;
      spine.push(q.clone());
    }
    // Head: a narrow vertical crest on a thin neck, tilted toward the ground.
    const neck = p.clone().add(v(0, 4, 8 + s.bow * 6));
    out.push({from: p, to: neck, r0: 2.4, r1: 1.6});
    out.push({from: neck, to: neck.clone().add(v(0, 9, 3)), r0: 0.8, r1: 2.6});
    out.push({from: neck, to: neck.clone().add(v(0, -6, 5)), r0: 2.2, r1: 0.5});
    // Arms: from the upper back, three joints each, reaching the ground ahead.
    const sh = spine[4];
    for (const side of [-1, 1]) {
      const sw = Math.sin(ph + (side > 0 ? 0 : Math.PI)) * 0.6;
      const a0 = sh.clone().add(v(side * 10, 0, 0));
      const a1 = a0.clone().add(v(side * 14, -18, 14 + sw * 8));
      const a2 = a1.clone().add(v(side * 2, -28, 18 + sw * 10));
      const a3 = v(a2.x + side * 3, Math.max(0.5, a2.y - 34), a2.z + 10 + sw * 6);
      out.push({from: a0, to: a1, r0: 2.6, r1: 1.8}, {from: a1, to: a2, r0: 1.8, r1: 1.2}, {from: a2, to: a3, r0: 1.2, r1: 0.5});
      // Fingers: long thin splints
      for (let f = -1; f <= 1; f++) out.push({from: a3, to: a3.clone().add(v(side * 2 + f * 3, -0.4, 9)), r0: 0.4, r1: 0.1});
    }
    // Spurs along the back.
    for (let i = 1; i < 5; i++) {
      const b = spine[i];
      out.push({from: b, to: b.clone().add(v(0, 7, -6 - i)), r0: 1.2, r1: 0.1});
    }
    return out;
  }, [s.phase, s.bow]);
  const geo = useMemo(() => new THREE.CylinderGeometry(1, 1, 1, 6, 1), []);
  const up = new THREE.Vector3(0, 1, 0);
  return (
    <group position={[s.x, s.rise, s.z]} rotation={[0, s.rot, 0]} scale={k}>
      {segs.map((g, i) => {
        const d = g.to.clone().sub(g.from);
        const len = d.length();
        const mid = g.from.clone().add(g.to).multiplyScalar(0.5);
        const q = new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize());
        const r = (g.r0 + g.r1) / 2;
        return <mesh key={i} geometry={geo} material={mat} position={mid} quaternion={q} scale={[r, len, r]} />;
      })}
    </group>
  );
};
