// Plays the last action over the table, from s.events. All of it is decoration laid over a state that is
// already final, so it can be cut short, skipped or missed without anything being wrong.
import { useEffect, type RefObject } from 'react';
import { fly, pop, reducedMotion } from '../../kit/ui/motion';
import { FORAGE, type HEvent, type HState, type Purse } from '../engine';
import { picture } from './art/paths';


/** A copy of one of the hidden signs, wrapped so that it keeps its colours outside the table. */
function sign(root: Element, name: string): HTMLElement | null {
  const from = root.querySelector(`[data-sign="${name}"]`)?.firstElementChild;
  if (!from) return null;
  const box = document.createElement('div'), art = from.cloneNode(true) as HTMLElement;
  box.className = 'hedgerow hg-sign';
  Object.assign(art.style, { width: '100%', height: '100%', display: 'block' });
  box.append(art);
  return box;
}
const spot = (el: Element, size = 26, high = 0.4) => { const r = el.getBoundingClientRect(); return new DOMRect(r.left + r.width / 2 - size / 2, r.top + r.height * high - size / 2, size, size); };

/** `shown` is the player whose hedge is on the screen. */
export function useMotion(ref: RefObject<HTMLElement | null>, s: HState, prev: HState | null, viewer: number | null, shown: number, pace: number) {
  useEffect(() => {
    const root = ref.current;
    if (!root || !prev || !s.events.length || reducedMotion() || document.hidden || !root.offsetWidth) return;
    const timers: ReturnType<typeof setTimeout>[] = [], q = (x: string) => root.querySelector<HTMLElement>(x);
    const actor = s.events.find((e): e is HEvent & { pid: number } => 'pid' in e && e.e !== 'turn')?.pid, own = actor === viewer;
    const bird = (pid: number, space: number | null) => (space !== null && pid === shown ? q(`.hg-bird[data-space="${space}"]`) : null);
    const chip = (pid: number) => q(`[data-chip="${pid}"]`);
    const storeOf = (pid: number, f: string) => (pid === viewer ? q(`[data-store="${f}"]`) : null) ?? chip(pid);

    // a rival's move has to be over before the next one comes
    const quick = !own && s.phase !== 'over', ms = quick ? Math.max(130, Math.min(440, pace * 0.48)) : 440;

    // ---------------------------------------------------------------- the pieces
    const stir = (space: number, pid: number) => {
      const el = bird(pid, space), card = el?.querySelector('.pic');
      if (!el || !card) return pop(chip(pid), 1.06, 260);
      card.animate([{ transform: 'none' }, { transform: 'translateY(-3px) rotate(-2.6deg) scale(1.05)', offset: 0.3 }, { transform: 'translateY(0) rotate(2deg) scale(1.03)', offset: 0.65 }, { transform: 'none' }], { duration: ms, easing: 'ease-in-out' });
      const at = el.getBoundingClientRect(), box = q('.hg-fx')?.getBoundingClientRect();
      if (!box) return;
      for (let i = 0; i < 3; i++) {
        const n = sign(root, 'note');
        if (!n) return;
        Object.assign(n.style, { position: 'absolute', left: `${at.left - box.left + at.width * (0.3 + i * 0.2) - 9}px`, top: `${at.top - box.top + 4}px`, width: '18px', height: '18px', opacity: '0' });
        q('.hg-fx')!.append(n);
        const go = n.animate([{ opacity: 0, transform: 'translateY(6px) scale(.6)' }, { opacity: 1, transform: `translate(${(i - 1) * 5}px, -10px) scale(1)`, offset: 0.3 }, { opacity: 0, transform: `translate(${(i - 1) * 13}px, -40px) rotate(${(i - 1) * 16}deg)` }], { duration: ms * 1.45, delay: i * ms * 0.2, easing: 'ease-out', fill: 'both' });
        go.finished.catch(() => null).finally(() => n.remove());
      }
    };
    const bring = (name: string, from: Element | null, to: Element | null, n = 1, size = 26) => {
      if (!from || !to) return;
      for (let i = 0; i < Math.min(n, 4); i++) {
        const g = sign(root, name);
        if (!g) return;
        const a = spot(from, size);
        a.x += (i - (n - 1) / 2) * 16;
        fly(g, a, spot(to, size, 0.5), { ms, delay: i * ms * 0.16, scaleTo: 0.85 }).then(() => { if (i === 0 && to.isConnected) pop(to, 1.12, 240); });
      }
    };
    const forage = (p: Purse, from: Element | null, pid: number) => FORAGE.forEach((f) => { if (p[f]) bring(f, from, storeOf(pid, f), p[f]); });
    /** where the hour's own gifts come from: the sun or moon over the hedge */
    const sun = q('[data-sun]');

    // ---------------------------------------------------------------- the running order
    const steps: [at: number, run: () => void][] = [];
    let t = 0;
    for (const e of s.events) {
      switch (e.e) {
        case 'call': steps.push([t, () => sun && pop(sun, 1.5, 420)]); t += 140; break;
        case 'lure': {
          const from = own ? q('[data-hand]') : chip(e.pid), pay = e.pay;
          steps.push([t, () => {
            const el = bird(e.pid, e.space);
            if (!own) pop(chip(e.pid), 1.08, 300);
            if (!el || !from) return;
            const a = from.getBoundingClientRect(), b = el.getBoundingClientRect(), dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
            if (own) FORAGE.forEach((f) => { if (pay[f]) bring(f, q(`[data-store="${f}"]`), el, pay[f], 20); });
            el.style.zIndex = '9';
            el.animate([
              { transform: `translate(${dx}px, ${dy}px) scale(.55) rotate(${dx > 0 ? 10 : -10}deg)`, opacity: 0.4 },
              { transform: `translate(${dx * 0.42}px, ${dy * 0.42 - 34}px) scale(1.12) rotate(${dx > 0 ? -5 : 5}deg)`, opacity: 1, offset: 0.55 },
              { transform: 'translate(0, -7px) scale(1.06) rotate(1deg)', offset: 0.85 },
              { transform: 'none' },
            ], { duration: ms * 1.15, easing: 'cubic-bezier(.3,.7,.3,1)' }).finished.catch(() => null).finally(() => { el.style.zIndex = ''; });
          }]);
          t += 420;
          break;
        }
        case 'sing': steps.push([t, () => stir(e.space, e.pid)]); t += 230; break;
        case 'copy': steps.push([t, () => bring('note', bird(e.pid, e.from), bird(e.pid, e.space))]); t += 160; break;
        case 'gain': {
          // a gain lands just after the song that brought it; answers all come in together at the end
          const at = e.why === 'wake' ? Math.max(0, t - 110) : t;
          steps.push([at, () => forage(e.got, (e.why === 'gift' ? sun : e.why === 'shared' ? bird(actor ?? -1, e.space) ?? chip(actor ?? -1) : bird(e.pid, e.space)) ?? chip(e.pid), e.pid)]);
          if (e.why !== 'answer') t += 90;
          break;
        }
        case 'give': steps.push([t, () => forage(e.gave, q(`[data-store="${FORAGE.find((f) => e.gave[f])}"]`), e.pid)]); break;
        case 'draw': {
          const home = e.pid === viewer ? q('[data-hand]') : chip(e.pid), slot = typeof e.from === 'number' ? q(`[data-mini="${e.from}"]`) : null;
          steps.push([t, () => bring('back', (slot?.offsetWidth ? slot : null) ?? bird(e.pid, e.space) ?? sun, home, 1, 40)]);
          t += 90;
          break;
        }
        case 'store': steps.push([t, () => bring('stored', e.why === 'gift' ? sun : bird(e.pid, e.space), bird(e.pid, e.space)?.querySelector('.stored') ?? chip(e.pid), e.n, 20)]); t += 90; break;
        case 'away': {
          if (e.pid === shown) steps.push([t, () => {
            const el = bird(e.pid, e.space), box = q('.hg-fx');
            if (!el || !box) return;
            const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(), g = document.createElement('div');
            g.className = 'hg-flown';
            Object.assign(g.style, { left: `${a.left - b.left}px`, top: `${a.top - b.top}px`, width: `${a.width}px`, height: `${a.width * 1.2}px`, backgroundImage: `url(${picture(`birds/${e.card}`)})` });
            box.append(g);
            g.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(-6px, -22px) rotate(-5deg)', opacity: 1, offset: 0.25 }, { transform: `translate(${b.width * 0.3}px, ${-(a.top - b.top) - 90}px) rotate(12deg) scale(.35)`, opacity: 0 }], { duration: 1150, easing: 'cubic-bezier(.5,.1,.6,1)', fill: 'both' }).finished.catch(() => null).finally(() => g.remove());
          }]);
          t += e.pid === shown ? 130 : 0;
          break;
        }
      }
    }
    const room = own ? 950 : quick ? Math.max(60, pace - ms - 90) : 1100, k = t > 0 ? Math.min(1, room / t) : 1;
    for (const [at, run] of steps) if (at) timers.push(setTimeout(run, at * k)); else run();
    return () => timers.forEach(clearTimeout);
  }, [s.turn]); // eslint-disable-line react-hooks/exhaustive-deps -- once for each action
}
