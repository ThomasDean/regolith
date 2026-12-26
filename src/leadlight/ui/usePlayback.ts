// Plays the last action over the table. What's on screen (`v`) starts as the state before the
// move and steps to the state after it, so numbers change when the glass lands and not before.
// Moves are always checked against the real state: the show never holds anyone up, and any tap,
// a missed step, reduced motion or a remount simply puts the real table on screen.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { fly, pop, reducedMotion } from '../../kit/ui/motion';
import type { Glass, LState } from '../engine/types';
import { JOINT_AT, PANES } from '../engine/window';
import { script, type Fx, type Shown, type Spot } from './playback';
import { signed } from './words';

/** A number that rises off the window or a rival's chip. `x`, `y`: per cent of the window. */
export interface Float { id: number; pid: number; x: number; y: number; text: string; tone: 'pane' | 'ember' | 'prism' | 'field' | 'seal' | 'loss' }
export interface Show {
  /** the last pane laid in each window, and the joints it finished: safe to leave set */
  laid: Record<number, { pane: number; joints: number[] }>;
  floats: Float[];
  /** a field to glow for a moment */
  glow: { pid: number; panes: number[] } | null;
  /** the firing being announced */
  firing: number | null;
}
/** However long the show, anything the player must answer is on screen by now. */
const READY = 560;
const QUIET: Show = { laid: {}, floats: [], glow: null, firing: null };

/** Per cent across the window drawing, which is 972 units wide with a pane radius of 100. */
const pct = (n: number) => ((n * 100 + 486) / 972) * 100;
const canPlay = (prev: LState | null, s: LState) => !!prev && s.turn === prev.turn + 1 && prev.players.length === s.players.length && s.events.length > 0 && !s.endedBy && !reducedMotion() && !document.hidden;

let floatId = 0;

export function usePlayback({ s, prev, pace, seat, root }: { s: LState; prev: LState | null; pace: number; /** whose rack is on screen */ seat: RefObject<number>; root: RefObject<HTMLElement | null> }) {
  const plan = useMemo(() => (canPlay(prev, s) ? { from: prev!, ...script(s.events) } : null), [s, prev]);
  const [run, setRun] = useState<{ s: LState; v: Shown; done: boolean }>({ s, v: s, done: true });
  const [show, setShow] = useState<Show>(QUIET);
  const [readyFor, setReadyFor] = useState<LState | null>(null);
  const cur = run.s === s ? run : { s, v: plan?.from ?? s, done: !plan };
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; };

  useEffect(() => {
    if (!plan) { setShow((x) => (x.floats.length || x.glow || x.firing ? { ...x, floats: [], glow: null, firing: null } : x)); return; }
    const k = Math.min(1, (pace * 0.92) / plan.ms);
    // the first beat waits a tick, so an effect that's undone at once (as React does in development) shows nothing
    for (const b of plan.beats) {
      timers.current.push(setTimeout(() => {
        b.fx?.forEach((x) => effect(x, k));
        if (b.change) setRun((r) => ({ s, v: b.change!(r.s === s ? r.v : plan.from), done: false }));
      }, b.at * k));
    }
    timers.current.push(setTimeout(() => setRun({ s, v: s, done: true }), plan.ms * k));
    if (plan.ms * k > READY) timers.current.push(setTimeout(() => setReadyFor(s), READY));
    timers.current.push(setTimeout(() => setShow((x) => ({ ...x, floats: [], glow: null, firing: null })), plan.ms * k + 500));
    return stop;

    function effect(x: Fx, k: number) {
      const at = root.current;
      if (!at) return;
      const say = (f: Omit<Float, 'id'>) => setShow((q) => ({ ...q, floats: [...q.floats.slice(-8), { ...f, id: ++floatId }] }));
      switch (x.t) {
        case 'fly': {
          const node = shardAt(at, x.from, x.glass, seat.current) ?? shardAt(at, x.to, x.glass, seat.current), from = place(at, x.from, seat.current), to = place(at, x.to, seat.current);
          if (node && from && to && from !== to) void fly(node, from, to, { ms: x.ms * k, spin: x.to.at === 'pane' ? 200 : 40, scaleTo: x.to.at === 'pane' ? 0.9 : to.hasAttribute('data-chip') ? 0.6 : undefined });
          break;
        }
        case 'lay':
          setShow((q) => ({ ...q, laid: { ...q.laid, [x.pid]: { pane: x.pane, joints: x.joints } } }));
          say({ pid: x.pid, x: pct(PANES[x.pane].x), y: pct(PANES[x.pane].y), text: signed(x.points), tone: 'pane' });
          pop(at.querySelector(`[data-chip="${x.pid}"] .ll-window`), 1.14);
          // the artwork's own animations keep to the pace too
          if (k < 0.97) requestAnimationFrame(() => requestAnimationFrame(() => at.querySelector('.lt-hero')?.getAnimations({ subtree: true }).forEach((a) => { if ((a as CSSAnimation).animationName?.startsWith('ll-')) a.updatePlaybackRate(1 / k); })));
          break;
        case 'joint': say({ pid: x.pid, x: pct(JOINT_AT[x.joint].x), y: pct(JOINT_AT[x.joint].y), text: signed(x.points), tone: s.events.some((e) => e.k === 'joint' && e.joint === x.joint && e.kind === 'ember') ? 'ember' : 'prism' }); break;
        case 'field': {
          const mid = x.panes.reduce((m, i) => ({ x: m.x + PANES[i].x / x.panes.length, y: m.y + PANES[i].y / x.panes.length }), { x: 0, y: 0 });
          setShow((q) => ({ ...q, glow: { pid: x.pid, panes: x.panes } }));
          // under the field, clear of the joints' own numbers
          say({ pid: x.pid, x: Math.min(82, Math.max(18, pct(mid.x))), y: Math.min(95, pct(Math.max(...x.panes.map((i) => PANES[i].y))) + 9), text: `Field ${signed(x.points)}`, tone: 'field' });
          break;
        }
        case 'bonus': say({ pid: x.pid, x: 50, y: 50, text: `Four fields ${signed(x.points)}`, tone: 'field' }); break;
        case 'commission': {
          const seal = at.querySelector(`[data-seal="${x.slot}"]`);
          pop(seal, 1.3, 620 * k);
          // two at once stack up
          say({ pid: x.pid, x: 50, y: 13 + 8 * s.events.filter((e) => e.k === 'commission' && e.slot < x.slot).length, text: `Commission ${signed(x.points)}`, tone: 'seal' });
          break;
        }
        case 'shatter': {
          for (const g of new Set(x.glass)) { const el = shardAt(at, { at: 'rack', pid: x.pid, glass: g }, g, seat.current); if (el) shatter(el, 420 * k); }
          if (x.points) say({ pid: x.pid, x: 50, y: 88, text: signed(x.points), tone: 'loss' });
          break;
        }
        case 'firing': setShow((q) => ({ ...q, firing: x.round })); break;
      }
    }
  }, [plan, s, pace, seat, root]);

  /** Puts the real table on screen now. */
  const finish = useCallback(() => {
    if (!timers.current.length) return;
    stop();
    setRun({ s, v: s, done: true });
    setShow((x) => ({ ...x, floats: [], glow: null, firing: null }));
  }, [s]);

  return { v: cur.v, show, playing: !cur.done, ready: cur.done || readyFor === s, finish };
}

/** Where a shard leaves from or lands. Other players' racks are their chips. */
function place(root: HTMLElement, spot: Spot, me: number): Element | null {
  const chip = (pid: number) => root.querySelector(`[data-chip="${pid}"]`);
  switch (spot.at) {
    case 'kiln': return root.querySelectorAll(`[data-kiln="${spot.kiln}"] .ll-shard[data-glass="${spot.glass}"]`)[spot.nth] ?? root.querySelector(`[data-kiln="${spot.kiln}"]`);
    case 'bin': return root.querySelector(`[data-bin] .ll-bin > div > :nth-child(${spot.place + 1})`);
    case 'rack': return spot.pid === me ? root.querySelector(`[data-rack="${spot.glass}"] .ll-shard`) : chip(spot.pid);
    case 'pane': return root.querySelectorAll(`.lt-hero[data-pid="${spot.pid}"] .ll-pane`)[spot.pane] ?? chip(spot.pid);
  }
}
const shardAt = (root: HTMLElement, spot: Spot, glass: Glass, me: number): Element | null => {
  const at = place(root, spot, me);
  return at?.classList.contains('ll-shard') ? at : at?.querySelector('.ll-shard') ?? root.querySelector(`.ll-shard[data-glass="${glass}"]`);
};

const PIECES = [['0 0, 62% 0, 40% 48%, 0 62%', -26, 10, -70], ['62% 0, 100% 0, 100% 70%, 40% 48%', 28, 4, 60], ['0 62%, 40% 48%, 100% 70%, 100% 100%, 0 100%', 4, 34, 35]] as const;
/** The shard breaks in three and falls. */
function shatter(el: Element, ms: number) {
  const b = el.getBoundingClientRect();
  if (!b.width) return;
  for (const [cut, dx, dy, turn] of PIECES) {
    const bit = document.createElement('div');
    bit.className = 'kg-ghost';
    bit.setAttribute('aria-hidden', 'true');
    Object.assign(bit.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px`, clipPath: `polygon(${cut})` });
    bit.append(el.cloneNode(true));
    document.body.append(bit);
    const a = bit.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.5}px, ${dy * 0.3 - 8}px) rotate(${turn / 2}deg)`, opacity: 1, offset: 0.4 }, { transform: `translate(${dx}px, ${dy + 14}px) rotate(${turn}deg)`, opacity: 0 }], { duration: ms, easing: 'ease-in', fill: 'both' });
    a.finished.catch(() => {}).finally(() => bit.remove());
  }
}
