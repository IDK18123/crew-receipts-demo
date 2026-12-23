import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';

/**
 * Development viewport modes (opt-in via `look.debug`). They show the real
 * production geometry of a shot: every mesh's material is swapped after the
 * scene is built, and the character rigs' joint hierarchy is drawn from the
 * actual posed transforms.
 *
 *   wire  — wireframe of every mesh (characters amber, set blue)
 *   clay  — untextured grey, no lights or fog
 *   xray  — ghosted grey characters with their skeleton on top, clay set
 *   rig   — the final textured shot with the skeleton drawn on top
 */
export type DebugMode = 'wire' | 'clay' | 'xray' | 'rig';

const charRoot = (o: THREE.Object3D): THREE.Object3D | null => {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p.userData?.character) return p;
  return null;
};

export const DebugView: React.FC<{mode: DebugMode; frame: number}> = ({mode, frame}) => {
  const scene = useThree((s) => s.scene);
  const m = useMemo(
    () => ({
      clay: new THREE.MeshMatcapMaterial({color: '#b8b8b2'}),
      clayChar: new THREE.MeshMatcapMaterial({color: '#d8d2c8'}),
      wire: new THREE.MeshBasicMaterial({color: '#5aa8d8', wireframe: true}),
      wireChar: new THREE.MeshBasicMaterial({color: '#ffcc66', wireframe: true}),
      ghost: new THREE.MeshMatcapMaterial({color: '#a8b0b8', transparent: true, opacity: 0.28, depthWrite: false}),
      bone: new THREE.LineBasicMaterial({color: '#ff5a3a', depthTest: false, transparent: true}),
      joint: new THREE.MeshBasicMaterial({color: '#ffe84a', depthTest: false, transparent: true}),
      jointGeo: new THREE.OctahedronGeometry(0.022, 0),
    }),
    [],
  );
  useLayoutEffect(() => {
    const helpers = new THREE.Group();
    helpers.name = '__debug';
    scene.updateMatrixWorld(true);
    const roots: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o.userData?.character) roots.push(o);
      if (!(o instanceof THREE.Mesh)) return;
      const mat = o.material as THREE.Material;
      const fx = mat.transparent || mat.blending === THREE.AdditiveBlending;
      if (mode === 'rig') return;
      if (fx) {
        o.visible = false;
        return;
      }
      const inChar = !!charRoot(o);
      o.material = mode === 'wire' ? (inChar ? m.wireChar : m.wire) : mode === 'xray' && inChar ? m.ghost : inChar ? m.clayChar : m.clay;
    });
    if (mode === 'rig' || mode === 'xray') {
      const pts: number[] = [];
      const a = new THREE.Vector3();
      const b = new THREE.Vector3();
      for (const root of roots) {
        root.traverse((g) => {
          if (g === root || !(g instanceof THREE.Group)) return;
          g.getWorldPosition(a);
          const j = new THREE.Mesh(m.jointGeo, m.joint);
          j.position.copy(a);
          j.renderOrder = 1001;
          helpers.add(j);
          // Bone to the nearest ancestor joint inside the same character.
          let p = g.parent;
          while (p && p !== root && !(p instanceof THREE.Group)) p = p.parent;
          if (!p) return;
          p.getWorldPosition(b);
          if (a.distanceTo(b) > 0.005) pts.push(b.x, b.y, b.z, a.x, a.y, a.z);
        });
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      const lines = new THREE.LineSegments(geo, m.bone);
      lines.renderOrder = 1000;
      helpers.add(lines);
    }
    scene.add(helpers);
    return () => {
      scene.remove(helpers);
    };
  });
  void frame;
  return null;
};
