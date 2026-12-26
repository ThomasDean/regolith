// The commissions: public orders for a window with a certain pattern. A game shows four: one
// modest, two proud and one grand. All are monotone (panes are never removed), so one that's met stays met.
import { JOINTS, JOINTS_OF, LINES, MIRROR, PANES, RIM, RING, CORNERS, largestGroup } from './panes';
import { COLOURS, type Colour } from './types';

type W = readonly (Colour | null)[];

export type Tier = 'modest' | 'proud' | 'grand';
export const TIERS: readonly Tier[] = ['modest', 'proud', 'grand'];
/** the tier of each commission in a game */
export const DEAL: readonly Tier[] = ['modest', 'proud', 'proud', 'grand'];
/** points for the first player to meet it, and for everyone after */
export const TIER_POINTS: Record<Tier, readonly [number, number]> = { modest: [6, 3], proud: [8, 4], grand: [12, 6] };

export interface Commission {
  id: string;
  name: string;
  /** the rule, in full */
  text: string;
  tier: Tier;
  points: readonly [first: number, later: number];
  /** how far along a window is; it's met at `need`. Good for "3 of 5". */
  progress: (w: W) => number;
  need: number;
  check: (w: W) => boolean;
  /** panes that matter by position, for lighting them up (none if only colours matter) */
  panes: readonly number[];
}

const count = (w: W, panes: readonly number[]) => panes.filter((i) => w[i]).length;
const ofColour = (w: W, c: Colour, panes: readonly number[] = PANES.map((p) => p.id)) => panes.filter((i) => w[i] === c).length;
const best = (xs: number[]) => Math.max(0, ...xs);
const top = (xs: number[], n: number) => xs.sort((a, b) => b - a).slice(0, n).reduce((a, b) => a + b, 0);

const glazed = (w: W, joint: number) => JOINTS[joint].every((i) => w[i]);
const kinds = (w: W, joint: number) => new Set(JOINTS[joint].map((i) => w[i])).size;
const embers = (w: W, joints: readonly number[] = JOINTS.map((_, i) => i)) => joints.filter((j) => glazed(w, j) && kinds(w, j) === 1).length;
const prisms = (w: W, joints: readonly number[] = JOINTS.map((_, i) => i)) => joints.filter((j) => glazed(w, j) && kinds(w, j) === 3).length;

/** the longest run of neighbouring rim panes that are glazed */
const rimRun = (w: W) => best(RIM.map((_, start) => {
  let n = 0;
  while (n < RIM.length && w[RIM[(start + n) % RIM.length]]) n++;
  return n;
}));

/** the longest run of neighbouring rim panes with no colour twice */
const rainbowRun = (w: W) => best(RIM.map((_, start) => {
  const seen = new Set<Colour>();
  for (let n = 0; n < COLOURS.length; n++) {
    const c = w[RIM[(start + n) % RIM.length]];
    if (!c || seen.has(c)) break;
    seen.add(c);
  }
  return seen.size;
}));

const def = (id: string, name: string, tier: Tier, need: number, progress: (w: W) => number, text: string, panes: readonly number[] = []): Commission =>
  ({ id, name, text, tier, points: TIER_POINTS[tier], progress: (w) => Math.min(need, progress(w)), need, check: (w) => progress(w) >= need, panes });

const DIAL = [0, 3, 6, 9].map((h) => RIM[h]);

const LIST: Commission[] = [
  def('ladder', 'The Lamplighter’s Ladder', 'modest', 5, (w) => best(LINES.map((l) => count(w, l))),
    'Glaze a straight line of five panes, corner to corner through the centre. Any colours.'),
  def('dial', 'The Clockmaker’s Dial', 'modest', 4, (w) => count(w, DIAL),
    'Glaze the rim panes at twelve, three, six and nine o’clock. Any colours.', DIAL),
  def('awning', 'The Fruitseller’s Awning', 'modest', 8, (w) => top(COLOURS.map((c) => Math.min(2, ofColour(w, c, RIM))), 4),
    'On the rim, have two panes in each of four colours.', RIM),
  def('corners', 'The Surveyor’s Six Stakes', 'modest', 6, (w) => count(w, CORNERS),
    'Glaze all six corner panes. Any colours.', CORNERS),
  def('arch', 'The Gatekeeper’s Archway', 'modest', 8, rimRun,
    'Glaze eight neighbouring panes in a row round the rim. Any colours.', RIM),
  def('scales', 'The Spice Merchant’s Scales', 'modest', 4, (w) => Math.min(2, embers(w)) + Math.min(2, prisms(w)),
    'Have at least two embers and at least two prisms.'),

  def('lantern', 'The Harbourmaster’s Lantern', 'proud', 7, (w) => count(w, [0, ...RING]),
    'Glaze the centre and the whole ring around it. Any colours.', [0, ...RING]),
  def('sampler', 'The Quilter’s Sampler', 'proud', 10, (w) => COLOURS.reduce((n, c) => n + Math.min(2, ofColour(w, c)), 0),
    'Use every one of the five colours on at least two panes.'),
  def('forge', 'The Blacksmith’s Hearth', 'proud', 4, (w) => embers(w),
    'Have four embers.'),
  def('river', 'The Ferrywoman’s River', 'proud', 6, (w) => best(COLOURS.map((c) => largestGroup(w, c).length)),
    'Join six panes of one colour into a single patch, each touching the next.'),
  def('almanac', 'The Stargazer’s Almanac', 'proud', 7, (w) => prisms(w),
    'Have seven prisms.'),

  def('wheel', 'The Miller’s Great Wheel', 'grand', 12, (w) => count(w, RIM),
    'Glaze all twelve panes of the rim. Any colours.', RIM),
  def('hive', 'The Beekeeper’s Whole Harvest', 'grand', 8, (w) => best(COLOURS.map((c) => ofColour(w, c))),
    'Glaze eight panes in one colour, anywhere.'),
  def('twins', 'The Twin Sisters’ Doorway', 'grand', 4, (w) => PANES.filter((p) => p.x < 0 && w[p.id] && w[p.id] === w[MIRROR[p.id]]).length,
    'Have four pairs of panes that match in colour, each pane facing its twin straight across from left to right.', PANES.filter((p) => p.x !== 0).map((p) => p.id)),
  def('ribbon', 'The Dancing Master’s Ribbon', 'grand', 5, rainbowRun,
    'On the rim, have five neighbouring panes in a row, all in different colours.', RIM),
  def('candle', 'The Bellringer’s Candle', 'grand', 2, (w) => embers(w, JOINTS_OF[0]),
    'Have two embers that touch the centre pane.', [0, ...RING]),
];

export const COMMISSIONS: Readonly<Record<string, Commission>> = Object.fromEntries(LIST.map((c) => [c.id, c]));
export const COMMISSION_IDS: readonly string[] = LIST.map((c) => c.id);
