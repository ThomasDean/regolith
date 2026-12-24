// Where the map's spaces sit on the drawn planet. Shared by the board and the art build, so the
// painted terrain lines up with the hexes.
import type { Space } from '../engine/types';

export const R = 30; // hex radius
export const W = Math.sqrt(3) * R;
const PAD = 8;

export function hexCentre(sp: Space): [number, number] {
  return [PAD + W / 2 + (sp.x * W) / 2, PAD + R + sp.row * R * 1.5];
}
export const hexPath = (cx: number, cy: number, r = R) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30);
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

/** Widest row and number of rows set the drawing size (Amazonis Planitia is bigger). */
export function boardGeometry(board: Space[]) {
  const mars = board.filter((x) => x.type !== 'off');
  const rows = Math.max(...mars.map((x) => x.row)) + 1;
  const widest = Math.max(...mars.map((x) => x.x)) / 2 + 1;
  const BOARD_W = PAD * 2 + W * widest;
  const BOARD_H = PAD * 2 + R * 2 + (rows - 1) * R * 1.5;
  return { BOARD_W, BOARD_H, CX: BOARD_W / 2, CY: BOARD_H / 2, PLANET_R: BOARD_H / 2 + 22 };
}
