// What slides up over the dock: a link's card, a town's links, a company's page, your charters,
// and the two things the game can make you settle (choosing charters, putting cards back).
import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { LINK, LINKS_AT, REGIONS, TOWN, linkName, otherEnd } from '../engine/map';
import { POST, postName, sectionsBetween } from '../engine/mail';
import { longestLine, regionsOf } from '../engine/network';
import { scoreOf } from '../engine/game';
import { costOf, suitOf } from '../engine/pay';
import {
  HAND_LIMIT, LINE_POINTS, REGION_POINTS, SUITS, TERRAIN_NAMES,
  type CAction, type Choice, type CState, type LinkId, type Suit, type TownId, type Work,
} from '../engine/types';
import { Badge, CharterCard, companyOf, SuitChip, WeatherMark, WorksCard } from './art';
import { Glyph, Pile, Wax } from './Bits';
import { cardsText, charterPlan, counts, minus, outcome, payChoices, plural, progress, sectionsIn, suitName, whyNot, type News } from './facts';

export function Panel({ title, sub, icon, extra, onClose, children, label, className = '', ...swipe }: { title: ReactNode; sub?: ReactNode; icon?: ReactNode; extra?: ReactNode; onClose?: () => void; children: ReactNode; label: string; className?: string; onPointerDown?: (e: PointerEvent) => void; onPointerUp?: (e: PointerEvent) => void }) {
  return (
    <section className={`ct-panel ${className}`} aria-label={label} {...swipe}>
      <header>{icon}<div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>{extra}{onClose && <button type="button" className="kg-x" onClick={onClose} aria-label="Close">×</button>}</header>
      {children}
    </section>
  );
}

const KIND = { rail: 'rail', trestle: 'trestle', ferry: 'ferry' };

// ---------------------------------------------------------------- a link

export function LinkPanel({ s, link, viewer, myTurn, busy, onClose, act }: { s: CState; link: LinkId; viewer: number | null; myTurn: boolean; busy: boolean; onClose: () => void; act: (a: CAction) => void }) {
  const l = LINK[link], pid = viewer ?? -1, cost = costOf(s, link), sky = s.weather && l.terrain !== 'open' ? (l.terrain === s.weather.fair ? 'fair' : l.terrain === s.weather.foul ? 'foul' : null) : null;
  const ways = viewer === null ? [] : payChoices(s, pid, link), [way, setWay] = useState(0), [open, setOpen] = useState(false);
  const cards = ways[Math.min(way, ways.length - 1)], got = viewer !== null && !s.built[link].includes(pid) && s.built[link].includes(null) ? outcome(s, pid, link) : null;
  const why = viewer === null ? null : whyNot(s, pid, link), can = !!cards && !why;
  const owners = s.built[link].filter((x) => x !== null).map((x) => s.players[x!]);
  return (
    <Panel label={`${linkName(l)} link`} onClose={onClose} title={<>{TOWN[l.a].name} <i className="to">to</i> {TOWN[l.b].name}</>} icon={<SuitChip suit={l.terrain} size={34} />} className="ct-link"
      sub={<>{TERRAIN_NAMES[l.terrain]} {KIND[l.kind]}, {plural(l.length, 'section')}{l.slots === 2 ? ', room for two' : ''}{sky && <span className="sky"><WeatherMark kind={sky} size={16} />{sky === 'fair' ? 'a card less' : 'a card more'}</span>}</>}>
      {owners.length > 0 && <p className="owners">{owners.map((p) => <span key={p.id}><Badge color={p.color} size={20} />{p.id === viewer ? 'You' : p.name}</span>)}</p>}
      <div className="purse">
        {open ? (
          <div className="ways" role="radiogroup" aria-label="Cards to spend">
            {ways.map((w, i) => {
              const n = counts(w);
              return <button key={i} type="button" role="radio" aria-checked={i === way} aria-label={cardsText(w)} onClick={() => { setWay(i); setOpen(false); }}>{SUITS.filter((x) => n[x]).map((x) => <span key={x}>{n[x]}<SuitChip suit={x} size={22} /></span>)}</button>;
            })}
          </div>
        ) : (
          <>
            <div className="cards" aria-hidden="true">{can ? cards.map((c) => <WorksCard key={c} suit={suitOf(c)!} width={cards.length > 5 ? 38 : 44} />) : got && Array.from({ length: cost }, (_, i) => <span key={i} className="blank"><SuitChip suit={l.terrain} size={22} /></span>)}</div>
            {can && ways.length > 1 && <button type="button" className="kg-btn ghost small change" onClick={() => setOpen(true)}>Change cards</button>}
          </>
        )}
      </div>
      {got && (
        <ul className="gains">
          <li><b>+{got.track}</b> for the track</li>
          {got.mail.map((m) => <li key={m.bag.id}><b>+{m.bag.points}</b> carries {postName(m.bag)}{m.toll && <em> ({s.players[m.toll.pid].name} gets {m.toll.points} for the crossing)</em>}</li>)}
          {got.charters.map((id) => <li key={id}><Glyph name="tick" size={13} /> finishes your charter {postName(POST[id])}</li>)}
        </ul>
      )}
      <footer>
        {why ? <p className="why">{why}.</p> : viewer === null ? null : <p className="spend">Spends {cards && cardsText(cards)}</p>}
        {can && (myTurn
          ? <button type="button" className="kg-btn" disabled={busy} onClick={() => act({ t: 'build', link, slot: s.built[link].indexOf(null), cards })}>Build for {got!.gain}</button>
          : <p className="why">Yours to build when your turn comes.</p>)}
      </footer>
    </Panel>
  );
}

/** Every link that can be built now, the most rewarding first: the same links the map lights, as buttons. */
export function ReadyPanel({ s, pid, builds, onClose, onLink }: { s: CState; pid: number; builds: { link: LinkId; cards: Work[] }[]; onClose: () => void; onLink: (l: LinkId) => void }) {
  const rows = builds.map((b) => ({ b, l: LINK[b.link], got: outcome(s, pid, b.link) })).sort((x, y) => y.got.gain - x.got.gain || y.got.charters.length - x.got.charters.length);
  return (
    <Panel label="Ready to build" title="Ready to build" sub="You hold the cards for these. Tap one to see it." onClose={onClose} className="ct-readies">
      <ul className="ct-ready">
        {rows.map(({ b, l, got }) => (
          <li key={b.link}><button type="button" data-link={b.link} onClick={() => onLink(b.link)}>
            <SuitChip suit={l.terrain} size={30} /><span><b>{linkName(l)}</b><small>{cardsText(b.cards)}{got.mail.length ? `, carries ${got.mail.map((m) => postName(m.bag)).join(' and ')}` : ''}{got.charters.length ? ', finishes a charter' : ''}</small></span><strong>+{got.gain}</strong>
          </button></li>
        ))}
      </ul>
    </Panel>
  );
}

// ---------------------------------------------------------------- a town

export function TownPanel({ s, town, viewer, lit, onClose, onLink }: { s: CState; town: TownId; viewer: number | null; lit: ReadonlySet<LinkId>; onClose: () => void; onLink: (l: LinkId) => void }) {
  const t = TOWN[town], r = REGIONS.find((x) => x.id === t.region)!;
  return (
    <Panel label={t.name} onClose={onClose} title={t.name} sub={r.name}>
      <div className="ct-roads">
        {LINKS_AT[town].map((l) => {
          const owners = s.built[l.id].filter((x) => x !== null).map((x) => s.players[x!]), to = TOWN[otherEnd(l, town)].name;
          return (
            <button key={l.id} type="button" data-lit={lit.has(l.id) || undefined} onClick={() => onLink(l.id)} aria-label={`${to}, ${l.length} ${TERRAIN_NAMES[l.terrain]}${owners.length ? `, built by ${owners.map((p) => (p.id === viewer ? 'you' : p.name)).join(' and ')}` : ''}${lit.has(l.id) ? ', you can build it now' : ''}`}>
              <SuitChip suit={l.terrain} size={22} /><span>{to}</span>{owners.map((p) => <Badge key={p.id} color={p.color} size={18} />)}<b>{l.length}</b>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}

// ---------------------------------------------------------------- a company

export function CompanyPanel({ s, pid, viewer, onClose, onGo }: { s: CState; pid: number; viewer: number | null; onClose: () => void; onGo: (pid: number) => void }) {
  const p = s.players[pid], n = s.players.length, over = s.phase === 'over', regions = regionsOf(s, pid), lines = s.players.map((q) => longestLine(s, q.id).sections), top = Math.max(...lines), line = lines[pid];
  const at = useRef<{ x: number; y: number } | null>(null);
  const step = (by: number) => onGo((pid + by + n) % n);
  const kept = p.charters.filter((c) => c.kept).length;
  return (
    <Panel label={`${p.name}’s company`} className="ct-company" onClose={onClose} icon={<Badge color={p.color} size={38} />} title={pid === viewer ? `${p.name} (you)` : p.name} sub={companyOf(p.color).name}
      onPointerDown={(e) => { at.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => { const a = at.current; at.current = null; if (a && Math.abs(e.clientX - a.x) > 50 && Math.abs(e.clientX - a.x) > 1.6 * Math.abs(e.clientY - a.y)) step(e.clientX < a.x ? 1 : -1); }}>
      <div className="tally">
        <button type="button" className="kg-x" onClick={() => step(-1)} aria-label="Previous company"><Glyph name="back" size={18} /></button>
        <dl>
          <div><dt>Track</dt><dd>{p.points.links}</dd></div><div><dt>Mail</dt><dd>{p.points.mail}</dd></div><div><dt>Tolls</dt><dd>{p.points.tolls}</dd></div>
          {over && <><div><dt>Charters</dt><dd>{p.points.charters}</dd></div><div><dt>Regions</dt><dd>{p.points.regions}</dd></div><div><dt>Line</dt><dd>{p.points.line}</dd></div></>}
          <div className="sum"><dt>Points</dt><dd>{scoreOf(p)}</dd></div>
        </dl>
        <button type="button" className="kg-x" onClick={() => step(1)} aria-label="Next company"><Glyph name="on" size={18} /></button>
      </div>
      <p className="facts"><span><Glyph name="piece" />{plural(p.pieces, 'piece')}</span><span><Glyph name="card" />{plural(p.hand.length, 'card')}</span><span><Glyph name="bag" />{plural(p.bags.length, 'bag')}</span><span><Glyph name="charter" />{plural(kept, 'charter')}</span></p>
      <p className="reach"><b>{regions.length} of {REGIONS.length} regions</b>{over ? '' : !REGION_POINTS[regions.length] ? `, and ${REGION_POINTS.findIndex((n) => n > 0)} are needed to score` : `, worth ${REGION_POINTS[regions.length]} at the end`}. <b>Longest line {line}</b>{over ? '' : line && line === top ? `, the leader: ${LINE_POINTS} at the end` : top ? `; the leader has ${top}` : ''}.</p>
      {over && p.charters.length > 0 && <ul className="ends">{p.charters.map(({ id }) => { const done = charterPlan(s, pid, POST[id].a, POST[id].b)?.build.length === 0; return <li key={id} data-done={done || undefined}><Glyph name={done ? 'tick' : 'charter'} size={13} />{postName(POST[id])}<b>{done ? `+${POST[id].points}` : minus(POST[id].points)}</b></li>; })}</ul>}
    </Panel>
  );
}

// ---------------------------------------------------------------- charters

export function ChartersPanel({ s, viewer, seen, width, onSee, onClose, onLink }: { s: CState; viewer: number; seen: string | null; width: number; onSee: (id: string) => void; onClose?: () => void; onLink: (l: LinkId) => void }) {
  const mine = s.players[viewer].charters.filter((c) => c.kept && POST[c.id]).map((c) => ({ ...POST[c.id], plan: charterPlan(s, viewer, POST[c.id].a, POST[c.id].b) }));
  const at = mine.find((c) => c.id === seen), done = mine.filter((c) => c.plan?.build.length === 0).length;
  return (
    <Panel label="Your charters" title="Your charters" sub={`${done} of ${mine.length} joined. Only you can see these.`} onClose={onClose} className="ct-mine">
      <div className="deeds">
        {mine.map((c) => {
          const ok = c.plan?.build.length === 0;
          return (
            <button key={c.id} type="button" aria-pressed={c.id === seen} onClick={() => onSee(c.id)} aria-label={`${postName(c)}, ${c.points} points. ${progress(c.plan)}`}>
              <CharterCard from={TOWN[c.a].name} to={TOWN[c.b].name} points={c.points} width={width} selected={c.id === seen} state={ok ? 'done' : 'open'} note={c.plan ? `${plural(c.plan.build.length, 'link')} to go` : 'No way left'} />
            </button>
          );
        })}
      </div>
      {at ? (
        <div className="todo">
          <p>{at.plan?.build.length === 0 ? `Joined: ${at.points} points at the end.` : at.plan ? `${plural(sectionsIn(at.plan.build), 'section')} to go. +${at.points} if joined, ${minus(at.points)} if not.` : `Rivals have shut every way: ${minus(at.points)} at the end.`}</p>
          {!!at.plan?.build.length && <LinkRow links={at.plan.build} onLink={onLink} />}
        </div>
      ) : <p className="hint">{mine.length ? 'Tap one to see its way on the map.' : 'You have none. Prospect to draw some.'}</p>}
    </Panel>
  );
}

/** A row of links still to build, each a way into its card. */
export const LinkRow = ({ links, onLink }: { links: readonly LinkId[]; onLink: (l: LinkId) => void }) => (
  <div className="ct-row">{links.map((id) => { const l = LINK[id]; return <button key={id} type="button" onClick={() => onLink(id)} aria-label={`${linkName(l)}, ${l.length} ${TERRAIN_NAMES[l.terrain]}`}><SuitChip suit={l.terrain} size={20} />{linkName(l)} <b>{l.length}</b></button>; })}</div>
);

export function ChoosePanel({ s, choice, busy, picked, seen, onTap, act }: { s: CState; choice: Extract<Choice, { kind: 'charters' }>; busy: boolean; picked: string[]; seen: string | null; onTap: (id: string) => void; act: (a: CAction) => void }) {
  const enough = picked.length >= choice.min, hand = s.players[choice.pid].hand, have = counts(hand);
  return (
    <Panel label="Choose your charters" className="ct-choose" title={choice.opening ? 'Choose your charters' : 'New charters'} sub={<>Keep {choice.min} or more. <span>Join both towns with your own track by the end, or lose half.</span></>}
      extra={hand.length > 0 && <div className="held" role="img" aria-label={`In your hand: ${cardsText(hand)}`}>{SUITS.filter((x) => have[x]).map((x) => <span key={x}><SuitChip suit={x} size={18} />{have[x]}</span>)}</div>}>
      <div className="tickets">
        {choice.ids.map((id) => {
          const c = POST[id];
          if (!c) return <span key={id} className="ct-ticket" />;
          const on = picked.includes(id), plan = charterPlan(s, choice.pid, c.a, c.b), far = plan ? sectionsIn(plan.build) : sectionsBetween(c.a, c.b);
          return (
            <button key={id} type="button" className="ct-ticket" aria-pressed={on} data-seen={seen === id || undefined} onClick={() => onTap(id)} aria-label={`${postName(c)}, ${c.points} points, ${minus(c.points)} if missed, ${plural(far, 'section')} apart. ${on ? 'Keeping it' : 'Keep it'}`}>
              <span className="box">{on && <Glyph name="tick" size={14} />}</span>
              <span className="names"><b>{TOWN[c.a].name}</b><b>{TOWN[c.b].name}</b><small>{plan?.build.length === 0 ? 'joined already' : plan ? plural(far, 'section') : 'no way left'}</small></span>
              <Wax n={c.points} />
            </button>
          );
        })}
      </div>
      <footer>
        <p className="spend">{seen && POST[seen] ? `${postName(POST[seen])}: ${POST[seen].points} points, or ${minus(POST[seen].points)} if missed` : 'Tap one to keep it and see it on the map'}</p>
        <button type="button" className="kg-btn" disabled={!enough || busy} onClick={() => act({ t: 'keep', ids: choice.ids.filter((x) => picked.includes(x)) })}>{enough ? `Keep ${picked.length}` : `Pick ${choice.min - picked.length} more`}</button>
      </footer>
    </Panel>
  );
}

// ---------------------------------------------------------------- too many cards

export function DiscardPanel({ s, pid, n, busy, width, act }: { s: CState; pid: number; n: number; busy: boolean; width: number; act: (a: CAction) => void }) {
  const hand = s.players[pid].hand, have = counts(hand), [out, setOut] = useState<Partial<Record<Suit, number>>>({});
  const total = SUITS.reduce((k, x) => k + (out[x] ?? 0), 0), w = Math.min(58, Math.floor((width - 5 * 6) / 6));
  const cards: Work[] = SUITS.flatMap((x) => hand.filter((c) => suitOf(c) === x).slice(0, out[x] ?? 0));
  // each tap puts one more back; a tap when there's no more to give takes them all up again
  const tap = (x: Suit) => setOut((o) => ({ ...o, [x]: (o[x] ?? 0) < have[x] && total < n ? (o[x] ?? 0) + 1 : 0 }));
  return (
    <Panel label="Put cards back" title={`Put back ${plural(n, 'card')}`} sub={`${HAND_LIMIT} is the most you can hold. Tap a pile to put one back.`} className="ct-discard">
      <div className="ct-hand">{SUITS.map((x) => <Pile key={x} suit={x} n={have[x] - (out[x] ?? 0)} width={w} on={!!out[x]} mark={out[x] ? `−${out[x]}` : null} disabled={!have[x]} onTap={() => tap(x)} label={`${have[x]} ${suitName(x)}, putting back ${out[x] ?? 0}`} />)}</div>
      <footer>
        <p className="spend">{total ? cardsText(cards) : 'Nothing chosen yet'}</p>
        {total > 0 && <button type="button" className="kg-btn ghost small" onClick={() => setOut({})}>Clear</button>}
        <button type="button" className="kg-btn" disabled={total !== n || busy} onClick={() => act({ t: 'discard', cards })}>{total === n ? 'Put back' : `${n - total} more`}</button>
      </footer>
    </Panel>
  );
}

// ---------------------------------------------------------------- since your last turn

/** What rivals did while you were away. Tap a build or a delivery to see just that on the map. */
export function RecapPanel({ s, rows, at, onAt, onClose }: { s: CState; rows: News[]; at: number | null; onAt: (i: number | null) => void; onClose: () => void }) {
  return (
    <Panel label="Since your last turn" title="Since your last turn" onClose={onClose} className="ct-recap">
      <ol>
        {rows.map((r, i) => {
          const p = s.players[r.pid!], text = <><Badge color={p.color} size={22} /><span><b>{p.name}</b> {r.text[0].toLowerCase() + r.text.slice(1)}</span></>;
          return <li key={i}>{r.links.length ? <button type="button" aria-pressed={at === i} onClick={() => onAt(at === i ? null : i)}>{text}</button> : <div>{text}</div>}</li>;
        })}
      </ol>
    </Panel>
  );
}
