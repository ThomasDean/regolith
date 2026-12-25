// Invitations on screen: the list on the hub, a card that appears over any other page when one
// arrives, and the lobby panel a host invites from.
import { useEffect, useState, type ReactNode } from 'react';
import { signInWithGoogle, useSession } from '../cloud';
import { company } from './company';
import { GAME_INFO, type GameId } from './gameInfo';
import { answerInvite, cancelInvite, sendInvite, useInvites, useRoomInvites, type Invite, type InviteReply, type SentInvite } from './invites';
import { usePlayerName } from './playerName';
import type { BaseRoom } from './rooms';
import { navigate } from './route';

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : new Date(iso).toLocaleDateString();
};
const title = (i: Invite) => `${i.from} invited you to play ${GAME_INFO[i.game].name}`;
const details = (i: Invite) => [company(i.players, i.cpus), `${i.open} open seat${i.open === 1 ? '' : 's'}`, ago(i.at)].filter(Boolean).join(' · ');

/** Join and decline, for one invitation. */
function useAnswer(inv: Invite | undefined, onDone?: () => void) {
  const name = usePlayerName();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const answer = async (yes: boolean) => {
    if (!inv) return;
    setBusy(true); setErr(null);
    try {
      const href = await answerInvite(inv, yes, name);
      onDone?.();
      if (href) navigate(href);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return { busy, err, answer, clear: () => setErr(null) };
}

// ---------------------------------------------------------------- the hub

/** The hub's invitations. `asked` is the one a tapped notification was about. */
export function InviteList({ asked, mark }: { asked: string | null; mark: (g: GameId) => ReactNode }) {
  const { invites, loaded } = useInvites();
  const session = useSession();
  // kept here, not in the row, so it outlives an invitation that has just gone
  const [err, setErr] = useState<string | null>(null);
  const clear = () => { if (asked) navigate('/', { replace: true }); };
  const gone = asked && loaded && !err && !invites.some((i) => i.id === asked);
  const signedOut = asked && (session === null || session?.user.is_anonymous);
  if (!invites.length && !gone && !signedOut && !err) return null;
  return (
    <section className="hub-section" aria-labelledby="invites-h">
      <h2 id="invites-h">Invitations</h2>
      {signedOut && <p className="hub-empty">Sign in with the Google account you were invited with to see your invitation.</p>}
      {(gone || err) && (
        <p className="hub-empty inv-gone" role="status">
          <span>{err ?? 'That invitation is no longer open. If you already said yes, the game is in your list below.'}</span>
          <button type="button" className="icon-btn" aria-label="Dismiss" onClick={() => { setErr(null); clear(); }}>×</button>
        </p>
      )}
      {invites.length > 0 && (
        <ul className="active-list">{invites.map((i) => <InviteRow key={i.id} inv={i} mark={mark} onError={setErr} onDone={clear} />)}</ul>
      )}
    </section>
  );
}

function InviteRow({ inv, mark, onError, onDone }: { inv: Invite; mark: (g: GameId) => ReactNode; onError: (m: string | null) => void; onDone: () => void }) {
  const { busy, err, answer } = useAnswer(inv, onDone);
  useEffect(() => { if (err) onError(err); }, [err, onError]);
  const go = (yes: boolean) => { onError(null); answer(yes); };
  return (
    <li className={`active-row inv-row game-${inv.game}`} data-yours="yes">
      <span className="active-icon" aria-hidden="true">{mark(inv.game)}</span>
      <div className="active-info">
        <b>{title(inv)}</b>
        <span className="muted">{details(inv)}</span>
      </div>
      <span className="save-actions">
        <button type="button" className="btn small" disabled={busy} onClick={() => go(true)}>Join</button>
        <button type="button" className="btn ghost small" disabled={busy} onClick={() => go(false)}>Decline</button>
      </span>
    </li>
  );
}

// ---------------------------------------------------------------- anywhere else

/** A card over whatever you're doing when an invitation is waiting. "Later" puts it away until the app reloads; it stays on the hub. */
export function InvitePopup() {
  const { invites } = useInvites();
  const [later, setLater] = useState<string[]>([]);
  // the time it was sent is part of the key, so one sent again after being cancelled shows again
  const key = (i: Invite) => `${i.id} ${i.at}`;
  const inv = invites.find((i) => !later.includes(key(i)));
  const { busy, err, answer, clear } = useAnswer(inv);
  // a game that filled up or closed takes its invitation with it, so say why on a card of its own
  if (err) {
    return (
      <div className="inv-popup" role="alert">
        <p>{err}</p>
        <div className="turn-done-actions"><button type="button" className="btn ghost small" onClick={clear}>OK</button></div>
      </div>
    );
  }
  if (!inv) return null;
  return (
    <div className="inv-popup" role="status">
      <p><b>{title(inv)}</b></p>
      <p className="muted">{details(inv)}</p>
      <div className="turn-done-actions">
        <button type="button" className="btn small" disabled={busy} onClick={() => answer(true)}>Join</button>
        <button type="button" className="btn ghost small" disabled={busy} onClick={() => answer(false)}>Decline</button>
        <button type="button" className="btn ghost small" onClick={() => setLater((x) => [...x, key(inv)])}>Later</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the lobby

const outcome = (who: string, r: InviteReply) =>
  !r.known ? `${who} hasn’t signed in here yet. Send them the game’s link; if they sign in with that Google account, your invitation will be waiting.`
    : r.alerts ? `Invited. ${who} is getting a notification now.`
      : `Invited. ${who} will see it in the app, but doesn’t have alerts on, so you may want to tell them.`;

/** For the host of a lobby, in any game: invite people you've played with, or anyone by Gmail address. */
export function InvitePlayers({ game, room }: { game: GameId; room: BaseRoom }) {
  const session = useSession();
  const guest = !!session?.user.is_anonymous;
  const { contacts, sent, refresh } = useRoomInvites(game, room, !!session && !guest);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [all, setAll] = useState(false);

  const run = async (f: () => Promise<string | null>) => {
    setBusy(true); setNote(null);
    try { const text = await f(); setNote(text ? { text } : null); } catch (e) { setNote({ text: (e as Error).message, bad: true }); } finally { await refresh(); setBusy(false); }
  };
  const invite = (who: string, to: { to: string } | { email: string }) => run(async () => {
    const r = await sendInvite({ game, room: room.id, ...to });
    if ('email' in to) setEmail('');
    return outcome(who, r);
  });
  const cancel = (id: string) => run(async () => { await cancelInvite(id); return null; });

  if (guest) {
    return (
      <div className="inv">
        <h2>Invite players</h2>
        <p className="muted">Sign in with Google to invite people by name. They get a notification and can join with one tap.</p>
        <button type="button" className="btn small" disabled={busy} onClick={() => run(async () => { await signInWithGoogle(); return null; })}>Sign in with Google</button>
        {note && <p className="warn" role="alert">{note.text}</p>}
      </div>
    );
  }

  const open = room.seats.filter((x) => x.kind === 'open').length;
  const about = (user: string) => sent?.find((x) => x.user === user);
  // whoever is in the game already is in the seat list
  const people = contacts.filter((c) => !room.members.includes(c.user));
  const others = (sent ?? []).filter((x) => x.status !== 'joined' && !contacts.some((c) => c.user === x.user));
  const shown = all ? people : people.slice(0, 6);
  const pending = (sent ?? []).filter((x) => x.status === 'pending').length;
  const state = (x: SentInvite) => (
    x.status === 'pending' ? <><span className="muted">Invited</span><button type="button" className="btn ghost small" disabled={busy} aria-label={`Cancel ${x.label}’s invitation`} onClick={() => cancel(x.id)}>Cancel</button></>
      : <span className="muted">{x.status === 'declined' ? 'Can’t make it' : 'Left the game'}</span>
  );

  return (
    <div className="inv">
      <h2>Invite players</h2>
      {open === 0 && <p className="muted">Every seat is taken. Add a seat, or open one, to invite someone.</p>}
      {(people.length > 0 || others.length > 0) && (
        <ul className="inv-people">
          {shown.map((c) => {
            const x = about(c.user);
            return (
              <li key={c.user}>
                <span className="inv-name">{c.name}</span>
                {x && x.status !== 'joined' && state(x)}
                {(!x || x.status === 'left' || x.status === 'joined') && <button type="button" className="btn small" disabled={busy || open === 0} aria-label={`Invite ${c.name}`} onClick={() => invite(c.name, { to: c.user })}>{x ? 'Invite again' : 'Invite'}</button>}
              </li>
            );
          })}
          {others.map((x) => <li key={x.id}><span className="inv-name">{x.label}</span>{state(x)}</li>)}
        </ul>
      )}
      {shown.length < people.length && <button type="button" className="linkish small-print" onClick={() => setAll(true)}>Show {people.length - shown.length} more</button>}
      {open > 0 && <form className="inv-form" onSubmit={(e) => { e.preventDefault(); const to = email.trim(); invite(to, { email: to }); }}>
        <label htmlFor="inv-email">{contacts.length ? 'Someone else, by Gmail address' : 'Their Gmail address'}</label>
        <input id="inv-email" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="friend@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        <button type="submit" className="btn small" disabled={busy || !/^\S+@\S+\.\S+$/.test(email.trim())}>Invite</button>
      </form>}
      {pending > open && open > 0 && <p className="muted small-print">More people are invited than there are open seats, so the first to accept get them.</p>}
      {note && (note.bad || open > 0) && <p className={note.bad ? 'warn' : 'inv-note'} role={note.bad ? 'alert' : 'status'}>{note.text}</p>}
    </div>
  );
}
