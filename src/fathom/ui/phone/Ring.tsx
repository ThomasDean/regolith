// The players' oceans in a ring: swipe on for the next player in turn order, and after the last
// comes the first again. One page shows at a time; the one coming in slides beside it.
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(0.2, 0.75, 0.3, 1)';

export function Ring({ n, at, onAt, onTouch, render }: { n: number; at: number; onAt: (k: number) => void; onTouch: () => void; render: (k: number) => React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const pages = useRef<(HTMLDivElement | null)[]>([]);
  const cur = useRef(at);
  const pull = useRef(0);
  const timer = useRef(0);
  const place = useCallback((x: number, other: number | null, dir: 1 | -1, ms = 0) => {
    const w = box.current?.clientWidth ?? 0;
    pages.current.forEach((el, k) => {
      if (!el) return;
      const here = k === cur.current;
      el.style.visibility = here || k === other ? 'visible' : 'hidden';
      el.style.transition = ms ? `transform ${ms}ms ${EASE}` : 'none';
      el.style.transform = here || k === other ? `translate3d(${here ? x : x + dir * w}px, 0, 0)` : '';
      el.inert = !here;
    });
  }, []);
  const settle = useCallback((to: number) => { window.clearTimeout(timer.current); timer.current = 0; cur.current = to; pull.current = 0; place(0, null, 1); }, [place]);

  useLayoutEffect(() => {
    if (timer.current) settle(cur.current);
    if (at === cur.current) { place(0, null, 1); return; }
    const fwd = (at - cur.current + n) % n;
    const dir: 1 | -1 = pull.current < 0 ? 1 : pull.current > 0 ? -1 : fwd <= n / 2 ? 1 : -1;
    const w = box.current?.clientWidth ?? 0, ms = calm() ? 0 : Math.max(130, 290 * (1 - Math.abs(pull.current) / Math.max(1, w)));
    place(pull.current, at, dir);
    if (!ms) { settle(at); return; }
    void box.current?.offsetWidth; // start the slide from where the finger left it
    place(-dir * w, at, dir, ms);
    timer.current = window.setTimeout(() => settle(at), ms + 20);
  }, [at, n, place, settle]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const grab = useRef<{ x: number; y: number; id: number; t: number; on: boolean } | null>(null);
  const swiped = useRef(false);
  const other = (dx: number) => (dx < 0 ? cur.current + 1 : cur.current - 1 + n) % n;
  const end = (e: React.PointerEvent, keep: boolean) => {
    const g = grab.current;
    grab.current = null;
    if (!g?.on) return;
    swiped.current = true;
    window.setTimeout(() => { swiped.current = false; }, 60);
    const dx = e.clientX - g.x, w = box.current?.clientWidth ?? 1, quick = Math.abs(dx) / Math.max(1, e.timeStamp - g.t) > 0.45;
    if (keep && (Math.abs(dx) > w * 0.24 || (quick && Math.abs(dx) > 24))) { pull.current = dx; onAt(other(dx)); return; }
    const k = other(dx), dir = dx < 0 ? 1 : -1;
    place(0, k, dir, calm() ? 0 : 180);
    timer.current = window.setTimeout(() => settle(cur.current), 200);
  };
  return (
    <div className="fp-ring" ref={box}
      onPointerDown={(e) => { onTouch(); if (timer.current) settle(at); grab.current = n > 1 && e.isPrimary && !(e.target as HTMLElement).closest('[data-scrolls]') ? { x: e.clientX, y: e.clientY, id: e.pointerId, t: e.timeStamp, on: false } : null; }}
      onPointerMove={(e) => {
        const g = grab.current;
        if (!g || e.pointerId !== g.id) return;
        const dx = e.clientX - g.x, dy = e.clientY - g.y;
        if (!g.on) {
          if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { grab.current = null; return; }
          if (Math.abs(dx) < 10) return;
          g.on = true;
          try { box.current?.setPointerCapture(g.id); } catch { /* already let go */ }
        }
        place(dx, other(dx), dx < 0 ? 1 : -1);
      }}
      onPointerUp={(e) => end(e, true)} onPointerCancel={(e) => end(e, false)}
      onClickCapture={(e) => { if (swiped.current) { e.stopPropagation(); e.preventDefault(); } }}>
      {Array.from({ length: n }, (_, k) => <div key={k} className="fp-page" data-page={k} ref={(el) => { pages.current[k] = el; }}>{render(k)}</div>)}
    </div>
  );
}
