import {useThree} from '@react-three/fiber';
import type * as THREE from 'three';
import type {CameraState} from './evaluate';

/** Applies an evaluated CameraState to the R3F default camera (synchronously, per frame). */
export const CameraRig: React.FC<{state: CameraState; far: number}> = ({state, far}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  camera.position.set(...state.position);
  camera.lookAt(...state.lookAt);
  if (camera.fov !== state.fov || camera.far !== far) {
    camera.fov = state.fov;
    camera.near = 0.05;
    camera.far = far;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
  return null;
};
