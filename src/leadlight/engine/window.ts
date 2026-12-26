// Everything about a window that both the rules and the table need: its shape, what its joints
// have become, and what glazing a pane would do.
import { COMMISSIONS } from './commissions';
import { JOINTS, JOINTS_OF, NEIGHBOURS, PANES, largestGroup } from './panes';
import {
  COLOURS, EMBER, FIELD_BONUS, FIELD_COLOURS, FIELD_FROM, FINISH_FROM, GLASS_NAME, PRISM,
  type Colour, type Counts, type JointKind, type LState,
} from './types';

export * from './panes';

export type Window = readonly (Colour | null)[];

export const paneCount = (w: Window): number => w.reduce((n, c) => n + (c ? 1 : 0), 0);

/** What a joint has become, or null while any of its panes is empty. */
export function jointKind(w: Window, joint: number): JointKind | null {
  const [a, b, c] = JOINTS[joint].map((i) => w[i]);
  if (!a || !b || !c) return null;
  if (a === b && b === c) return 'ember';
  return a !== b && b !== c && a !== c ? 'prism' : 'dull';
}
export const jointKinds = (w: Window): (JointKind | null)[] => JOINTS.map((_, i) => jointKind(w, i));
export const jointPoints = (k: JointKind): number => (k === 'ember' ? EMBER : k === 'prism' ? PRISM : 0);

/** A window's fields: the largest group of touching panes in each colour, where that's three or more. */
export const fields = (w: Window): { colour: Colour; panes: number[] }[] =>
  COLOURS.map((colour) => ({ colour, panes: largestGroup(w, colour) })).filter((f) => f.panes.length >= FIELD_FROM);
/** What they score: a point a pane, and a bonus for having them in four colours. */
export const fieldPoints = (w: Window): number => {
  const all = fields(w);
  return all.reduce((n, f) => n + f.panes.length, 0) + (all.length >= FIELD_COLOURS ? FIELD_BONUS : 0);
};

/** Whether a pane may be glazed next: empty, and touching glass (anywhere at all for the first). */
export const isOpen = (w: Window, pane: number): boolean => !w[pane] && (NEIGHBOURS[pane].some((i) => w[i]) || !w.some(Boolean));
export const openPanes = (w: Window): number[] => PANES.map((p) => p.id).filter((i) => isOpen(w, i));

/** The payment to suggest: as few clear shards as possible. Null if the pane can't be paid for in this colour. */
export function payFor(glass: Counts, pane: number, colour: Colour): { colour: number; clear: number } | null {
  const own = Math.min(glass[colour], PANES[pane].weight), clear = PANES[pane].weight - own;
  return own >= 1 && clear <= glass.clear ? { colour: own, clear } : null;
}

export interface Preview {
  /** can it be done right now (as far as this window and rack go)? If not, `why` says so to the player */
  ok: boolean;
  why: string | null;
  pane: number;
  colour: Colour;
  weight: number;
  /** the suggested payment; when it can't be paid, what is there so far */
  cost: { colour: number; clear: number };
  /** shards missing (0 when it can be paid) */
  short: number;
  points: { panes: number; embers: number; prisms: number; fields: number; commissions: number; finish: number; total: number };
  /** the joints this pane completes and what each becomes */
  joints: { joint: number; kind: JointKind; points: number }[];
  /** this colour's field afterwards, if it starts or grows one: its panes, and the points that adds */
  field: { panes: number[]; points: number } | null;
  /** the bonus for fields in four colours, if this pane brings it (otherwise 0); counted in points.fields */
  fourFields: number;
  /** shards this would take from the offcuts bin: one for each dull joint while there are any */
  offcuts: number;
  /** commissions this would meet: `slot` in s.commissions */
  commissions: { slot: number; id: string; first: boolean; points: number }[];
}

/** What glazing `pane` in `colour` would cost and score. Works for any pane and rack; it never changes anything. */
export function preview(s: LState, pid: number, pane: number, colour: Colour): Preview {
  const p = s.players[pid], w = p.window, weight = PANES[pane].weight;
  const own = Math.min(p.glass[colour], weight), clear = Math.min(p.glass.clear, weight - own);
  const pay = payFor(p.glass, pane, colour);
  const next = w.slice();
  next[pane] = colour;
  const joints = w[pane] ? [] : JOINTS_OF[pane].flatMap((joint) => {
    const kind = jointKind(next, joint);
    return kind ? [{ joint, kind, points: jointPoints(kind) }] : [];
  });
  const commissions = w[pane] ? [] : s.commissions.flatMap((c, slot) => {
    if (c.doneBy.includes(pid) || !COMMISSIONS[c.id].check(next)) return [];
    const first = !c.doneBy.length;
    return [{ slot, id: c.id, first, points: COMMISSIONS[c.id].points[first ? 0 : 1] }];
  });
  const before = fields(w), after = w[pane] ? before : fields(next);
  const size = (fs: typeof before) => fs.find((f) => f.colour === colour)?.panes.length ?? 0;
  const grown = size(after) - size(before);
  const field = grown > 0 ? { panes: after.find((f) => f.colour === colour)!.panes, points: grown } : null;
  const fourFields = after.length >= FIELD_COLOURS && before.length < FIELD_COLOURS ? FIELD_BONUS : 0;
  const sum = (kind: JointKind) => joints.reduce((n, j) => n + (j.kind === kind ? j.points : 0), 0);
  const points = {
    panes: weight, embers: sum('ember'), prisms: sum('prism'), fields: grown + fourFields, commissions: commissions.reduce((n, c) => n + c.points, 0),
    finish: paneCount(w) >= FINISH_FROM ? 1 : 0, total: 0,
  };
  points.total = points.panes + points.embers + points.prisms + points.fields + points.commissions + points.finish;
  const short = pay ? 0 : Math.max(weight - own - clear, own ? 0 : 1);
  return {
    ok: !!pay && isOpen(w, pane), why: whyNot(w, p.glass, pane, colour), pane, colour, weight, cost: pay ?? { colour: own, clear }, short, points, joints, field, fourFields,
    offcuts: Math.min(joints.filter((j) => j.kind === 'dull').length, s.bin.length), commissions,
  };
}

/** Why this pane can't be glazed in this colour, in plain words; null if it can. */
export function whyNot(w: Window, glass: Counts, pane: number, colour: Colour): string | null {
  if (w[pane]) return 'That pane is already glazed';
  if (!isOpen(w, pane)) return 'A new pane must touch one you’ve already glazed';
  const weight = PANES[pane].weight, name = GLASS_NAME[colour];
  if (!glass[colour]) return `You need at least 1 ${name} shard to glaze in ${name}`;
  const have = glass[colour] + glass.clear;
  if (have < weight) return `That pane takes ${weight} shards; you have ${glass[colour]} ${name}${glass.clear ? ` and ${glass.clear} clear` : ''}`;
  return null;
}

/** Every pane this rack can pay for now, with the colours that would do. */
export const glazeable = (w: Window, glass: Counts): { pane: number; colour: Colour }[] =>
  openPanes(w).flatMap((pane) => COLOURS.filter((c) => payFor(glass, pane, c)).map((colour) => ({ pane, colour })));
