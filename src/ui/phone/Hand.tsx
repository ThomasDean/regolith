// Your hand as full cards, the sheet for one card, standard projects, and the everyone table.
import { useMemo, useRef, useState } from 'react';
import type { Action, GameState, Payment } from '../../engine/types';
import { maxTemp } from '../../engine/board';
import { RESOURCES } from '../../engine/types';
import { CARDS } from '../../engine/cards';
import { cities, greeneries, marsTiles } from '../../engine/helpers';
import { colonyCount, fleetsFree } from '../../engine/colonies';
import { influence, PARTY_DEFS } from '../../engine/turmoil';
import { autoPay, canPlayCard, canSP, cardActionAvailable, cardCost, checkPayment, greeneryCost, payLimitsForCard, score, spCost, spList, SP_NAME } from '../../engine/queries';
import { CardPicture, Pic, Token } from '../Art';
import { Card } from '../Card';
import { SP_LINES } from '../cardFx';
import { Coin, FxLine } from '../Symbols';
import { fmtTemp, RES_LABEL, signed } from '../format';
import { canConvertHeat, canConvertPlants, cardActionMove, cardQueued, projectMove, SP_ART, SP_EFFECT, toggleCardQueued, whyNot } from '../turn';
import { PayControl } from '../PayControl';
import { useWho } from '../who';
import { BottomSheet } from './BottomSheet';
import { preview, tagList, twoColumns } from './facts';
import { actionState } from './Mat';
import { Pict } from './Pict';
import type { TableProps } from './types';

// ---------------- hand ----------------
export function Hand({ t, open }: { t: TableProps; open: (id: string) => void }) {
  const { s, viewer } = t;
  const p = s.players[viewer!];
  const box = useRef<HTMLDivElement>(null);
  const cards = useMemo(() => p.hand.map((id) => ({ id, ok: canPlayCard(s, p.id, id), cost: cardCost(s, p.id, id) })).sort((a, b) => Number(b.ok) - Number(a.ok)), [s, p]);
  if (!cards.length) return <p className="pt-empty">No cards in hand. You buy some at the start of each generation.</p>;
  const by = new Map(cards.map((c) => [c.id, c]));
  const jump = (id: string) => {
    const el = box.current?.querySelector(`[data-card="${id}"]`);
    if (el && box.current) box.current.scrollTo({ top: box.current.scrollTop + el.getBoundingClientRect().top - box.current.getBoundingClientRect().top - 4, behavior: 'smooth' });
  };
  return (
    <div className="pt-hand">
      <div className="pt-strip" role="group" aria-label="Jump to a card">
        {cards.map((c) => (
          <button key={c.id} type="button" className={c.ok ? 'ok' : ''} onClick={() => jump(c.id)} aria-label={`${CARDS[c.id].name}, ${c.cost} M€${c.ok ? ', playable' : ''}`}>
            <span aria-hidden="true"><CardPicture card={CARDS[c.id]} /></span><b>{c.cost}</b>
          </button>
        ))}
      </div>
      <div className="pt-hand-cards" ref={box}>
        <div className="pt-cols">
          {twoColumns(cards.map((c) => c.id)).map((ids, k) => (
            <div key={k} className="pt-col">
              {ids.map((id) => <div key={id} data-card={id}><Card id={id} s={s} pid={p.id} still dim={!by.get(id)!.ok} onClick={() => open(id)} /></div>)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Before and after: what a move does to your TR, stock and production. */
function Delta({ s, a, pid, name }: { s: GameState; a: Action; pid: number; name: string }) {
  const key = JSON.stringify(a);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const p = useMemo(() => preview(s, a, pid), [s, key, pid]);
  if (!p) return null;
  return (
    <>
      <ul className="pt-delta" aria-label="What changes">
        {p.changes.map((c) => <li key={c.pic} title={c.label} className={c.to < c.from ? 'down' : 'up'}><Pict p={c.pic} size={22} /><span>{c.from}</span><i aria-label="to">→</i><b>{c.to}</b></li>)}
      </ul>
      {p.next.prompt?.pid === pid && <p className="pt-then">{p.next.prompt.title === name ? 'Then you choose what it does.' : `Then: ${p.next.prompt.title.replace(/\.$/, '')}.`}</p>}
    </>
  );
}

/** One card up close. From your hand you can play it; in play, yours can be used. */
export function CardSheet({ t, id, pid, onClose }: { t: TableProps; id: string; pid: number; onClose: () => void }) {
  const { s, view, viewer } = t;
  const c = CARDS[id];
  const mine = pid === viewer;
  const inHand = mine && s.players[pid].hand.includes(id);
  const cost = inHand ? cardCost(s, pid, id) : 0;
  const lim = inHand ? payLimitsForCard(s, pid, id) : null;
  const [pay, setPay] = useState<Payment>(() => (lim ? autoPay(s, pid, cost, lim) ?? {} : {}));
  const reason = inHand ? whyNot(s, pid, id) : null;
  const ok = inHand && !reason && checkPayment(s, pid, cost, pay, lim!) !== null;
  const usable = mine && !inHand && !!c.action && t.canPlay && cardActionAvailable(s, pid, id);
  const queueable = mine && !inHand && !!c.action && !!t.queue;
  const done = (a: Action) => { onClose(); t.act(a); };
  const owner = view.players[pid];
  const move: Action | null = ok ? { t: 'play', card: id, pay } : usable ? cardActionMove(s, pid, id) : null;
  return (
    <BottomSheet title={c.name} onClose={onClose} bare>
      <div className="pt-card-sheet">
        <div className="pt-card-big"><Card id={id} s={inHand ? s : view} pid={pid} played={!inHand} still resources={!inHand && c.resource ? owner.cardRes[id] ?? 0 : undefined} /></div>
        <div className="pt-card-side">
          {!inHand && <b className="pt-card-owner" style={{ color: owner.color }}>{mine ? 'Your card' : `${owner.name}’s card`}</b>}
          {inHand && <b className={reason ? 'pt-reason' : 'pt-can'}>{reason ?? (t.canPlay ? `Costs you ${cost} M€` : 'You can play it on your turn')}</b>}
          {move && <Delta s={s} a={move} pid={pid} name={c.name} />}
          {!inHand && c.action && <p>{mine ? { Ready: 'Its action is ready.', Used: 'You’ve used its action this generation.', 'Not yet': 'You can’t use its action right now.' }[actionState(view, pid, id)] : { Ready: `${owner.name} can still use this action this generation.`, Used: 'Used this generation.', 'Not yet': `${owner.name} can’t use this action right now.` }[actionState(view, pid, id)]}</p>}
          {!inHand && !c.action && <p>{c.type === 'event' ? 'Played once, and gone.' : c.type === 'active' || c.type === 'corp' ? 'Always on.' : 'Played once. Its tags still count.'}</p>}
          <span className="pt-grow" />
          {inHand && t.canPlay && <button type="button" className="btn big" disabled={!ok} onClick={() => done({ t: 'play', card: id, pay })}>Play for {cost} M€</button>}
          {usable && <button type="button" className="btn big" onClick={() => done(cardActionMove(s, pid, id))}>Use action</button>}
          {queueable && <button type="button" className="btn big" disabled={!cardQueued(t.queue, id) && s.players[pid].usedActions.includes(id)} onClick={() => { toggleCardQueued(t.queue!, id); onClose(); }}>{cardQueued(t.queue, id) ? 'Take off the queue' : 'Queue for my turn'}</button>}
          <button type="button" className="btn ghost big" onClick={onClose}>Back</button>
        </div>
      </div>
      {inHand && t.canPlay && !reason && <PayControl s={s} pid={pid} cost={cost} lim={lim!} pay={pay} setPay={setPay} />}
    </BottomSheet>
  );
}

// ---------------- projects ----------------
export function Projects({ t, done }: { t: TableProps; done: () => void }) {
  const { s, viewer } = t;
  const pid = viewer!;
  const p = s.players[pid];
  const go = (a: Action) => { t.act(a); done(); };
  const pol = s.turmoil ? PARTY_DEFS[s.turmoil.ruling].policyAction : undefined;
  const gc = greeneryCost(s, pid);
  const warm = Math.min(maxTemp(s), s.temperature + 2);
  return (
    <div className="pt-projects">
      <h3>Convert</h3>
      <div className="pt-grid">
        <button type="button" className="pt-proj" disabled={!t.canPlay || !canConvertPlants(s, pid)} onClick={() => go({ t: 'plants' })}>
          <Token r="plants" size={38} /><span><b>Greenery</b><small>{p.res.plants >= gc ? `${gc} of your ${p.res.plants} plants` : `${p.res.plants} of ${gc} plants`}</small></span><Pict p="tile-greenery" size={26} />
        </button>
        <button type="button" className="pt-proj" disabled={!t.canPlay || !canConvertHeat(s, pid)} onClick={() => go({ t: 'heat' })}>
          <Token r="heat" size={38} /><span><b>{s.temperature >= maxTemp(s) ? 'Mars is warm' : `Warm to ${fmtTemp(warm).replace('-', '−')}`}</b><small>{p.res.heat >= 8 ? `8 of your ${p.res.heat} heat` : `${p.res.heat} of 8 heat`}</small></span><Pict p="temp" size={26} />
        </button>
      </div>
      <h3>Standard projects <span>you have {p.res.mc} M€</span></h3>
      <div className="pt-grid">
        {spList(s).map((id) => {
          const cost = spCost(s, pid, id);
          return (
            <button key={id} type="button" className="pt-proj art" disabled={!t.canPlay || !canSP(s, pid, id)} onClick={() => go(projectMove(s, pid, id))} aria-label={`${SP_NAME[id]}, ${cost} M€: ${SP_EFFECT[id]}`}>
              <Pic path={SP_ART[id]} className="pt-proj-art" />
              <Coin n={cost} size={34} /><span><b>{SP_NAME[id]}</b><small>{SP_LINES[id] ? <FxLine l={SP_LINES[id]} size={17} /> : SP_EFFECT[id]}</small></span>
            </button>
          );
        })}
        <button type="button" className="pt-proj art" disabled={!t.canPlay || !p.hand.length} onClick={t.sell}>
          <Pic path={SP_ART.sell} className="pt-proj-art" /><Coin n="+1" size={34} /><span><b>Sell patents</b><small>1 M€ a card</small></span>
        </button>
        {pol && (
          <button type="button" className="pt-proj art" disabled={!t.canPlay || (pol.once && !!p.policyUsed) || p.res.mc < pol.cost} onClick={() => go({ t: 'policy' })}>
            <Coin n={pol.cost} size={34} /><span><b>{PARTY_DEFS[s.turmoil!.ruling].name} policy</b><small>{pol.once && p.policyUsed ? 'Used' : pol.text.replace(/^Pay \d+ M€: /, '')}</small></span>
          </button>
        )}
      </div>
    </div>
  );
}

// ---------------- everyone ----------------
export function Everyone({ t, order, look }: { t: TableProps; order: number[]; look: (pid: number) => void }) {
  const { view: s, viewer } = t;
  const { who } = useWho(s, viewer);
  const sc = new Map(order.map((pid) => [pid, score(s, pid)]));
  type Cell = { v: number; show?: React.ReactNode };
  const rows: { name: React.ReactNode; key: string; cell: (pid: number) => Cell }[] = [
    { key: 'vp', name: 'Points now', cell: (pid) => ({ v: sc.get(pid)!.total }) },
    { key: 'tr', name: <><Pict p="tr" size={18} />TR</>, cell: (pid) => ({ v: s.players[pid].tr }) },
    ...RESOURCES.map((r) => ({ key: r, name: <><Pict p={`res-${r}`} size={18} />{RES_LABEL[r]}</>, cell: (pid: number): Cell => ({ v: s.players[pid].prod[r], show: <><b>{signed(s.players[pid].prod[r]).replace('-', '−')}</b><small>{s.players[pid].res[r]}</small></> }) })),
    { key: 'hand', name: <><Pict p="card" size={18} />In hand</>, cell: (pid) => ({ v: s.players[pid].hand.length }) },
    { key: 'tiles', name: <><Pict p="tile-city" size={18} />Cities, greeneries</>, cell: (pid) => ({ v: marsTiles(s, pid).length, show: <><b>{cities(s, { pid }).length}</b><small>{greeneries(s, pid).length}</small></> }) },
    ...(s.colonies ? [{ key: 'col', name: <><Pict p="colony" size={18} />Colonies, fleets</>, cell: (pid: number): Cell => ({ v: colonyCount(s, pid), show: <><b>{colonyCount(s, pid)}</b><small>{fleetsFree(s, pid)}/{s.players[pid].fleets ?? 0}</small></> }) }] : []),
    ...(s.turmoil ? [{ key: 'inf', name: <><Pict p="delegate" size={18} />Influence</>, cell: (pid: number): Cell => ({ v: influence(s, pid) }) }] : []),
  ];
  const parts = [['tr', 'TR'], ['milestones', 'Milestones'], ['awards', 'Awards'], ['greeneries', 'Greeneries'], ['cities', 'Cities'], ['cards', 'Cards']] as const;
  return (
    <div className="pt-all">
      <table>
        <thead><tr><th scope="col">Production, stock</th>{order.map((pid) => <th key={pid} scope="col"><button type="button" onClick={() => look(pid)} style={{ ['--pc' as string]: s.players[pid].color }}>{who(pid)}</button></th>)}</tr></thead>
        <tbody>
          {rows.map((r) => {
            const cells = order.map((pid) => r.cell(pid));
            const top = Math.max(...cells.map((c) => c.v));
            return <tr key={r.key}><th scope="row"><span>{r.name}</span></th>{cells.map((c, i) => <td key={order[i]} className={c.v === top && cells.some((x) => x.v < top) ? 'lead' : ''}>{c.show ?? <b>{c.v}</b>}</td>)}</tr>;
          })}
          <tr className="tags"><th scope="row">Tags</th>{order.map((pid) => <td key={pid}><span className="pt-all-tags">{tagList(s, pid).map(({ tag, n }) => <span key={tag}><Pict p={`tag-${tag}`} size={15} />{n}</span>)}</span></td>)}</tr>
        </tbody>
      </table>
      <h3>Where the points are</h3>
      <table>
        <tbody>{parts.map(([k, name]) => <tr key={k}><th scope="row">{name}</th>{order.map((pid) => <td key={pid}><b>{sc.get(pid)![k]}</b></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
