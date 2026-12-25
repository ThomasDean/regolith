// Turns one action's events into a short, timed script: what flies where, and how the table looks
// after each beat. Pure, so tests can check that playing the script always lands on the real state.
import type { Glass, LEvent, LPlayer, LState, Part } from '../engine/types';

/** The parts of the state the table animates. A whole LState is one too. */
export type Shown = Pick<LState, 'players' | 'kilns' | 'bin' | 'commissions' | 'round'>;

/** A place on the table a shard can leave from or land on. */
export type Spot =
  | { at: 'kiln'; kiln: number; glass: Glass; nth: number }
  | { at: 'bin'; place: number }
  | { at: 'rack'; pid: number; glass: Glass }
  | { at: 'pane'; pid: number; pane: number };

export type Fx =
  | { t: 'fly'; glass: Glass; from: Spot; to: Spot; ms: number }
  | { t: 'shatter'; pid: number; glass: Glass[]; points: number }
  | { t: 'lay'; pid: number; pane: number; joints: number[]; points: number }
  | { t: 'joint'; pid: number; joint: number; points: number }
  | { t: 'field'; pid: number; panes: number[]; points: number }
  | { t: 'commission'; pid: number; slot: number; points: number }
  | { t: 'bonus'; pid: number; points: number }
  | { t: 'firing'; round: number };

/** One moment of the script: effects start from the table as it was, then `change` applies. */
export interface Beat { at: number; fx?: Fx[]; change?: (v: Shown) => Shown }
export interface Script { beats: Beat[]; ms: number }

const player = (v: Shown, pid: number, f: (p: LPlayer) => Partial<LPlayer>): Shown => ({ ...v, players: v.players.map((p) => (p.id === pid ? { ...p, ...f(p) } : p)) });
const shards = (v: Shown, pid: number, glass: readonly Glass[], by: 1 | -1): Shown => player(v, pid, (p) => {
  const g = { ...p.glass };
  for (const x of glass) g[x] += by;
  return { glass: g };
});
const score = (v: Shown, pid: number, part: Part, n: number): Shown => player(v, pid, (p) => ({ points: { ...p.points, [part]: p.points[part] + n } }));

export function script(events: readonly LEvent[]): Script {
  const beats: Beat[] = [];
  const add = (at: number, change?: Beat['change'], fx?: Fx[]) => { beats.push({ at, change, fx }); };
  let t = 0, laid = 0, end = 0;
  const until = (x: number) => { end = Math.max(end, x); };
  events.forEach((e, i) => {
    switch (e.k) {
      case 'draw': {
        const FLY = 400, GAP = 45, nth: Partial<Record<Glass, number>> = {};
        const from = e.glass.map((glass) => ({ at: 'kiln' as const, kiln: e.kiln, glass, nth: (nth[glass] = (nth[glass] ?? -1) + 1) }));
        // all lift out at once, and land one after another
        add(t, (v) => ({ ...v, kilns: v.kilns.map((k, n) => (n === e.kiln ? without(k, e.glass) : k)) }),
          from.map((f, n) => ({ t: 'fly', glass: f.glass, from: f, to: { at: 'rack', pid: e.pid, glass: f.glass }, ms: FLY + GAP * n })));
        e.glass.forEach((g, n) => add(t + FLY + GAP * n, (v) => shards(v, e.pid, [g], 1)));
        t += FLY + GAP * (e.glass.length - 1);
        break;
      }
      case 'offcut': {
        t = Math.max(t, laid ? laid + 420 : 0);
        add(t, (v) => ({ ...v, bin: v.bin.filter((_, n) => n !== e.at) }), [{ t: 'fly', glass: e.glass, from: { at: 'bin', place: e.at }, to: { at: 'rack', pid: e.pid, glass: e.glass }, ms: 340 }]);
        t += 340;
        add(t, (v) => shards(v, e.pid, [e.glass], 1));
        break;
      }
      case 'glaze': {
        const joints: number[] = [];
        for (let k = i + 1, j = events[k]; j?.k === 'joint'; j = events[++k]) joints.push(j.joint);
        add(t, (v) => shards(v, e.pid, e.paid, -1), e.paid.map((glass, n) => ({ t: 'fly', glass, from: { at: 'rack', pid: e.pid, glass }, to: { at: 'pane', pid: e.pid, pane: e.pane }, ms: 230 + 25 * n })));
        laid = t + 210;
        add(laid, (v) => {
          const next = player(v, e.pid, (p) => ({ window: p.window.map((c, n) => (n === e.pane ? e.colour : c)) }));
          return score(score(next, e.pid, 'panes', e.points), e.pid, 'finish', e.finish);
        }, [{ t: 'lay', pid: e.pid, pane: e.pane, joints, points: e.points + e.finish }]);
        t = laid + 380;
        until(laid + 860);
        break;
      }
      case 'joint':
        if (e.points) { add(t, (v) => score(v, e.pid, e.kind === 'ember' ? 'embers' : 'prisms', e.points), [{ t: 'joint', pid: e.pid, joint: e.joint, points: e.points }]); t += 70; }
        break;
      case 'field': add(t + 60, (v) => score(v, e.pid, 'fields', e.points), [{ t: 'field', pid: e.pid, panes: e.panes, points: e.points }]); until(t + 500); break;
      case 'fourFields': add(t + 120, (v) => score(v, e.pid, 'fields', e.points), [{ t: 'bonus', pid: e.pid, points: e.points }]); break;
      case 'commission':
        t += 90;
        add(t, (v) => ({ ...score(v, e.pid, 'commissions', e.points), commissions: v.commissions.map((c, n) => (n === e.slot ? { ...c, doneBy: [...c.doneBy, e.pid] } : c)) }),
          [{ t: 'commission', pid: e.pid, slot: e.slot, points: e.points }]);
        until(t + 500);
        break;
      case 'pass': add(t, (v) => player(v, e.pid, () => ({ passed: true }))); t += 60; break;
      case 'crack':
        add(t, undefined, [{ t: 'shatter', pid: e.pid, glass: e.glass, points: e.points }]);
        add(t + 60, (v) => score(shards(v, e.pid, e.glass, -1), e.pid, 'cracks', e.points));
        t += 260;
        until(t + 160);
        break;
      case 'firing': {
        add(t, (v) => ({ ...v, round: e.round, players: v.players.map((p) => ({ ...p, passed: false })) }), [{ t: 'firing', round: e.round }]);
        t += 90;
        e.kilns.forEach((k, n) => { add(t, (v) => ({ ...v, kilns: v.kilns.map((x, m) => (m === n ? [...k] : x)) })); t += 70; });
        add(t, (v) => ({ ...v, bin: [...v.bin, ...e.bin] }));
        t += 240;
        break;
      }
      case 'finished': case 'end': break;
    }
  });
  return { beats: beats.map((b, i) => ({ b, i })).sort((x, y) => x.b.at - y.b.at || x.i - y.i).map((x) => x.b), ms: Math.max(t, end) };
}

function without(from: readonly Glass[], gone: readonly Glass[]): Glass[] {
  const out = [...from];
  for (const g of gone) { const i = out.indexOf(g); if (i >= 0) out.splice(i, 1); }
  return out;
}

/** The table after the whole script: the same as the real state, for everything `Shown` covers. */
export const playedOut = (before: Shown, events: readonly LEvent[]): Shown => script(events).beats.reduce((v, b) => b.change?.(v) ?? v, before);
