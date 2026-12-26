// The hedge itself: fifteen spaces, the birds in them, the plants at its foot and the threads between.
import { useNoFling } from '../../kit/ui/motion';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  BIRDS, HOUR_NAMES, LAYER_NAMES, layerOf, linksAt, PLANTS, points, SPACES, stationOf, whyNot,
  type Hour, type HPlayer, type LurePreview,
} from '../engine';
import { AwayIcon, Bird, ForageIcon, HedgeScene, HourIcon, LayerIcon, LinkIcon, LinkThread, Plant, StoredIcon, type Season } from './art';
import { css, EffectIcons, Note } from './Bits';
import { clear, layout, placeOf, songCount, threadsOf, type Geo } from './facts';

/** Spaces a tap can choose, for luring. */
export interface Seats { card: string; at: number | null; made: ReadonlyMap<number, LurePreview> }
/** Birds a tap can choose, for storing on or copying. */
export interface Picks { spaces: ReadonlySet<number>; at: number | null; kind: 'store' | 'copy' }

export interface BoardProps {
  p: HPlayer;
  g: Geo;
  season: Season;
  /** threads to draw in, by key */
  fresh?: ReadonlySet<string>;
  hungry?: ReadonlySet<number>;
  /** a call being thought about: who would sing, and how many times */
  songs?: ReadonlyMap<number, number>;
  seats?: Seats | null;
  picks?: Picks | null;
  /** the bird that is asking for a choice */
  asking?: number | null;
  onSpace?: (space: number) => void;
  onPlant?: (station: number) => void;
}

const px = (g: Geo, space: number) => { const { x, y } = placeOf(g, space); return { left: x, top: y, width: g.cw, height: g.ch }; };

/** The marks under a bird's picture: its hour, its links and its points. */
function Marks({ id, on, g, half, sings }: { id: string; on: { food: boolean; company: boolean }; g: Geo; half?: boolean; sings: boolean }) {
  const c = BIRDS[id], big = g.label > 30, size = big ? 20 : g.label > 24 ? 17 : 15, link = big ? 17 : g.cw < 68 ? 12 : 13.5;
  return (
    <span className="marks" style={{ height: g.label }}>
      {big && <b className="name">{c.name}</b>}
      <span className="signs">
        <span className="hour" data-mute={!sings || undefined}><HourIcon hour={c.hour} size={size} /></span>
        <span className="links"><LinkIcon why="food" size={link} on={on.food} />{c.company && <LinkIcon why="company" size={link + 1} on={on.company} />}</span>
        <b className="pts">{half ? Math.floor(c.points / 2) : c.points}</b>
      </span>
    </span>
  );
}

export function Board({ p, g, season, fresh, hungry, songs, seats, picks, asking, onSpace, onPlant }: BoardProps) {
  const guest = seats && seats.at !== null ? { ...p, hedge: p.hedge.map((t, i) => (i === seats.at ? { id: seats.card, stored: 0 } : t)) } : null;
  const threads = threadsOf(p, g), have = new Set(threads.map((t) => t.key)), made = guest ? threadsOf(guest, g).filter((t) => !have.has(t.key)) : [];
  return (
    <div className="hg-board" data-mode={seats ? 'seats' : songs ? 'songs' : picks ? 'picks' : undefined} style={css({ '--label': `${g.label}px` })}>
      {p.plants.map((id, i) => (
        <button key={i} type="button" className="hg-plant" data-plant={i} disabled={!onPlant} onClick={() => onPlant?.(i)} aria-label={`${PLANTS[id].name} grows ${PLANTS[id].grows}`}
          style={{ left: placeOf(g, i).x - g.gx / 2, width: g.cw + g.gx, height: g.foot + 5 }}>
          <Plant id={id} season={season} alt="" style={{ height: '100%', aspectRatio: 'auto' }} />
          <span className="grows"><ForageIcon kind={PLANTS[id].grows} size={g.wide ? 24 : 17} /></span>
        </button>
      ))}
      {Array.from({ length: SPACES }, (_, i) => {
        const t = p.hedge[i], where = `${LAYER_NAMES[layerOf(i)]}, station ${stationOf(i) + 1}`;
        if (!t) {
          const open = seats?.made.get(i), here = seats?.at === i;
          if (!seats) return <span key={`e${i}`} className="hg-space" style={px(g, i)} aria-hidden="true"><LayerIcon layer={layerOf(i)} size={g.wide ? 34 : 22} /></span>;
          return (
            <button key={`e${i}`} type="button" className="hg-space" data-space={i} data-lit={open ? '' : undefined} data-here={here || undefined} data-wrong={!open || undefined} style={px(g, i)} onClick={() => onSpace?.(i)}
              aria-label={open ? `${where}: ${points(open.points)} and ${open.links.length} link${open.links.length === 1 ? '' : 's'}` : `${where}: ${whyNot(p, seats.card, i) ?? 'not here'}`} aria-pressed={here}>
              {here ? <Bird id={seats.card} size="small" alt="" className="guest" />
                : open ? <><b className="worth">+{open.points}</b><span className="gets">{open.links.map((l) => <LinkIcon key={`${l.space}${l.why}`} why={l.why} size={g.wide ? 20 : 15} />)}</span></>
                  : <LayerIcon layer={layerOf(i)} size={g.wide ? 34 : 22} />}
              {here && open && <span className="worth tag">+{open.points}</span>}
            </button>
          );
        }
        const c = BIRDS[t.id], ls = linksAt(p, i), on = { food: ls.some((l) => l.why === 'food'), company: ls.some((l) => l.why === 'company') };
        const times = songs?.get(i) ?? 0, can = picks?.spaces.has(i), gains = seats && seats.at !== null ? seats.made.get(seats.at)?.links.some((l) => l.space === i) : false;
        const sings = c.ability.on === 'wake';
        return (
          <button key={`b${i}${t.id}`} type="button" className="hg-bird" data-space={i} style={px(g, i)} onClick={() => onSpace?.(i)} data-hour={c.hour} disabled={!onSpace}
            data-lit={times || can || gains ? '' : undefined} data-dim={(songs?.size && !times) || (picks && !can && asking !== i) || (seats && !gains) ? '' : undefined} data-here={(picks && picks.at === i) || undefined} data-asking={asking === i || undefined}
            aria-label={[`${c.name}, ${where.toLowerCase()}`, `${HOUR_NAMES[c.hour]} bird`, points(c.points), `${ls.length} link${ls.length === 1 ? '' : 's'}`, t.stored ? `${t.stored} stored` : '', t.away ? 'flown south' : '', hungry?.has(i) ? 'would go hungry in winter' : '', times ? `sings${times > 1 ? ' twice' : ''}` : ''].filter(Boolean).join('; ')}
            aria-pressed={picks ? picks.at === i : undefined}>
            <span className="pic"><Bird id={t.id} size="small" away={t.away} alt="" style={{ height: '100%', aspectRatio: 'auto' }} /></span>
            <Marks id={t.id} on={on} g={g} half={t.away} sings={sings} />
            {(t.stored > 0 || (picks?.kind === 'store' && picks.at === i)) && <span className="stored" data-stored={i}><StoredIcon size={g.wide ? 24 : 18} /><b>{t.stored + (picks?.kind === 'store' && picks.at === i ? 1 : 0)}</b></span>}
            {hungry?.has(i) && !songs && !seats && <span className="hungry"><AwayIcon size={g.wide ? 24 : 18} /></span>}
            {times > 0 && c.ability.on === 'wake' && <span className="song"><Note size={14} /><EffectIcons e={c.ability.do} now={songCount(p, i)} size={14} />{times > 1 && <b>×{times}</b>}</span>}
          </button>
        );
      })}
      {threads.map((t) => <LinkThread key={t.key} from={t.from} to={t.to} why={t.why} draw={!!fresh?.has(t.key)} delay={fresh?.has(t.key) ? 380 + [...fresh].indexOf(t.key) * 140 : 0} className={seats || songs || picks ? 'quiet' : ''} />)}
      {made.map((t) => <LinkThread key={`g${t.key}`} from={t.from} to={t.to} why={t.why} />)}
    </div>
  );
}

/** The painted scene with a hedge in it, measured so that everything lands on whole cards at any size. */
export function Stage({ hour, season, cover = 0, slide, onSwipe, top, over, ...board }: Omit<BoardProps, 'g'> & {
  hour: Hour | null;
  /** how much of the foot a panel covers, in pixels: the hedge rises clear of it */
  cover?: number;
  /** changes when another player's hedge comes in: -1 from the left, 1 from the right */
  slide: number;
  onSwipe: (by: 1 | -1) => void;
  /** in the strip of sky */
  top?: ReactNode;
  /** laid over everything */
  over?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null), [size, setSize] = useState({ W: 0, H: 0 });
  useNoFling(box);
  useLayoutEffect(() => {
    const el = box.current!;
    const read = () => { const W = el.clientWidth, H = el.clientHeight; setSize((o) => (o.W === W && o.H === H ? o : { W, H })); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const g = size.W > 0 && size.H > 0 ? layout(size.W, size.H) : null;
  const lift = g ? clear(g, cover) : { up: 0, scale: 1 };

  // a sideways swipe turns to the next player's hedge; the tap that ends it does nothing
  const start = useRef<{ x: number; y: number } | null>(null), swiped = useRef(false);
  return (
    <div className="hg-stage" ref={box}
      onPointerDown={(e) => { start.current = { x: e.clientX, y: e.clientY }; swiped.current = false; }}
      onPointerUp={(e) => {
        const a = start.current;
        start.current = null;
        if (!a) return;
        const dx = e.clientX - a.x, dy = e.clientY - a.y;
        if (Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(dy)) { swiped.current = true; onSwipe(dx < 0 ? 1 : -1); }
      }}
      onPointerCancel={() => { start.current = null; }}
      onClickCapture={(e) => { if (swiped.current) { swiped.current = false; e.stopPropagation(); e.preventDefault(); } }}>
      <HedgeScene hour={hour} season={season} className="hg-scene" />
      <span className="hg-sun" data-sun aria-hidden="true" key={hour ?? 'none'}>{hour && <HourIcon hour={hour} size={34} />}</span>
      {lift.up < 9 && top}
      {g && (
        <div className="hg-lift" style={{ transform: lift.up || lift.scale < 1 ? `translateY(${-lift.up}px) scale(${lift.scale})` : undefined }}>
          <div className="hg-slide" key={board.p.id} data-from={slide || undefined} aria-label={`${board.p.name}’s hedge`} role="group"><Board {...board} season={season} g={g} /></div>
        </div>
      )}
      {over}
    </div>
  );
}
