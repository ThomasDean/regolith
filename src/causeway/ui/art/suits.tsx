// The five terrains, crew and open country: one colour, one symbol and one texture each, used the
// same way on cards, on the map and in text, so nothing is told by colour alone.
import type { ReactNode } from 'react';
import type { Suit } from '../../engine/types';

export type SuitOrOpen = Suit | 'open';

export interface SuitLook {
  /** its colour on cards and links */
  color: string;
  /** deeper, for shadows, outlines and text on paper */
  deep: string;
  /** paler, for skies and tints */
  pale: string;
}
export const SUIT_LOOK: Record<SuitOrOpen, SuitLook> = {
  prairie: { color: '#e3ab2f', deep: '#8a5a0c', pale: '#fbe5a6' },
  pines: { color: '#2c6e49', deep: '#153c2a', pale: '#cfe3b4' },
  desert: { color: '#cb5530', deep: '#7a2815', pale: '#fbd3a4' },
  hills: { color: '#5b67bd', deep: '#2d3472', pale: '#d9dcf5' },
  coast: { color: '#1b93a3', deep: '#0c4c5a', pale: '#cdeee6' },
  crew: { color: '#3d4350', deep: '#1f232c', pale: '#e9e2d2' },
  open: { color: '#f4e8c9', deep: '#4c412c', pale: '#fffaf0' },
};

/** Symbols on a 24 x 24 field, drawn in one colour (`currentColor`), bold enough for 9 pixels. */
const MARKS: Record<SuitOrOpen, ReactNode> = {
  // an ear of wheat
  prairie: <path d="M12 23V11M12 1c2.3 2 2.3 4.6 0 7-2.3-2.4-2.3-5 0-7ZM11 13.4C6.9 13.2 4.7 11 4.4 7 8.6 7.2 10.9 9.3 11 13.4ZM13 13.4C17.1 13.2 19.3 11 19.6 7 15.4 7.2 13.1 9.3 13 13.4ZM11 20C6.9 19.8 4.7 17.6 4.4 13.6 8.6 13.8 10.9 15.9 11 20ZM13 20C17.1 19.8 19.3 17.6 19.6 13.6 15.4 13.8 13.1 15.9 13 20Z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" />,
  // a pine
  pines: <path d="M12 .8 18 9h-2.7l5 7.2h-6.5V23h-3.6v-6.8H3.7L8.7 9H6Z" fill="currentColor" />,
  // a prickly pear
  desert: <path d="M8.3 23.2c-1.2-3-1.3-6 .3-8.5C5.3 14.8 2.5 12.6 2.3 9.5 2.2 7 4.4 5.7 6.4 7c1.5 1 2.3 2.6 2.5 4.4C8.3 7.6 9.3 1.2 12.7 1.2c3.3 0 4.1 5.8 2.7 10 .9-1.9 2.5-3.6 4.3-3.5 2.3.2 2.7 2.8 1.5 4.7-1.2 2-3.3 3-5.4 3 .6 2.6.4 5.3-.7 7.8Z" fill="currentColor" />,
  // two round hills, one behind the other
  hills: <path d="M.8 20.5C2 14 4.8 10.2 8 10.2c3.4 0 6.4 3.800 8.200 10.3ZM12 10.2C13 6.200 14.800 3.600 17 3.600c3.4 0 5.500 7 6.300 16.900h-4.500C17.300 15.500 15 11.900 12 10.2Z" fill="currentColor" />,
  // two rolling waves
  coast: <path d="M1 11.5C3 6 7 3.3 10.8 4.8c2.2.9 3 3 2 4.4-.8 1-2.3.9-2.9 0-.900 3.3 3.4 3.9 5.9 1.7 1.3-1.2 2.4-2.9 3.4-3.1 1.5-.2 2.6 1.8 3.8 3.7M1 20.5c2.2 0 2.7-2.5 5.5-2.5s3 2.5 5.5 2.5 2.7-2.5 5.5-2.5 3.3 2.5 5.5 2.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />,
  // a trackman's lantern
  crew: <path d="M7.2 6.8C6.5-1 17.5-1 16.8 6.8H14.2C14.4 2.200 9.6 2.200 9.8 6.8ZM5.5 7.6h13l.8 2.7H4.7ZM4.8 11.4H19.200L18 19H6ZM4.3 20.1H19.700V23.600H4.3ZM12 12.4c-2.6 2.4-2.7 5 0 6 2.7-1 2.6-3.600 0-6Z" fill="currentColor" fillRule="evenodd" />,
  // a star: any one suit will do
  open: <path d="m12 .8 3.2 7.8 8.4.6-6.5 5.4 2.1 8.2L12 18.3l-7.2 4.5 2.1-8.2L.4 9.2l8.4-.6Z" fill="currentColor" />,
};

/** A suit's symbol alone, in the text colour. Place it in an SVG with `x`, `y`, `size`, or on its own in HTML. */
export function SuitMark({ suit, size = 20, x, y, title }: { suit: SuitOrOpen; size?: number; x?: number; y?: number; title?: string }) {
  return (
    <svg className="cw-mark" x={x} y={y} width={size} height={size} viewBox="0 0 24 24" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {MARKS[suit]}
    </svg>
  );
}

/** The symbol in a disc of its colour: for counts, filters and the middle of a link. HTML; inside the map use `SuitDisc`. */
export function SuitChip({ suit, size = 26, title }: { suit: SuitOrOpen; size?: number; title?: string }) {
  return (
    <svg className="cw-chip" width={size} height={size} viewBox="-12 -12 24 24" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <SuitDisc suit={suit} r={11} />
    </svg>
  );
}
/** The same disc as SVG, centred on the origin, radius `r`. */
export function SuitDisc({ suit, r = 11 }: { suit: SuitOrOpen; r?: number }) {
  const look = SUIT_LOOK[suit], light = suit === 'prairie' || suit === 'open', s = r * 1.26;
  return (
    <>
      <circle r={r} fill={look.color} stroke={light ? look.deep : '#fdf3dc'} strokeWidth={r * 0.17} />
      <g style={{ color: light ? look.deep : '#fdf3dc' }}><SuitMark suit={suit} size={s} x={-s / 2} y={-s / 2} /></g>
    </>
  );
}
