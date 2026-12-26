/**
 * LOSTPOLYGON STUDIOS — 001–008 CINEMATIC SHOWCASE: the edit.
 *
 * 20 s, 1080x1920, 60 fps. Cuts the shot clips (rendered from the engine by
 * scripts/showcase-render.mjs) to the 120 BPM grid in timeline.json, and does all
 * compositing here: per-shot midnight-blue gradient map, bloom, impact zooms with
 * chromatic aberration, whips with directional blur, glow match cuts, black-shape
 * wipes, light sweeps, two-tone poster frames, grain, CRT scanlines, vignette, logo.
 */
import React from 'react';
import {AbsoluteFill, OffthreadVideo, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {Logo} from './logo';
import T from './timeline.json';

export const SHOWCASE_FPS = T.fps;
export const SHOWCASE_FRAMES = T.durationInFrames;

/** Palette (brief): pitch black, midnight blue, deep navy, cold steel blue, icy white. */
export const P = {black: '#020408', midnight: '#081424', navy: '#142C49', steel: '#548DA8', ice: '#D1E4EC'};

type Grade = {amt: number; gamma: number; gain: number};
type Seg = {clip: string; start: number; end: number; src: number; rate?: number; in?: string; impacts?: number[]; grade?: Grade; bloom?: number; twoTone?: boolean; note?: string};
const SEGS = T.segments as Seg[];

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/** Gradient-map table: luminance 0..1 -> palette, 9 evenly spaced samples. */
const STOPS: [number, string][] = [[0, P.black], [0.16, P.midnight], [0.36, P.navy], [0.68, P.steel], [1, P.ice]];
const sample = (x: number) => {
  for (let i = 1; i < STOPS.length; i++) {
    const [x1, c1] = STOPS[i];
    const [x0, c0] = STOPS[i - 1];
    if (x <= x1) {
      const k = (x - x0) / (x1 - x0);
      const a = hex(c0), b = hex(c1);
      return a.map((v, j) => v + (b[j] - v) * k);
    }
  }
  return hex(P.ice);
};
const TABLE = Array.from({length: 9}, (_, i) => sample(i / 8));
const table = (ch: number) => TABLE.map((c) => c[ch].toFixed(4)).join(' ');
const TWO_TONE = [P.black, P.navy, P.steel, P.ice, P.ice].map(hex);
const tableTT = (ch: number) => TWO_TONE.map((c) => c[ch].toFixed(4)).join(' ');

const ease = {
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOut: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
};
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// ---------------------------------------------------------------- per-shot effects

interface ShotFx {
  scale: number;
  x: number;
  y: number;
  rot: number;
  blurX: number;
  blurY: number;
  ca: number;
  bright: number;
}

const WHIP = 6; // frames of whip blur either side of a cut

function shotFx(seg: Seg, f: number): ShotFx {
  const len = seg.end - seg.start;
  const t = (f - seg.start) / len;
  // Base: slightly over-scaled so shakes and whips never reveal an edge; slow push.
  const fx: ShotFx = {scale: 1.06 + 0.025 * t, x: 0, y: 0, rot: 0, blurX: 0, blurY: 0, ca: 0, bright: 1};
  for (const i of seg.impacts ?? []) {
    if (f < i) continue;
    const d = f - i;
    const e = Math.exp(-d / 5);
    fx.scale += 0.09 * Math.exp(-d / 7);
    fx.ca += 7 * e;
    fx.bright += 0.25 * Math.exp(-d / 3);
    const a = 16 * Math.exp(-d / 6);
    fx.x += (hash(f * 3.1 + i) - 0.5) * 2 * a;
    fx.y += (hash(f * 7.7 + i) - 0.5) * 2 * a;
    fx.rot += (hash(f * 1.3 + i) - 0.5) * 1.2 * Math.exp(-d / 6);
  }
  // Whip in: motion blur and a short travel settling into the shot.
  const w = seg.in?.startsWith('whip') ? clamp01(1 - (f - seg.start) / WHIP) : 0;
  if (w > 0) {
    const k = w * w;
    const dir = seg.in === 'whipLeft' ? -1 : seg.in === 'whipRight' ? 1 : seg.in === 'whipUp' ? -1 : 1;
    if (seg.in === 'whipUp' || seg.in === 'whipDown') {
      fx.blurY += 70 * k;
      fx.y += dir * 140 * k;
    } else {
      fx.blurX += 70 * k;
      fx.x += dir * 140 * k;
    }
    fx.scale += 0.06 * k;
  }
  // Whip out, if the next segment whips in.
  const next = SEGS.find((s) => s.start === seg.end);
  const wo = next?.in?.startsWith('whip') ? clamp01(1 - (seg.end - 1 - f) / WHIP) : 0;
  if (wo > 0 && next) {
    const k = wo * wo;
    const dir = next.in === 'whipLeft' ? 1 : next.in === 'whipRight' ? -1 : next.in === 'whipUp' ? 1 : -1;
    if (next.in === 'whipUp' || next.in === 'whipDown') {
      fx.blurY += 70 * k;
      fx.y += dir * 140 * k;
    } else {
      fx.blurX += 70 * k;
      fx.x += dir * 140 * k;
    }
    fx.scale += 0.06 * k;
  }
  return fx;
}

/** The SVG filter chain for one shot on one frame. */
const ShotFilter: React.FC<{id: string; seg: Seg; fx: ShotFx}> = ({id, seg, fx}) => {
  const g = seg.grade ?? {amt: 0.7, gamma: 0.82, gain: 1.05};
  const bloom = seg.bloom ?? 0.35;
  const tt = !!seg.twoTone;
  return (
    <svg width={0} height={0} style={{position: 'absolute'}}>
      <filter id={id} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
        {fx.blurX + fx.blurY > 0.3 ? <feGaussianBlur in="SourceGraphic" stdDeviation={`${fx.blurX} ${fx.blurY}`} edgeMode="duplicate" result="src" /> : <feOffset in="SourceGraphic" dx={0} dy={0} result="src" />}
        {/* Luminance, lifted for small screens */}
        <feColorMatrix in="src" type="matrix" values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0" result="lum" />
        <feComponentTransfer in="lum" result="lift">
          <feFuncR type="gamma" amplitude={g.gain * fx.bright} exponent={g.gamma} offset={0} />
          <feFuncG type="gamma" amplitude={g.gain * fx.bright} exponent={g.gamma} offset={0} />
          <feFuncB type="gamma" amplitude={g.gain * fx.bright} exponent={g.gamma} offset={0} />
        </feComponentTransfer>
        {tt ? (
          <feComponentTransfer in="lift" result="graded">
            <feFuncR type="discrete" tableValues={tableTT(0)} />
            <feFuncG type="discrete" tableValues={tableTT(1)} />
            <feFuncB type="discrete" tableValues={tableTT(2)} />
          </feComponentTransfer>
        ) : (
          <>
            <feComponentTransfer in="lift" result="mapped">
              <feFuncR type="table" tableValues={table(0)} />
              <feFuncG type="table" tableValues={table(1)} />
              <feFuncB type="table" tableValues={table(2)} />
            </feComponentTransfer>
            {/* Keep a little of the shot's own (desaturated) colour under the map */}
            <feComposite in="mapped" in2="src" operator="arithmetic" k1={0} k2={g.amt} k3={(1 - g.amt) * g.gain * fx.bright} k4={0} result="graded" />
          </>
        )}
        {/* Bloom: highlights blurred and added back */}
        <feColorMatrix in="graded" type="matrix" values="1.6 0 0 0 -0.9  0 1.6 0 0 -0.9  0 0 1.6 0 -0.9  0 0 0 1 0" result="hi" />
        <feGaussianBlur in="hi" stdDeviation={18} result="hiBlur" />
        <feComposite in="hiBlur" in2="graded" operator="arithmetic" k1={0} k2={bloom} k3={1} k4={0} result="bloomed" />
        {fx.ca > 0.4 ? (
          <>
            <feColorMatrix in="bloomed" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r" />
            <feOffset in="r" dx={fx.ca} dy={0} result="ro" />
            <feColorMatrix in="bloomed" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="gg" />
            <feColorMatrix in="bloomed" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b" />
            <feOffset in="b" dx={-fx.ca} dy={0} result="bo" />
            <feComposite in="ro" in2="gg" operator="arithmetic" k1={0} k2={1} k3={1} k4={0} result="rg" />
            <feComposite in="rg" in2="bo" operator="arithmetic" k1={0} k2={1} k3={1} k4={0} />
          </>
        ) : (
          <feOffset in="bloomed" dx={0} dy={0} />
        )}
      </filter>
    </svg>
  );
};

const Shot: React.FC<{seg: Seg; idx: number}> = ({seg, idx}) => {
  const f = useCurrentFrame() + seg.start;
  const fx = shotFx(seg, f);
  const id = `shot${idx}`;
  return (
    <AbsoluteFill>
      <ShotFilter id={id} seg={seg} fx={fx} />
      <AbsoluteFill style={{filter: `url(#${id})`, transform: `translate(${fx.x}px, ${fx.y}px) rotate(${fx.rot}deg) scale(${fx.scale})`}}>
        <OffthreadVideo src={staticFile(`showcase/clips/${seg.clip}.mp4`)} startFrom={seg.src} playbackRate={seg.rate ?? 1} muted style={{width: '100%', height: '100%'}} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- transitions (global overlays)

const Transitions: React.FC<{f: number}> = ({f}) => {
  const out: React.ReactNode[] = [];
  for (const seg of SEGS) {
    const d = f - seg.start;
    if (d < -12 || d > 16) continue;
    if (seg.in === 'fromBlack' && d >= 0 && d < 6) {
      out.push(<AbsoluteFill key={`fb${seg.start}`} style={{background: P.black, opacity: 1 - ease.inOut(d / 6)}} />);
    }
    if (seg.in === 'glowMatch' && d >= -4) {
      // The glowing eyes bloom out to ice, and the phone screen comes back out of it.
      const k = d < 0 ? (d + 4) / 4 : Math.exp(-d / 4);
      out.push(<AbsoluteFill key={`gm${seg.start}`} style={{background: `radial-gradient(circle at 50% 45%, ${P.ice} 0%, ${P.steel} 45%, ${P.navy} 100%)`, opacity: 0.85 * k, mixBlendMode: 'screen'}} />);
    }
    if (seg.in === 'shapeWipe' && d >= -6 && d <= 6) {
      // A black angular shape crosses the frame, covering the cut.
      const k = (d + 6) / 12;
      const x = -1700 + k * 2900;
      out.push(
        <svg key={`sw${seg.start}`} width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
          <polygon points={`${x},-50 ${x + 1500},-50 ${x + 1150},1970 ${x - 350},1970`} fill={P.black} />
          <polygon points={`${x + 1500},-50 ${x + 1540},-50 ${x + 1190},1970 ${x + 1150},1970`} fill={P.steel} opacity={0.5} />
        </svg>,
      );
    }
    if ((seg.in === 'lightSweep' || seg.in === 'beam') && d >= -8 && d <= 12) {
      // A band of cold light sweeps across: the shelter floodlight / the lighthouse beam.
      const k = (d + 8) / 20;
      const ang = seg.in === 'beam' ? 100 : 120;
      const pos = -30 + k * 160;
      const peak = Math.exp(-Math.pow(d / 5, 2));
      out.push(
        <AbsoluteFill key={`ls${seg.start}`} style={{mixBlendMode: 'screen', background: `linear-gradient(${ang}deg, transparent ${pos - 22}%, ${P.steel} ${pos - 8}%, ${P.ice} ${pos}%, ${P.steel} ${pos + 8}%, transparent ${pos + 22}%)`, opacity: 0.9}} />,
      );
      out.push(<AbsoluteFill key={`lf${seg.start}`} style={{background: P.ice, opacity: 0.55 * peak, mixBlendMode: 'screen'}} />);
    }
  }
  // Montage: one dark impact frame on each 16th cut (no white strobing).
  if (f >= 1020 && f < 1065) {
    const seg = SEGS.find((s) => s.start === f);
    if (seg && f % 2 === 0) out.push(<AbsoluteFill key="imp" style={{background: P.black, opacity: 0.7}} />);
  }
  if (f >= 1072 && f < 1080) out.push(<AbsoluteFill key="pre" style={{background: P.black}} />);
  return <>{out}</>;
};

// ---------------------------------------------------------------- film texture

const Grain: React.FC<{f: number}> = ({f}) => (
  <svg width={540} height={960} style={{position: 'absolute', inset: 0, width: 1080, height: 1920, mixBlendMode: 'overlay', opacity: 0.22}}>
    <filter id="grain" x="0" y="0" width="1" height="1">
      <feTurbulence type="fractalNoise" baseFrequency={0.85} numOctaves={1} seed={f % 97} stitchTiles="stitch" />
      <feColorMatrix type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.55  0 0 0 0 0.6  0 0 0 1.4 -0.2" />
    </filter>
    <rect width={540} height={960} filter="url(#grain)" />
  </svg>
);

const Scanlines: React.FC = () => (
  <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(2,4,8,0.16) 0px, rgba(2,4,8,0.16) 2px, transparent 2px, transparent 5px)', mixBlendMode: 'multiply'}} />
);

const Vignette: React.FC = () => <AbsoluteFill style={{background: 'radial-gradient(ellipse 75% 62% at 50% 48%, transparent 55%, rgba(2,4,8,0.55) 100%)'}} />;

// ---------------------------------------------------------------- composition

export const Showcase: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: P.black}}>
      {SEGS.map((s, i) => (
        <Sequence key={`${s.clip}-${s.start}`} from={s.start} durationInFrames={s.end - s.start} layout="none">
          <Shot seg={s} idx={i} />
        </Sequence>
      ))}
      <Transitions f={f} />
      <Sequence from={T.logo.start} durationInFrames={T.durationInFrames - T.logo.start} layout="none">
        <Logo />
      </Sequence>
      <Grain f={f} />
      <Scanlines />
      <Vignette />
      {f >= T.logo.cutToBlack && <AbsoluteFill style={{background: '#000000'}} />}
    </AbsoluteFill>
  );
};
