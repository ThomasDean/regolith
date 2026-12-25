// A bird's card at the sizes it's met: a corner in the fan, a tile in the hand, and large to read.
import type { ReactNode } from 'react';
import { BIRDS, HOUR_NAMES, KIN_NAMES, LAYER_NAMES, points } from '../engine';
import { Bird, CardBack, HourIcon, KIN_COLOR, KinIcon, LayerIcon } from './art';
import { Ability, CostIcons, css, Likes } from './Bits';

/** What peeks out of the dock: the cost and the bird's face. */
export const FanCard = ({ id, can }: { id: string; can: boolean }) => (
  <span className="hg-fan-card" data-can={can || undefined}>
    {BIRDS[id] ? <><span className="cost"><CostIcons cost={BIRDS[id].cost} size={13} /></span><Bird id={id} size="small" alt="" /></> : <CardBack />}
  </span>
);

/** The lane, or a pair of cards to choose from: the picture with its hour, points and cost. */
export const LaneCard = ({ id }: { id: string }) => (
  <span className="hg-lane-card">
    <Bird id={id} size="small" alt="" />
    <span className="foot"><HourIcon hour={BIRDS[id].hour} size={16} /><b>{BIRDS[id].points}</b></span>
  </span>
);

/** A whole card, small enough for two or three abreast and still readable. */
export function HandCard({ id, can = true, short, foot }: { id: string; can?: boolean; short?: string; foot?: ReactNode }) {
  const c = BIRDS[id];
  return (
    <span className="hg-card" data-can={can || undefined} data-hour={c.hour} style={css({ '--kin': KIN_COLOR[c.kin] })}>
      <span className="pic">
        <Bird id={id} alt="" />
        <span className="hour"><HourIcon hour={c.hour} size={24} label={HOUR_NAMES[c.hour]} /></span>
        <b className="pts" aria-label={points(c.points)}>{c.points}</b>
      </span>
      <span className="name"><KinIcon kin={c.kin} size={20} label={KIN_NAMES[c.kin]} /><b>{c.name}</b></span>
      <span className="row"><CostIcons cost={c.cost} size={18} /><span className="layers">{c.layers.map((l) => <LayerIcon key={l} layer={l} size={20} label={LAYER_NAMES[l]} />)}</span></span>
      {short && <span className="short">{short}</span>}
      <Ability card={c} />
      <span className="likes"><Likes card={c} size={16} /></span>
      {foot}
    </span>
  );
}

/** Large, with every word spelled out. `lit` marks the links it has in the hedge. */
export function BigCard({ id, lit, away, children }: { id: string; lit?: { food: boolean; company: boolean }; away?: boolean; children?: ReactNode }) {
  const c = BIRDS[id];
  return (
    <article className="hg-big" data-hour={c.hour} style={css({ '--kin': KIN_COLOR[c.kin] })} aria-label={c.name}>
      <div className="pic"><Bird id={id} eager away={away} alt="" /><b className="pts" aria-label={points(c.points)}>{c.points}</b></div>
      <div className="words">
        <h3>{c.name}</h3>
        <p className="sort"><span><KinIcon kin={c.kin} size={22} />{KIN_NAMES[c.kin]}</span><span><HourIcon hour={c.hour} size={22} />{HOUR_NAMES[c.hour]}</span></p>
        <p className="does"><Ability card={c} /></p>
        <dl>
          <div><dt>Cost</dt><dd><CostIcons cost={c.cost} size={22} /></dd></div>
          <div><dt>Lives in</dt><dd>{c.layers.map((l) => <span key={l}><LayerIcon layer={l} size={22} />{LAYER_NAMES[l]}</span>)}</dd></div>
          <div className="wide"><dt>Links</dt><dd><Likes card={c} size={22} on={lit} /><small>{c.company ? `Likes a plant that grows ${c.food}, and a ${c.company} beside it` : `Likes a plant that grows ${c.food}. A loner: one link at most`}</small></dd></div>
        </dl>
        {children}
        <p className="note">{c.note}</p>
      </div>
    </article>
  );
}
