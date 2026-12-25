// What pulls up over the table: your hand and the lane, one bird to read, and the season's reckoning.
import { useEffect, useRef, useState } from 'react';
import { Sheet } from '../../kit/ui/Sheet';
import {
  BIRDS, FORAGE, HAND_LIMIT, layerOf, LAYER_NAMES, LEFTOVER_TEXT, linksAt, nameOf, plainName, points, purseText, SEASON_NAMES, stationOf, TALLIES, TALLY_POINTS, whyNot, WINTER_TEXT, winterPlan, hungerAt, joined, endPoints, LINK_POINTS, partsOf,
  type HPlayer, type HState,
} from '../engine';
import { AwayIcon, ForageIcon, LinkIcon, StoredIcon, TallyBadge } from './art';
import { css } from './Bits';
import { BigCard, HandCard } from './Cards';
import { bestSpot, ordinal, placeText, shortBy, standing } from './facts';

export type SheetView =
  | { k: 'hand'; at?: string }
  | { k: 'lane' }
  | { k: 'read'; card: string; from: 'hand' | 'lane' | 'table' }
  | { k: 'bird'; pid: number; space: number }
  | { k: 'season' };

export function Sheets({ s, me, myTurn, discards, view, onView, onLure, onDiscard }: {
  s: HState; me: HPlayer | null; myTurn: boolean;
  /** above 0: this many cards must go */
  discards: number;
  view: SheetView; onView: (v: SheetView | null) => void; onLure: (card: string) => void; onDiscard: (cards: string[]) => void;
}) {
  const [bin, setBin] = useState<string[]>([]), [canOnly, setCanOnly] = useState(false);
  const close = () => onView(null), hand = me?.hand ?? [], body = useRef<HTMLDivElement>(null);
  const at = view.k === 'hand' ? view.at : undefined;
  // each view starts at its top, or at the card it was opened for
  const which = view.k === 'read' ? `read ${view.card}` : view.k;
  useEffect(() => {
    const inner = document.querySelector('.hedgerow .kg-sheet-body');
    if (inner) inner.scrollTop = 0;
    if (at) body.current?.querySelector(`[data-card="${at}"]`)?.scrollIntoView({ block: 'center' });
  }, [which, at]);

  if (view.k === 'season') return <Sheet title={`${SEASON_NAMES[s.round - 1]} and the year ahead`} tall onClose={close}><Season s={s} me={me} /></Sheet>;

  if (view.k === 'bird') {
    const p = s.players[view.pid], t = p.hedge[view.space];
    if (!t) return null;
    return <Sheet title={p.id === me?.id ? 'In your hedge' : `In ${p.name}’s hedge`} tall onClose={close}><BigCard id={t.id} away={t.away} lit={{ food: linksAt(p, view.space).some((l) => l.why === 'food'), company: linksAt(p, view.space).some((l) => l.why === 'company') }}><Tenancy s={s} p={p} space={view.space} /></BigCard></Sheet>;
  }

  if (view.k === 'read') {
    const { card, from } = view, list = from === 'hand' ? hand : from === 'lane' ? s.lane : [card], i = list.indexOf(card), step = (by: number) => onView({ k: 'read', card: list[(i + by + list.length) % list.length], from });
    const cant = me && from === 'hand' ? whyNot(me, card) : null, best = me && !me.hand.includes('?') && s.phase === 'play' ? bestSpot(s, me.id, card) : null;
    return (
      <Sheet title={from === 'hand' ? `Your hand, ${i + 1} of ${list.length}` : from === 'lane' ? 'In the lane' : nameOf(card)} tall onClose={close} footer={from !== 'table' && (
        <div className="hg-read-foot">
          {list.length > 1 && <button type="button" className="kg-btn ghost step" onClick={() => step(-1)} aria-label="The bird before">‹</button>}
          <button type="button" className="kg-btn ghost" onClick={() => onView(from === 'hand' ? { k: 'hand', at: card } : { k: 'lane' })}>{from === 'hand' ? 'All cards' : 'The lane'}</button>
          {from === 'hand' && discards === 0 && <button type="button" className="kg-btn go" data-lure disabled={!best} onClick={() => onLure(card)}>{cant || !myTurn ? 'See where it fits' : 'Lure'}</button>}
          {list.length > 1 && <button type="button" className="kg-btn ghost step" onClick={() => step(1)} aria-label="The next bird">›</button>}
        </div>
      )}>
        <BigCard key={card} id={card}>
          {cant && <p className="hg-cant">{cant}.</p>}
          {from !== 'table' && best && <p className="hg-best">Best now: the {layerOf(best.space)}, for {points(best.made.points)}{best.made.links.length > 0 && <> and {best.made.links.length} link{best.made.links.length === 1 ? '' : 's'}</>}{best.made.twice.includes(best.space) && ', singing twice'}</p>}
        </BigCard>
      </Sheet>
    );
  }

  const inHand = view.k === 'hand', can = (id: string) => !!me && !whyNot(me, id), shown = inHand ? (canOnly && !discards ? hand.filter(can) : hand) : s.lane;
  const chosen = bin.filter((x) => hand.includes(x)), need = discards - chosen.length;
  const toggle = (id: string) => setBin(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id].slice(-discards));
  return (
    <Sheet title={discards ? `Discard ${discards} card${discards === 1 ? '' : 's'}` : 'Birds'} tall onClose={close} footer={discards && inHand ? (
      <button type="button" className="kg-btn go" data-confirm disabled={need > 0} onClick={() => onDiscard(chosen)}>{need > 0 ? `Choose ${need} more` : `Discard the ${joined(chosen.map(plainName))}`}</button>
    ) : undefined}>
      {discards > 0 ? <p className="kg-note">You can carry {HAND_LIMIT} cards into {SEASON_NAMES[s.round]?.toLowerCase() ?? 'the next season'}. Tap the ones to let go.</p> : (
        <div className="hg-tabs">
          <div role="tablist">
            <button type="button" role="tab" aria-selected={inHand} onClick={() => onView({ k: 'hand' })}>Your hand <b>{hand.length}</b></button>
            <button type="button" role="tab" aria-selected={!inHand} onClick={() => onView({ k: 'lane' })}>The lane <b>{s.lane.length}</b></button>
          </div>
          {me && inHand && <span className="hg-have" aria-label={`You have ${purseText(me.forage)}`}>You have{FORAGE.map((f) => <span key={f}><ForageIcon kind={f} size={20} /><b>{me.forage[f]}</b></span>)}</span>}
          {inHand && <button type="button" className="hg-can" aria-pressed={canOnly} onClick={() => setCanOnly(!canOnly)}>Can afford <b>{hand.filter(can).length}</b></button>}
        </div>
      )}
      <div className="hg-grid" ref={body}>
        {shown.map((id, i) => {
          const spot = inHand && !discards && me ? bestSpot(s, me.id, id) : null, gone = chosen.includes(id);
          return (
            <button key={`${id}${i}`} type="button" data-card={id} aria-pressed={discards ? gone : undefined} data-at={at === id || undefined} onClick={() => (discards ? toggle(id) : onView({ k: 'read', card: id, from: inHand ? 'hand' : 'lane' }))}>
              <HandCard id={id} can={!inHand || !!discards || can(id)} short={me ? shortBy(me, id) : undefined} foot={spot && <span className="spot"><LinkIcon why="company" size={16} on={spot.made.links.length > 0} />up to +{spot.made.points}</span>} />
              {gone && <span className="gone">Goes</span>}
            </button>
          );
        })}
      </div>
      {!shown.length && <p className="hg-empty">{!inHand ? 'The lane is empty: every bird is in a hand or a hedge.' : hand.length ? 'You can’t afford any of these yet. Call the day for forage.' : 'Your hand is empty. Call the dawn to draw birds.'}</p>}
    </Sheet>
  );
}

/** How a bird in a hedge is doing: its links, its store and its winter. */
function Tenancy({ s, p, space }: { s: HState; p: HPlayer; space: number }) {
  const t = p.hedge[space]!, c = BIRDS[t.id], ls = linksAt(p, space), food = ls.find((l) => l.why === 'food'), friend = ls.find((l) => l.why === 'company'), need = hungerAt(p, space);
  const meal = winterPlan(p).meals.find((m) => m.space === space), end = endPoints(p, space);
  return (
    <ul className="hg-tenant">
      <li><b>{LAYER_NAMES[layerOf(space)]}</b>, above the {plainName(p.plants[stationOf(space)])}</li>
      <li><LinkIcon why="food" size={19} on={!!food} />{food ? `Feeds on the ${plainName(p.plants[stationOf(space)])}` : `The ${plainName(p.plants[stationOf(space)])} grows no ${purseText({ [c.food]: 2 }).slice(2)} for it`}</li>
      {c.company && <li><LinkIcon why="company" size={19} on={!!friend} />{friend ? `Beside the ${plainName(p.hedge[friend.from as number]!.id)}` : `No ${c.company} beside it`}</li>}
      {ls.length === 2 && c.ability.on === 'wake' && <li>Both links: it sings twice</li>}
      {c.ability.on === 'end' && <li>Its year’s-end rule is worth {points(end)} as things stand</li>}
      <li><StoredIcon size={19} />{t.stored ? `${t.stored} forage stored on it, ${points(t.stored)}` : 'Nothing stored on it'}</li>
      {!s.options.gentle && !t.away && meal && <li><AwayIcon size={19} />{need === 0 ? 'Needs nothing in winter: its links feed it' : meal.away ? `Eats ${need} in winter. As things stand it would go hungry and fly south, losing ${points(meal.lost)}` : `Eats ${need} in winter, and has enough as things stand`}</li>}
      {t.away && <li><AwayIcon size={19} />It went hungry and flew south: half its points</li>}
    </ul>
  );
}

/** The tallies, past and to come, and what winter will ask. */
function Season({ s, me }: { s: HState; me: HPlayer | null }) {
  const plan = me ? winterPlan(me) : null, gone = plan?.meals.filter((m) => m.away) ?? [], fed = plan ? plan.meals.filter((m) => !m.away && m.need > 0).length : 0;
  return (
    <div className="hg-season">
      {s.tallies.map((id, i) => {
        const round = i + 1, done = s.round > round, st = standing(s, round)!;
        return (
          <section key={id} data-now={s.round === round || undefined} data-done={done || undefined}>
            <TallyBadge id={id} size={52} spent={done} label="" />
            <div>
              <h3>{SEASON_NAMES[i]}: {TALLIES[id].text.toLowerCase()}</h3>
              <p className="muted">{done ? 'Scored' : `${TALLY_POINTS[i].slice(0, s.players.length).map((n, k) => `${ordinal(k + 1)} ${n}`).join(', ')}. ${s.round === round ? 'As it stands:' : 'So far:'}`}</p>
              <ol>
                {(done ? [...s.players].sort((a, b) => b.tallyPoints[i] - a.tallyPoints[i]).map((p) => ({ pid: p.id, value: null, points: p.tallyPoints[i] })) : st.rows).map((r) => (
                  <li key={r.pid} style={css({ '--pc': s.players[r.pid].color })} data-you={r.pid === me?.id || undefined}><i className="dot" aria-hidden="true" /><span>{r.pid === me?.id ? 'You' : s.players[r.pid].name}</span>{r.value !== null && <b>{r.value}</b>}<em>{r.value === null || r.points ? `+${r.points}` : placeText(st.rows, r.pid) === 'none yet' ? '' : '+0'}</em></li>
                ))}
              </ol>
            </div>
          </section>
        );
      })}
      <section data-now={s.round > s.tallies.length || undefined}>
        <span className="winter"><AwayIcon size={34} /></span>
        <div>
          <h3>Winter</h3>
          <p>{s.options.gentle ? 'A gentle one: no bird goes hungry this year.' : WINTER_TEXT}</p>
          {!s.options.gentle && plan && (plan.meals.length
            ? <p>{gone.length ? <>As things stand your {joined(gone.map((m) => plainName(me!.hedge[m.space]!.id)))} would go hungry{fed > 0 && `, and ${fed} would eat`}. It would cost you {points(plan.cost)}.</> : plan.cost ? `As things stand everyone would be fed, for ${points(plan.cost)} of stores.` : 'As things stand every bird would stay, at no cost.'}</p>
            : <p>You have no birds to feed yet.</p>)}
          <p className="muted">Then you score {LINK_POINTS} points for every link, 1 for each forage stored on a bird, and {LEFTOVER_TEXT}.</p>
        </div>
      </section>
      {me && <p className="hg-so-far">{(([['birds', 'Birds'], ['links', 'Links'], ['stores', 'Stores'], ['tallies', 'Tallies'], ['endings', 'Year’s end']]) as const).map(([k, label]) => <span key={k}>{label} <b>{partsOf(me)[k]}</b></span>)}</p>}
    </div>
  );
}
