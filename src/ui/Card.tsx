import { useRef } from 'react';
import type { GameState } from '../engine/types';
import { CARDS } from '../engine/cards';
import { cardCost, cardVP, requirementsMet } from '../engine/queries';
import { reqText, resLabel } from './format';
import { CardPicture, Crest } from './Art';
import { TagIcon } from './Icons';
import { CardFx, ReqFx } from './Symbols';
import { reqIcons } from './cardFx';

interface Props {
  id: string;
  s?: GameState;
  pid?: number;
  resources?: number;
  compact?: boolean;
  selected?: boolean;
  dim?: boolean;
  onClick?: () => void;
  footer?: React.ReactNode;
  /** position in a dealt row, for staggered entrance */
  index?: number;
  /** skip pointer tilt (static displays, showcase) */
  still?: boolean;
  /** already in play: show the printed cost, and don't re-check its requirement */
  played?: boolean;
}

const TYPE_LABEL = { automated: 'Automated', active: 'Active', event: 'Event', corp: 'Corporation', prelude: 'Prelude' } as const;
const SET_LABEL: Partial<Record<string, string>> = { prelude: 'Prelude', venus: 'Venus Next', colonies: 'Colonies', turmoil: 'Turmoil' };

const finePointer = typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

export function Card({ id, s, pid, resources, compact, selected, dim, onClick, footer, index, still, played }: Props) {
  const c = CARDS[id];
  const ref = useRef<HTMLElement>(null);
  const free = c.type === 'corp' || c.type === 'prelude';
  const cost = s && pid !== undefined && !free && !played ? cardCost(s, pid, id) : c.cost;
  const req = reqText(c.req);
  const reqOk = s && pid !== undefined && !played ? requirementsMet(s, pid, id) : true;
  const vp = c.vp === undefined ? null : typeof c.vp === 'number' ? String(c.vp) : s && pid !== undefined && s.players[pid].played.includes(id) ? `${cardVP(s, pid, id)}*` : '*';
  const Tag = onClick ? 'button' : 'div';
  const tilt = !!onClick && !still && finePointer;
  const onMove = tilt ? (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el) return;
    const b = el.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width;
    const y = (e.clientY - b.top) / b.height;
    el.style.setProperty('--rx', `${(0.5 - y) * 9}deg`);
    el.style.setProperty('--ry', `${(x - 0.5) * 11}deg`);
    el.style.setProperty('--mx', `${x * 100}%`);
    el.style.setProperty('--my', `${y * 100}%`);
  } : undefined;
  const onLeave = tilt ? () => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  } : undefined;
  return (
    <Tag
      ref={ref as never}
      type={onClick ? 'button' : undefined}
      className={`card card-${c.type} ${compact ? 'compact' : ''} ${selected ? 'selected' : ''} ${dim ? 'dim' : ''} ${tilt ? 'tilt' : ''}`}
      onClick={onClick}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      aria-pressed={onClick ? !!selected : undefined}
      style={index !== undefined ? { ['--i' as string]: index } : undefined}
    >
      <div className="card-art">
        <CardPicture card={c} />
        {c.type === 'corp' && <Crest card={c} />}
        <span className="card-spine">
          {!free && (
            <span className={`card-cost ${cost < c.cost ? 'discounted' : ''}`} title={cost < c.cost ? `Printed cost ${c.cost}` : 'Cost'}>{cost}</span>
          )}
          {c.tags.map((t, i) => <TagIcon key={i} tag={t} size={compact ? (c.tags.length > 2 ? 15 : 18) : c.tags.length > 2 ? 19 : 22} />)}
        </span>
        {vp !== null && <span className="card-vp" title={c.vpText ?? 'Victory points'}>{vp}<small>VP</small></span>}
        {resources !== undefined && c.resource && (
          <span className={`card-res ${resources ? '' : 'zero'}`} title={`${resources} ${resLabel(c.resource, resources)} on this card`}>{resources}<small>{resLabel(c.resource, resources)}</small></span>
        )}
      </div>
      <div className="card-title">
        <span className="card-name">{c.name}</span>
        <span className="card-type">{TYPE_LABEL[c.type]}{SET_LABEL[c.set] && c.type !== 'prelude' ? <span className="card-set"> · {SET_LABEL[c.set]}</span> : null}</span>
      </div>
      {!compact && (
        <div className="card-body">
          {req && c.req && (
            <div className={`card-req ${reqOk ? '' : 'unmet'}`} title={`Needs ${req}`}>
              <span className="card-req-label">{reqOk ? 'Needs' : 'Needs (not met)'}</span>
              {reqIcons(c.req) ? <ReqFx req={c.req} /> : <span>{req}</span>}
            </div>
          )}
          <CardFx id={id} />
          <p className="card-text">{c.text}</p>
          {c.vpText && <p className="card-vptext">{c.vpText}</p>}
        </div>
      )}
      {footer}
    </Tag>
  );
}
