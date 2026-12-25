// The outline of a shard of each colour, on a 100 x 100 square. One source for two uses: the React
// component's plain fallback, and art/leadlight/build.py, which reads this file to cut the textures.
// Six silhouettes that can't be confused: wedge, petal, wavy slab, leaf, arrowhead, round.
import type { Glass } from '../../engine/types';

export const SHARD_OUTLINE: Record<Glass, string> = {
  amber: '36,7 50,4 63,8 76,38 97,79 92,93 60,95 11,96 3,85 19,47',
  rose: '41,96 27,80 13,62 4,43 6,28 17,20 25,9 40,10 51,4 63,10 77,9 84,20 95,28 96,44 87,62 74,79 61,95 51,91',
  cobalt: '4,29 15,18 29,15 45,22 60,24 76,15 95,10 97,36 92,58 95,76 82,86 68,88 52,80 37,78 21,86 6,91 8,68 3,49',
  moss: '10,95 6,72 11,50 24,30 42,16 66,8 95,4 92,30 84,53 70,71 51,84 30,91',
  violet: '50,3 63,22 97,37 86,62 85,95 67,86 51,75 34,88 14,96 15,63 3,38 36,22',
  clear: '40,6 61,5 79,14 92,30 96,49 92,69 81,84 63,94 47,95 29,90 14,78 5,61 5,41 13,24 27,13',
};

/** Where the etched symbol sits on each shard and how big it may be: x, y, size, in the same units. */
export const SHARD_SYMBOL: Record<Glass, readonly [x: number, y: number, size: number]> = {
  amber: [49, 61, 56], rose: [50, 45, 56], cobalt: [50, 51, 58], moss: [51, 48, 54], violet: [50, 50, 54], clear: [50, 50, 54],
};
