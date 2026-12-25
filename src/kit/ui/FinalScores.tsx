// The end of a game: each player's points stack up part by part, then the winner is named.
import { useEffect, useState } from 'react';
import type { BaseAction, BaseState, Standing } from '../engine';
import { navigate } from '../../shell/route';
import { Sheet } from './Sheet';
import { reducedMotion } from './motion';
import type { GameUi } from './types';

export function FinalScores<S extends BaseState, A extends BaseAction, O extends object>({ ui, s, rows, onClose }: { ui: GameUi<S, A, O>; s: S; rows: Standing[]; onClose: () => void }) {
  const [step, setStep] = useState(() => (reducedMotion() ? ui.parts.length : 0));
  useEffect(() => {
    if (step >= ui.parts.length) return;
    const t = setTimeout(() => setStep((x) => x + 1), 520);
    return () => clearTimeout(t);
  }, [step, ui.parts.length]);
  const done = step >= ui.parts.length;
  const best = Math.max(1, ...rows.map((r) => r.total));
  const winner = s.players[rows[0].pid];
  const tie = rows.length > 1 && rows[1].total === rows[0].total && !s.players[rows[1].pid].forfeited;
  return (
    <Sheet title={done ? `${winner.name} wins` : 'Final scores'} tall onClose={onClose} footer={(
      <>
        <button type="button" className="kg-btn ghost" onClick={onClose}>See the table</button>
        <button type="button" className="kg-btn" onClick={() => navigate(`/${ui.id}`)}>New game</button>
      </>
    )}>
      <ol className="kg-final">
        {rows.map((r, i) => {
          const p = s.players[r.pid];
          const shown = ui.parts.slice(0, step).reduce((n, x) => n + (r.parts[x.key] ?? 0), 0);
          return (
            <li key={r.pid} style={{ ['--pc' as string]: p.color }} className={done && i === 0 ? 'win' : ''}>
              <div className="who"><i className="kg-dot" aria-hidden="true" /><b>{p.name}</b>{p.forfeited && <small>forfeited</small>}<span className="total">{done ? r.total : shown}</span></div>
              <div className="bar" aria-hidden="true"><span style={{ width: `${Math.max(0, ((done ? r.total : shown) / best) * 100)}%` }} /></div>
              <dl>{ui.parts.map((x, k) => <div key={x.key} data-in={k < step ? '' : undefined}><dt>{x.label}</dt><dd>{r.parts[x.key] ?? 0}</dd></div>)}</dl>
            </li>
          );
        })}
      </ol>
      {done && tie && <p className="kg-note">Level on points: {winner.name} wins the tie-break.</p>}
      {s.endedBy === 'forfeit' && <p className="kg-note">The game ended early after a forfeit.</p>}
    </Sheet>
  );
}
