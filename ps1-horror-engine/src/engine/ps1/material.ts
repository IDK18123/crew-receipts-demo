import * as THREE from 'three';

/**
 * PS1 look in a single cheap shader, no post-processing passes:
 *  - vertex snapping to a coarse screen grid (polygon "wobble")
 *  - affine (non perspective-correct) texture mapping, blendable
 *  - per-vertex (Gouraud) fake point lights, no three.js light system, no shadows
 *  - per-vertex linear fog
 *  - ordered Bayer dither + colour quantisation (15-bit colour)
 *
 * All colours are treated as raw sRGB values (colour management is disabled),
 * which is "wrong" physically and exactly how the original hardware behaved.
 */
THREE.ColorManagement.enabled = false;

export const MAX_LIGHTS = 6;

export interface PS1Shared {
  uAmbient: {value: THREE.Color};
  uLightPos: {value: THREE.Vector3[]};
  uLightColor: {value: THREE.Vector3[]};
  uLightRange: {value: number[]};
  uFogColor: {value: THREE.Color};
  uFogNear: {value: number};
  uFogFar: {value: number};
  uSnap: {value: THREE.Vector2};
  uAffine: {value: number};
  uDepth: {value: number};
  uTime: {value: number};
  uExposure: {value: number};
  uGamma: {value: number};
  /** Opt-in grade (007 v2): saturation and a multiplicative tint; 1 / white leave colours untouched. */
  uSat: {value: number};
  uTint: {value: THREE.Color};
}

export const createShared = (): PS1Shared => ({
  uAmbient: {value: new THREE.Color(0.1, 0.1, 0.1)},
  uLightPos: {value: Array.from({length: MAX_LIGHTS}, () => new THREE.Vector3())},
  uLightColor: {value: Array.from({length: MAX_LIGHTS}, () => new THREE.Vector3())},
  uLightRange: {value: Array.from({length: MAX_LIGHTS}, () => 1)},
  uFogColor: {value: new THREE.Color(0, 0, 0)},
  uFogNear: {value: 2},
  uFogFar: {value: 12},
  uSnap: {value: new THREE.Vector2(160, 284)},
  uAffine: {value: 0.6},
  uDepth: {value: 31},
  uTime: {value: 0},
  uExposure: {value: 1},
  uGamma: {value: 1},
  uSat: {value: 1},
  uTint: {value: new THREE.Color(1, 1, 1)},
});

const vertexShader = /* glsl */ `
#define MAX_LIGHTS ${MAX_LIGHTS}
uniform vec3 uAmbient;
uniform vec3 uLightPos[MAX_LIGHTS];
uniform vec3 uLightColor[MAX_LIGHTS];
uniform float uLightRange[MAX_LIGHTS];
uniform float uFogNear;
uniform float uFogFar;
uniform vec2 uSnap;
uniform float uEmissive;
uniform float uFlat;
uniform vec2 uRepeat;
uniform vec2 uOffset;

varying vec3 vLight;
varying float vFog;
varying vec2 vUv;
varying vec3 vUvW;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vec3 n = normalize(mat3(modelMatrix) * normal);

  vec3 light = uAmbient;
  for (int i = 0; i < MAX_LIGHTS; i++) {
    vec3 d = uLightPos[i] - world.xyz;
    float dist = length(d);
    float att = clamp(1.0 - dist / uLightRange[i], 0.0, 1.0);
    att *= att;
    // Wrapped diffuse: softer, more "baked" looking than plain Lambert.
    float ndl = max(dot(n, d / max(dist, 0.0001)), 0.0) * 0.7 + 0.3;
    ndl = mix(ndl, 1.0, uFlat);
    light += uLightColor[i] * att * ndl;
  }
  vLight = mix(light, vec3(1.0), uEmissive);

  vec4 view = viewMatrix * world;
  vec4 clip = projectionMatrix * view;

  // Vertex snapping (fixed-point GTE precision).
  if (clip.w > 0.0) {
    vec2 ndc = clip.xy / clip.w;
    ndc = floor(ndc * uSnap + 0.5) / uSnap;
    clip.xy = ndc * clip.w;
  }
  gl_Position = clip;

  vFog = clamp((-view.z - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  vUv = uv * uRepeat + uOffset;
  vUvW = vec3(vUv * clip.w, clip.w);
}
`;

const fragmentShader = /* glsl */ `
uniform sampler2D map;
uniform vec3 uColor;
uniform vec3 uFogColor;
uniform float uAffine;
uniform float uDepth;
uniform float uOpacity;
uniform float uAlphaTest;
uniform float uFogAmount;
uniform float uTime;
uniform float uExposure;
uniform float uGamma;
uniform float uSat;
uniform vec3 uTint;

varying vec3 vLight;
varying float vFog;
varying vec2 vUv;
varying vec3 vUvW;

float bayer4(vec2 p) {
  ivec2 i = ivec2(mod(p, 4.0));
  int idx = i.x + i.y * 4;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[idx]) + 0.5) / 16.0;
}

void main() {
  vec2 uv = mix(vUv, vUvW.xy / vUvW.z, uAffine);
  vec4 tex = texture2D(map, uv);
  if (tex.a < uAlphaTest) discard;

  vec3 c = tex.rgb * uColor * vLight;
  c = mix(c, uFogColor, vFog * uFogAmount);
  c = pow(max(c * uExposure, 0.0), vec3(uGamma));
  if (uSat != 1.0 || uTint != vec3(1.0)) c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, uSat) * uTint;

  // Ordered dither + quantise. A tiny per-frame jitter doubles as film grain.
  float g = fract(sin(dot(gl_FragCoord.xy + uTime * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
  float b = mix(bayer4(gl_FragCoord.xy), g, 0.25);
  c = floor(c * uDepth + b) / uDepth;

  gl_FragColor = vec4(c, tex.a * uOpacity);
}
`;

let whiteTex: THREE.DataTexture | null = null;
const white = () => {
  if (!whiteTex) {
    whiteTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    whiteTex.needsUpdate = true;
  }
  return whiteTex;
};

export interface PS1MaterialOptions {
  map?: THREE.Texture | null;
  color?: THREE.ColorRepresentation;
  /** 0 = lit by fake lights, 1 = fully self-lit (glowing doorways, bulbs, fog). */
  emissive?: number;
  /** Ignore normals for lighting (fog sheets, foliage). */
  flat?: boolean;
  transparent?: boolean;
  opacity?: number;
  additive?: boolean;
  alphaTest?: number;
  repeat?: [number, number];
  side?: THREE.Side;
  /** 0..1 how much distance fog affects the surface. */
  fog?: number;
  depthWrite?: boolean;
  /** Opt-in: depth layer for stacked surfaces. Positive pushes the surface back (a floor under a rug,
   *  a roof under its snow), negative pulls a decal forward. Slope-scaled, so it holds at grazing angles. */
  layer?: number;
}

export type PS1Material = THREE.ShaderMaterial & {
  uniforms: {
    uColor: {value: THREE.Color};
    uOpacity: {value: number};
    uEmissive: {value: number};
    uOffset: {value: THREE.Vector2};
    uRepeat: {value: THREE.Vector2};
    map: {value: THREE.Texture};
  };
};

export function createPS1Material(shared: PS1Shared, o: PS1MaterialOptions = {}): PS1Material {
  const m = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      ...shared,
      map: {value: o.map ?? white()},
      uColor: {value: new THREE.Color(o.color ?? '#ffffff')},
      uEmissive: {value: o.emissive ?? 0},
      uFlat: {value: o.flat ? 1 : 0},
      uOpacity: {value: o.opacity ?? 1},
      uAlphaTest: {value: o.alphaTest ?? (o.transparent ? 0.002 : 0.5)},
      uRepeat: {value: new THREE.Vector2(...(o.repeat ?? [1, 1]))},
      uOffset: {value: new THREE.Vector2(0, 0)},
      uFogAmount: {value: o.fog ?? 1},
    },
    transparent: o.transparent ?? false,
    depthWrite: o.depthWrite ?? !o.transparent,
    side: o.side ?? THREE.FrontSide,
    blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  if (o.layer) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = o.layer;
    m.polygonOffsetUnits = o.layer * 4;
  }
  return m as PS1Material;
}
