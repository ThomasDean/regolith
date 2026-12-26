// Hedgerow's small signs, drawn as cut gouache with a pen line. Every sign has its own outline, so none
// depends on colour alone. All are 24 x 24, sized with `size` (default 1.25em, so they sit in text).
import type { ReactNode } from 'react';
import { LAYERS, type Forage, type Hour, type Kin, type Layer } from '../../engine/types';

export interface IconProps {
  /** width and height: a number of pixels or any CSS length. Default 1.25em */
  size?: number | string;
  /** says what it is to a screen reader; leave out when words beside it already do */
  label?: string;
  className?: string;
}
const INK = 'var(--h-ink)', CREAM = '#fff8e8';
const line = { fill: 'none', stroke: INK, strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const shape = { stroke: INK, strokeWidth: 1.4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

function Svg({ size = '1.25em', label, className, kind, children, box = 24 }: IconProps & { kind: string; children: ReactNode; box?: number }) {
  return (
    <svg viewBox={`0 0 ${box} ${box}`} width={size} height={size} className={`h-icon h-${kind}${className ? ` ${className}` : ''}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {children}
    </svg>
  );
}

const FORAGE_ART: Record<Forage | 'any', ReactNode> = {
  // a pair of haws under a leaf
  berry: (
    <>
      <path d="M12.6 3.2C10.4 5.4 8.6 7.6 7.8 10M12.6 3.2c1.8 2.4 3 4.8 3.4 7.6" {...line} />
      <path d="M12.8 3.4c2-2 5-2.4 8.2-1.2-1.2 3-4 4.4-8.2 1.2z" fill="#7f9a4a" {...shape} strokeWidth={1.2} />
      <circle cx="16.4" cy="15" r="4.9" fill="#a92a22" {...shape} />
      <circle cx="7.6" cy="15.4" r="5.6" fill="#cc392c" {...shape} />
      <path d="M6.4 20.6l1.2-1.2 1.2 1.2M15.4 19.5l1-1 1 1" {...line} strokeWidth={1.1} />
      <path d="M4.6 13.6c.5-1 1.3-1.7 2.3-1.9" fill="none" stroke="#ffd9c8" strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  // one plump striped seed, point up
  seed: (
    <>
      <path d="M12 1.8c5 4.6 7.4 9.2 6.6 14-.6 3.8-3.2 6.2-6.6 6.2s-6-2.4-6.6-6.2C4.6 11 7 6.4 12 1.8z" fill="#e0a838" {...shape} />
      <path d="M12 6c.9 4.400.9 9.2 0 13.6M8.7 9.6c-.8 3.2-.7 6.400.4 9M15.3 9.6c.8 3.200.7 6.4-.4 9" fill="none" stroke="#7a4c1c" strokeWidth="1.35" strokeLinecap="round" />
      <path d="M8 10.6c.5-1.6 1.3-3 2.3-4.3" fill="none" stroke="#fff0c0" strokeWidth="1.2" strokeLinecap="round" />
    </>
  ),
  // a curled caterpillar
  grub: (
    <>
      <path d="M17.6 6.6C13 2.6 5.2 5.4 5 12.2c-.2 6.6 7.4 9.4 12.2 5.6" fill="none" stroke={INK} strokeWidth="7.6" strokeLinecap="round" />
      <path d="M17.6 6.6C13 2.6 5.2 5.4 5 12.2c-.2 6.6 7.4 9.4 12.2 5.6" fill="none" stroke="#9fbf5a" strokeWidth="5" strokeLinecap="round" />
      <path d="M12.6 2.9l.2 4.3M7.6 4.8l2.2 3.6M3.3 9l4 1.8M2.9 14.6l4.2-1M6 19.4l2.7-3.2M11.2 21.7l.8-4.3" fill="none" stroke="#5d7a2c" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="18.4" cy="7" r="3.3" fill="#7a3f24" {...shape} strokeWidth={1.2} />
      <circle cx="19.4" cy="6.4" r=".8" fill={CREAM} />
    </>
  ),
  // one of each, held together
  any: (
    <>
      <path d="M12 12.5V9M12 12.5l-3.4 2M12 12.5l3.4 2" {...line} strokeWidth={1.8} />
      <circle cx="12" cy="6.2" r="4.5" fill="#cc392c" {...shape} />
      <path d="M2.6 20.8c-1-4.8 1.6-7.8 7-7.8 1.2 5-1.6 8.4-7 7.8z" fill="#e0a838" {...shape} />
      <path d="M21.3 14.8c-2.6-2.6-7-.8-6.7 2.700.2 3 3.6 4.2 6 2.5" fill="none" stroke={INK} strokeWidth="4.8" strokeLinecap="round" />
      <path d="M21.3 14.8c-2.6-2.6-7-.8-6.7 2.700.2 3 3.6 4.2 6 2.5" fill="none" stroke="#9fbf5a" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
};
/** A forage: haws, a striped seed, a curled grub, or `any` (one of each on a stalk). */
export const ForageIcon = ({ kind, ...p }: IconProps & { kind: Forage | 'any' }) => <Svg kind="forage" {...p}>{FORAGE_ART[kind]}</Svg>;

/** Each kin's colour, for borders and tints. The mark's shape says the same thing. */
export const KIN_COLOR: Record<Kin, string> = { singer: '#a8483a', finch: '#94691a', climber: '#4a6f34', strider: '#46587a', hunter: '#6a3a5c' };
const KIN_ART: Record<Kin, [patch: string, glyph: ReactNode]> = {
  // round patch: an open bill, singing
  singer: ['M12 1.3c6.2-.2 10.7 4.5 10.7 10.6S18.2 22.7 12 22.7 1.3 18 1.3 12 5.8 1.5 12 1.3z', <><path d="M3.8 17.6C3.4 11 6.2 7.4 10 7.4c1.6 0 2.900.6 3.8 1.6l4.4-2.6-3 5 3.4 2.2-5 .6c-.8 2-1.8 3-1.6 5.2z" fill={CREAM} /><circle cx="10" cy="11" r="1.05" fill="var(--kin)" /><path d="M17.2 4.2c1.600.5 2.7 1.5 3.3 3M18.9 15.8c1-.8 1.5-1.7 1.7-2.8" fill="none" stroke={CREAM} strokeWidth="1.5" strokeLinecap="round" /></>],
  // squarish patch: a head that is mostly bill
  finch: ['M4.4 2h15.2C21.3 2 22 2.9 22 4.4v15.2c0 1.6-.8 2.4-2.4 2.4H4.4C2.8 22 2 21.2 2 19.6V4.4C2 2.8 2.8 2 4.4 2z', <><path d="M3.8 18.8C3 10.6 5.8 6 10.2 6c2 0 3.500.7 4.6 1.9l6 5.1-6.2 2.4c-.7 1.4-1.5 2-1.4 3.4z" fill={CREAM} /><path d="M14.2 8.4c-.7 2.3-.5 4.700.4 6.9M14 11.9l6.6 1.1" fill="none" stroke="var(--kin)" strokeWidth="1.2" strokeLinecap="round" /><circle cx="10.3" cy="10.4" r="1.15" fill="var(--kin)" /></>],
  // tall patch: a bird braced on a trunk
  climber: ['M12 1c4.8 0 8.3 1.7 8.3 6.5v9C20.3 21.3 16.8 23 12 23s-8.3-1.7-8.3-6.5v-9C3.7 2.7 7.2 1 12 1z', <><path d="M15.7 1.7c.5 7 .5 13.7 0 20.6h2.2c1.6-1.1 2.4-3 2.4-5.8v-9c0-2.8-.8-4.7-2.4-5.8z" fill={CREAM} opacity=".6" /><path d="M16.2 8.9l-3.6-2.7C10.4 4.3 7.4 5.5 6.9 8.5c-.5 3.2-.2 6 .8 8.3l5.9 5.1-.9-4.4c1.5-2.4 1.5-5 .3-7.2z" fill={CREAM} /><circle cx="10.2" cy="8" r="1" fill="var(--kin)" /><path d="M8.9 11.4c.2 2.4 1 4.3 2.7 6" fill="none" stroke="var(--kin)" strokeWidth="1.2" strokeLinecap="round" /><path d="M12.7 12.6l3.2-.8M12.5 15.5l3.400.3" stroke={CREAM} strokeWidth="1.3" strokeLinecap="round" /></>],
  // broad patch: a footprint
  strider: ['M6.6 2.6h10.8L23 12l-5.6 9.4H6.6L1 12z', <path d="M12 18.5V5.6M12 14.5L6.7 8.2M12 14.5l5.3-6.3M12 18.3l-1.6 2" fill="none" stroke={CREAM} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />],
  // diamond patch: wings held wide
  hunter: ['M12 .8C14.6 4 20 9.4 23.2 12 20 14.6 14.6 20 12 23.2 9.4 20 4 14.600.8 12 4 9.4 9.4 4 12 .8z', <path d="M2.7 12.3C5 8.9 8.2 8.3 10.6 10l.2-2.2L12 6.6l1.2 1.200.2 2.2c2.4-1.7 5.6-1.1 7.9 2.3-2.6-.6-5 0-6.9 1.9l1.3 4.3-1.9-.9L12 18.9l-1.8-1.3-1.900.9 1.3-4.3c-1.9-1.9-4.3-2.5-6.9-1.9z" fill={CREAM} />],
};
/** A kin's mark. Each has its own patch: singer round, finch square, climber tall, strider six-sided, hunter diamond. */
export const KinIcon = ({ kin, ...p }: IconProps & { kin: Kin }) => (
  <Svg kind="kin" {...p}><g style={{ ['--kin' as string]: KIN_COLOR[kin] }}><path d={KIN_ART[kin][0]} fill="var(--kin)" stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />{KIN_ART[kin][1]}</g></Svg>
);

/** The colour of each hour's light, strong enough for a border. */
export const HOUR_COLOR: Record<Hour, string> = { dawn: '#d9776a', day: '#d99a1e', dusk: '#6a4a78' };
const HEDGE = 'M1.5 21.5v-3.3c1-1.2 2.3-1.3 3.4-.4 1-1.6 2.9-1.8 4.1-.5 1.3-1.4 3.5-1.4 4.7 0 1.3-1.3 3.3-1.1 4.200.5 1.4-.9 3.4-.5 4.600.9v2.8z';
const HOUR_ART: Record<Hour, ReactNode> = {
  // half a sun coming up behind the hedge
  dawn: <><path d="M12 2.2v3.3M4.6 5.2l2.2 2.5M19.4 5.2l-2.2 2.5M1.6 11.8l3 1M22.4 11.8l-3 1" {...line} strokeWidth={1.9} stroke="#c4564a" /><path d="M5.4 18.5a6.6 6.6 0 0 1 13.2 0z" fill="#f4a08c" {...shape} /><path d={HEDGE} fill="#6a8a4a" {...shape} /></>,
  // the whole sun
  day: <><path d="M12 1.3v3M12 19.7v3M1.3 12h3M19.7 12h3M4.4 4.4l2.2 2.2M17.4 17.4l2.2 2.2M4.4 19.6l2.2-2.2M17.4 6.6l2.2-2.2" {...line} strokeWidth={2} stroke="#b8740e" /><circle cx="12" cy="12" r="5.7" fill="#f7c63c" {...shape} /><path d="M8.9 11c.4-1.3 1.3-2.1 2.5-2.3" fill="none" stroke={CREAM} strokeWidth="1.4" strokeLinecap="round" /></>,
  // a young moon and the first star over the hedge
  dusk: <><path d="M13.7 2.2c-4.600.7-7.6 3.7-7.6 7.7 0 4.4 3.5 7.4 8 7.4 2.6 0 4.6-.9 6-2.7-5.600.5-9.4-4.6-6.4-12.4z" fill="#f3d089" {...shape} /><path d="M19 3.6l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#fff4d0" stroke={INK} strokeWidth="1" strokeLinejoin="round" /><path d={HEDGE} fill="#6a4a78" {...shape} /></>,
};
/** An hour: a half sun rising over the hedge, a whole sun, or a young moon over the hedge. */
export const HourIcon = ({ hour, ...p }: IconProps & { hour: Hour }) => <Svg kind="hour" {...p}>{HOUR_ART[hour]}</Svg>;

const TIER: Record<Layer, ReactNode> = {
  // a round leafy top
  crown: <><path d="M13.2 22.3c.7-3.300.7-6 0-9h2.8c-.6 3-.6 5.700.1 9z" fill="#8a6240" {...shape} /><path d="M7.7 12.9c-2.2-2.7-.8-6.3 2.2-6.500.5-3.2 4-5.1 6.9-3.3 2.9-.9 5.5 1.3 5.2 4.2 1.7 2.200.6 5.3-2.1 5.9-2.4 1.8-4.8 1.7-6.300.4-1.8 1-4.300.8-5.9-.7z" fill="#7fa04c" {...shape} /><path d="M11.2 9.8l1.3-1.3M15.2 7.5l1.2-1.2M17.5 10.8l1.3-1.3" fill="none" stroke={CREAM} strokeWidth="1.3" strokeLinecap="round" /></>,
  // crossing thorny stems
  thicket: <><path d="M7.5 21.8C10 15.5 14.5 9 21.5 3.2M21.8 21.8C19.5 14.5 14.5 8 8 3.8M14.7 22.2c.3-7 .2-13-.7-20" {...line} stroke={INK} strokeWidth={3} /><path d="M7.5 21.8C10 15.5 14.5 9 21.5 3.2M21.8 21.8C19.5 14.5 14.5 8 8 3.8M14.7 22.2c.3-7 .2-13-.7-20" {...line} stroke="#a8784c" strokeWidth={1.3} /><path d="M9.8 9.7C7.5 9.6 6 8.3 5.7 6c2.5-.1 4 1.2 4.1 3.7zM18.8 10.4c2.200.4 3.9-.6 4.7-2.8-2.4-.6-4.200.4-4.7 2.8zM11 17.8c-2.100.5-3.9-.3-4.9-2.4 2.3-.9 4.2 0 4.9 2.4z" fill="#6f9444" {...shape} strokeWidth={1.2} /></>,
  // a grassy bank with a hole in it
  bank: <><path d="M5.3 21.8c.6-6.3 3.8-9.5 9-9.5s8 3.2 8.7 9.5z" fill="#a87a4e" {...shape} /><path d="M11 21.5c0-3 1.4-4.6 3.4-4.6s3.4 1.6 3.4 4.6z" fill="#33231c" /><path d="M7.2 14.7L6 10.5M9.6 13l-.4-5M12.6 12.3l.9-6M15.7 12.2l1.1-5M18.7 13.3l2-4M21 15.3l2-2.8" {...line} stroke={INK} strokeWidth={2.6} /><path d="M7.2 14.7L6 10.5M9.6 13l-.4-5M12.6 12.3l.9-6M15.7 12.2l1.1-5M18.7 13.3l2-4M21 15.3l2-2.8" {...line} stroke="#8fb04c" strokeWidth={1.3} /></>,
};
/** A layer of the hedge: a leafy top, crossing stems or a grassy bank, with a three-step mark showing how high. */
export const LayerIcon = ({ layer, ...p }: IconProps & { layer: Layer }) => (
  <Svg kind="layer" {...p}>{LAYERS.map((l, i) => <circle key={l} cx="2.4" cy={5.5 + i * 6.5} r={l === layer ? 2 : 1.3} fill={l === layer ? INK : 'none'} stroke={INK} strokeWidth="1" opacity={l === layer ? 1 : 0.55} />)}{TIER[layer]}</Svg>
);

/** Forage stored on a bird: a nut in a knot-hole. */
export const StoredIcon = (p: IconProps) => (
  <Svg kind="stored" {...p}><path d="M12 1.8c5.8 0 9.6 4.3 9.6 10.2S17.8 22.2 12 22.2 2.4 17.9 2.4 12 6.2 1.8 12 1.8z" fill="#a3825c" {...shape} /><path d="M12 5c4.2 0 6.9 3 6.9 7s-2.7 7-6.9 7-6.9-3-6.9-7 2.7-7 6.9-7z" fill="#3a271e" /><path d="M7.7 13.2c0 3.2 1.9 5.2 4.3 5.2s4.3-2 4.3-5.2z" fill="#d9943c" stroke={INK} strokeWidth="1.1" /><path d="M6.9 13.4c0-2.7 2.2-4.2 5.1-4.2s5.1 1.5 5.1 4.2z" fill="#8a6a3c" stroke={INK} strokeWidth="1.1" /><path d="M12 9.2V7.5" stroke="#e8d0a0" strokeWidth="1.5" strokeLinecap="round" /></Svg>
);
/** Flown south: one feather going. */
export const AwayIcon = (p: IconProps) => (
  <Svg kind="away" {...p}><path d="M4.2 20.6C5 12.5 9.8 4.8 20.3 2.6c1 8-4 14.6-12.3 15.2z" fill="#dfe6ee" {...shape} /><path d="M2.6 22.2C6.2 15.8 10.7 10.7 16.6 6.6" {...line} /><path d="M9.2 13.3l-1-3.3M9.2 13.3l4 .5M12.4 10.2l-.7-2.8M12.4 10.2l3.500.3" {...line} strokeWidth={1.1} /><path d="M14.6 20.8h5.8M17 17.3h4.6" {...line} stroke="#7a8a9c" strokeWidth={1.7} /></Svg>
);
/** How many birds would sing: an open bill with its song. */
export const SongIcon = (p: IconProps) => (
  <Svg kind="song" {...p}><path d="M1.8 21C1.2 13.2 4.4 8.8 9 8.8c2 0 3.500.7 4.6 1.9l5.2-3.2-3.6 5.9 4.2 2.6-6.100.8c-1 2-1.7 2.7-1.5 4.2z" fill="#c9705a" {...shape} /><circle cx="9.2" cy="13" r="1.2" fill={INK} /><path d="M17 4.6c1.700.6 2.9 1.7 3.5 3.3M18 1.5c2.500.9 4.2 2.5 5 4.9" {...line} strokeWidth={1.7} /></Svg>
);
/** Birds in the hedge: one on a twig. */
export const BirdIcon = (p: IconProps) => (
  <Svg kind="birds" {...p}><path d="M3.3 8.3L1.5 9.2l2.1 1c.4 4.7 3.2 7.5 7.5 7.5 1.5 0 2.8-.4 4-1l6.2 3.9-.6-3.2-3-4.5C16.2 8.6 13.6 9 11 8.2c-.4-2.5-1.9-4-4-4S3.3 6 3.3 8.3z" fill="#b98a58" {...shape} /><path d="M8.3 10.8c2.700.4 5.8 1.8 8.2 4.2-3.2 1-6.3-.2-8.2-4.2z" fill="#7a5436" stroke={INK} strokeWidth="1.1" /><circle cx="6.3" cy="7.5" r="1" fill={INK} /><path d="M2 21.7h20M9.5 17.7v3.7M12.6 17.7v3.7" {...line} /></Svg>
);
/** Birds waiting in the deck, or a hand of cards. */
export const CardsIcon = (p: IconProps) => (
  <Svg kind="cards" {...p}><path d="M3.2 6.4l9.2-3.6 5.4 14-9.2 3.6z" fill="#dcc9a0" {...shape} /><path d="M9 4h10.6v16.5H9z" fill="#3f5c4a" {...shape} /><path d="M14.3 7.4c2.6 2.5 2.5 6.2 0 9.8-2.5-3.6-2.6-7.3 0-9.8zM14.3 9v9" fill="none" stroke="#e8d29a" strokeWidth="1.2" strokeLinejoin="round" /></Svg>
);

/**
 * A link's mark on a card. `food` is one dewdrop, `company` is two joined beads: different outlines, lit or not.
 * Unlit marks are hollow and dashed.
 */
export function LinkIcon({ why, on = true, ...p }: IconProps & { why: 'food' | 'company'; on?: boolean }) {
  const st = on ? { stroke: INK, strokeWidth: 1.4 } : { stroke: 'currentColor', strokeWidth: 1.5, strokeDasharray: '2.4 2.6', opacity: 0.6 }, fill = on ? '#ffe08a' : 'none';
  return (
    <Svg kind={on ? 'link on' : 'link'} {...p}>
      {why === 'food'
        ? <><path d="M12 1.8c4.7 5.2 7 9 7 12.7 0 4.3-3 7.2-7 7.2s-7-2.9-7-7.2c0-3.7 2.3-7.5 7-12.7z" fill={fill} {...st} />{on && <><path d="M12 9v3.2M12 9l2.8-1.6" {...line} strokeWidth={1.2} /><circle cx="12" cy="15.5" r="3.5" fill="#cc392c" stroke={INK} strokeWidth="1.1" /></>}</>
        : <><circle cx="7.4" cy="12.4" r="6" fill={fill} {...st} /><circle cx="16.6" cy="12.4" r="6" fill={fill} {...st} />{on && <><path d="M4 14.7c-.2-3 1-4.6 2.9-4.6 1 0 1.700.4 2.1 1.1l1.900.6-1.700.9c-.2 1.3-.6 1.7-.5 2.5zM20 14.7c.2-3-1-4.6-2.9-4.6-1 0-1.700.4-2.1 1.1l-1.900.6 1.700.9c.2 1.300.6 1.700.5 2.5z" fill="#7a5436" /></>}</>}
    </Svg>
  );
}
