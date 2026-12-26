// Colours and pictures the components share. The lights match the rendered glass, so a halo, a mini
// window or a plain fallback reads as the same piece.
import type { Colour, Glass } from '../../engine/types';

const BASE = `${import.meta.env.BASE_URL}art/leadlight/`;
/** Where a picture lives: `art('window')` */
export const art = (name: string): string => `${BASE}${name}.webp`;

/** Each glass as flat light. Lightness steps apart as well as hue, for greyscale and colour-blind eyes. */
export const LIGHT: Record<Glass, string> = { amber: '#ffbe3b', rose: '#ff5f80', cobalt: '#2466e6', moss: '#549223', violet: '#7d2fc4', clear: '#d3e0db' };
/** The same glass in shadow, for edges and fallbacks. */
export const SHADE: Record<Glass, string> = { amber: '#a85b06', rose: '#8c1231', cobalt: '#0c2f94', moss: '#33590f', violet: '#3d1070', clear: '#6f837f' };
/** Amber is pale enough to paint with dark enamel; the rest have their symbol scratched out to the light. */
export const PAINTED: Record<Glass, boolean> = { amber: true, clear: false, rose: false, cobalt: false, moss: false, violet: false };

/** Which of the three sheets, and which way up, each pane is cut from: the same every time, never the same twice running. */
export const cutOf = (pane: number, colour: Colour): { src: string; turn: number } =>
  ({ src: art(`pane-${colour}-${1 + ((pane * 7 + colour.length) % 3)}`), turn: ((pane * 5 + colour.length * 2) % 6) * 60 });
