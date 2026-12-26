// The map you move with your fingers: one finger drags, two pinch, a double tap or the wheel zooms.
// While anything moves only one transform changes, straight on the element; React hears about the
// new size once, when it settles, and redraws the track and lettering to suit it.
import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from 'react';
import { LINKS, MAP_H, MAP_W, TOWN, TOWNS, linkMiddle, linkNear } from '../engine/map';
import type { CState, LinkId, Point, RegionId, Town, TownId } from '../engine/types';
import { reducedMotion, useNoFling } from '../../kit/ui/motion';
import { Chart, LinkTrack, Run, TownLabel, TownMark, WeatherMark, type Leg } from './art';
import { CHART } from './art/spots';
import { placeNames, placeRegions } from './facts';

/** px per map unit at which the art was drawn to be seen whole: a 390px wide phone */
const BASE = 3.9;
const MAX = 14;
/** the strip of plain country along the top edge that needn't show when the map is whole */
const SPARE_TOP = 4;
const TAP = 9, DOUBLE_MS = 300;

export interface Inset { t: number; r: number; b: number; l: number }
export interface StageApi {
  /** the whole state again */
  fit: () => void;
  zoom: (by: number) => void;
  /** move (and pull back if need be) until all these places show */
  reveal: (points: Point[]) => void;
  /** where a place on the map is on the screen */
  screen: (x: number, y: number) => DOMRect | null;
}
export interface Trip { key: string; legs: Leg[]; color: string; ms: number; delay: number }

/** What's drawn on the map. */
export interface Scene {
  s: CState;
  /** whose network colours the towns; null for nobody's */
  seat: number | null;
  /** links to light because they can be built */
  lit: ReadonlySet<LinkId>;
  picked: LinkId | null;
  /** links shown as a way still to build, or a rival's to cross */
  route: readonly LinkId[];
  /** when set, every other link steps back */
  focus: ReadonlySet<LinkId> | null;
  /** towns ringed and named first */
  towns: readonly TownId[];
  laying: { link: LinkId; slot: number; pace: number } | null;
  trips: readonly Trip[];
  /** regions to name on the map, ticked when reached */
  regions: ReadonlySet<RegionId> | null;
}
export interface MapStageProps {
  scene: Scene;
  /** what's laid over each side of the map, always */
  inset: Inset;
  /** px at the bottom hidden by an open panel: the map keeps its size but can be moved clear of it */
  cover: number;
  onLink: (id: LinkId) => void;
  onTown: (id: TownId) => void;
  onEmpty: () => void;
  api: Ref<StageApi>;
}

interface View { x: number; y: number; s: number }
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

export function MapStage(p: MapStageProps) {
  const stage = useRef<HTMLDivElement>(null), layer = useRef<HTMLDivElement>(null);
  useNoFling(stage);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  /** the scale the layer is laid out at; between settles the transform makes up the difference */
  const [cam, setCam] = useState(0);
  /** near enough whole that the country beyond its edges shows */
  const [whole, setWhole] = useState(true);
  const v = useRef<View>({ x: 0, y: 0, s: 0 }), laid = useRef(0), home = useRef(true), box = useRef({ w: 0, h: 0 }), inset = useRef(p.inset), cover = useRef(0);
  const raf = useRef(0), glide = useRef(0), settleLater = useRef(0);

  const least = useCallback(() => { const { w, h } = box.current, i = inset.current; return Math.min((w - i.l - i.r) / MAP_W, (h - i.t - i.b) / (MAP_H - SPARE_TOP)); }, []);
  /** keeps the sheet on the table: centred while it's smaller than the view, never dragged out of sight when bigger */
  const hold = useCallback(() => {
    const { w, h } = box.current, i = inset.current, c = v.current, pad = 14;
    const one = (at: number, len: number, a: number, b: number) => (len <= b - a ? a + (b - a - len) / 2 : clamp(at, b - len - pad, a + pad));
    c.x = one(c.x, MAP_W * c.s, i.l, w - i.r);
    c.y = one(c.y, MAP_H * c.s, i.t, h - i.b - cover.current);
  }, []);
  const paint = useCallback(() => {
    raf.current = 0;
    const el = layer.current, c = v.current;
    if (el && laid.current) el.style.transform = `translate3d(${c.x}px, ${c.y}px, 0) scale(${c.s / laid.current})`;
  }, []);
  const draw = useCallback(() => { hold(); if (!raf.current) raf.current = requestAnimationFrame(paint); }, [hold, paint]);
  const settle = useCallback(() => { home.current = v.current.s <= least() * 1.01; setCam(v.current.s); setWhole(v.current.s < least() * 1.5); }, [least]);
  const stop = useCallback(() => { cancelAnimationFrame(glide.current); glide.current = 0; }, []);

  /** Glides to a view, then settles. */
  const go = useCallback((to: View, ms = 280) => {
    stop();
    const from = { ...v.current };
    const end = () => { v.current = { ...to }; draw(); settle(); };
    if (reducedMotion() || ms <= 0) return end();
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms), e = 1 - (1 - k) ** 3;
      if (k >= 1) return end();
      v.current = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, s: from.s + (to.s - from.s) * e };
      draw();
      glide.current = requestAnimationFrame(step);
    };
    glide.current = requestAnimationFrame(step);
  }, [draw, settle, stop]);
  /** The view with the place now at (px, py) staying put while the scale becomes `s`. */
  const around = useCallback((px: number, py: number, s: number): View => {
    const c = v.current, to = clamp(s, least(), Math.max(MAX, least()));
    return { x: px - ((px - c.x) / c.s) * to, y: py - ((py - c.y) / c.s) * to, s: to };
  }, [least]);
  const fit = useCallback((ms?: number) => {
    const { w, h } = box.current, i = inset.current, s = least();
    go({ s, x: i.l + (w - i.l - i.r - MAP_W * s) / 2, y: i.t - SPARE_TOP * s + (h - i.t - i.b - (MAP_H - SPARE_TOP) * s) / 2 }, ms);
  }, [go, least]);

  useLayoutEffect(() => {
    const el = stage.current!;
    const read = () => { const w = el.clientWidth, h = el.clientHeight; if (w && h) setSize((o) => (o && o.w === w && o.h === h ? o : { w, h })); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // a new room to fill: stay whole if it was whole, otherwise keep the same place in the middle
  const { t, r, b, l } = p.inset;
  useLayoutEffect(() => {
    if (!size) return;
    const old = { ...box.current };
    inset.current = { t, r, b, l };
    box.current = size;
    const c = v.current;
    if (!c.s || home.current) { fit(0); return; }
    c.x += (size.w - old.w) / 2; c.y += (size.h - old.h) / 2;
    if (c.s < least()) c.s = least();
    hold();
    settle();
    paint();
  }, [size, t, r, b, l, fit, hold, least, paint, settle]);
  // a panel came or went: the map slides to make the most of the room
  useEffect(() => {
    if (cover.current === p.cover) return;
    cover.current = p.cover;
    if (!v.current.s) return;
    const from = { ...v.current };
    hold();
    const to = { ...v.current };
    v.current = from;
    if (Math.abs(to.y - from.y) > 1) go(to);
  }, [p.cover, go, hold]);
  // the layer has just been laid out at the settled scale: the transform goes back to a plain move
  useLayoutEffect(() => { laid.current = cam; if (cam) { hold(); paint(); } }, [cam, hold, paint]);
  useEffect(() => () => { cancelAnimationFrame(raf.current); cancelAnimationFrame(glide.current); clearTimeout(settleLater.current); }, []);

  useImperativeHandle(p.api, () => ({
    fit: () => fit(),
    zoom: (by) => go(around(box.current.w / 2, box.current.h / 2, v.current.s * by), 220),
    reveal: (points) => {
      const { w, h } = box.current, i = inset.current, c = v.current, m = 30;
      if (!w || !points.length) return;
      const xs = points.map((q) => q[0]), ys = points.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const L = i.l + m, R = w - i.r - m, T = i.t + m, B = Math.max(T + 60, h - i.b - m - cover.current);
      const s = clamp(Math.min(c.s, (R - L) / Math.max(1, x1 - x0), (B - T) / Math.max(1, y1 - y0)), least(), MAX);
      const mid = around(w / 2, h / 2, s);
      const shift = (at: number, a: number, z: number, lo: number, hi: number) => { const p0 = at + a * s, p1 = at + z * s; return p0 < lo ? lo - p0 : p1 > hi ? hi - p1 : 0; };
      const to = { s, x: mid.x + shift(mid.x, x0, x1, L, R), y: mid.y + shift(mid.y, y0, y1, T, B) };
      if (Math.abs(to.x - c.x) + Math.abs(to.y - c.y) > 2 || to.s !== c.s) go(to);
    },
    screen: (x, y) => {
      const el = stage.current?.getBoundingClientRect(), c = v.current;
      if (!el?.width) return null;
      return new DOMRect(el.left + clamp(c.x + x * c.s, 4, el.width - 4) - 17, el.top + clamp(c.y + y * c.s, 4, el.height - 4) - 17, 34, 34);
    },
  }), [around, fit, go, least]);

  // ---------------------------------------------------------------- fingers, mouse and wheel
  const down = useRef(new Map<number, { x: number; y: number }>());
  const g = useRef({ moved: false, x: 0, y: 0, dist: 0, s: 0, vx: 0, vy: 0, at: 0, tapAt: -1e9, tapX: 0, tapY: 0, mx: 0, my: 0 });
  const local = (e: { clientX: number; clientY: number }) => { const q = stage.current!.getBoundingClientRect(); return { x: e.clientX - q.left, y: e.clientY - q.top }; };
  const pinch = () => { const [a, c] = [...down.current.values()]; return { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2, d: Math.hypot(a.x - c.x, a.y - c.y) || 1 }; };
  const props = useRef(p);
  useEffect(() => { props.current = p; });

  const tap = (x: number, y: number, now: number) => {
    const c = v.current, a = g.current;
    if (now - a.tapAt < DOUBLE_MS && Math.hypot(x - a.tapX, y - a.tapY) < 34) {
      a.tapAt = -1e9;
      props.current.onEmpty();
      if (c.s >= Math.max(least() * 2, BASE * 1.7)) return fit();
      // the place under the first tap, even if the map has begun to slide clear of a panel since
      const s = Math.max(least() * 2.4, BASE * 2.3);
      return go({ s, x: x - a.mx * s, y: y - a.my * s });
    }
    const mx = (x - c.x) / c.s, my = (y - c.y) / c.s;
    Object.assign(a, { tapAt: now, tapX: x, tapY: y, mx, my });
    const town = TOWNS.find((q) => Math.hypot(q.x - mx, q.y - my) * c.s < 11);
    if (town) return props.current.onTown(town.id);
    const link = linkNear(mx, my, Math.min(7, 30 / c.s));
    if (link) props.current.onLink(link.id); else props.current.onEmpty();
  };

  const onDown = (e: PointerEvent) => {
    if (e.button > 0 || down.current.size > 1) return;
    stop();
    clearTimeout(settleLater.current);
    stage.current!.setPointerCapture(e.pointerId);
    const q = local(e);
    down.current.set(e.pointerId, q);
    if (down.current.size === 1) Object.assign(g.current, { moved: false, x: q.x, y: q.y, vx: 0, vy: 0, at: e.timeStamp });
    else { const m = pinch(); Object.assign(g.current, { moved: true, x: m.x, y: m.y, dist: m.d, s: v.current.s, vx: 0, vy: 0 }); }
  };
  const onMove = (e: PointerEvent) => {
    const q = local(e);
    if (!down.current.has(e.pointerId)) {
      if (e.pointerType === 'mouse') { const c = v.current; stage.current!.style.cursor = linkNear((q.x - c.x) / c.s, (q.y - c.y) / c.s, Math.min(4, 18 / c.s)) ? 'pointer' : ''; }
      return;
    }
    down.current.set(e.pointerId, q);
    const a = g.current;
    if (down.current.size === 1) {
      if (!a.moved) { if (Math.hypot(q.x - a.x, q.y - a.y) < TAP) return; a.moved = true; a.x = q.x; a.y = q.y; a.at = e.timeStamp; return; }
      const dt = Math.max(1, e.timeStamp - a.at), dx = q.x - a.x, dy = q.y - a.y;
      a.vx = a.vx * 0.6 + (dx / dt) * 0.4; a.vy = a.vy * 0.6 + (dy / dt) * 0.4;
      a.x = q.x; a.y = q.y; a.at = e.timeStamp;
      v.current.x += dx; v.current.y += dy;
    } else {
      const m = pinch();
      v.current = around(a.x, a.y, a.s * (m.d / a.dist));
      v.current.x += m.x - a.x; v.current.y += m.y - a.y;
      a.x = m.x; a.y = m.y;
    }
    draw();
  };
  const onUp = (e: PointerEvent) => {
    if (!down.current.delete(e.pointerId)) return;
    const a = g.current;
    if (down.current.size) { const [q] = down.current.values(); Object.assign(a, { x: q.x, y: q.y, at: e.timeStamp, vx: 0, vy: 0 }); return; }
    if (!a.moved) { if (e.type === 'pointerup') tap(a.x, a.y, e.timeStamp); return; }
    settle();
    // let go of a drag and the map runs on a little
    if (reducedMotion() || e.timeStamp - a.at > 60 || Math.hypot(a.vx, a.vy) < 0.15) return;
    let last = performance.now();
    const run = (now: number) => {
      const dt = Math.min(40, now - last), k = 0.995 ** dt;
      last = now;
      v.current.x += a.vx * dt; v.current.y += a.vy * dt; a.vx *= k; a.vy *= k;
      draw();
      if (Math.hypot(a.vx, a.vy) > 0.02) glide.current = requestAnimationFrame(run);
    };
    glide.current = requestAnimationFrame(run);
  };
  useEffect(() => {
    const el = stage.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      stop();
      const q = local(e), step = e.deltaMode ? 30 : 1;
      v.current = around(q.x, q.y, v.current.s * Math.exp(-clamp(e.deltaY * step, -160, 160) * (e.ctrlKey ? 0.01 : 0.0022)));
      draw();
      clearTimeout(settleLater.current);
      settleLater.current = window.setTimeout(settle, 140);
    };
    const no = (e: Event) => e.preventDefault();
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('gesturestart', no);
    return () => { el.removeEventListener('wheel', wheel); el.removeEventListener('gesturestart', no); };
  }, [around, draw, settle, stop]);
  const onKey = (e: KeyboardEvent) => {
    const by = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
    if (by) go({ ...v.current, x: v.current.x + by[0], y: v.current.y + by[1] }, 120);
    else if (e.key === '+' || e.key === '=') go(around(box.current.w / 2, box.current.h / 2, v.current.s * 1.4), 160);
    else if (e.key === '-') go(around(box.current.w / 2, box.current.h / 2, v.current.s / 1.4), 160);
    else if (e.key === '0') fit();
    else return;
    e.preventDefault();
  };

  return (
    <div ref={stage} className="ct-stage" tabIndex={0} role="group" aria-label="Map of Texas. Drag to move, pinch to zoom, tap a link to see it. The Ready to build list has the same links as buttons."
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onKeyDown={onKey}>
      <div ref={layer} className="ct-sheet" style={{ width: MAP_W * cam, height: MAP_H * cam }}>
        {cam > 0 && whole && <Beyond scale={cam} />}
        {cam > 0 && <Sheet {...p.scene} scale={cam} />}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the map itself

/** units of country painted past each edge, fading into the dark, so the sheet never ends in a hard line */
const BEYOND = 16;
/** how much of the picture's edge is drawn out to fill that: plenty at the sides, but only the bare margin above and below, or the Panhandle would show twice */
const TAKEN = { side: BEYOND, top: 3, foot: 4 };
/** and tucked under the sheet by this much, so no seam shows */
const TUCK = 0.5;
const strip = (i: number, len: number, taken: number) => (i ? { at: i < 0 ? `${(-100 * BEYOND) / len}%` : `${100 - (100 * TUCK) / len}%`, size: `${(100 * (BEYOND + TUCK)) / len}%`, inner: `${(100 * len) / taken}%` } : { at: '0', size: '100%', inner: '100%' });
/** The chart mirrored past its edges: the same picture eight times, so it costs nothing to load. */
const Beyond = memo(function Beyond({ scale }: { scale: number }) {
  return (
    <div className="ct-beyond" aria-hidden="true">
      {[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => {
        if (!i && !j) return null;
        const x = strip(i, MAP_W, TAKEN.side), y = strip(j, MAP_H, j < 0 ? TAKEN.top : TAKEN.foot);
        return (
          <div key={`${i}${j}`} style={{ left: x.at, width: x.size, top: y.at, height: y.size }}>
            <img src={`${import.meta.env.BASE_URL}art/causeway/${CHART.overview.src}.webp`} width={CHART.overview.w} height={CHART.overview.h} alt="" draggable={false} decoding="async"
              style={{ width: x.inner, height: y.inner, [i < 0 ? 'right' : 'left']: 0, [j < 0 ? 'bottom' : 'top']: 0, transform: `scale(${i ? -1 : 1}, ${j ? -1 : 1})` }} />
          </div>
        );
      }))}
      <i style={{ inset: -BEYOND * scale - 1, boxShadow: `inset 0 0 ${10 * scale}px ${5 * scale}px var(--ct-dark)` }} />
    </div>
  );
});

const same = <T,>(cache: Map<string, T>, key: string, make: () => T): T => { let x = cache.get(key); if (x === undefined) cache.set(key, x = make()); return x; };
const paints = new Map<string, (string | null)[]>();

const Sheet = memo(function Sheet({ s, seat, lit, picked, route, focus, towns, laying, trips, regions, scale }: Scene & { scale: number }) {
  const z = scale / BASE;
  const trackK = Math.round(clamp(z ** -0.3, 0.6, 1.05) * 20) / 20, townK = clamp(z ** -0.6, 0.35, 1.15);
  // letters are 12px when the state is whole on a phone and grow a little as you go in
  const letters = 12 * clamp(z ** 0.32, 1, 1.5), nameK = letters / (3.1 * scale);
  const names = useMemo(() => placeNames(nameK, [...towns]), [nameK, towns]);
  const detail = z > 1.35 || scale * (typeof devicePixelRatio === 'number' ? devicePixelRatio : 1) > 14;
  const [near, setNear] = useState(detail);
  if (detail && !near) setNear(true);
  const mine = useMemo(() => {
    const at = new Set<TownId>();
    if (seat !== null) for (const l of LINKS) if (s.built[l.id].includes(seat)) { at.add(l.a); at.add(l.b); }
    return at;
  }, [s.built, seat]);
  // when a company's reach is shown its own towns keep their names, and the rest make way for the regions'
  const named = useMemo(() => (regions && z < 1.5 ? new Map([...names].filter(([t]) => mine.has(t))) : names), [regions, z, names, mine]);
  const reach = useMemo(() => (regions ? placeRegions(nameK, named, regions, focus ?? []) : []), [regions, nameK, named, focus]);
  const ringed = new Set(towns), way = new Set(route), today = s.weather;
  // on the links you might build; out of the way while something else is being shown
  const marks = today && !focus ? LINKS.filter((l) => (l.terrain === today.fair || l.terrain === today.foul) && s.built[l.id].includes(null)) : [];
  return (
    <>
      <Chart detail={near} />
      <svg className="ct-net" viewBox={`0 0 ${MAP_W} ${MAP_H}`} aria-hidden="true">
        {LINKS.map((l) => {
          const colors = s.built[l.id].map((x) => (x === null ? null : s.players[x].color));
          return (
            <LinkTrack key={l.id} link={l} k={trackK} built={same(paints, colors.join(), () => colors)}
              glow={picked === l.id ? 'picked' : way.has(l.id) ? 'route' : !focus && lit.has(l.id) ? 'lit' : undefined}
              dim={!!focus && !focus.has(l.id) && picked !== l.id}
              laying={laying?.link === l.id ? laying.slot : undefined} pace={laying?.link === l.id ? laying.pace : undefined} />
          );
        })}
        {marks.map((l) => {
          // beside the middle of the link, on whichever side is higher up the map
          const m = linkMiddle(l), out = ((m.angle > 90 || m.angle < -90 ? m.angle + 90 : m.angle - 90) * Math.PI) / 180, off = (l.slots === 2 ? 3.4 : 2.9) * trackK, size = 3.3 * trackK;
          return <g key={l.id} transform={`translate(${m.x + Math.cos(out) * off - size / 2} ${m.y + Math.sin(out) * off - size / 2}) scale(${size / 24})`}><WeatherMark kind={l.terrain === today!.fair ? 'fair' : 'foul'} size={24} /></g>;
        })}
        {TOWNS.map((t) => <TownMark key={t.id} town={t} k={townK} network={mine.has(t.id) ? s.players[seat!].color : null} selected={ringed.has(t.id)} />)}
        {reach.map(({ id, name, x, y, w, on }) => (
          <g key={id} className="ct-region" data-on={on || undefined} transform={`translate(${x} ${y}) scale(${nameK})`}>
            <rect x={-w / 2} y="-2.4" width={w} height="4.8" rx="2.4" />
            <text x={on ? 1.3 : 0} y="1.05" textAnchor="middle">{name}</text>
            {on && <path d={`M${-w / 2 + 1.5} .1l1 1.1 1.7-2.3`} />}
          </g>
        ))}
        {TOWNS.map((t) => { const label = named.get(t.id); return label && <TownLabel key={t.id} town={placed(t.id, label)} k={nameK} selected={ringed.has(t.id)} />; })}
        {trips.map((x) => <Later key={x.key} delay={x.delay}><Run legs={x.legs} color={x.color} ms={x.ms} k={clamp(z ** -0.55, 0.45, 1.3) * 1.35} /></Later>)}
      </svg>
    </>
  );
});
const placedTowns = new Map<string, Town>();
/** A town whose name goes where `placeNames` found room (the art looks places up by id, so it gets another one). */
const placed = (id: TownId, label: Town['label']) => same(placedTowns, `${id}:${label.dx},${label.dy},${label.anchor}`, () => ({ ...TOWN[id], id: `@${id}`, label }));

function Later({ delay, children }: { delay: number; children: ReactNode }) {
  const [on, setOn] = useState(delay <= 0);
  useEffect(() => { if (on) return; const x = setTimeout(() => setOn(true), delay); return () => clearTimeout(x); }, [on, delay]);
  return on ? children : null;
}
