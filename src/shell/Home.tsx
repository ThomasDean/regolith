// The hub: every game you have going (yours to move first), and the games you can start.
import { useEffect, useState } from 'react';
import { signInWithGoogle, useSession } from '../cloud';
import { InviteList } from './InvitePanels';
import { PushToggle } from './PushToggle';
import { useLocation } from './route';
import { onlineEnabled } from '../online/client';
import { localStoreOf, nextGame, useActiveGames, type ActiveGame } from './active';
import { GAME_INFO, GAME_LIST, type GameId } from './gameInfo';
import { navigate } from './route';
import { Swimmers } from '../fathom/ui/Swimmers';

const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : new Date(ms).toLocaleDateString();
};

export function Home() {
  const { params } = useLocation();
  const session = useSession();
  const { games, loaded } = useActiveGames(session?.user.id);
  const next = nextGame(games, null);
  const waiting = games.filter((g) => g.yourMove && !g.lobby).length;
  useEffect(() => { document.title = 'Board games'; }, []);

  return (
    <div className="hub">
      <header className="hub-head">
        <HubMark />
        <div>
          <h1>Board games</h1>
          <p className="lede">Pass-and-play at one table, or online with friends. CPU opponents fill any empty seat.</p>
        </div>
      </header>

      <InviteList asked={params.get('invite')} mark={(id) => <MiniMark id={id} />} />

      <section className="hub-section" aria-labelledby="yours-h">
        <div className="hub-section-head">
          <h2 id="yours-h">Your games{games.length > 0 && <span className="muted"> · {games.length}</span>}</h2>
          {next && (
            <button type="button" className="btn" onClick={() => navigate(next.href)}>
              Play next{waiting > 1 ? ` (${waiting} waiting)` : ''} ›
            </button>
          )}
        </div>
        {games.length === 0 ? (
          <p className="muted hub-empty">{session && !loaded ? 'Looking for your games…' : 'Nothing in progress. Start a game below.'}</p>
        ) : (
          <ul className="active-list">
            {games.map((g) => <ActiveRow key={g.key} g={g} />)}
          </ul>
        )}
        {onlineEnabled && session === null && (
          <p className="muted small-print">Online games show up here once you’ve signed in or joined one as a guest (in any game’s menu).</p>
        )}
        {onlineEnabled && session === null && <SignIn />}
        {session && <PushToggle quiet />}
      </section>

      <section className="hub-section" aria-labelledby="start-h">
        <h2 id="start-h">Start a game</h2>
        <div className="game-tiles">
          {GAME_LIST.map((g) => (
            <article key={g.id} className={`game-tile tile-${g.id}`}>
              <button type="button" className="tile-hit" onClick={() => navigate(g.path)} aria-label={`Open ${g.name}`}>
                <TileArt id={g.id} />
              </button>
              <div className="tile-body">
                <h3>{g.name}</h3>
                <p className="tile-kind">{g.kind}</p>
                <p>{g.blurb}</p>
                <p className="tile-meta muted">{g.players} players · {g.minutes} min · {g.online ? 'hotseat or online' : 'hotseat'} · CPU opponents</p>
                <button type="button" className="btn" onClick={() => navigate(g.path)}>Play {g.name}</button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function SignIn() {
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <div className="cloud-row">
        <button type="button" className="btn small ghost" onClick={() => { signInWithGoogle().catch((e) => setErr((e as Error).message)); }}>Sign in with Google</button>
        <span className="muted small-print">so friends can invite you</span>
      </div>
      {err && <p className="warn">{err}</p>}
    </>
  );
}

function ActiveRow({ g }: { g: ActiveGame }) {
  const info = GAME_INFO[g.game];
  const remove = g.kind === 'local' ? () => {
    if (!confirm(`Delete this ${info.name} game from this device?`)) return;
    const id = new URLSearchParams(g.href.split('?')[1]).get('local')!;
    localStoreOf(g.game).remove(id);
  } : null;
  return (
    <li className={`active-row game-${g.game}`} data-yours={g.yourMove ? 'yes' : undefined}>
      <span className="active-icon" aria-hidden="true"><MiniMark id={g.game} /></span>
      <div className="active-info">
        <b>{info.name} · {g.title}{g.yourMove && !g.lobby && <span className="badge your-move">Your move</span>}{!g.yourMove && !g.lobby && <span className="badge">Waiting on others</span>}</b>
        <span className="muted">{g.players} · {g.kind === 'local' ? 'on this device' : 'online'} · {ago(g.updated)}</span>
      </div>
      <span className="save-actions">
        <button type="button" className="btn small" onClick={() => navigate(g.href)}>{g.yourMove && !g.lobby ? 'Play' : 'Open'}</button>
        {remove && <button type="button" className="icon-btn" aria-label={`Delete this ${info.name} game`} title="Delete from this device" onClick={remove}>×</button>}
      </span>
    </li>
  );
}

// ---------------------------------------------------------------- art (each game's is painted by its own scripts in art/)

function HubMark() {
  return (
    <svg className="hub-mark" viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
      <polygon points="32,3 57,17.5 57,46.5 32,61 7,46.5 7,17.5" fill="#26344f" stroke="#c79a62" strokeWidth="2.5" />
      <path d="M7 36c8-6 14 6 25 0s17-6 25 0v10.5L32 61 7 46.5Z" fill="#2a7f9e" />
      <circle cx="32" cy="24" r="9" fill="#c4472f" />
      <path d="M23.5 22c4 2 13 2 17-1" stroke="#e59a6f" strokeWidth="1.6" fill="none" />
    </svg>
  );
}

/** The kit games' pictures: the wide menu scene for the tile, and a small mark for the list. */
const KIT_ART: Partial<Record<GameId, { tile: string; mark: string }>> = {
  leadlight: { tile: 'art/leadlight/hero.webp', mark: 'art/leadlight/shard-rose.webp' },
  hedgerow: { tile: 'art/hedgerow/menu.webp', mark: 'art/hedgerow/birds/robin.webp' },
  causeway: { tile: 'art/causeway/hero.webp', mark: 'art/causeway/hero.webp' },
};

export function MiniMark({ id }: { id: GameId }) {
  const kit = KIT_ART[id];
  if (kit) return <img className="kit-mark" src={`${import.meta.env.BASE_URL}${kit.mark}`} alt="" width="36" height="36" />;
  return <img src={`${import.meta.env.BASE_URL}art/${id === 'regolith' ? 'planets/tharsis-thumb' : 'fathom/goals/sunlit'}.webp`} alt="" width="36" height="36" />;
}

function TileArt({ id }: { id: GameId }) {
  const kit = KIT_ART[id];
  if (kit) return <img src={`${import.meta.env.BASE_URL}${kit.tile}`} alt="" className="tile-art tile-wide" loading="lazy" />;
  return (
    <span className="tile-scene">
      <img src={`${import.meta.env.BASE_URL}art/${id === 'regolith' ? 'hero-barren' : 'fathom/menu'}.webp`} alt="" className="tile-art tile-photo" />
      {id === 'fathom' ? <Swimmers school="over" /> : <Flyby />}
    </span>
  );
}

/** Regolith's picture: a small rocket crossing the sky now and then, over blowing dust. */
function Flyby() {
  return (
    <span className="flyby" aria-hidden="true">
      <i className="flyby-dust" />
      <svg className="flyby-rocket" viewBox="0 0 60 16" width="48" height="13">
        <path d="M0 8 26 5.5v5Z" fill="#ffe2a0" opacity="0.8" />
        <path d="M24 4h22c7 0 12 2.5 14 4-2 1.5-7 4-14 4H24Z" fill="#d8c3b4" />
        <path d="M24 4 18 0h12l6 4ZM24 12l-6 4h12l6-4Z" fill="#6d3a30" />
      </svg>
    </span>
  );
}
