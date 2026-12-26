import {ThreeCanvas} from '@remotion/three';
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {SceneAudio} from './audio/SceneAudio';
import {evaluateCamera} from './camera/evaluate';
import {CameraRig} from './camera/CameraRig';
import {Subtitles} from './captions/Subtitles';
import {CinematicCaptions} from './captions/CinematicCaptions';
import {PixelCaptions} from './captions/PixelCaptions';
import {Character} from './characters/Character';
import {DebugView} from './DebugView';
import {distortPose, evaluatePose, headPosition} from './characters/pose';
import {characters} from './characters/registry';
import {SceneContext, type SceneRuntime} from './context';
import {environments} from './environments/registry';
import {FogSheets} from './environments/FogSheets';
import {Overlay} from './overlay/Overlay';
import {MAX_LIGHTS, createShared} from './ps1/material';
import {flicker, keyed, switchLevel} from './timeline';
import type {SceneSpec, Vec3} from './types';

const tmp = new THREE.Color();

/** Current value of an environment colour, following `env.keys` when present. */
function envColor(env: SceneSpec['environment'], prop: 'ambient' | 'fog' | 'background', base: string, frame: number): string {
  const ks = env.keys?.filter((k) => k[prop] !== undefined);
  if (!ks?.length) return base;
  if (frame <= ks[0].at) return ks[0][prop]!;
  for (let i = 1; i < ks.length; i++) {
    if (frame <= ks[i].at) {
      const p = (frame - ks[i - 1].at) / Math.max(1, ks[i].at - ks[i - 1].at);
      return '#' + new THREE.Color(ks[i - 1][prop]!).lerp(new THREE.Color(ks[i][prop]!), p).getHexString();
    }
  }
  return ks[ks.length - 1][prop]!;
}

export const DEFAULT_LOOK = {
  pixelation: 4,
  vertexSnap: 0.5,
  affine: 0.65,
  colorDepth: 31,
  exposure: 1.3,
  gamma: 0.85,
  vignette: 0.75,
  grain: 0.06,
  fadeIn: 12,
  fadeOut: 12,
};

/**
 * Renders any SceneSpec. The 3D layer is drawn at 1/`pixelation` of the output
 * resolution (270x480 for 1080x1920) and upscaled with nearest-neighbour CSS,
 * which is both the PS1 look and the main reason renders are fast.
 */
export const SceneRenderer: React.FC<{spec: SceneSpec}> = ({spec}) => {
  const rawFrame = useCurrentFrame();
  const frame = spec.timeMap ? spec.timeMap(rawFrame) : rawFrame;
  const {width, height} = useVideoConfig();
  const look = {...DEFAULT_LOOK, ...spec.look};
  const fps = spec.fps;
  const t = frame / fps;
  const env = spec.environment;

  const shared = useMemo(() => createShared(), []);

  // ---- characters (pure per-frame evaluation)
  const posed = spec.characters
    .filter((inst) => !inst.visible || inst.visible.some(([a, b]) => frame >= a && frame < b))
    .map((inst) => {
      const def = characters[inst.character];
      if (!def) throw new Error(`Unknown character "${inst.character}"`);
      // Elevated characters are posed in their own (un-elevated) space: world targets come down by the elevation.
      const el = inst.elevation;
      const posedInst = el
        ? {...inst, actions: inst.actions.map((x) => ((x.type === 'lookAt' || (x.type === 'reach' && !x.local)) ? {...x, target: [x.target[0], x.target[1] - el, x.target[2]] as Vec3} : x))}
        : inst;
      const pose = evaluatePose(posedInst, def, frame, fps, spec.dialogue);
      if (inst.distort) distortPose(pose, inst.distort, frame);
      return {inst, def, pose};
    });
  const heads: Record<string, Vec3> = Object.fromEntries(
    posed.map((p) => {
      const h = headPosition(p.pose, p.def);
      return [p.inst.id, p.inst.elevation ? ([h[0], h[1] + p.inst.elevation, h[2]] as Vec3) : h];
    }),
  );
  const camera = evaluateCamera(spec.camera, spec.cameraAtOutput ? rawFrame : frame, fps, heads);

  // ---- lights → shared uniforms (fake per-vertex lighting)
  const levels = new Map(
    env.lights.map((l) => [
      l.id,
      flicker(l.flicker, t, l.seed ?? 0) * (l.offAt === undefined ? 1 : switchLevel(frame, l.offAt, l.onAt)) * (l.keys ? keyed(l.keys, frame) : 1),
    ]),
  );
  const ambient = envColor(env, 'ambient', env.ambient, frame);
  const fogColor = envColor(env, 'fog', env.fog.color, frame);
  const background = envColor(env, 'background', env.background ?? fogColor, frame);
  shared.uAmbient.value.set(ambient).multiplyScalar(env.ambientIntensity ?? 1);
  for (let i = 0; i < MAX_LIGHTS; i++) {
    const l = env.lights[i];
    if (!l) {
      shared.uLightColor.value[i].set(0, 0, 0);
      continue;
    }
    const k = l.intensity * (levels.get(l.id) ?? 1);
    if (l.path) {
      const P = l.path;
      const k3 = (j: number) => keyed(P.map((p) => [p[0], p[j]] as [number, number]), frame);
      shared.uLightPos.value[i].set(k3(1), k3(2), k3(3));
    } else shared.uLightPos.value[i].set(...l.position);
    const c = tmp.set(l.color);
    shared.uLightColor.value[i].set(c.r * k, c.g * k, c.b * k);
    shared.uLightRange.value[i] = l.range;
  }
  shared.uFogColor.value.set(fogColor);
  shared.uFogNear.value = env.fog.near;
  shared.uFogFar.value = env.fog.far;
  const rw = Math.round(width / look.pixelation);
  const rh = Math.round(height / look.pixelation);
  shared.uSnap.value.set(rw * look.vertexSnap * 0.5, rh * look.vertexSnap * 0.5);
  shared.uAffine.value = look.affine;
  shared.uDepth.value = look.colorDepth;
  shared.uExposure.value = look.exposure;
  shared.uGamma.value = look.gamma;
  shared.uSat.value = spec.look?.saturation ?? 1;
  shared.uTint.value.set(spec.look?.tint ?? '#ffffff');
  shared.uTime.value = frame % 97;

  const runtime: SceneRuntime = {
    spec,
    frame,
    fps,
    t,
    shared,
    lightLevel: (id) => levels.get(id) ?? 1,
    camera,
  };

  const Env = environments[env.type];
  if (!Env) throw new Error(`Unknown environment "${env.type}"`);

  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      <div
        style={{
          width: rw,
          height: rh,
          transform: `scale(${width / rw}, ${height / rh})`,
          transformOrigin: '0 0',
          imageRendering: 'pixelated',
        }}
      >
        <ThreeCanvas
          width={rw}
          height={rh}
          dpr={1}
          flat
          linear
          gl={{antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true}}
          style={{imageRendering: 'pixelated'}}
        >
          <SceneContext.Provider value={runtime}>
            <color attach="background" args={[background]} />
            <CameraRig state={camera} far={spec.camera.far ?? env.fog.far + 2} />
            <Env params={env.params} />
            {env.extras?.map((x, i) => {
              const X = environments[x.type];
              if (!X) throw new Error(`Unknown environment "${x.type}"`);
              return (
                <group key={`extra${i}`} position={x.offset}>
                  <X params={x.params} />
                </group>
              );
            })}
            {posed.map(({inst, def, pose}) => {
              if (inst.space) {
                const sp = inst.space(frame);
                return (
                  <group key={inst.id} position={sp.position} rotation={sp.rotation} scale={sp.scale}>
                    <group position={[0, inst.elevation ?? 0, 0]}>
                      <Character def={def} pose={pose} props={inst.props} stretch={inst.distort?.stretch} eyeGlow={inst.eyeGlow} />
                    </group>
                  </group>
                );
              }
              return inst.elevation ? (
                <group key={inst.id} position={[0, inst.elevation, 0]}>
                  <Character def={def} pose={pose} props={inst.props} stretch={inst.distort?.stretch} eyeGlow={inst.eyeGlow} />
                </group>
              ) : (
                <Character key={inst.id} def={def} pose={pose} props={inst.props} stretch={inst.distort?.stretch} eyeGlow={inst.eyeGlow} />
              );
            })}
            {!spec.look?.debug && <FogSheets fog={env.fog} />}
            {spec.look?.debug && <DebugView mode={spec.look.debug} frame={frame} />}
          </SceneContext.Provider>
        </ThreeCanvas>
      </div>
      <Overlay look={look} cutToBlack={spec.look?.cutToBlack} staticBurst={spec.look?.staticBurst} titleCard={spec.look?.titleCard} frame={frame} durationInFrames={spec.durationInFrames} />
      {spec.look?.captions === 'pixel' ? <PixelCaptions lines={spec.dialogue ?? []} frame={frame} /> : spec.look?.captions === 'cinematic' ? <CinematicCaptions lines={spec.dialogue ?? []} frame={frame} fps={fps} /> : <Subtitles lines={spec.dialogue ?? []} frame={frame} />}
      <SceneAudio audio={spec.audio} dialogue={spec.dialogue ?? []} durationInFrames={spec.durationInFrames} />
    </AbsoluteFill>
  );
};
