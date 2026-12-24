import type { GameState, Res } from '../engine/types';
import { RESOURCES, TAGS } from '../engine/types';
import { CARDS } from '../engine/cards';
import { tagCount } from '../engine/helpers';
import { score } from '../engine/queries';
import { LEVEL_LABEL, RES_LABEL, signed } from './format';
import { TagIcon, TrIcon } from './Icons';
import { CardPicture, Crest, Token } from './Art';
import { Num } from './Fx';
import { useWho } from './who';
import { isYou } from '../shell/playerName';

export function ResourceGrid({ s, pid, token = 24 }: { s: GameState; pid: number; token?: number }) {
  const p = s.players[pid];
  return (
    <div className="res-grid">
      {RESOURCES.map((r: Res) => (
        <div key={r} className={`res res-${r}`} title={`${RES_LABEL[r]}: ${p.res[r]} in stock, ${signed(r === 'mc' ? p.prod.mc : p.prod[r])} production`}>
          <Token r={r} size={token} />
          <span className="res-name">{RES_LABEL[r]}</span>
          <b><Num value={p.res[r]} /></b>
          <small className={`res-prod ${p.prod[r] > 0 ? 'up' : p.prod[r] < 0 ? 'down' : ''}`}>{p.prod[r] > 0 ? '+' : ''}<Num value={p.prod[r]} float={false} /></small>
        </div>
      ))}
    </div>
  );
}

/** Your own resources, production, TR and VP, pinned to the top of the screen. */
export function MeBar({ s, pid }: { s: GameState; pid: number }) {
  const p = s.players[pid];
  const sc = score(s, p.id);
  return (
    <div className="mebar" style={{ ['--pc' as string]: p.color }} aria-label="Your resources">
      <div className="mebar-stats">
        <span className="mebar-stat" title="Terraform rating"><TrIcon /> <b><Num value={p.tr} /></b><small>TR</small></span>
        <span className="mebar-stat" title="Victory points if the game ended now"><b><Num value={sc.total} /></b><small>VP</small></span>
        <span className="mebar-stat" title="Cards in hand"><b>{p.hand.length}</b><small>hand</small></span>
      </div>
      <ResourceGrid s={s} pid={pid} token={38} />
    </div>
  );
}

export function Players({ s, viewer, onView, queued = [] }: { s: GameState; viewer: number | null; onView: (pid: number) => void; queued?: number[] }) {
  const decider = s.prompt ? s.prompt.pid : s.active;
  const { me } = useWho(s, viewer);
  return (
    <section className="players" aria-label="Players">
      {s.players.map((p) => {
        const sc = score(s, p.id);
        const acting = s.phase !== 'over' && decider === p.id;
        return (
          <article key={p.id} data-player-id={p.id} className={`player ${acting ? 'acting' : ''} ${p.passed && s.phase === 'action' ? 'passed' : ''}`} style={{ ['--pc' as string]: p.color }}>
            {p.corp && <span className="player-scene" aria-hidden="true"><CardPicture card={CARDS[p.corp]} /></span>}
            <header className="player-head">
              <span className="avatar" aria-hidden="true">{p.corp ? <Crest card={CARDS[p.corp]} /> : <span className="swatch" />}</span>
              <div className="player-id">
                <span className="player-name"><span className="swatch" aria-hidden="true" />{p.name}{me(p.id) && !isYou(p.name) ? ' (you)' : ''}{p.forfeited && <span className="forfeit-tag"> · forfeited</span>}</span>
                <span className="player-corp">{p.corp ? CARDS[p.corp].name : queued.includes(p.id) ? 'Corporation chosen' : 'Choosing a corporation'}{p.cpu ? `, ${LEVEL_LABEL[p.cpu]}` : ''}</span>
              </div>
              <div className="player-score" title="Victory points if the game ended now">
                <b><Num value={sc.total} /></b><small>VP</small>
              </div>
            </header>
            <div className="player-line">
              <span className="tr" title="Terraform rating"><TrIcon /> TR <b><Num value={p.tr} /></b></span>
              <span>Hand <b>{p.hand.length}</b></span>
              <span>Played <b>{p.played.length}</b></span>
              {p.fleets !== undefined && <span title="Trade fleets free / owned, and colonies">Fleets <b>{(p.fleets ?? 0) - (p.fleetsUsed ?? 0)}/{p.fleets}</b> · Colonies <b>{s.colonies?.reduce((a, c) => a + c.colonies.filter((o) => o === p.id).length, 0) ?? 0}</b></span>}
              {s.turmoil && <span title="Delegates in reserve">Delegates <b>{s.turmoil.reserve[p.id]}</b></span>}
              {p.passed && s.phase === 'action' && <span className="badge">Passed</span>}
              {s.firstPlayer === p.id && s.phase !== 'setup' && s.phase !== 'over' && <span className="badge first" title="Goes first this generation">First</span>}
              {acting && <span className="badge live">{s.phase === 'action' ? `Turn, action ${s.actionsThisTurn + 1}` : 'Deciding'}</span>}
            </div>
            <ResourceGrid s={s} pid={p.id} />
            <div className="tag-row">
              {TAGS.filter((t) => t !== 'event').map((t) => {
                const n = tagCount(s, p.id, t);
                return n ? <span key={t} className="tag" title={`${n} ${t} tags`}><TagIcon tag={t} size={16} />{n}</span> : null;
              })}
            </div>
            <button type="button" className="link" onClick={() => onView(p.id)}>View cards in play</button>
          </article>
        );
      })}
    </section>
  );
}
