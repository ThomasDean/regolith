// "Since your last turn", for people who come back hours later: each rival's window with the new
// panes outlined, and what they did.
import { Sheet } from '../../kit/ui/Sheet';
import { scoreOf } from '../engine/game';
import type { LState } from '../engine/types';
import { Window as Rose } from './art';
import { signed, type Missed } from './words';

export function RecapSheet({ s, missed, onClose }: { s: LState; missed: Missed; onClose: () => void }) {
  return (
    <Sheet title={missed.opening ? 'The game so far' : 'Since your last turn'} tall={missed.players.length > 1} onClose={onClose}>
      {missed.firings.length > 0 && <p className="lt-ask"><strong>Firing {missed.firings.at(-1)} has begun:</strong> the kilns are full again.</p>}
      {missed.you.length > 0 && <p className="lt-ask"><strong>You:</strong> {missed.you.join(' ')}</p>}
      <ul className="lt-news">
        {missed.players.map((m) => {
          const p = s.players[m.pid];
          return (
            <li key={m.pid} style={{ ['--pc' as string]: p.color }}>
              <Rose panes={p.window} outline={m.panes} symbols={false} spill={false} size={116} label={`${p.name}’s window, new panes outlined`} />
              <div>
                <h3><i className="kg-dot" aria-hidden="true" /> {p.name} <span>{scoreOf(p)}{m.points !== 0 && <small> {signed(m.points)}</small>}</span></h3>
                {m.lines.length ? <ol>{m.lines.map((x, i) => <li key={i}>{x}</li>)}</ol> : <p>Nothing: out for this firing.</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
