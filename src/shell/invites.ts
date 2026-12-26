// Invitations to online games, browser side, for every game: the ones waiting for you (kept fresh
// for the whole app by useInviteFeed) and the ones a host has sent from a lobby.
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Session } from '@supabase/supabase-js';
import { cloudEnabled, sb } from '../cloud';
import { GAME_INFO, type GameId } from './gameInfo';
import { accountName } from './playerName';
import { must, roomsClient, type BaseRoom } from './rooms';

// ---------------------------------------------------------------- shapes shared with the server

/** Invite someone to your lobby: a contact's user id, or a Google address. */
export interface InviteRequest { op: 'invite'; game: string; room: string; to?: string | null; email?: string | null }
export interface InviteReply {
  /** they've signed in here, so they can see it now */
  known: boolean;
  /** they have a device with alerts on, so it was pushed to them */
  alerts: boolean;
}

/** An invitation you can answer. */
export interface Invite { id: string; game: GameId; room: string; from: string; players: string[]; cpus: number; open: number; at: string }
/** An invitation to your game, as the host sees it. */
export interface SentInvite { id: string; label: string; user: string | null; status: 'pending' | 'declined' | 'joined' | 'left' }
/** Someone you've played with. */
export interface Contact { user: string; name: string; last: string }

// ---------------------------------------------------------------- calls

const { play, rpc } = roomsClient<BaseRoom>('regolith', 'regolith-play');

export const sendInvite = (req: Omit<InviteRequest, 'op'>) => play<InviteRequest, InviteReply>({ op: 'invite', ...req });
export const cancelInvite = (id: string) => rpc<null>('cancel_invite', { p_invite: id });
export const inviteContacts = () => rpc<Contact[]>('invite_contacts', {});
export const roomInvites = (game: GameId, room: string) => rpc<SentInvite[]>('room_invites', { p_game: game, p_room: room });

/** Says yes or no. Yes takes a seat and returns the game's address. */
export async function answerInvite(inv: Invite, accept: boolean, name: string): Promise<string | null> {
  try {
    const r = await rpc<{ game: GameId; room: string } | null>('answer_invite', { p_invite: inv.id, p_accept: accept, p_name: name });
    set({ invites: feed.invites.filter((x) => x.id !== inv.id) });
    return r ? `${GAME_INFO[r.game].path}?room=${r.room}` : null;
  } catch (e) {
    refreshInvites(); // it may have just filled up or closed
    throw e;
  }
}

// ---------------------------------------------------------------- your invitations, app-wide

interface Feed { invites: Invite[]; loaded: boolean; /** goes up whenever an invitation of yours, sent or received, changes */ tick: number }
const EMPTY: Feed = { invites: [], loaded: false, tick: 0 };
let feed = EMPTY;
const listeners = new Set<() => void>();
const set = (patch: Partial<Feed>) => { feed = { ...feed, ...patch }; listeners.forEach((f) => f()); };
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export const useInvites = (): Feed => useSyncExternalStore(subscribe, () => feed, () => EMPTY);

let owner: string | null = null;
let channels = 0;
async function refreshInvites() {
  const uid = owner;
  if (!uid) return;
  // games this build doesn't know (a newer site is deployed) are left out until it reloads
  const got = await rpc<Invite[]>('my_invites', {}).then((xs) => xs.filter((x) => x.game in GAME_INFO), () => null);
  if (owner !== uid) return;
  set(got ? { invites: got, loaded: true } : { loaded: true });
}

const POLL_MS = 45_000;

/**
 * Runs once, for the whole app: registers a Google player as someone who can be invited, then keeps
 * their invitations fresh: at once through realtime, and on a slow poll and whenever the app comes
 * back to the front for anything realtime missed.
 */
export function useInviteFeed(session: Session | null | undefined) {
  const uid = cloudEnabled && session && !session.user.is_anonymous ? session.user.id : null;
  const name = accountName(session);
  useEffect(() => {
    owner = uid;
    set({ ...EMPTY, tick: feed.tick + 1 });
    if (!uid) return;
    refreshInvites();
    const changed = () => { set({ tick: feed.tick + 1 }); refreshInvites(); };
    const at = (event: 'INSERT' | 'UPDATE', filter: string) => ({ event, schema: 'regolith', table: 'invites', filter }) as const;
    const ch = sb().channel(`invites-${uid}-${++channels}`) // a fresh name each time: a closing channel can't be joined again
      .on('postgres_changes', at('INSERT', `to_user=eq.${uid}`), changed)
      .on('postgres_changes', at('UPDATE', `to_user=eq.${uid}`), changed)
      .on('postgres_changes', at('UPDATE', `from_user=eq.${uid}`), changed)
      .subscribe();
    const wake = () => { if (document.visibilityState === 'visible') refreshInvites(); };
    const timer = setInterval(wake, POLL_MS);
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', wake);
      sb().removeChannel(ch);
    };
  }, [uid]);
  // after the feed starts, so an invitation that was waiting for this address shows up in it
  useEffect(() => {
    if (uid) must(sb().schema('regolith').rpc('check_in', { p_name: name })).then(refreshInvites, () => { /* next launch */ });
  }, [uid, name]);
}

// ---------------------------------------------------------------- a lobby's invitations

/** For the host of a lobby: who can be picked, who has been invited, and how to change that. */
export function useRoomInvites(game: GameId, room: BaseRoom, enabled: boolean) {
  const { tick } = useInvites();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [sent, setSent] = useState<SentInvite[] | null>(null);
  const { id, version } = room;
  const refresh = useCallback(async () => {
    await roomInvites(game, id).then(setSent, () => setSent((x) => x ?? []));
  }, [game, id]);
  useEffect(() => { if (enabled) inviteContacts().then(setContacts, () => { /* the address box still works */ }); }, [enabled]);
  useEffect(() => {
    if (!enabled) return;
    refresh();
    const t = setInterval(refresh, 15_000);
    return () => clearInterval(t);
  }, [enabled, refresh, version, tick]);
  return { contacts, sent, refresh };
}
