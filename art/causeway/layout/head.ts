// Texas, 100 units wide and 108 tall (y runs down; about 12% taller than true, to suit a phone).
// The outline, rivers and towns are plotted from latitude and longitude, with towns nudged a unit
// or two where they'd be cramped. Every link, length, terrain and number is our own. The curves were
// solved by a script so nothing touches, and tests/causeway.test.ts checks them with `mapProblems`.
import type { Kind, Link, LinkId, Point, Region, RegionId, Terrain, Town, TownId } from './types';

export const MAP_W = 100;
export const MAP_H = 108;
/** how far from a town's centre a link's first section starts */
export const TOWN_R = 1.6;
/** how far each line of a double link sits from its curve */
export const DOUBLE_GAP = 0.7;
