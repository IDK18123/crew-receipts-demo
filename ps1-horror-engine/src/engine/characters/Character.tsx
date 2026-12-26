import {useFrame} from '@react-three/fiber';
import {HandCityProp, isCityProp} from './propsCity';
import {phoneNotifyTexture} from '../ps1/phoneTextures';
import React, {useMemo, useRef} from 'react';
import * as THREE from 'three';
import {useScene} from '../context';
import {createPS1Material} from '../ps1/material';
import {textures} from '../ps1/textures';
import {PRINTS} from './prints';
import {ST} from '../ps1/snowTextures';
import type {CharacterProp, Vec3} from '../types';
import type {Pose} from './pose';
import {proportions} from './pose';
import {Collar, headHiTexture, HiFace, HiHand} from './hiParts';
import type {CharacterDef} from './registry';

/**
 * Chest print (opt-in): the shirt's own cloth texture, wrapped once around the chest prism, with the
 * baked front-face artwork painted into U 0.25..0.5 (the -Z face). Built synchronously, mipmapped so
 * the artwork stays steady as it moves. One canvas texture, no extra mesh.
 */
const printCache = new Map<string, THREE.Texture>();
const chestPrint = (name: string, shirt: string): THREE.Texture => {
  const key = `${name}|${shirt}`;
  const hit = printCache.get(key);
  if (hit) return hit;
  const art = PRINTS[name];
  const c = document.createElement('canvas');
  c.width = art.w * 4;
  c.height = art.h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  g.drawImage(textures.cloth(shirt).image as CanvasImageSource, 0, 0, c.width, c.height);
  const bytes = atob(art.rgb);
  const img = g.createImageData(art.w, art.h);
  for (let i = 0, j = 0; i < art.w * art.h; i++, j += 3) {
    img.data[i * 4] = bytes.charCodeAt(j);
    img.data[i * 4 + 1] = bytes.charCodeAt(j + 1);
    img.data[i * 4 + 2] = bytes.charCodeAt(j + 2);
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, art.w, 0);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.needsUpdate = true;
  printCache.set(key, t);
  return t;
};

/**
 * Low-poly segmented humanoid (~250 triangles). Each body part is a rigid
 * box/prism parented to a joint group, exactly like PS1-era characters.
 */

/** Box whose pivot sits at its top centre (for hanging limbs). */
const hanging = (w: number, h: number, d: number, zOff = 0) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, -h / 2, zOff);
  return g;
};

/** 4-sided tapered prism (torso), pivot at the bottom. */
const prism = (wTop: number, wBottom: number, h: number, depth: number) => {
  const g = new THREE.CylinderGeometry(wTop / Math.SQRT2, wBottom / Math.SQRT2, h, 4, 1);
  g.rotateY(Math.PI / 4);
  g.scale(1, 1, depth / wTop);
  g.translate(0, h / 2, 0);
  g.computeVertexNormals();
  return g;
};

const rot = (r: Vec3): [number, number, number, THREE.EulerOrder] => [r[0], r[1], r[2], 'YXZ'];

/** Hand-held walkie-talkie. Pivot = palm. */
/** A folded uniform held flat, palm up (the hand's -y points along the fingers). */
const HandBundle: React.FC<{prop: CharacterProp}> = ({prop}) => {
  const {shared, frame} = useScene();
  const m = useMemo(() => ({cloth: createPS1Material(shared, {map: textures.cloth(prop.color ?? '#4e5a50')}), hat: createPS1Material(shared, {map: textures.plastic('#b89a3a')})}), [shared, prop.color]);
  if (prop.active && !prop.active.some(([a, b]) => frame >= a && frame <= b)) return null;
  return (
    <group position={[0, -0.06, -0.08]}>
      <mesh material={m.cloth}>
        <boxGeometry args={[0.3, 0.07, 0.24]} />
      </mesh>
      <mesh material={m.cloth} position={[0, 0.06, 0]}>
        <boxGeometry args={[0.28, 0.05, 0.22]} />
      </mesh>
    </group>
  );
};

/** Small hand-held objects: a brass key, a watering can, a wrench (shown only while `active`, if given). */
const HandTool: React.FC<{prop: CharacterProp}> = ({prop}) => {
  const {shared, frame} = useScene();
  const m = useMemo(
    () => ({
      brass: createPS1Material(shared, {map: textures.metal('#b89a4a')}),
      steel: createPS1Material(shared, {map: textures.metal('#8a8e8a')}),
      can: createPS1Material(shared, {map: textures.plastic(prop.color ?? '#3a6a4a')}),
      water: createPS1Material(shared, {color: '#a8c8d8', transparent: true, opacity: 0.45}),
      bakelite: createPS1Material(shared, {map: textures.plastic('#141210')}),
      rag: createPS1Material(shared, {map: textures.cloth(prop.color ?? '#b8b0a0')}),
    }),
    [shared, prop.color],
  );
  if (prop.active && !prop.active.some(([a, b]) => frame >= a && frame <= b)) return null;
  if (prop.item === 'key')
    return (
      <group position={[0, -0.035, -0.02]} rotation={[0.3, 0, 0]}>
        <mesh material={m.brass}>
          <boxGeometry args={[0.035, 0.035, 0.008]} />
        </mesh>
        <mesh material={m.brass} position={[0, -0.045, 0]}>
          <boxGeometry args={[0.009, 0.06, 0.006]} />
        </mesh>
        <mesh material={m.brass} position={[0.008, -0.065, 0]}>
          <boxGeometry args={[0.012, 0.008, 0.006]} />
        </mesh>
      </group>
    );
  if (prop.item === 'handset')
    // Old bakelite telephone handset gripped at the handle: earpiece toward the fingers (-y), mouthpiece toward the wrist.
    return (
      <group position={prop.offset ?? [0, -0.03, -0.035]} rotation={prop.tilt ?? [0, 0, 0]}>
        <mesh material={m.bakelite}>
          <boxGeometry args={[0.032, 0.17, 0.03]} />
        </mesh>
        <mesh material={m.bakelite} position={[0, -0.095, -0.022]}>
          <boxGeometry args={[0.055, 0.045, 0.045]} />
        </mesh>
        <mesh material={m.bakelite} position={[0, 0.095, -0.022]}>
          <boxGeometry args={[0.05, 0.045, 0.045]} />
        </mesh>
      </group>
    );
  if (prop.item === 'rag')
    return (
      <group position={[0, -0.05, -0.03]}>
        <mesh material={m.rag} rotation={[0.2, 0.3, 0]}>
          <boxGeometry args={[0.1, 0.09, 0.04]} />
        </mesh>
        <mesh material={m.rag} position={[0.01, -0.06, 0.01]} rotation={[0.5, 0, 0.2]}>
          <boxGeometry args={[0.07, 0.06, 0.02]} />
        </mesh>
      </group>
    );
  if (prop.item === 'wrench')
    return (
      <group position={[0, -0.04, -0.02]}>
        <mesh material={m.steel} position={[0, -0.08, 0]}>
          <boxGeometry args={[0.025, 0.22, 0.012]} />
        </mesh>
        <mesh material={m.steel} position={[0, -0.2, 0]}>
          <boxGeometry args={[0.06, 0.04, 0.014]} />
        </mesh>
      </group>
    );
  // Watering can, held by the handle; water pours from the spout while active.
  const pour = Math.sin(frame * 0.9) * 0.01;
  return (
    <group position={[0, -0.12, 0]}>
      <mesh material={m.can}>
        <boxGeometry args={[0.16, 0.18, 0.24]} />
      </mesh>
      <mesh material={m.can} position={[0, 0.06, -0.2]} rotation={[-0.9, 0, 0]}>
        <boxGeometry args={[0.03, 0.03, 0.22]} />
      </mesh>
      <mesh material={m.water} position={[0, -0.2 + pour, -0.31]}>
        <boxGeometry args={[0.03, 0.42, 0.03]} />
      </mesh>
    </group>
  );
};

const HandRadio: React.FC<{prop: CharacterProp; H: number}> = ({prop, H}) => {
  const {shared, frame} = useScene();
  const m = useMemo(
    () => ({
      body: createPS1Material(shared, {map: textures.plastic('#222222')}),
      grille: createPS1Material(shared, {map: textures.metal('#3a3a3a')}),
      ant: createPS1Material(shared, {color: '#111111'}),
      led: createPS1Material(shared, {emissive: 1}),
    }),
    [shared],
  );
  const g = useMemo(
    () => ({
      body: new THREE.BoxGeometry(0.06, 0.15, 0.035),
      grille: new THREE.BoxGeometry(0.045, 0.05, 0.004),
      ant: new THREE.BoxGeometry(0.01, 0.1, 0.01),
      led: new THREE.BoxGeometry(0.012, 0.012, 0.006),
    }),
    [],
  );
  const on = prop.active?.some(([a, b]) => frame >= a && frame <= b) ? (Math.floor(frame / 3) % 2 === 0 ? 1 : 0.6) : 0.15;
  m.led.uniforms.uColor.value.set('#ff3020').multiplyScalar(on);
  // Held upright in the fist, speaker facing forward.
  return (
    <group position={[0, -0.05 * H, -0.02]}>
      <mesh geometry={g.body} material={m.body} />
      <mesh geometry={g.grille} material={m.grille} position={[0, -0.01, -0.019]} />
      <mesh geometry={g.ant} material={m.ant} position={[0.018, 0.12, 0]} />
      <mesh geometry={g.led} material={m.led} position={[-0.018, 0.065, -0.019]} />
    </group>
  );
};

/**
 * Hand-held smartphone. Pivot = palm; the screen faces local -Z (rotate with
 * `prop.tilt`). While active, the screen lights; with `frontCamera` it shows a
 * live, low-res portrait feed from a camera at the top of the screen.
 */
const PHONE_W = 108;
const PHONE_H = 192;
const HandPhone: React.FC<{prop: CharacterProp; H: number}> = ({prop, H}) => {
  const {shared, frame} = useScene();
  const on = !!prop.active?.some(([a, b]) => frame >= a && frame <= b);
  const screenRef = useRef<THREE.Mesh>(null);
  const camRef = useRef<THREE.PerspectiveCamera>(null);
  const rt = useMemo(() => {
    const t = new THREE.WebGLRenderTarget(PHONE_W, PHONE_H, {minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: true});
    t.texture.colorSpace = THREE.NoColorSpace;
    return t;
  }, []);
  const m = useMemo(
    () => ({
      body: createPS1Material(shared, {map: textures.plastic('#1a1a1c')}),
      screen: createPS1Material(shared, {emissive: 1, fog: 0.1}),
      glass: createPS1Material(shared, {color: '#05060a'}),
    }),
    [shared],
  );
  const g = useMemo(() => ({body: new THREE.BoxGeometry(0.072, 0.15, 0.009), screen: new THREE.PlaneGeometry(0.064, 0.136)}), []);
  const live = on && prop.frontCamera;
  const note = prop.notify ? [...prop.notify].reverse().find((n) => frame >= n.at) : undefined;
  const custom = prop.screen ? prop.screen(frame) : undefined;
  m.screen.uniforms.map.value = custom ? custom : live ? rt.texture : note ? phoneNotifyTexture(note.lines) : m.screen.uniforms.map.value;
  // Screen kept well below full white so it never blows out the frame.
  m.screen.uniforms.uColor.value.set(custom ? '#c4c8cc' : live ? '#c8ccd0' : note ? '#b4b8bc' : '#2a3038');
  useFrame(({gl, scene}) => {
    const cam = camRef.current;
    if (!live || !cam || !screenRef.current) return;
    cam.updateWorldMatrix(true, false);
    if (cam.fov !== (prop.fov ?? 70)) {
      cam.fov = prop.fov ?? 70;
      cam.updateProjectionMatrix();
    }
    screenRef.current.visible = false;
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(rt);
    gl.render(scene, cam);
    gl.setRenderTarget(prev);
    screenRef.current.visible = true;
  });
  const placed = prop.place?.(frame);
  const tilt = placed?.tilt ?? prop.tilt ?? [0, 0, 0];
  return (
    <group position={placed?.offset ?? prop.offset ?? [0, -0.04 * H, 0]} rotation={tilt}>
      <mesh geometry={g.body} material={m.body} />
      <mesh ref={screenRef} geometry={g.screen} material={(prop.screen ? !!custom : on) ? m.screen : m.glass} position={[0, 0, -0.0052]} rotation={[0, Math.PI, 0]} />
      {/* Front camera: top of the screen, looking out of it (-Z). */}
      <perspectiveCamera ref={camRef} args={[prop.fov ?? 70, PHONE_W / PHONE_H, 0.03, 16]} position={[0, 0.062, -0.006]} />
    </group>
  );
};

/** Opt-in: the lower part of a long coat or a skirt, hanging from the hips; swings out with the thighs. */
const HemSkirt: React.FC<{H: number; build: number; color: string; pose: Pose}> = ({H, build, color, pose}) => {
  const {shared} = useScene();
  const m = useMemo(() => createPS1Material(shared, {map: textures.cloth(color)}), [shared, color]);
  const swing = Math.max(Math.abs(pose.hipL[0]), Math.abs(pose.hipR[0]));
  const len = 0.2 * H;
  return (
    <group position={[0, 0.02 * H, 0]} rotation={[swing * 0.45, 0, 0]}>
      <mesh material={m} position={[0, -len / 2, 0]}>
        <cylinderGeometry args={[0.105 * H * build, 0.125 * H * build + swing * 0.03, len, 6, 1, true]} />
      </mesh>
    </group>
  );
};

export const Character: React.FC<{def: CharacterDef; pose: Pose; props?: CharacterProp[]; stretch?: number; eyeGlow?: {color: string; size?: number; dy?: number; spread?: number}}> = ({def, pose, props, stretch, eyeGlow}) => {
  const {shared} = useScene();
  const P = useMemo(() => proportions(def), [def]);
  const H = def.height;

  const parts = useMemo(() => {
    const mat = (map: THREE.Texture, color = '#ffffff') => createPS1Material(shared, {map, color});
    const skin = mat(textures.skin(def.skin));
    const shirt = mat(def.flannel ? ST.plaid(def.shirt, def.flannel) : def.knit ? textures.knit(def.shirt) : textures.cloth(def.shirt));
    const jacket = def.jacket ? mat(textures.cloth(def.jacket)) : shirt;
    const chestMat = def.chestPrint && PRINTS[def.chestPrint] ? mat(chestPrint(def.chestPrint, def.shirt)) : jacket;
    const pants = mat(textures.cloth(def.pants));
    const shoes = mat(textures.cloth(def.shoes));
    const hair = mat(textures.hair(def.hair));
    const headMat = def.face === 'hi' ? mat(headHiTexture(def)) : mat(
      def.beard || def.weathered
        ? textures.headPlus(def.skin, def.hairStyle === 'bald' ? null : def.hair, def.eyes, def.hairStyle === 'long', def.beard, def.weathered ?? 0)
        : textures.head(def.skin, def.hairStyle === 'bald' ? null : def.hair, def.eyes, def.hairStyle === 'long'),
    );
    const cap = mat(textures.knit(def.cap ?? '#2a3440'));
    const dark = createPS1Material(shared, {color: '#140806'});
    const shadow = createPS1Material(shared, {map: textures.glow(), color: '#000000', transparent: true, opacity: 0.75});
    const metal = mat(textures.metal('#8a8c88'));
    const hat = mat(textures.plastic(def.hat ?? '#c8a020'));
    const stripe = createPS1Material(shared, {color: def.stripes ?? '#c8c8b0'});

    const bw = def.build;
    const geo = {
      pelvis: hanging(P.hipW * 2 + 0.1 * bw, 0.1 * H, 0.12 * H * bw),
      waist: prism(0.2 * H * bw, 0.17 * H * bw, P.torso * 0.45, 0.11 * H * bw),
      chest: prism(0.25 * H * bw, 0.2 * H * bw, P.torso * 0.55, 0.12 * H * bw),
      neck: prism(0.038 * H, 0.045 * H, P.neck + 0.02, 0.04 * H),
      // Octagonal low-poly sphere head (8x6 segments, ~80 tris), face at u = 0.75 (-Z).
      head: (() => {
        const g = def.face === 'hi' ? new THREE.SphereGeometry(P.head / 2, 10, 8) : new THREE.SphereGeometry(P.head / 2, 8, 6);
        g.scale(0.8, 1.05, 0.9);
        g.translate(0, P.head / 2, 0);
        return g;
      })(),
      // Long hair falls down the back as a single slab.
      hairBack: (() => {
        const h = P.head * 1.3;
        const g = new THREE.BoxGeometry(P.head * 0.78, h, P.head * 0.14);
        g.translate(0, P.head * 0.95 - h / 2, P.head * 0.38);
        return g;
      })(),
      mouth: (() => {
        const g = new THREE.BoxGeometry(P.head * 0.22, P.head * 0.08, 0.01);
        return g;
      })(),
      lid: new THREE.BoxGeometry(P.head * 0.17, P.head * 0.08, 0.008),
      upperArm: hanging(0.06 * H * bw, P.upperArm, 0.065 * H * bw),
      forearm: hanging(0.05 * H, P.forearm, 0.055 * H),
      hand: hanging(0.045 * H, 0.06 * H, 0.03 * H),
      thigh: hanging(0.085 * H * bw, P.thigh, 0.09 * H * bw),
      shin: hanging(0.068 * H, P.shin, 0.072 * H),
      foot: hanging(0.07 * H, P.foot, 0.15 * H, -0.035 * H),
      shadow: (() => {
        const g = new THREE.PlaneGeometry(0.9, 0.9);
        g.rotateX(-Math.PI / 2);
        return g;
      })(),
    };
    return {skin, shirt, jacket, chestMat, pants, shoes, hair, headMat, dark, shadow, metal, hat, stripe, cap, geo};
  }, [def, shared, P, H]);

  const {geo} = parts;
  const hipsY = P.legLen - pose.hipsDrop;

  const arm = (side: -1 | 1) => {
    const sh = side < 0 ? pose.shoulderL : pose.shoulderR;
    const el = side < 0 ? pose.elbowL : pose.elbowR;
    if (def.missing?.includes(side < 0 ? 'armL' : 'armR'))
      return (
        <group position={[side * P.shoulderW, P.torso * 0.5, 0]} rotation={rot(sh)}>
          <mesh material={parts.metal} position={[0, -P.upperArm * 0.5, 0]}>
            <boxGeometry args={[0.018, P.upperArm, 0.018]} />
          </mesh>
        </group>
      );
    return (
      <group position={[side * P.shoulderW, P.torso * 0.5, 0]} rotation={rot(sh)}>
        <mesh geometry={geo.upperArm} material={parts.jacket} />
        <group position={[0, -P.upperArm, 0]} rotation={[el, 0, 0]}>
          <mesh geometry={geo.forearm} material={def.shortSleeves ? parts.skin : parts.jacket} />
          {def.hands === 'hi' ? (
            <group position={[0, -P.forearm, 0]}>
              <HiHand H={H} side={side} curl={(side < 0 ? pose.gripL : pose.gripR) ?? 0.22} mat={parts.skin} />
            </group>
          ) : (
            <mesh geometry={geo.hand} material={parts.skin} position={[0, -P.forearm, 0]} />
          )}
          {props
            ?.filter((p) => (p.hand === 'left') === side < 0)
            .map((p, i) => (
              <group key={i} position={[0, -P.forearm, 0]}>
                {isCityProp(p.item) ? <HandCityProp prop={p} /> : p.item === 'phone' ? <HandPhone prop={p} H={H} /> : p.item === 'bundle' ? <HandBundle prop={p} /> : p.item === 'key' || p.item === 'can' || p.item === 'wrench' || p.item === 'handset' || p.item === 'rag' ? <HandTool prop={p} /> : <HandRadio prop={p} H={H} />}
              </group>
            ))}
        </group>
      </group>
    );
  };

  const leg = (side: -1 | 1) => {
    const hip = side < 0 ? pose.hipL : pose.hipR;
    const knee = side < 0 ? pose.kneeL : pose.kneeR;
    const ankle = side < 0 ? pose.ankleL : pose.ankleR;
    if (def.missing?.includes(side < 0 ? 'legL' : 'legR'))
      return (
        <group position={[side * P.hipW, 0, 0]} rotation={rot(hip)}>
          <mesh material={parts.metal} position={[0, -(P.thigh + P.shin) * 0.5, 0]}>
            <boxGeometry args={[0.022, P.thigh + P.shin, 0.022]} />
          </mesh>
        </group>
      );
    return (
      <group position={[side * P.hipW, 0, 0]} rotation={rot(hip)}>
        <mesh geometry={geo.thigh} material={parts.pants} />
        <group position={[0, -P.thigh, 0]} rotation={[knee, 0, 0]}>
          <mesh geometry={geo.shin} material={parts.pants} />
          <group position={[0, -P.shin, 0]} rotation={[ankle, 0, 0]}>
            <mesh geometry={geo.foot} material={parts.shoes} />
          </group>
        </group>
      </group>
    );
  };

  // Surface depth of the sphere head at the eye / mouth heights.
  const eyeY = P.head * 0.58;
  const mouthY = P.head * 0.24;
  const eyeFront = -P.head * 0.45 - 0.006;
  const mouthFront = -P.head * 0.36 - 0.008;

  return (
    <group userData={{character: def.name}} position={pose.position} rotation={pose.lie ? [pose.lie * (Math.PI / 2), pose.heading, 0, 'YXZ'] : [0, pose.heading, 0]} scale={stretch ? [1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch)] : undefined}>
      <mesh geometry={geo.shadow} material={parts.shadow} position={[0, 0.01, 0]} renderOrder={1} />
      <group position={[0, hipsY, 0]} rotation={rot(pose.hips)}>
        <mesh geometry={geo.pelvis} material={parts.pants} position={[0, 0.05 * H, 0]} />
        {def.hem && <HemSkirt H={H} build={def.build} color={def.hem} pose={pose} />}
        {leg(-1)}
        {leg(1)}
        <group rotation={rot(pose.spine)}>
          <mesh geometry={geo.waist} material={parts.shirt} />
          <group position={[0, P.torso * 0.45, 0]} rotation={rot(pose.chest)}>
            <mesh geometry={geo.chest} material={parts.chestMat} />
            {def.stripes && (
              <mesh material={parts.stripe} position={[0, P.torso * 0.22, 0]}>
                <boxGeometry args={[0.235 * H * def.build, 0.022, 0.125 * H * def.build]} />
              </mesh>
            )}
            {arm(-1)}
            {arm(1)}
            {def.collar && <Collar H={H} build={def.build} torso={P.torso} mat={parts.jacket} />}
            <group position={[0, P.torso * 0.55, 0]} rotation={rot(pose.neck)}>
              <mesh geometry={geo.neck} material={parts.skin} />
              {def.missing?.includes('head') ? (
                <mesh material={parts.metal} position={[0, P.neck + P.head * 0.3, 0]}>
                  <boxGeometry args={[0.02, P.head * 0.6, 0.02]} />
                </mesh>
              ) : (
              <group position={[0, P.neck * 0.6, 0]} rotation={rot(pose.head)}>
                <mesh geometry={geo.head} material={parts.headMat} />
                {def.hat && (
                  <group position={[0, P.head * 0.7, 0]}>
                    <mesh material={parts.hat} scale={[0.86, 0.62, 0.96]}>
                      <sphereGeometry args={[P.head * 0.55, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2]} />
                    </mesh>
                    <mesh material={parts.hat} position={[0, 0.004, -P.head * 0.08]}>
                      <cylinderGeometry args={[P.head * 0.56, P.head * 0.56, 0.012, 8]} />
                    </mesh>
                  </group>
                )}
                {def.cap && (
                  <group position={[0, P.head * 0.62, P.head * 0.02]}>
                    <mesh material={parts.cap} scale={[0.86, 0.7, 0.96]}>
                      <sphereGeometry args={[P.head * 0.56, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2]} />
                    </mesh>
                    <mesh material={parts.cap} position={[0, 0.02, 0]} scale={[0.86, 1, 0.96]}>
                      <cylinderGeometry args={[P.head * 0.585, P.head * 0.585, 0.055, 8]} />
                    </mesh>
                  </group>
                )}
                {def.glasses &&
                  [-1, 1].map((s) => (
                    <group key={`gl${s}`}>
                      <mesh material={parts.dark} position={[s * P.head * 0.19, eyeY + P.head * 0.07, eyeFront - 0.004]}>
                        <boxGeometry args={[P.head * 0.26, P.head * 0.035, 0.006]} />
                      </mesh>
                      <mesh material={parts.dark} position={[s * P.head * 0.19, eyeY - P.head * 0.065, eyeFront - 0.004]}>
                        <boxGeometry args={[P.head * 0.26, P.head * 0.025, 0.006]} />
                      </mesh>
                      <mesh material={parts.dark} position={[s * P.head * 0.32, eyeY, eyeFront - 0.002]}>
                        <boxGeometry args={[P.head * 0.025, P.head * 0.15, 0.006]} />
                      </mesh>
                    </group>
                  ))}
                {def.hairStyle === 'long' && <mesh geometry={geo.hairBack} material={parts.hair} />}
                {eyeGlow && <GlowEyes color={eyeGlow.color} size={eyeGlow.size ?? 1} spread={eyeGlow.spread ?? 1} head={P.head} y={eyeY + (eyeGlow.dy ?? 0) * P.head} z={eyeFront - (def.face === 'hi' ? 0.012 : 0.004)} />}
                {def.face === 'hi' ? (
                  <HiFace def={def} P={P} pose={pose} shared={shared} skinMat={parts.skin} hairMat={parts.hair} />
                ) : (
                <>
                <mesh
                  geometry={geo.mouth}
                  material={parts.dark}
                  position={[0, mouthY, mouthFront]}
                  scale={[1 + 0.6 * (pose.smile ?? 0), 0.25 + pose.mouth * 1.1 - 0.06 * (pose.smile ?? 0), 1]}
                />
                {(pose.smile ?? 0) > 0.05 &&
                  [-1, 1].map((s) => (
                    <mesh
                      key={`sm${s}`}
                      geometry={geo.mouth}
                      material={parts.dark}
                      position={[s * P.head * 0.11 * (1 + 0.62 * (pose.smile ?? 0)), mouthY + P.head * 0.03 * (pose.smile ?? 0), mouthFront + 0.004]}
                      rotation={[0, 0, s * 0.6 * (pose.smile ?? 0)]}
                      scale={[0.42, 0.34, 1]}
                    />
                  ))}
                {pose.blink > 0.05 &&
                  [-1, 1].map((s) => (
                    <mesh
                      key={s}
                      geometry={geo.lid}
                      material={parts.skin}
                      position={[s * P.head * 0.19, eyeY + P.head * 0.03 * (1 - pose.blink), eyeFront]}
                      scale={[1, pose.blink, 1]}
                    />
                  ))}
                {pose.blink > 0.92 &&
                  [-1, 1].map((s) => (
                    <mesh
                      key={`lash${s}`}
                      geometry={geo.lid}
                      material={parts.dark}
                      position={[s * P.head * 0.19, eyeY - P.head * 0.035, eyeFront - 0.002]}
                      scale={[0.9, 0.16, 1]}
                    />
                  ))}
                </>
                )}
              </group>
              )}
            </group>
          </group>
        </group>
      </group>
    </group>
  );
};

/** Opt-in glowing eyes: an unlit core and a soft additive halo per eye (not fogged, not tone mapped). */
let glowTex: THREE.Texture | null = null;
/** Soft radial falloff for the eye halo (shared). */
const glowTexture = () => {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
};

const GlowEyes: React.FC<{color: string; size: number; spread: number; head: number; y: number; z: number}> = ({color, size, spread, head, y, z}) => {
  const mats = useMemo(() => {
    const core = new THREE.MeshBasicMaterial({color, fog: false, toneMapped: false});
    const halo = new THREE.MeshBasicMaterial({color, map: glowTexture(), fog: false, toneMapped: false, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false});
    return {core, halo};
  }, [color]);
  return (
    <>
      {[-1, 1].map((s) => (
        <group key={`ge${s}`} position={[s * head * 0.19 * spread, y, z]}>
          <mesh material={mats.core} scale={[size, size, 1]}>
            <boxGeometry args={[head * 0.17, head * 0.075, 0.004]} />
          </mesh>
          <mesh material={mats.halo} position={[0, 0, -0.004]} rotation={[0, Math.PI, 0]} scale={[size, size, 1]}>
            <planeGeometry args={[head * 0.5, head * 0.3]} />
          </mesh>
        </group>
      ))}
    </>
  );
};
