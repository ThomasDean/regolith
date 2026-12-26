// A whole kit game as one page component: the menu, games saved on this device, online rooms and
// (in development, at #online-sim) two players against the real referee in one tab.
import { useEffect, useMemo, useState, type ComponentType } from 'react';
import '@fontsource/atkinson-hyperlegible/400.css';
import './kit.css';
import { newSeed, seedFrom, type BaseAction, type BaseState, type Level } from '../engine';
import { KIT_GAMES } from '../games';
import { useSession } from '../../cloud';
import { onlineEnabled } from '../../shell/rooms';
import { newId } from '../../shell/localSaves';
import { useLocalSaves } from '../../shell/useLocalSaves';
import { NAME_MAX, namesProblem, rememberName, useSeats } from '../../shell/playerName';
import { navigate, useLocation } from '../../shell/route';
import { PLAYER_COLORS, PLAYER_COLOR_NAMES } from '../../ui/format';
import { GameScreen, LEVEL_LABEL } from './GameScreen';
import { host, OnlinePanel, Room } from './Online';
import { OnlineSim } from './OnlineSim';
import { Sheet } from './Sheet';
import type { GameUi } from './types';

export function kitApp<S extends BaseState, A extends BaseAction, O extends object>(ui: GameUi<S, A, O>): ComponentType {
  const g = KIT_GAMES[ui.id];
  function Local({ id }: { id: string }) {
    const initial = useMemo(() => g.saves.load(id) as S | null, [id]);
    if (!initial) {
      return (
        <div className={`kg kg-page ${ui.id}`}><div className="kg-panel">
          <h2>That game isn’t on this device</h2>
          <p className="kg-note">Games on one device are saved in the browser they were played in.</p>
          <button type="button" className="kg-btn" onClick={() => navigate(`/${ui.id}`)}>Back to {ui.engine.name}</button>
        </div></div>
      );
    }
    return <GameScreen ui={ui} id={id} initial={initial} />;
  }
  return function KitGameApp() {
    const { params, hash } = useLocation();
    const local = params.get('local');
    const room = params.get('room');
    useEffect(() => { document.title = ui.engine.name; }, []);
    if (import.meta.env.DEV && hash === '#online-sim') return <OnlineSim ui={ui} />;
    if (room && onlineEnabled && /^[0-9a-f-]{36}$/i.test(room)) return <Room key={room} ui={ui} id={room} />;
    if (local) return <Local key={local} id={local} />;
    return <Menu ui={ui} />;
  };
}

type Seat = { name: string; kind: 'human' | Level; color: string };

function Menu<S extends BaseState, A extends BaseAction, O extends object>({ ui }: { ui: GameUi<S, A, O> }) {
  const g = KIT_GAMES[ui.id];
  const e = ui.engine;
  const KEY = `${ui.id}-setup`;
  const kept = useMemo(() => { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') as { seats?: Seat[]; options?: unknown } | null; } catch { return null; } }, [KEY]);
  const { seats, update, add, remove } = useSeats<Seat>(() => (Array.isArray(kept?.seats) && kept.seats.length >= e.minSeats && kept.seats.length <= e.maxSeats ? kept.seats
    : [{ name: '', kind: 'human', color: PLAYER_COLORS[0] }, { name: ui.cpuNames[0], kind: 'normal', color: PLAYER_COLORS[1] }, { name: ui.cpuNames[1], kind: 'normal', color: PLAYER_COLORS[2] }]));
  const [options, setOptions] = useState<O>(() => e.cleanOptions(kept?.options ?? {}));
  const [seed, setSeed] = useState('');
  const [rules, setRules] = useState(false);
  const [hosting, setHosting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const session = useSession();
  const saved = useLocalSaves(g.saves).filter((x) => !x.over);
  const problem = namesProblem(seats.map((x) => x.name));
  const remember = () => {
    if (seats[0].kind === 'human') rememberName(seats[0].name, session);
    try { localStorage.setItem(KEY, JSON.stringify({ seats, options })); } catch { /* fine */ }
  };
  const start = () => {
    remember();
    const id = newId();
    g.saves.save(id, e.create(seats.map((x) => ({ name: x.name.trim(), color: x.color, cpu: x.kind === 'human' ? null : x.kind })), options, seed.trim() ? seedFrom(seed) : newSeed()));
    navigate(`/${ui.id}?local=${id}`);
  };
  const hostOnline = async () => {
    setHosting(true); setErr(null); remember();
    try { navigate(`/${ui.id}?room=${await host(ui, seats.map((x) => ({ ...x, name: x.name.trim() })), options, !!session)}`); } catch (x) { setErr((x as Error).message); } finally { setHosting(false); }
  };
  const Art = ui.MenuArt;
  return (
    <div className={`kg kg-page ${ui.id}`}>
      <div className="kg-hero" aria-hidden="true"><Art /></div>
      <div className="kg-panel">
        <button type="button" className="kg-link" onClick={() => navigate('/')}>← All games</button>
        <h1>{e.name}</h1>
        <p className="kg-lede">{ui.tagline}</p>
        <button type="button" className="kg-btn ghost" onClick={() => setRules(true)}>How to play</button>

        {saved.length > 0 && (
          <section className="kg-resume" aria-label="Games in progress on this device">
            {saved.map((x) => (
              <div key={x.id}>
                <span><b>{x.title}</b> {x.players}</span>
                <button type="button" className="kg-btn small" onClick={() => navigate(`/${ui.id}?local=${x.id}`)}>Resume</button>
                <button type="button" className="kg-x" aria-label={`Delete the game with ${x.players}`} onClick={() => { if (confirm('Delete this game from this device?')) g.saves.remove(x.id); }}>×</button>
              </div>
            ))}
          </section>
        )}

        <h2>Players</h2>
        <ol className="kg-setup">
          {seats.map((x, i) => (
            <li key={i} style={{ ['--pc' as string]: x.color }}>
              <input id={`kn-${i}`} aria-label={`Player ${i + 1} name`} value={x.name} maxLength={NAME_MAX} placeholder={i === 0 ? 'Your name' : 'Name'} autoComplete={i === 0 ? 'given-name' : 'off'} onChange={(ev) => update(i, { name: ev.target.value })} />
              <select aria-label={`Who plays seat ${i + 1}`} value={x.kind} onChange={(ev) => update(i, { kind: ev.target.value as Seat['kind'] })}>
                <option value="human">Human</option>
                {(Object.keys(LEVEL_LABEL) as Level[]).map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
              </select>
              <select className="color" aria-label={`Player ${i + 1} color`} value={x.color} onChange={(ev) => update(i, { color: ev.target.value })}>
                {PLAYER_COLORS.map((c, j) => <option key={c} value={c} disabled={seats.some((o, k) => k !== i && o.color === c)}>{PLAYER_COLOR_NAMES[j]}</option>)}
              </select>
              <button type="button" className="kg-x" aria-label={`Remove ${x.name || `player ${i + 1}`}`} disabled={seats.length <= e.minSeats} onClick={() => remove(i)}>×</button>
            </li>
          ))}
        </ol>
        <button type="button" className="kg-btn ghost small" disabled={seats.length >= e.maxSeats} onClick={() => add({
          name: ui.cpuNames.find((n) => !seats.some((x) => x.name === n)) ?? `Player ${seats.length + 1}`, kind: 'normal', color: PLAYER_COLORS.find((c) => !seats.some((x) => x.color === c))!,
        })}>Add player</button>

        {ui.Options && <ui.Options value={options} onChange={setOptions} />}
        <details className="kg-seed"><summary>Seed</summary><label>Replay the same setup <input value={seed} onChange={(ev) => setSeed(ev.target.value)} placeholder="Random" /></label></details>

        <div className="kg-start">
          <button type="button" className="kg-btn big" disabled={!!problem} onClick={start}>Start game</button>
          {onlineEnabled && <button type="button" className="kg-btn big ghost" disabled={!!problem || hosting || seats[0].kind !== 'human'} onClick={hostOnline}>{hosting ? 'Opening…' : 'Host online'}</button>}
        </div>
        {problem && <p className="kg-warn">{problem}</p>}
        {onlineEnabled && <p className="kg-note">Hosting online keeps the first seat for you and leaves other Human seats open for friends.</p>}
        {err && <p className="kg-warn" role="alert">{err}</p>}
        <OnlinePanel ui={ui} />
      </div>
      {rules && <Sheet title={`How to play ${e.name}`} tall onClose={() => setRules(false)}><ui.Rules /></Sheet>}
    </div>
  );
}
