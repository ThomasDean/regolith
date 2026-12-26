// The four commissions in full: the rule, what it pays, how far along you are and who's done it.
import { useEffect, useRef } from 'react';
import { Sheet } from '../../kit/ui/Sheet';
import { COMMISSIONS } from '../engine/commissions';
import type { LState } from '../engine/types';
import { Seal, Window as Rose } from './art';

export function CommissionSheet({ s, me, tapped, onClose }: { s: LState; me: number; tapped: number | null; onClose: () => void }) {
  const at = useRef<HTMLLIElement>(null);
  useEffect(() => { at.current?.scrollIntoView({ block: 'nearest' }); }, []);
  const mine = s.players[me].window;
  return (
    <Sheet title="Commissions" tall={s.commissions.length > 3} onClose={onClose}>
      <p className="kg-note">Orders from the town, open to everyone. The first window to meet one scores the bigger number; everyone after scores the smaller.</p>
      <ul className="lt-orders">
        {s.commissions.map((c, slot) => {
          const d = COMMISSIONS[c.id], done = c.doneBy.includes(me), n = d.progress(mine);
          return (
            <li key={c.id} ref={slot === tapped ? at : undefined} data-done={done || undefined} data-tapped={slot === tapped || undefined}>
              <Seal id={c.id} size={56} lit={done} />
              <div className="what">
                <h3>{d.name}</h3>
                <p>{d.text}</p>
                <p className="pays"><span data-gone={c.doneBy.length > 0 || undefined}><b>{d.points[0]}</b> first</span><span><b>{d.points[1]}</b> after</span></p>
              </div>
              {d.panes.length > 0 && <Rose panes={mine} outline={d.panes} symbols={false} spill={false} size={92} label={`Your window, with the panes that count for ${d.name} outlined`} />}
              <div className="far">
                <span className="track" aria-hidden="true">{Array.from({ length: d.need }, (_, i) => <i key={i} data-on={i < n || undefined} />)}</span>
                <span>{done ? 'You’ve met it' : `${n} of ${d.need}`}</span>
              </div>
              {c.doneBy.length > 0 && <p className="by">{c.doneBy.map((pid, i) => <span key={pid} style={{ ['--pc' as string]: s.players[pid].color }}><i className="kg-dot" aria-hidden="true" /> {pid === me ? 'You' : s.players[pid].name} {i ? d.points[1] : d.points[0]}</span>)}</p>}
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
