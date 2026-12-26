/**
 * The LostPolygon logo resolve (18–20 s). The ORIGINAL logo, cut along its own facets
 * (scripts/showcase-logo-shards.py): the shards fly in through 3D space, lock together on
 * the beat at 19.0 s, and hand over to the unaltered full image. Then the blue rim, a silver
 * light sweep, particles, the studio name, a CRT glitch and a deliberate cut to black.
 */
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Img, cancelRender, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import SH from './logo-shards.json';
import T from './timeline.json';

const P = {black: '#020408', midnight: '#081424', navy: '#142C49', steel: '#548DA8', ice: '#D1E4EC'};
const L = T.logo;
const SIZE = 1180; // on-screen logo size (px)
const CX = 540, CY = 860; // logo centre on screen
const K = SIZE / SH.size[0];
const LOGO = staticFile('showcase/logo-alpha.png');

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const outCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const outQuint = (t: number) => 1 - Math.pow(1 - t, 5);

// Arrival order: from the centre outward, with jitter; the crack's chips last.
const centre = [SH.size[0] / 2, SH.size[1] * 0.48];
const shards = SH.shards.map((s, i) => {
  const dx = s.c[0] - centre[0], dy = s.c[1] - centre[1];
  const r = Math.hypot(dx, dy);
  return {...s, i, r, ang: Math.atan2(dy, dx)};
});
const maxR = Math.max(...shards.map((s) => s.r));
const ASSEMBLE = L.impact - 4 - L.assembleFrom; // all locked 4 frames before the impact
const plan = shards.map((s) => {
  const h1 = hash(s.i + 1), h2 = hash(s.i + 2), h3 = hash(s.i + 3), h4 = hash(s.i + 4);
  const order = 0.7 * (s.r / maxR) + 0.3 * h1;
  const arrive = L.assembleFrom + 12 + order * (ASSEMBLE - 12); // frame it locks
  const flight = 26 + h2 * 16;
  const dist = 700 + h3 * 900;
  return {
    s,
    arrive,
    flight,
    from: {x: Math.cos(s.ang) * dist + (h4 - 0.5) * 300, y: Math.sin(s.ang) * dist + (h1 - 0.5) * 300, z: -1400 + h2 * 1900, rx: (h3 - 0.5) * 540, ry: (h4 - 0.5) * 540, rz: (h1 - 0.5) * 360},
  };
});

let fontReady: Promise<void> | null = null;
const loadFont = () => {
  if (!fontReady) {
    const face = new FontFace('LostPolygon Title', `url(${staticFile('fonts/ibm-plex-sans-latin-600-normal.woff2')}) format('woff2')`, {weight: '600'});
    fontReady = face.load().then((f) => {
      document.fonts.add(f);
    });
  }
  return fontReady;
};

const Particles: React.FC<{f: number}> = ({f}) => {
  // Drifting dust before the impact, a burst outward at it.
  const out: React.ReactNode[] = [];
  for (let i = 0; i < 90; i++) {
    const h = (k: number) => hash(i * 13 + k);
    let x: number, y: number, a: number, sz: number;
    if (f < L.impact) {
      x = h(1) * 1080 + Math.sin(f * 0.02 + i) * 20;
      y = ((h(2) * 2200 - (f - L.start) * (0.6 + h(3) * 1.4)) % 2200 + 2200) % 2200 - 140;
      a = 0.25 + 0.35 * h(4);
      sz = 2 + Math.floor(h(5) * 3);
    } else {
      const d = f - L.impact;
      const ang = h(6) * Math.PI * 2;
      const sp = 10 + h(7) * 34;
      const tr = sp * (1 - Math.exp(-d / 12)) * 12;
      x = CX + Math.cos(ang) * (120 + tr);
      y = CY + Math.sin(ang) * (120 + tr) + d * d * 0.03;
      a = Math.exp(-d / (18 + h(8) * 20));
      sz = 2 + Math.floor(h(5) * 4);
    }
    out.push(<div key={i} style={{position: 'absolute', left: x, top: y, width: sz, height: sz, background: i % 3 ? P.ice : P.steel, opacity: a, boxShadow: `0 0 ${sz * 2}px ${P.steel}`}} />);
  }
  return <>{out}</>;
};

export const Logo: React.FC = () => {
  const lf = useCurrentFrame();
  const f = lf + L.start;
  const [handle] = useState(() => delayRender('logo font'));
  useEffect(() => {
    loadFont()
      .then(() => continueRender(handle))
      .catch((e) => cancelRender(e));
  }, [handle]);

  const assembled = f >= L.impact;
  const d = f - L.impact;
  // Camera on the logo: slow drift in during the assembly, a punch at the impact, a slow push after.
  const camScale = assembled ? 1 + 0.07 * Math.exp(-d / 6) + 0.0009 * d : 0.94 + 0.06 * outCubic(clamp01((f - L.start) / (L.impact - L.start)));
  const shake = assembled ? 12 * Math.exp(-d / 5) : 0;
  const sx = (hash(f * 3.3) - 0.5) * 2 * shake, sy = (hash(f * 5.1) - 0.5) * 2 * shake;
  // Glitch before the cut: horizontal slices and a split.
  const glitch = f >= L.glitch && f < L.cutToBlack;
  const ca = assembled ? 9 * Math.exp(-d / 4) + (glitch ? 14 : 0) : 0;
  const rim = assembled ? 0.55 + 0.45 * Math.exp(-d / 10) : 0;

  const logoBox: React.CSSProperties = {position: 'absolute', left: CX - SIZE / 2, top: CY - SIZE / 2, width: SIZE, height: SIZE};
  const full = (extra: React.CSSProperties = {}) => <Img src={LOGO} style={{...logoBox, ...extra}} />;

  // Text: tracking closes in, letters resolve from blur, a CRT flicker.
  const tt = clamp01((f - L.text) / 26);
  const text = 'LOSTPOLYGON STUDIOS';
  const flick = f >= L.text && f < L.text + 30 && hash(f * 9.1) > 0.82 ? 0.55 : 1;

  return (
    <AbsoluteFill style={{background: P.black}}>
      {/* Cold haze behind the face */}
      <AbsoluteFill style={{background: `radial-gradient(ellipse 60% 40% at 50% 44%, ${P.navy} 0%, ${P.midnight} 45%, ${P.black} 100%)`, opacity: 0.5 + 0.4 * clamp01((f - L.start) / 40) + (assembled ? 0.4 * Math.exp(-d / 12) : 0)}} />
      <AbsoluteFill style={{transform: `translate(${sx}px, ${sy}px) scale(${camScale})`, transformOrigin: `${CX}px ${CY}px`}}>
        {!assembled ? (
          <AbsoluteFill>
            {plan.map((p) => {
              const t = clamp01((f - (p.arrive - p.flight)) / p.flight);
              if (t <= 0) return null;
              const e = outQuint(t);
              const r = 1 - e;
              const ox = p.s.c[0] * K, oy = p.s.c[1] * K;
              const poly = p.s.pts.map(([x, y]) => `${(x * K).toFixed(1)}px ${(y * K).toFixed(1)}px`).join(', ');
              const near = t >= 1;
              return (
                <div
                  key={p.s.i}
                  style={{
                    ...logoBox,
                    clipPath: `polygon(${poly})`,
                    transformOrigin: `${ox}px ${oy}px`,
                    // Perspective projected by hand (2D transforms only): depth -> scale, tumble -> axis squash.
                    transform: (() => {
                      const z = p.from.z * r;
                      const k = 1400 / (1400 - Math.min(z, 900));
                      const tx = (ox + p.from.x * r - SIZE / 2) * k - (ox - SIZE / 2);
                      const ty = (oy + p.from.y * r - SIZE / 2) * k - (oy - SIZE / 2);
                      const cx = Math.cos((p.from.ry * r * Math.PI) / 180), cy = Math.cos((p.from.rx * r * Math.PI) / 180);
                      const sx = Math.sign(cx || 1) * Math.max(0.04, Math.abs(cx)), sy = Math.sign(cy || 1) * Math.max(0.04, Math.abs(cy));
                      return `translate(${tx}px, ${ty}px) scale(${k}) rotate(${p.from.rz * r}deg) scale(${sx}, ${sy})`;
                    })(),
                    opacity: clamp01(t * 3) * (near ? 1 : 0.75 + 0.25 * e),
                    backgroundImage: `url(${LOGO})`,
                    backgroundSize: `${SIZE}px ${SIZE}px`,
                  }}
                />
              );
            })}
            {/* Cold light on the shards in flight, fading as they lock */}
            <AbsoluteFill style={{background: `radial-gradient(ellipse 45% 35% at ${CX}px ${CY}px, ${P.steel}, transparent)`, mixBlendMode: 'screen', opacity: 0.35 * (1 - clamp01((f - L.assembleFrom) / (L.impact - L.assembleFrom)))}} />
          </AbsoluteFill>
        ) : (
          <>
            {/* Blue rim around the silhouette */}
            {full({filter: `drop-shadow(0 0 ${10 + 26 * rim}px ${P.steel}) drop-shadow(0 0 4px ${P.ice})`, opacity: 0.9})}
            {ca > 0.5 && full({transform: `translateX(${ca}px)`, mixBlendMode: 'screen', opacity: 0.5, filter: 'sepia(1) hue-rotate(170deg) saturate(4)'})}
            {ca > 0.5 && full({transform: `translateX(${-ca}px)`, mixBlendMode: 'screen', opacity: 0.35, filter: 'sepia(1) hue-rotate(320deg) saturate(2)'})}
            {/* The original, unaltered */}
            {full()}
            {/* Silver light sweep across the facets */}
            <div
              style={{
                ...logoBox,
                WebkitMaskImage: `url(${LOGO})`,
                WebkitMaskSize: '100% 100%',
                maskImage: `url(${LOGO})`,
                maskSize: '100% 100%',
                mixBlendMode: 'screen',
                background: `linear-gradient(115deg, transparent ${-40 + d * 2.4}%, rgba(209,228,236,0.85) ${-28 + d * 2.4}%, transparent ${-16 + d * 2.4}%)`,
              }}
            />
            {glitch &&
              [0, 1, 2, 3].map((k) => {
                const y = hash(f * 2 + k) * SIZE;
                const h = 14 + hash(f * 3 + k) * 60;
                return <div key={k} style={{...logoBox, clipPath: `inset(${y}px 0 ${SIZE - y - h}px 0)`, transform: `translateX(${(hash(f + k * 7) - 0.5) * 90}px)`}}><Img src={LOGO} style={{width: SIZE, height: SIZE}} /></div>;
              })}
          </>
        )}
      </AbsoluteFill>
      {/* Impact: an ice flash and a shock ring */}
      {assembled && d < 14 && <AbsoluteFill style={{background: P.ice, opacity: 0.75 * Math.exp(-d / 2.5), mixBlendMode: 'screen'}} />}
      {assembled && d < 30 && (
        <div style={{position: 'absolute', left: CX, top: CY, width: 0, height: 0}}>
          <div style={{position: 'absolute', left: -(80 + d * 34), top: -(80 + d * 34), width: 2 * (80 + d * 34), height: 2 * (80 + d * 34), borderRadius: '50%', border: `${Math.max(1, 10 - d * 0.3)}px solid ${P.ice}`, opacity: Math.exp(-d / 9), boxShadow: `0 0 40px ${P.steel}`}} />
        </div>
      )}
      <Particles f={f} />
      {f >= L.text && (
        <div style={{position: 'absolute', left: 0, right: 0, top: CY + SIZE * 0.4, textAlign: 'center', whiteSpace: 'nowrap', fontFamily: '"LostPolygon Title", "IBM Plex Sans", sans-serif', fontWeight: 600, fontSize: 52, color: P.ice, letterSpacing: `${0.5 - 0.3 * outCubic(tt)}em`, opacity: outCubic(tt) * flick, filter: `blur(${(1 - outCubic(tt)) * 10}px)`, textShadow: `0 0 18px ${P.steel}, 0 0 4px ${P.ice}`, transform: glitch ? `translateX(${(hash(f) - 0.5) * 30}px)` : undefined, paddingLeft: '0.2em'}}>
          {text}
        </div>
      )}
    </AbsoluteFill>
  );
};
