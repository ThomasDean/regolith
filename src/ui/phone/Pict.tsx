// Small pictures the phone table is built from: one component that draws any thing the game
// counts (tags, resources, production, tiles, kinds of card), and the wooden pieces.
import type { CardRes, Res, Tag, TileKind } from '../../engine/types';
import { Token } from '../Art';
import { TagIcon, TrIcon } from '../Icons';
import { CardResGlyph, OceanGlyph, OxyGlyph, TempGlyph, TileGlyph, VenusGlyph } from '../Symbols';
import { signed } from '../format';
import type { Gain, PicKey } from './facts';

const HEX = 'M12 2.2 20.6 7v10L12 21.8 3.4 17V7Z';
/** A pointed hexagon around (x, y). */
const hex = (x: number, y: number, r: number) => {
  const w = r * 0.866;
  return `M${x} ${y - r} ${x + w} ${y - r / 2}v${r}L${x} ${y + r} ${x - w} ${y + r / 2}v${-r}Z`;
};
const INK = '#1a0f0c';
const LAND = { fill: '#c98a55', stroke: INK, strokeWidth: 1.1 };
const SEA = { fill: '#3f93b8', stroke: INK, strokeWidth: 1.1 };
const WAVE = (x: number, y: number) => <path d={`M${x - 3} ${y}q1.5-1.6 3 0t3 0`} fill="none" stroke="#dff6ff" strokeWidth="1.2" strokeLinecap="round" />;

const TILES: Record<string, React.ReactNode> = {
  coast: <><path d={hex(8, 13.6, 6.4)} {...LAND} /><path d={hex(16.6, 9, 5.4)} {...SEA} />{WAVE(16.6, 9.4)}</>,
  inland: <><path d={hex(8.6, 13.4, 6.8)} {...LAND} /><path d={hex(17.6, 7.4, 4.4)} {...SEA} opacity="0.55" /><path d="M13.6 3.4l8 8" stroke="#ff8f70" strokeWidth="1.9" strokeLinecap="round" /></>,
  south: <><circle cx="12" cy="12" r="9.6" fill="#7c4322" stroke={INK} strokeWidth="1.1" /><path d="M2.4 12a9.6 9.6 0 0 0 19.2 0Z" fill="#edb951" /><path d="M2.4 12h19.2" stroke={INK} strokeWidth="1.1" /><path d={hex(12, 16.4, 3.4)} fill="#fff6e6" stroke={INK} strokeWidth="1" /></>,
  edge: <><circle cx="11" cy="12" r="9" fill="#7c4322" stroke={INK} strokeWidth="1.1" /><circle cx="11" cy="12" r="9" fill="none" stroke="#edb951" strokeWidth="1.6" strokeDasharray="2.6 2" /><path d={hex(18.6, 12, 4)} fill="#fff6e6" stroke={INK} strokeWidth="1" /></>,
  volcano: <><path d={HEX} {...LAND} /><path d="M6.6 16.6 10.6 9h2.8l4 7.6Z" fill="#4a1d14" /><path d="M10.2 9.6 12 7.2l1.8 2.4-.7 3-1.1-1.4-1 1.8Z" fill="#ff8a3c" /></>,
  group: <><path d={hex(7.2, 9, 5)} fill="#edb951" stroke={INK} strokeWidth="1.1" /><path d={hex(16.4, 9, 5)} fill="#edb951" stroke={INK} strokeWidth="1.1" /><path d={hex(11.8, 16.8, 5)} fill="#ffdf9a" stroke={INK} strokeWidth="1.1" /></>,
  near: <><path d={hex(8, 13.6, 6.4)} fill="#b58a5a" stroke={INK} strokeWidth="1.1" /><path d="m8 9.8 1.2 2.4 2.7.3-2 1.8.6 2.6L8 15.6l-2.5 1.3.6-2.6-2-1.8 2.7-.3Z" fill="#fff6e6" /><path d={hex(17, 8.8, 5)} fill="#fff6e6" stroke={INK} strokeWidth="1.1" /></>,
};
const CARD_BAND: Record<string, string> = { green: '#4d8a3f', blue: '#2f6ca6', event: '#c4472f', req: '#c9793f', 20: '#8a6a2a', 10: '#8a6a2a' };

function CardPict({ kind, size }: { kind: string; size: number }) {
  const n = Number(kind);
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <rect x="4.5" y="1.5" width="15" height="21" rx="2.4" fill="#f4eadb" stroke={INK} strokeWidth="1.2" />
      <rect x="6.4" y="3.6" width="11.2" height="7" rx="1" fill={CARD_BAND[kind] ?? '#7d5530'} />
      {n ? <text x="12" y="19.6" textAnchor="middle" fontSize="8.4" fontWeight="800" fill="#3b1d0e" fontFamily="var(--display)">{n === 10 ? '≤10' : '20+'}</text>
        : kind === 'req' ? <path d="M8 15.8l2.8 2.8 5.2-5.6" fill="none" stroke="#b8321f" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          : <path d="M7.4 14h9.2M7.4 17h6.4" stroke="#8c7464" strokeWidth="1.5" strokeLinecap="round" />}
    </svg>
  );
}

/** Any thing the game counts, by its picture name (see PicKey). */
export function Pict({ p, size = 20 }: { p: PicKey; size?: number }) {
  const i = p.indexOf('-');
  const kind = i < 0 ? p : p.slice(0, i), what = i < 0 ? '' : p.slice(i + 1);
  let art: React.ReactNode;
  if (kind === 'tag') art = <TagIcon tag={what as Tag} size={size} title={`${what} tag`} />;
  else if (kind === 'res') art = <Token r={what as Res} size={Math.round(size * 1.12)} />;
  else if (kind === 'prod') art = <span className="pict-prod">{what === 'any' ? <span className="pict-q">★</span> : <Token r={what as Res} size={Math.round(size * 0.92)} />}</span>;
  else if (kind === 'cres') art = <CardResGlyph rtype={what as CardRes} size={size} />;
  else if (kind === 'card') art = <CardPict kind={what} size={size} />;
  else if (kind === 'tile') art = TILES[what] ? <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">{TILES[what]}</svg> : <TileGlyph tile={what as TileKind} size={size} />;
  else if (p === 'tr') art = <TrIcon size={size} />;
  else if (p === 'temp') art = <TempGlyph size={size} />;
  else if (p === 'oxy') art = <OxyGlyph size={size} />;
  else if (p === 'ocean') art = <OceanGlyph size={size} />;
  else if (p === 'venus') art = <VenusGlyph size={size} />;
  else if (p === 'colony') art = <Cube color="#e9ddc8" size={size} />;
  else if (p === 'delegate') art = <Figure color="#e9ddc8" size={size} />;
  else if (p === 'fleet') art = <Ship color="#e9ddc8" size={size} />;
  else art = <span className="pict-q" style={{ width: size, height: size, fontSize: size * 0.7 }}>?</span>;
  return <span className="pict" style={{ width: size, height: size }} aria-hidden="true">{art}</span>;
}

/** An amount beside its picture: −1 [TR]. */
export function GainView({ g, size = 18 }: { g: Gain; size?: number }) {
  return <span className={`pt-gain ${g.n < 0 ? 'down' : 'up'}`} title={`${signed(g.n)} ${g.label}`}>{signed(g.n).replace('-', '−')}<Pict p={g.pic} size={size} /></span>;
}

// ---------- pieces ----------
/** A player cube, as on the physical board. */
export function Cube({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <svg viewBox="0 0 20 22" width={size * 0.91} height={size} aria-hidden="true">
      <path d="M10 1 19 6v10l-9 5-9-5V6Z" fill={color} stroke={INK} strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M10 11 19 6v10l-9 5Z" fill="rgba(0,0,0,.36)" /><path d="M10 1 19 6l-9 5-9-5Z" fill="rgba(255,255,255,.3)" />
    </svg>
  );
}

/** A trade fleet. `out` is one that has already flown this generation. */
export function Ship({ color, size = 26, out }: { color: string; size?: number; out?: boolean }) {
  return (
    <svg viewBox="0 0 24 26" width={size * 0.92} height={size} aria-hidden="true" className={out ? 'pt-out' : undefined}>
      <path d="M12 1.5c3.2 2.6 4.5 6.2 4.5 10.5l4 4v4.5l-5.5-2.5H9l-5.5 2.5V16l4-4c0-4.3 1.3-7.9 4.5-10.5Z" fill={color} stroke="#0d090c" strokeWidth="1" />
      <circle cx="12" cy="9.5" r="2.2" fill="#1a1013" /><path d="M9.5 19.5h5L12 25Z" fill="#edb951" />
    </svg>
  );
}

/** A delegate. The party leader stands taller, under a star; a chairman wears a crown on his party's colour. */
export function Figure({ color, size = 23, lead, crown }: { color: string; size?: number; lead?: boolean; crown?: string }) {
  return (
    <svg viewBox="0 0 22 27" width={size * 0.815} height={size} aria-hidden="true">
      {lead && <path d="m11 0 1.3 2.7 3 .4-2.2 2 .6 2.9L11 6.6 8.3 8l.6-2.9-2.2-2 3-.4Z" fill="#edb951" />}
      {crown && <path d="M5.5 6.5 5 1.2l3 2.4L11 .2l3 3.4 3-2.4-.5 5.3Z" fill="#edb951" stroke={INK} strokeWidth="0.7" />}
      <circle cx="11" cy="11.5" r="4.2" fill={color} stroke={INK} strokeWidth="0.9" />
      <path d="M3 26v-5c0-3.5 3.6-4.7 8-4.7s8 1.2 8 4.7v5Z" fill={color} stroke={INK} strokeWidth="0.9" />
      {crown && <path d="M2 23.5h18V27H2Z" fill={crown} stroke={INK} strokeWidth="0.7" />}
    </svg>
  );
}

export const Chevron = ({ d }: { d: 'up' | 'down' | 'left' }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d={{ up: 'M2 11l6-6 6 6', down: 'M2 5l6 6 6-6', left: 'M11 2 5 8l6 6' }[d]} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
