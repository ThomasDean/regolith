// The table: the map with everything docked round it. This file holds what you're looking at and
// what a tap means; the pieces are in Bits, the panels in Panels, the map in MapStage.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { LINK, LINKS, linkName } from '../engine/map';
import { POST, postName } from '../engine/mail';
import { network, regionsOf } from '../engine/network';
import { buildable } from '../engine/game';
import { DECK_DRAW, HAND_LIMIT, KEEP_LATER, PROSPECT, TERRAIN_NAMES, TOLL, type CAction, type CState, type LinkId, type RegionId, type Source, type Suit, type TownId } from '../engine/types';
import type { TableProps } from '../../kit/ui/types';
import { Badge, SuitChip, WeatherMark } from './art';
import { Chip, Glyph, Hand, MailTags, Mint, WeatherSlip, Yard } from './Bits';
import { cardsText, charterPlan, counts, mailPlan, news, placesOf, plural, recap, sectionsIn, turnsLeft } from './facts';
import { MapStage, type Inset, type Scene, type StageApi } from './MapStage';
import { ChartersPanel, ChoosePanel, CompanyPanel, DiscardPanel, LinkPanel, LinkRow, ReadyPanel, RecapPanel, TownPanel } from './Panels';
import { useGained, useMotion } from './useMotion';

/** The one thing being looked at. */
type Look =
  /** `listed` when it was opened from the ready list, which it closes back to */
  | { k: 'link'; id: LinkId; listed?: boolean }
  | { k: 'ready' }
  | { k: 'town'; id: TownId }
  | { k: 'bag'; id: string }
  | { k: 'charters'; id: string | null }
  | { k: 'company'; pid: number }
  | { k: 'take'; from: Source }
  | { k: 'prospect' }
  | { k: 'suit'; suit: Suit }
  | { k: 'weather' }
  | { k: 'recap'; at: number | null }
  | { k: 'news'; links: LinkId[] }
  | null;

/** the looks explained in a bar over the map; the rest have panels */
const BARS = new Set(['take', 'prospect', 'bag', 'suit', 'weather']);
const NONE: ReadonlySet<LinkId> = new Set();
const NO_LINKS: LinkId[] = [], NO_TOWNS: TownId[] = [];

export function Table({ s, prev, viewer, myTurn, sending, online, pace, act }: TableProps<CState, CAction>) {
  const root = useRef<HTMLDivElement>(null), stage = useRef<StageApi>(null), over = s.phase === 'over';
  const missed = viewer !== null && !over && !s.choice && (myTurn || online) ? recap(s, viewer) : [];
  const [look, setLook] = useState<Look>(() => (missed.length ? { k: 'recap', at: null } : null));
  const [picked, setPicked] = useState<string[]>([]), [seen, setSeen] = useState<string | null>(null);

  // ---------------------------------------------------------------- when the state or the holder changes
  const people = s.players.filter((p) => !p.cpu).length;
  const [was, setWas] = useState({ s, viewer });
  if (was.s !== s || was.viewer !== viewer) {
    setWas({ s, viewer });
    const mine = s.choice?.pid === viewer && s.choice?.kind === 'charters' ? s.choice.ids : [];
    if (picked.some((id) => !mine.includes(id))) setPicked([]);
    if (seen && !mine.includes(seen)) setSeen(null);
    if (was.viewer !== viewer) {
      // someone else is holding the device: nothing of the last player's stays up
      setPicked([]); setSeen(null);
      setLook(missed.length && people > 1 ? { k: 'recap', at: null } : null);
    } else if (!over && !prev && s.turn > was.s.turn + 1 && missed.length) setLook({ k: 'recap', at: null });
    else if (s.choice && s.choice.pid === viewer) setLook(null);
    else if (look?.k === 'bag' && !s.mail.some((b) => b.id === look.id)) setLook(null);
    else if (look?.k === 'recap' && !missed.length) setLook(null);
    else if (look?.k === 'news' || look?.k === 'ready') setLook(null);
  }
  // back after the screen was off or another app was up, and things have moved on
  const latest = useRef({ turn: s.turn, missed: missed.length });
  useEffect(() => { latest.current = { turn: s.turn, missed: missed.length }; });
  useEffect(() => {
    let left = latest.current.turn, at = Date.now();
    const f = () => {
      if (document.hidden) { left = latest.current.turn; at = Date.now(); return; }
      if (latest.current.missed && latest.current.turn > left && Date.now() - at > 20000) setLook({ k: 'recap', at: null });
    };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  // ---------------------------------------------------------------- the room there is
  const [box, setBox] = useState({ w: 390, h: 700 });
  useLayoutEffect(() => {
    const el = root.current!, read = () => { const w = el.clientWidth, h = el.clientHeight; if (w && h) setBox((o) => (o.w === w && o.h === h ? o : { w, h })); };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const wide = box.w >= 900 || (box.w > box.h * 1.3 && box.w >= 600), side = wide ? Math.min(400, Math.round(box.w * 0.27)) : box.w;
  const inner = side - 16, tight = !wide && box.h < 640;
  const inset = useMemo<Inset>(() => (wide ? { t: 8, r: 8, b: 8, l: 8 } : { t: over ? 8 : tight ? 58 : 68, r: 0, b: 2, l: 0 }), [wide, tight, over]);
  /** how much of the map a panel taller than the dock hides */
  const [cover, setCover] = useState(0);
  useLayoutEffect(() => {
    const $ = (q: string) => root.current!.querySelector<HTMLElement>(q)?.offsetHeight ?? 0, up = $('.ct-foot > .ct-panel');
    setCover(wide ? 0 : up ? Math.max(0, up - $('.ct-foot')) : $('.ct-bar') && $('.ct-bar') + 6);
  });

  // ---------------------------------------------------------------- what may be done
  const free = myTurn && !s.choice, me = viewer !== null ? s.players[viewer] : null;
  const builds = useMemo(() => (free && viewer !== null ? buildable(s, viewer) : []), [free, s, viewer]);
  const lit = useMemo<ReadonlySet<LinkId>>(() => (builds.length ? new Set(builds.map((b) => b.link)) : NONE), [builds]);
  const choosing = s.choice?.kind === 'charters' && s.choice.pid === viewer && (myTurn || sending) ? s.choice : null;
  const discarding = s.choice?.kind === 'discard' && s.choice.pid === viewer && (myTurn || sending) ? s.choice : null;
  const plans = useMemo(() => Object.fromEntries(viewer === null || over ? [] : s.mail.map((b) => [b.id, mailPlan(s, viewer, b.a, b.b)])), [s, viewer, over]);
  const near = useMemo(() => Object.fromEntries(Object.entries(plans).map(([id, p]) => [id, p?.build.length === 0 ? 'ready' as const : p?.build.length === 1 ? 'near' as const : undefined])), [plans]);
  const send = useCallback((a: CAction) => { setLook(null); act(a); }, [act]);
  const gained = useGained(s, viewer);

  // ---------------------------------------------------------------- what the map shows
  // while the device is being passed on nothing should fly about over the curtain
  const passing = !online && viewer === null && people > 1;
  const { laying, trips, due } = useMotion({ s, prev: passing ? null : prev, viewer, pace, root, stage });
  const post = choosing ? (seen ? POST[seen] : null) : look?.k === 'charters' && look.id ? POST[look.id] : null;
  const scene = useMemo<Scene>(() => {
    const own = viewer === null ? [] : network(s, viewer).links;
    let route = NO_LINKS, towns = NO_TOWNS, focus: ReadonlySet<LinkId> | null = null, seat = viewer, regions: ReadonlySet<RegionId> | null = null, pick: LinkId | null = null;
    if (post) {
      const p = charterPlan(s, viewer!, post.a, post.b);
      route = p?.build ?? []; towns = [post.a, post.b]; focus = new Set([...own, ...route]);
    } else if (look?.k === 'link') { pick = look.id; towns = [LINK[look.id].a, LINK[look.id].b]; }
    else if (look?.k === 'town') towns = [look.id];
    else if (look?.k === 'bag') {
      const p = plans[look.id], b = POST[look.id];
      route = p ? [...p.build, ...(p.via ? [p.via.link] : [])] : []; towns = [b.a, b.b]; focus = new Set([...own, ...route]);
    } else if (look?.k === 'company') { const links = network(s, look.pid).links; seat = look.pid; focus = new Set(links); regions = new Set(regionsOf(s, look.pid)); }
    else if (look?.k === 'suit') focus = new Set(LINKS.filter((l) => (l.terrain === look.suit || l.terrain === 'open') && s.built[l.id].includes(null)).map((l) => l.id));
    else if (look?.k === 'recap') { route = look.at === null ? missed.flatMap((r) => r.links) : missed[look.at]?.links ?? NO_LINKS; if (look.at !== null) focus = new Set(route); }
    else if (look?.k === 'news') { route = look.links; focus = new Set(route); }
    return { s, seat, lit, picked: pick, route, focus, towns, laying, trips, regions };
    // `missed` is read from `s`
  }, [s, viewer, look, post, plans, lit, laying, trips]); // eslint-disable-line react-hooks/exhaustive-deps

  // bring what's being shown into the part of the map that isn't covered
  useEffect(() => {
    const places = placesOf(scene.picked ? [scene.picked] : scene.route, scene.towns);
    if (!places.length || !(look || post)) return;
    stage.current?.reveal(places);
  }, [look, post, wide, cover]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = useCallback((next: NonNullable<Look>) => setLook((o) => (JSON.stringify(o) === JSON.stringify(next) ? null : next)), []);
  const onLink = useCallback((id: LinkId) => setLook({ k: 'link', id }), []);
  const onTown = useCallback((id: TownId) => setLook({ k: 'town', id }), []);
  const clear = useCallback(() => setLook(null), []);

  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.kg-over')) setLook(null); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);

  // ---------------------------------------------------------------- the pieces
  const held = me ? counts(me.hand) : null, taking = look?.k === 'take' ? look.from : null;
  const coming = taking !== null && taking !== 'deck' ? counts(s.wagons[taking]) : null;
  const deeds = me?.charters.filter((c) => c.kept && POST[c.id]) ?? [], joinedCount = viewer === null ? 0 : deeds.filter((c) => charterPlan(s, viewer, POST[c.id].a, POST[c.id].b)?.build.length === 0).length;
  const order = s.players.map((_, i) => s.players[((viewer ?? s.first) + i) % s.players.length]), decider = s.choice?.pid ?? s.active;
  const chips = <div className="ct-chips" role="group" aria-label="Companies" data-n={order.length} data-small={(!wide && order.length > 3) || undefined}>{order.map((p) => <Chip key={p.id} s={s} p={p} due={due} me={p.id === viewer} now={!over && p.id === decider} on={look?.k === 'company' && look.pid === p.id} onTap={() => toggle({ k: 'company', pid: p.id })} />)}</div>;
  const mail = !over && s.mail.length > 0 && <MailTags s={s} room={wide ? (Math.max(180, side * 0.7) - 29) / 2 - 13 : (box.w - 27) / 4 - 13} picked={look?.k === 'bag' ? look.id : null} near={near} onTap={(id) => toggle({ k: 'bag', id })} />;

  const pileW = Math.min(56, Math.max(44, Math.floor((inner - (wide ? 0 : 62) - 6 * 5) / 6))), crop = tight ? Math.round(pileW * 1.08) : undefined;
  const dock = (covered: boolean) => (
    <div className="ct-dock" inert={covered}>
      <Yard s={s} width={inner} wide={wide} picked={look?.k === 'take' ? look.from : look?.k === 'prospect' ? 'prospect' : null} can={free} onTake={(from) => toggle({ k: 'take', from })} onProspect={() => toggle({ k: 'prospect' })} />
      <Hand n={held} width={pileW} crop={crop} gained={gained} coming={coming} picked={look?.k === 'suit' ? look.suit : null} onSuit={(suit) => toggle({ k: 'suit', suit })}>
        {me && !wide && <button type="button" className="ct-deeds" data-charters aria-pressed={look?.k === 'charters'} onClick={() => setLook((o) => (o?.k === 'charters' ? null : { k: 'charters', id: null }))} style={{ height: crop ?? pileW * 1.4 }}
          aria-label={`Your charters: ${joinedCount} of ${deeds.length} joined`}><Glyph name="charter" size={22} /><b>{joinedCount}/{deeds.length}</b><small>Charters</small></button>}
      </Hand>
    </div>
  );

  const deedsPanel = (id: string | null, close?: () => void) => <ChartersPanel s={s} viewer={viewer!} seen={id} width={wide ? Math.floor((inner - 16) / 2) : 150} onSee={(x) => setLook(x === id ? { k: 'charters', id: null } : { k: 'charters', id: x })} onClose={wide ? undefined : close} onLink={onLink} />;
  const panel = choosing ? <ChoosePanel s={s} choice={choosing} busy={!myTurn} picked={picked} seen={seen} act={send} onTap={(id) => { setSeen(id); setPicked((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id])); }} />
    : discarding ? <DiscardPanel key={s.turn} s={s} pid={viewer!} n={discarding.n} busy={!myTurn} width={inner} act={send} />
    : look?.k === 'link' ? <LinkPanel key={look.id} s={s} link={look.id} viewer={over ? null : viewer} myTurn={free} busy={sending} onClose={look.listed ? () => setLook({ k: 'ready' }) : clear} act={send} />
    : look?.k === 'ready' && viewer !== null && builds.length ? <ReadyPanel s={s} pid={viewer} builds={builds} onClose={clear} onLink={(id) => setLook({ k: 'link', id, listed: true })} />
    : look?.k === 'town' ? <TownPanel s={s} town={look.id} viewer={viewer} lit={lit} onClose={clear} onLink={onLink} />
    : look?.k === 'company' ? <CompanyPanel s={s} pid={look.pid} viewer={viewer} onClose={clear} onGo={(pid) => setLook({ k: 'company', pid })} />
    : look?.k === 'recap' && missed.length ? <RecapPanel s={s} rows={missed} at={look.at} onAt={(at) => setLook({ k: 'recap', at })} onClose={clear} />
    : look?.k === 'charters' && viewer !== null ? deedsPanel(look.id, clear)
    // on a wide screen there's always room for them
    : wide && viewer !== null && !over && deeds.length ? deedsPanel(null)
    : null;

  const bar = look && (!panel || (wide && look.k !== 'charters')) && BARS.has(look.k) && <Bar s={s} look={look} viewer={viewer} free={free} waiting={!over && !myTurn} plans={plans} onClose={clear} onLink={onLink} act={send} />;
  const latestNews = news(s, viewer), tell = latestNews.filter((n) => n.pid !== null).slice(0, 3);
  const mineLeft = viewer !== null && !over ? turnsLeft(s, viewer) : null;

  return (
    <div ref={root} className="ct" data-wide={wide || undefined} data-tight={tight || undefined} style={wide ? { ['--side' as string]: `${side}px` } : undefined}>
      {wide ? <aside className="ct-left">{chips}{mail && <><h3>Mail</h3>{mail}</>}<NewsList s={s} viewer={viewer} /></aside> : chips}
      <div className="ct-map">
        <MapStage api={stage} scene={scene} inset={inset} cover={cover} onLink={onLink} onTown={onTown} onEmpty={clear} />
        {!wide && mail}
        <div className="ct-top">
          {s.lastLap !== null && !over && <div className="ct-slip last" data-lastlap><Glyph name="clock" size={18} /><span>Last lap{mineLeft === null ? `: ${plural(s.lastLap, 'turn')} left` : mineLeft === 0 ? ': you’re done' : mineLeft === 1 && myTurn ? ': your final turn' : `: ${plural(mineLeft, 'turn')} left for you`}</span></div>}
          {!over && <WeatherSlip s={s} onTap={() => toggle({ k: 'weather' })} />}
        </div>
        <div className="ct-low">
          {!bar && (wide || !panel) && (
            <div className="ct-pills">
              {free && <button type="button" className="ct-pill" data-ready onClick={() => setLook({ k: 'ready' })} disabled={!builds.length}><Glyph name="link" size={15} />{builds.length ? `${builds.length} ready${tight ? '' : ' to build'}` : 'Nothing to build yet'}</button>}
              {missed.length > 0 && <button type="button" className="ct-pill" data-recap onClick={() => setLook({ k: 'recap', at: null })} aria-label="Since your last turn"><Glyph name="clock" size={tight ? 20 : 15} />{!tight && 'Since your turn'}</button>}
            </div>
          )}
          {!wide && tell.length > 0 && !bar && !panel && (
            <button type="button" className="ct-ticker" key={s.turn} data-fade={(tight && myTurn) || undefined} onClick={() => { const links = tell.flatMap((n) => n.links); if (links.length) toggle({ k: 'news', links }); else if (missed.length) setLook({ k: 'recap', at: null }); }}>
              <Badge color={s.players[tell[0].pid!].color} size={20} /><span>{tell.map((n, i) => <span key={i}>{n.text}</span>)}</span>
            </button>
          )}
        </div>
        {(wide || (!bar && !panel)) && <div className="ct-zoom">
          {wide && <><button type="button" onClick={() => stage.current?.zoom(1.5)} aria-label="Zoom in">+</button><button type="button" onClick={() => stage.current?.zoom(1 / 1.5)} aria-label="Zoom out">−</button></>}
          <button type="button" onClick={() => stage.current?.fit()} aria-label="Show the whole map"><Glyph name="whole" size={18} /></button>
        </div>}
        {bar}
      </div>
      {wide ? <aside className="ct-right">{dock(false)}{panel}</aside> : <div className="ct-foot">{dock(!!panel)}{panel}</div>}
      <p className="sr-only" role="status" aria-live="polite">{latestNews.map((n) => n.text).join('. ')}</p>
      <Mint />
    </div>
  );
}

// ---------------------------------------------------------------- the bar over the dock

type Plans = Record<string, ReturnType<typeof mailPlan>>;
/** Explains what's picked and, when there's something to commit, has the one button that does it. */
function Bar({ s, look, viewer, free, waiting, plans, onClose, onLink, act }: { s: CState; look: NonNullable<Look>; viewer: number | null; free: boolean; waiting: boolean; plans: Plans; onClose: () => void; onLink: (l: LinkId) => void; act: (a: CAction) => void }) {
  const shut = <button type="button" className="kg-x" onClick={onClose} aria-label="Close">×</button>, wait = waiting && viewer !== null ? 'Wait for your turn.' : '';
  if (look.k === 'take') {
    const cards = look.from === 'deck' ? [] : s.wagons[look.from], n = look.from === 'deck' ? Math.min(DECK_DRAW, s.deck.length + s.discard.length) : cards.length;
    const over = viewer === null ? 0 : s.players[viewer].hand.length + n - HAND_LIMIT;
    return (
      <div className="ct-bar" role="group" aria-label="Gather cards">
        {shut}<p><b>{look.from === 'deck' ? 'Draw from the deck' : `Wagon ${look.from + 1}`}</b>{look.from === 'deck' ? `${plural(n, 'card')}, unseen.` : cards.length ? `${cardsText(cards)}.` : 'It’s empty.'}{over > 0 && <em> Then put back {over}.</em>}{!free && wait && <em> {wait}</em>}</p>
        {free && n > 0 && <button type="button" className="kg-btn" data-confirm onClick={() => act({ t: 'gather', from: look.from })}>{look.from === 'deck' ? `Draw ${n}` : `Take ${n}`}</button>}
      </div>
    );
  }
  if (look.k === 'prospect') {
    const n = Math.min(PROSPECT, s.charterDeck.length);
    return (
      <div className="ct-bar" role="group" aria-label="Prospect">
        {shut}<p><b>Prospect</b>{n ? `Draw ${plural(n, 'charter')} and keep ${KEEP_LATER} or more. This is your whole turn.` : 'There are no charters left.'}{!free && wait && <em> {wait}</em>}</p>
        {free && n > 0 && <button type="button" className="kg-btn" data-confirm onClick={() => act({ t: 'prospect' })}>Draw {n}</button>}
      </div>
    );
  }
  if (look.k === 'bag') {
    const b = POST[look.id], p = plans[look.id];
    return (
      <div className="ct-bar tall" role="group" aria-label="Mailbag">
        {shut}
        <p><b>{postName(b)}, {plural(b.points, 'point')}</b>
          {viewer === null ? 'For whoever joins these two towns first.' : !p ? 'Rivals have shut every way for you.' : p.build.length === 0 ? 'You join these already: it goes with your next build.' : `${plural(sectionsIn(p.build), 'section')} to go for you.`}
          {p?.via && p.build.length > 0 && <em> Crosses {s.players[p.via.pid].name}’s {linkName(LINK[p.via.link])}, so they’d get {TOLL}.</em>}
        </p>
        {!!p?.build.length && <LinkRow links={p.build} onLink={onLink} />}
      </div>
    );
  }
  if (look.k === 'suit') {
    const n = LINKS.filter((l) => l.terrain === look.suit && s.built[l.id].includes(null)).length;
    return <div className="ct-bar" role="group" aria-label="Suit">{shut}<p><b className="chip"><SuitChip suit={look.suit} size={20} />{look.suit === 'crew' ? 'Crew' : `${TERRAIN_NAMES[look.suit]} links`}</b>{look.suit === 'crew' ? 'Stand in for any suit, but every link needs at least one card that isn’t crew.' : `${plural(n, 'link')} still open, and open country takes any one suit.`}</p></div>;
  }
  if (look.k === 'weather' && s.weather) {
    const w = s.weather;
    return (
      <div className="ct-bar" role="group" aria-label="Weather">{shut}
        <p><b className="chip"><WeatherMark kind="fair" size={20} />{TERRAIN_NAMES[w.fair]} costs a card less today</b><b className="chip"><WeatherMark kind="foul" size={20} />{TERRAIN_NAMES[w.foul]} costs a card more</b>Tomorrow: {TERRAIN_NAMES[w.next.fair]} fair, {TERRAIN_NAMES[w.next.foul]} foul. Points and pieces don’t change.</p>
      </div>
    );
  }
  return null;
}

/** On a wide screen there's room for the last few things that happened. */
function NewsList({ s, viewer }: { s: CState; viewer: number | null }) {
  const rows = s.log.filter((e) => e.pid !== null).slice(-9).reverse();
  return (
    <section className="ct-log" aria-label="Lately">
      <h3>Lately</h3>
      <ol>{rows.map((e, i) => <li key={s.log.length - i} style={{ ['--co' as string]: s.players[e.pid!].color }} data-me={e.pid === viewer || undefined}>{e.text}</li>)}</ol>
    </section>
  );
}
