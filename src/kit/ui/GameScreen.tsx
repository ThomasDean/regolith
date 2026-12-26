// The frame around every kit game's table: a slim top bar, the menu sheet (undo, rules, speed,
// seats, forfeit, next game), the pass-the-device curtain, messages and the final scores.
import { useEffect, useRef, useState } from 'react';
import type { BaseAction, BaseState, Level } from '../engine';
import { KIT_GAMES } from '../games';
import { navigate } from '../../shell/route';
import { NextGameButton } from '../../shell/NextGame';
import { ForfeitDialog, forfeitText } from '../../shell/Forfeit';
import { Sheet } from './Sheet';
import { FinalScores } from './FinalScores';
import { PACES, useTable, type OnlineLink, type Pace } from './useTable';
import type { GameUi } from './types';

export const LEVEL_LABEL: Record<Level, string> = { easy: 'Easy CPU', normal: 'Normal CPU', hard: 'Hard CPU' };

export function GameScreen<S extends BaseState, A extends BaseAction, O extends object>({ ui, id, initial, online }: { ui: GameUi<S, A, O>; id: string; initial: S; online?: OnlineLink<S, A> }) {
  const g = KIT_GAMES[ui.id];
  const t = useTable(ui.engine, initial, online, (x) => { if (!online) g.saves.save(id, x); }, ui.secrets);
  const { s, over, dp, viewer, me } = t;
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState<'rules' | 'seats' | 'forfeit' | 'log' | null>(null);
  const [scores, setScores] = useState(over);
  // let the last move land before the scores come up
  const wasOver = useRef(over);
  useEffect(() => {
    if (!over || wasOver.current) return;
    wasOver.current = true;
    const x = setTimeout(() => setScores(true), 1400);
    return () => clearTimeout(x);
  }, [over]);

  const { error, setError } = t;
  useEffect(() => {
    if (!error) return;
    const x = setTimeout(() => setError(null), 4500);
    return () => clearTimeout(x);
  }, [error, setError]);

  /** the one person this screen belongs to is up; people sharing a device go by name */
  const yours = !!dp && !dp.cpu && (online ? dp.id === online.seat : t.humans.length === 1);
  const status = over ? 'Game over'
    : t.sending ? 'Sending…'
    : dp!.cpu ? `${dp!.name} is thinking…`
    : t.myTurn ? (yours ? `Your turn: ${lower(ui.prompt(s))}` : `${dp!.name}: ${lower(ui.prompt(s))}`)
    : `Waiting for ${dp!.name}`;
  const turnDone = !!online && !over && !!me && !me.forfeited && !online.waiting.includes(online.seat) && !t.sending;
  const forfeitable = over ? [] : online
    ? (me && !me.forfeited && online.seats[me.id]?.kind === 'human' ? [{ id: me.id, name: me.name }] : [])
    : s.players.filter((p) => !p.cpu && !p.forfeited).map((p) => ({ id: p.id, name: p.name }));
  const open = (p: typeof panel) => { setMenu(false); setPanel(p); };
  const Table = ui.Table;

  return (
    <div className={`kg kg-game ${ui.id}`} data-turn={t.myTurn ? 'mine' : undefined}>
      <header className="kg-bar">
        <button type="button" className="kg-bar-btn" onClick={() => setMenu(true)} aria-label="Game menu"><span aria-hidden="true">☰</span></button>
        <div className="kg-round">{g.roundLabel(s.round)}</div>
        <div className="kg-status" role="status" aria-live="polite" style={dp ? { ['--pc' as string]: dp.color } : undefined}><i aria-hidden="true" />{status}</div>
        {over ? <button type="button" className="kg-bar-btn text" onClick={() => setScores(true)}>Scores</button>
          : !online && <button type="button" className="kg-bar-btn text" onClick={t.undo} disabled={!t.canUndo}>Undo</button>}
        <NextGameButton current={online ? `${ui.id}:room:${online.room}` : `${ui.id}:local:${id}`} turnDone={turnDone} />
      </header>

      <main className="kg-table">
        <Table s={s} prev={t.prev} viewer={viewer} myTurn={t.myTurn} sending={t.sending} online={!!online} pace={t.pace} act={t.act} />
      </main>

      {error && <div className="kg-error" role="alert">{error}</div>}

      {t.curtain !== null && !over && (
        <div className="kg-curtain" role="dialog" aria-modal="true" aria-label={`Pass the device to ${s.players[t.curtain].name}`} style={{ ['--pc' as string]: s.players[t.curtain].color }}>
          <div>
            <p>Pass the device to</p>
            <h2>{s.players[t.curtain].name}</h2>
            <button type="button" className="kg-btn big" autoFocus onClick={t.lift}>I’m {s.players[t.curtain].name}</button>
          </div>
        </div>
      )}

      {menu && (
        <Sheet title={ui.engine.name} onClose={() => setMenu(false)}>
          <div className="kg-menu-list">
            <button type="button" onClick={() => open('rules')}>How to play</button>
            <button type="button" onClick={() => open('log')}>What happened so far</button>
            {online?.host && !over && <button type="button" onClick={() => open('seats')}>Seats</button>}
            {forfeitable.length > 0 && <button type="button" onClick={() => open('forfeit')}>Forfeit</button>}
            <button type="button" onClick={() => navigate(`/${ui.id}`)}>Leave the table <small>{online ? 'The game carries on; it’s in your list' : 'Saved on this device'}</small></button>
            <button type="button" onClick={() => navigate('/')}>All games</button>
          </div>
          <fieldset className="kg-seg"><legend>CPU speed</legend>
            {(Object.keys(PACES) as Pace[]).map((p) => <label key={p}><input type="radio" name="kg-pace" checked={t.paceName === p} onChange={() => t.setPace(p)} /><span>{p[0].toUpperCase() + p.slice(1)}</span></label>)}
          </fieldset>
          {online && <p className="kg-note">Game code <b>{online.code}</b></p>}
        </Sheet>
      )}
      {panel === 'rules' && <Sheet title={`How to play ${ui.engine.name}`} tall onClose={() => setPanel(null)}><ui.Rules /></Sheet>}
      {panel === 'log' && (
        <Sheet title="What happened so far" tall onClose={() => setPanel(null)}>
          <ol className="kg-log">
            {[...s.log].reverse().map((e, i) => <li key={s.log.length - i} className={e.pid === null ? 'sys' : ''} style={e.pid !== null ? { ['--pc' as string]: s.players[e.pid].color } : undefined}>{e.text}</li>)}
          </ol>
        </Sheet>
      )}
      {panel === 'forfeit' && (
        <ForfeitDialog seats={forfeitable} initial={viewer ?? forfeitable[0]?.id} onClose={() => setPanel(null)}
          consequence={(pid) => forfeitText(s.players, pid, !!online || forfeitable.length === 1)} onConfirm={t.forfeit} />
      )}
      {panel === 'seats' && online && <SeatsSheet s={s} online={online} onClose={() => setPanel(null)} />}
      {over && scores && <FinalScores ui={ui} s={s} rows={t.standings} onClose={() => setScores(false)} />}
    </div>
  );
}

const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

function SeatsSheet<S extends BaseState, A extends BaseAction>({ s, online, onClose }: { s: S; online: OnlineLink<S, A>; onClose: () => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const change = async (i: number, kind: 'human' | Level) => {
    setBusy(true); setErr(null);
    try { await online.setSeat(i, kind); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <Sheet title="Seats" onClose={onClose}>
      <p className="kg-note">If a friend has to drop out, a CPU can play their seat. Hand it back whenever they return.</p>
      <ul className="kg-seats">
        {online.seats.map((seat, i) => (
          <li key={i} style={{ ['--pc' as string]: s.players[i].color }}>
            <i className="kg-dot" aria-hidden="true" /><span className="name">{seat.name}</span>
            {i === online.seat ? <span className="kg-note">This is you</span> : seat.forfeited || s.players[i].forfeited ? <span className="kg-note">Forfeited</span> : (
              <select value={s.players[i].cpu ?? 'human'} disabled={busy} onChange={(e) => change(i, e.target.value as 'human' | Level)} aria-label={`Who plays ${seat.name}`}>
                {seat.user && <option value="human">{seat.name} plays</option>}
                {(Object.keys(LEVEL_LABEL) as Level[]).map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
              </select>
            )}
          </li>
        ))}
      </ul>
      {err && <p className="kg-warn" role="alert">{err}</p>}
    </Sheet>
  );
}
