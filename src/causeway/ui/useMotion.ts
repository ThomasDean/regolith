// Turns what just happened (`s.events`) into movement. The state on screen is already the new one,
// so nothing here matters to the game: skip it all and the table is still right. Everything is over
// within `pace`, when the next move may come.
import { useEffect, useMemo, useState, type RefObject } from 'react';
import { decider } from '../engine/game';
import { LINK, linkMiddle, measure } from '../engine/map';
import { suitOf } from '../engine/pay';
import type { CEvent, CState, RouteStep, Suit } from '../engine/types';
import { EASE, fly, pop, reducedMotion } from '../../kit/ui/motion';
import type { Leg } from './art';
import type { StageApi, Trip } from './MapStage';

const legsOf = (route: RouteStep[]): Leg[] => route.map((r) => {
  const l = LINK[r.link], pts = measure(l).pts.filter((_, i) => i % 3 === 0);
  return { kind: l.kind, points: r.from === l.a ? pts : [...pts].reverse() };
});

/** points on their way to a company's chip: the score there waits for them */
export interface Due { pid: number; at: number; points: number }
interface Plan { total: number; lay: number; laying: { link: string; slot: number; pace: number } | null; trips: Trip[]; due: Due[] }
const NOTHING: Due[] = [];

function plan(s: CState, pace: number): Plan {
  const build = s.events.find((e) => e.t === 'build');
  // a CPU moves again after `pace`; a person takes longer, so then the train needn't hurry
  const rush = s.phase === 'play' && !!s.players[decider(s)].cpu, total = Math.min(1500, rush ? pace : Math.max(pace, 1300)) * 0.9;
  if (!build) return { total, lay: 0, laying: null, trips: [], due: NOTHING };
  const n = LINK[build.link].length, each = Math.min(130, (total * 0.42) / n), lay = each * n;
  const bags = s.events.filter((e) => e.t === 'mail');
  // the train sets off as the last sections go down
  const delay = lay * 0.8, ms = total - delay;
  return {
    total, lay,
    due: [
      { pid: build.pid, at: lay * 0.7 + floatFor(total, lay), points: build.points },
      ...bags.flatMap((e) => [{ pid: e.pid, at: total, points: e.points }, ...(e.toll ? [{ pid: e.toll.pid, at: total, points: e.toll.points }] : [])]),
    ],
    laying: { link: build.link, slot: build.slot, pace: Math.round(each) },
    trips: ms < 240 ? [] : bags.map((e, i) => ({ key: `${s.turn}-${i}`, legs: legsOf(e.route), color: s.players[e.pid].color, ms, delay })),
  };
}

const floatFor = (total: number, lay: number) => Math.min(560, total - lay * 0.7);

/** A few words that float from the map to a score. */
function words(text: string): HTMLElement {
  const el = document.createElement('div');
  el.textContent = text;
  Object.assign(el.style, { display: 'grid', placeItems: 'center', borderRadius: '50%', background: '#1b3539', boxShadow: '0 0 0 2px #ffd766, 0 3px 8px #0008', color: '#ffd766', font: "700 17px 'Cabin', sans-serif", whiteSpace: 'nowrap' });
  return el;
}

export function useMotion({ s, prev, viewer, pace, root, stage }: {
  s: CState; prev: CState | null; viewer: number | null; pace: number; root: RefObject<HTMLElement | null>; stage: RefObject<StageApi | null>;
}): Pick<Plan, 'laying' | 'trips' | 'due'> {
  // the pace a move was shown at is the one it's finished at, even if the setting changes under it
  const [shown, setShown] = useState<{ s: CState; plan: Plan | null }>({ s, plan: null });
  if (shown.s !== s) setShown({ s, plan: prev && !reducedMotion() ? plan(s, pace) : null });
  const now = shown.s === s ? shown.plan : null;

  useEffect(() => {
    const el = root.current;
    if (!now || !el || !el.clientWidth) return;
    const { total, lay } = now, timers: number[] = [];
    const after = (ms: number, fn: () => void) => { if (ms <= 0) fn(); else timers.push(window.setTimeout(fn, ms)); };
    const $ = (q: string) => el.querySelector<HTMLElement>(q);
    // while cards are being put back the hand is drawn in that panel, over the dock's
    const heap = (c: string) => $(`.ct-discard [data-pile="${suitOf(c)}"]`) ?? $(`[data-pile="${suitOf(c)}"]`);
    const chip = (pid: number) => $(`[data-chip="${pid}"]`);
    const card = (x: string) => $(`[data-mint="${suitOf(x) ?? 'back'}"]`)?.firstElementChild ?? null;
    const float = (text: string, at: DOMRect | null | undefined, pid: number, ms: number) => {
      const to = chip(pid);
      if (at && to) void fly(words(text), at, to, { ms, scaleTo: 0.9, arc: 30 }).then(() => pop(to, 1.06));
    };
    const run = (e: CEvent) => {
      if (e.t === 'gather') {
        const from = $(e.from === 'deck' ? '[data-deck]' : `[data-wagon="${e.from}"]`), ms = Math.min(420, total * 0.6), gap = Math.min(70, (total - ms) / Math.max(1, e.cards.length));
        if (!from) return;
        const b = from.getBoundingClientRect(), w = Math.min(44, b.width * 0.42), h = w * 1.4;
        e.cards.forEach((c, i) => {
          // a rival's draw stays face down, whatever this device knows
          const face = e.pid === viewer || e.from !== 'deck' ? card(c) : card('back'), pile = e.pid === viewer ? heap(c) : chip(e.pid);
          if (!face || !pile) return;
          const at = new DOMRect(b.left + b.width / 2 - w / 2 + (i - (e.cards.length - 1) / 2) * 13, b.top + 2, w, h);
          void fly(face, at, pile, { ms, delay: i * gap, spin: e.pid === viewer ? 0 : 14 }).then(() => pop(pile, 1.1, 220));
        });
      }
      if (e.t === 'load') {
        const loads = [...el.querySelectorAll<HTMLElement>(`[data-wagon="${e.wagon}"] [data-place]`)].slice(-e.cards.length);
        loads.forEach((x) => x.animate([{ transform: 'translateY(-26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: Math.min(320, total * 0.4), delay: e.why === 'emptied' ? total * 0.4 : total * 0.55, easing: EASE.spring, fill: 'backwards' }));
      }
      if (e.t === 'build') {
        const m = linkMiddle(LINK[e.link]), at = stage.current?.screen(m.x, m.y), ms = Math.min(300, total * 0.4);
        if (!at) return;
        e.cards.forEach((c, i) => {
          const face = card(c), from = e.pid === viewer ? heap(c) : chip(e.pid);
          if (face && from) { const b = from.getBoundingClientRect(), w = 34; void fly(face, new DOMRect(b.left + b.width / 2 - w / 2, b.top, w, w * 1.4), at, { ms, delay: i * 25, scaleTo: 0.3 }); }
        });
        after(lay * 0.7, () => float(`+${e.points}`, at, e.pid, floatFor(total, lay)));
      }
      if (e.t === 'mail') {
        const last = e.route[e.route.length - 1], l = LINK[last.link], { pts } = measure(l), end = last.to === l.b ? pts[pts.length - 1] : pts[0], ms = Math.min(420, total * 0.36);
        after(total - ms, () => {
          float(`+${e.points}`, stage.current?.screen(end[0], end[1]), e.pid, ms);
          if (e.toll) { const t = linkMiddle(LINK[e.toll.link]); float(`+${e.toll.points}`, stage.current?.screen(t.x, t.y), e.toll.pid, ms); }
        });
      }
      if (e.t === 'bag') $(`[data-bag="${e.place}"]`)?.animate([{ transform: 'translateY(-22px) rotate(-5deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: Math.max(0, total - 320), easing: EASE.spring, fill: 'backwards' });
      if (e.t === 'kept') { const c = $('[data-charters]'); if (e.pid === viewer) pop(c, 1.12); else pop(chip(e.pid), 1.06); }
      if (e.t === 'lastLap') after(total * 0.5, () => pop($('[data-lastlap]'), 1.12, 420));
      if (e.t === 'day') pop($('[data-weather]'), 1.08);
    };
    s.events.forEach(run);
    return () => timers.forEach((t) => clearTimeout(t));
  }, [now, s, viewer, root, stage]);

  return useMemo(() => ({ laying: now?.laying ?? null, trips: now?.trips ?? [], due: now?.due ?? NOTHING }), [now]);
}

/** A company's score with the points still in the air left off, each added as it lands. */
export function useLanded(score: number, pid: number, due: readonly Due[]): number {
  const [at, setAt] = useState({ due, ms: 0 });
  if (at.due !== due) setAt({ due, ms: 0 });
  const ms = at.due === due ? at.ms : 0;
  useEffect(() => {
    const timers = [...new Set(due.filter((d) => d.pid === pid).map((d) => d.at))].map((x) => window.setTimeout(() => setAt((o) => (o.due === due && o.ms < x ? { due, ms: x } : o)), x));
    return () => timers.forEach((t) => clearTimeout(t));
  }, [due, pid]);
  return due.reduce((n, d) => (d.pid === pid && d.at > ms ? n - d.points : n), score);
}

/** What the viewer's last gather brought, by suit, until their next move: "+1" on the piles. */
export function useGained(s: CState, viewer: number | null): Partial<Record<Suit, number>> | null {
  const [at, setAt] = useState<{ s: CState | null; viewer: number | null; got: Partial<Record<Suit, number>> | null }>({ s: null, viewer: null, got: null });
  if (at.s !== s || at.viewer !== viewer) {
    let got = at.viewer === viewer ? at.got : null;
    for (const e of s.events) {
      if (!('pid' in e) || e.pid !== viewer) continue;
      if (e.t === 'gather') { got = {}; for (const c of e.cards) { const x = suitOf(c); if (x) got[x] = (got[x] ?? 0) + 1; } } else if (e.t === 'build' || e.t === 'charters' || e.t === 'discard') got = null;
    }
    setAt({ s, viewer, got });
  }
  return at.got;
}
