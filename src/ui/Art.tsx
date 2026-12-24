// The game's painted artwork (public/art, rendered by art/build.py) and the pieces built on it: card
// pictures, corporation crests, resource tokens, worlds and medals. If a picture can't load (the
// single-file build has none, or the phone is offline), a drawn version takes its place.
import { lazy, memo, Suspense, useEffect, useId, useState } from 'react';
import type { Res } from '../engine/types';
import { CARDS, type CardDef } from '../engine/cards';
import type { Family } from '../engine/ma';
import { corpScene, hashStr, rng, sceneFor, type SceneKind } from './scene';
import { ResIcon } from './Icons';

const DrawnArt = lazy(() => import('./CardArt').then((m) => ({ default: m.CardArt })));

export const artUrl = (path: string) => `${import.meta.env.BASE_URL}art/${path}.webp`;

/** The painting for a card. Custom cards borrow one with the same subject, picked by their id. */
let pool: Map<SceneKind, string[]> | null = null;
export function artId(c: CardDef): string {
  if (c.set !== 'custom') return c.id;
  if (!pool) {
    pool = new Map();
    for (const x of Object.values(CARDS)) if (x.set !== 'custom' && x.type !== 'corp') { const k = sceneFor(x); pool.set(k, [...(pool.get(k) ?? []), x.id]); }
  }
  const like = pool.get(sceneFor(c)) ?? ['land-claim'];
  return like[hashStr(c.id) % like.length];
}

export const CardPicture = memo(function CardPicture({ card, className = 'card-pic' }: { card: CardDef; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Suspense fallback={null}><DrawnArt card={card} className={className} /></Suspense>;
  return <img src={artUrl(`cards/${artId(card)}`)} alt="" loading="lazy" decoding="async" draggable={false} className={className} onError={() => setFailed(true)} data-scene={card.type === 'corp' ? corpScene(card) : sceneFor(card)} />;
});

// ---------- corporation crests ----------
const METALS = [['#fbe3b0', '#d79a4e', '#7a4a1c'], ['#f4ede4', '#b9aea6', '#5f5650'], ['#ffd9b8', '#cf7d48', '#6e3518']];
const ENAMELS = [['#8f2f24', '#4a120f'], ['#1f6a78', '#0d3038'], ['#5b3a7c', '#28163c'], ['#3f6a34', '#182f16'], ['#8a5a16', '#41270a'], ['#33507e', '#141f38'], ['#7a2f56', '#36122a']];
/** Badge outlines on a 100-unit square: hexagon, shield, roundel, octagon, kite. */
const FORMS = [
  'M50 6 88 28v44L50 94 12 72V28Z', 'M14 14h72v36c0 24-17 38-36 45C31 88 14 74 14 50Z', 'M50 7a43 43 0 1 1 0 86 43 43 0 0 1 0-86Z',
  'M33 8h34l25 25v34L67 92H33L8 67V33Z', 'M50 5 90 42 50 95 10 42Z',
];

/** A house badge: metal rim, enamel field, and the corporation's monogram. Shape and colours come from its id. */
export const Crest = memo(function Crest({ card, className = 'crest' }: { card: CardDef; className?: string }) {
  const u = useId().replace(/[^a-zA-Z0-9]/g, '');
  const r = rng(hashStr(`crest-${card.id}`));
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const form = pick(FORMS), metal = pick(METALS), enamel = pick(ENAMELS), rays = 6 + Math.floor(r() * 4) * 2, kite = form === FORMS[4];
  const mono = card.name.split(/[\s-]+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).join('').slice(0, 3) || card.name[0];
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${u}m`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={metal[0]} /><stop offset="0.5" stopColor={metal[1]} /><stop offset="1" stopColor={metal[2]} /></linearGradient>
        <radialGradient id={`${u}e`} cx="42%" cy="30%" r="80%"><stop offset="0" stopColor={enamel[0]} /><stop offset="1" stopColor={enamel[1]} /></radialGradient>
        <clipPath id={`${u}c`}><path d={form} transform="translate(9 9) scale(0.82)" /></clipPath>
      </defs>
      <path d={form} fill={`url(#${u}m)`} stroke="#1a0f0c" strokeWidth="2.4" />
      <path d={form} transform="translate(9 9) scale(0.82)" fill={`url(#${u}e)`} stroke="#1a0f0c" strokeWidth="1.8" />
      <g clipPath={`url(#${u}c)`} stroke={metal[0]} strokeOpacity="0.16" strokeWidth="5">
        {Array.from({ length: rays }, (_, i) => { const a = (i / rays) * Math.PI * 2 + 0.2; return <path key={i} d={`M50 50L${50 + Math.cos(a) * 60} ${50 + Math.sin(a) * 60}`} />; })}
      </g>
      <text x="50" y={kite ? 47 : 51} dy="0.36em" textAnchor="middle" fontFamily="var(--display)" fontWeight="700" fontSize={mono.length > 2 ? 27 : mono.length > 1 ? 35 : 45}
        fill={`url(#${u}m)`} stroke="#1a0f0c" strokeWidth="2.6" paintOrder="stroke" strokeLinejoin="round">{mono}</text>
    </svg>
  );
});

// ---------- tokens and worlds ----------
/** A modelled resource token; the small drawn glyph stands in if it can't load. */
export function Token({ r, size = 30 }: { r: Res; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <ResIcon r={r} size={Math.round(size * 0.7)} />;
  return <img src={artUrl(`tokens/${r}`)} alt="" width={size} height={size} className="token" draggable={false} onError={() => setFailed(true)} />;
}

/**
 * A picture inside an SVG (the globe, tiles). SVG images don't reliably report a failed load, so an
 * ordinary image tries the same address first-hand; if that fails, the plain shapes behind it show.
 */
export function SvgPic({ path, ...at }: { path: string; x: number; y: number; width: number; height: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const probe = new Image();
    probe.onerror = () => setFailed(true);
    probe.src = artUrl(path);
    return () => { probe.onerror = null; };
  }, [path]);
  return failed ? null : <image href={artUrl(path)} {...at} />;
}

/** A picture that simply disappears if it can't load. */
export function Pic({ path, className, size }: { path: string; className?: string; size?: number }) {
  return <img src={artUrl(path)} alt="" className={className} width={size} height={size} loading="lazy" draggable={false} onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />;
}

// ---------- milestone and award medals ----------
const FAMILY_GLYPH: Record<Family, React.ReactNode> = {
  tiles: <path d="M12 6.4 16.8 9.2v5.6L12 17.6 7.2 14.8V9.2Z" />,
  tags: <path d="M6.6 11.4 11.8 6.6h5.4v5.4l-5 5Z M15 8.8a.9.9 0 1 0 0 .1Z" fillRule="evenodd" />,
  cards: <path d="M7.4 8.6 13.6 7l2.6 9-6.2 1.7Z M15 6.6l2.4.8-1.4 5Z" />,
  production: <path d="M12 6.6a5.4 5.4 0 0 1 5.2 4H15a3.3 3.3 0 0 0-5.6-1.2L11 11H6.6V6.6l1.4 1.3A5.4 5.4 0 0 1 12 6.6Zm-5.2 6.8H9a3.3 3.3 0 0 0 5.6 1.2L13 13h4.4v4.4L16 16.1a5.4 5.4 0 0 1-9.2-2.7Z" />,
  resources: <path d="M12 6 16.4 11 12 18 7.6 11Z" />,
  tr: <path d="M12 6.4 17.4 12h-3.2v5.2H9.8V12H6.6Z" />,
};

/** Milestones are struck plaques, awards are ribboned medals; both wear their owner's colour. */
export function Medal({ kind, family, owner, size = 30 }: { kind: 'milestone' | 'award'; family: Family; owner?: string; size?: number }) {
  const u = useId().replace(/[^a-zA-Z0-9]/g, '');
  const ink = owner ? '#fff6e6' : '#3b1d0e';
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className="medal" aria-hidden="true">
      <defs>
        <linearGradient id={`${u}g`} x1="0" y1="0" x2="1" y2="1">
          {kind === 'milestone' ? <><stop offset="0" stopColor="#ffd9b4" /><stop offset="0.5" stopColor="#d38450" /><stop offset="1" stopColor="#7d4020" /></> : <><stop offset="0" stopColor="#fff0c4" /><stop offset="0.5" stopColor="#e3ad48" /><stop offset="1" stopColor="#8a5a14" /></>}
        </linearGradient>
      </defs>
      {kind === 'award' && <path d="M7.4 14.5 5 22.6l3.6-1.4L10.8 24l1.2-6 1.2 6 2.2-2.8 3.6 1.4-2.4-8.1Z" fill={owner ?? '#7a3a2c'} stroke="#1a0f0c" strokeWidth="0.7" strokeLinejoin="round" />}
      {kind === 'milestone'
        ? <path d="M12 1.2 22 6.6v10.8L12 22.8 2 17.4V6.6Z" fill={`url(#${u}g)`} stroke="#1a0f0c" strokeWidth="0.9" />
        : <circle cx="12" cy="12" r="10" fill={`url(#${u}g)`} stroke="#1a0f0c" strokeWidth="0.9" transform="translate(1.2 0) scale(0.9)" />}
      {kind === 'milestone'
        ? <path d="M12 3.6 19.8 7.9v8.2L12 20.4 4.2 16.1V7.9Z" fill={owner ?? 'rgba(255,240,220,0.32)'} />
        : <circle cx="12" cy="10.8" r="6.9" fill={owner ?? 'rgba(255,248,226,0.34)'} />}
      <g fill={ink} transform={kind === 'award' ? 'translate(0 -1.2)' : undefined}>{FAMILY_GLYPH[family]}</g>
    </svg>
  );
}
