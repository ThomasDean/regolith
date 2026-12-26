// The easy CPU: a casual player. It works on one errand at a time (its nearest charter, then the
// nearest mailbag), likes a full wagon whatever is in it, and is impatient: with a few cards in
// hand it would rather lay a short bit of track it can afford than wait for the one it needs. It
// never saves up for a long link, looks at what others are doing, or asks for more charters.
import { buildable, legal } from '../game';
import { LINK } from '../map';
import { POST } from '../mail';
import { joined, missing, network } from '../network';
import { costOf, suitOf } from '../pay';
import type { CAction, CState, Link, Post } from '../types';

const sections = (links: Link[]) => links.reduce((n, l) => n + l.length, 0);

/** The track still to lay between two towns, or null if there's none to lay, no way, or not enough pieces for it. */
function track(s: CState, pid: number, x: Post): Link[] | null {
  const way = missing(s, pid, x.a, x.b)?.map((id) => LINK[id]);
  return way?.length && sections(way) <= s.players[pid].pieces ? way : null;
}
const nearest = (s: CState, pid: number, posts: Post[]): Link[] | null =>
  posts.map((x) => track(s, pid, x)).filter((x) => x !== null).sort((a, b) => sections(a) - sections(b))[0] ?? null;

/** Cards in hand at which it stops waiting for the right ones. */
const IMPATIENT = 5;

export function easyAction(s: CState): CAction {
  const c = s.choice, pid = c ? c.pid : s.active, me = s.players[pid];
  if (c?.kind === 'charters') {
    // the shortest it can still do, and no more than it must
    const far = (id: string) => (joined(s, pid, POST[id].a, POST[id].b) ? 0 : sections(track(s, pid, POST[id]) ?? []) || 99);
    return { t: 'keep', ids: [...c.ids].sort((a, b) => far(a) - far(b)).slice(0, c.min) };
  }

  const errand = nearest(s, pid, me.charters.filter((x) => x.kept).map((x) => POST[x.id])) ?? nearest(s, pid, s.mail) ?? [];
  const have = (x: string) => me.hand.filter((k) => suitOf(k) === x).length;
  /** a card it can see a use for */
  const useful = (card: string): boolean => {
    const x = suitOf(card);
    return x === 'crew' || errand.some((l) => l.terrain === 'open' || (l.terrain === x && costOf(s, l.id) > have(x)));
  };
  if (c) return { t: 'discard', cards: [...me.hand].sort((a, b) => Number(useful(a)) - Number(useful(b)) || have(suitOf(b) ?? '') - have(suitOf(a) ?? '')).slice(0, c.n) };

  const can = buildable(s, pid), len = (a: CAction) => (a.t === 'build' ? LINK[a.link].length : 0);
  const next = can.filter((a) => errand.some((l) => l.id === a.link)).sort((a, b) => len(a) - len(b))[0];
  if (next) return next;
  // a good handful going spare: add something to what it has
  const ending = s.lastLap !== null, spare = me.hand.length >= IMPATIENT || !errand.length;
  if (can.length && (spare || ending)) {
    const mine = new Set(network(s, pid).parts.flat()), touches = (a: CAction) => a.t === 'build' && (mine.has(LINK[a.link].a) || mine.has(LINK[a.link].b));
    const near = ending ? [] : can.filter((a) => len(a) <= 3 && touches(a));
    return (near.length ? near : can).sort((a, b) => len(b) - len(a))[0];
  }

  const moves = legal(s).filter((a) => a.t === 'gather');
  const worth = (a: CAction) => (a.t !== 'gather' ? 0 : a.from === 'deck' ? 2.6 : s.wagons[a.from].reduce((n, x) => n + (useful(x) ? 1 : 0.85), 0));
  return moves.sort((a, b) => worth(b) - worth(a))[0] ?? can[0] ?? legal(s)[0];
}
