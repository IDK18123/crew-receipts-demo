import {useThree} from '@react-three/fiber';
import type * as THREE from 'three';
import type {CameraState} from './evaluate';

/** Applies an evaluated CameraState to the R3F default camera (synchronously, per frame). */
export const CameraRig: React.FC<{state: CameraState; far: number}> = ({state, far}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  camera.position.set(...state.position);
  camera.lookAt(...state.lookAt);
  // Opt-in roll around the view axis (macro / tilting-world shots).
  if (state.roll) camera.rotateZ((-state.roll * Math.PI) / 180);
  const near = state.near ?? 0.05;
  if (camera.fov !== state.fov || camera.far !== far || camera.near !== near) {
    camera.fov = state.fov;
    camera.near = near;
    camera.far = far;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
  return null;
};
