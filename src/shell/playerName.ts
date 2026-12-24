// The name you play under, in every game. Signed in, it belongs to your account: the one you last
// used, or your Google first name to begin with. Signed out, this device remembers it.
import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { saveAccountName, useSession } from '../cloud';

export const NAME_MAX = 16;
const KEY = 'regolith-online-name';

/** "You" is what the screen calls you, so as a name it would tell every rival that it's their turn. */
export const isYou = (n: string) => /^you$/i.test(n.trim());
/** A name fit to play under, or '' if there isn't one. */
export const cleanName = (n: unknown): string => {
  const t = typeof n === 'string' ? n.trim().slice(0, NAME_MAX).trim() : '';
  return isYou(t) ? '' : t;
};

export const deviceName = (): string => { try { return cleanName(localStorage.getItem(KEY)); } catch { return ''; } };
const keepOnDevice = (n: string) => { try { localStorage.setItem(KEY, n); } catch { /* storage unavailable */ } };

type Account = Pick<Session, 'user'> | null | undefined;
/** The account's name: the one it last played under, or the first name Google gave. Guests have none. */
export function accountName(session: Account): string {
  const u = session?.user;
  if (!u || u.is_anonymous) return '';
  const m = (u.user_metadata ?? {}) as Record<string, unknown>;
  const first = (x: unknown) => (typeof x === 'string' ? x.trim().split(/\s+/)[0] : '');
  return cleanName(m.player_name) || cleanName(m.given_name) || cleanName(first(m.full_name)) || cleanName(first(m.name));
}

/** The name to offer: the account's, else the one this device knows, else ''. */
export function usePlayerName(): string {
  const session = useSession();
  const mine = accountName(session);
  // a name chosen on another device reaches this one, and stays after signing out
  useEffect(() => { if (mine) keepOnDevice(mine); }, [mine]);
  return mine || deviceName();
}

/** Remembers the name someone started, hosted or joined with, on this device and with their account. */
export function rememberName(name: string, session: Account) {
  const n = cleanName(name);
  if (!n) return;
  keepOnDevice(n);
  if (session?.user && !session.user.is_anonymous && n !== accountName(session)) saveAccountName(n);
}

/** A name box that starts with your remembered name and lets go of it once you type. */
export function useNameField(): [string, (n: string) => void] {
  const remembered = usePlayerName();
  const [typed, setTyped] = useState<string | null>(null);
  return [typed ?? remembered, setTyped];
}

/**
 * A menu's list of seats where the first one is yours: it carries your remembered name until you
 * type another or take that seat out.
 */
export function useSeats<S extends { name: string; kind: string }>(initial: S[] | (() => S[])) {
  const remembered = usePlayerName();
  const [raw, setRaw] = useState<S[]>(initial);
  const [mine, setMine] = useState(() => raw[0].kind === 'human');
  const seats = useMemo(() => (mine ? raw.map((s, i) => (i === 0 ? { ...s, name: remembered || cleanName(s.name) } : s)) : raw), [mine, raw, remembered]);
  const update = (i: number, patch: Partial<S>) => {
    if (i === 0 && patch.name !== undefined) setMine(false);
    setRaw(seats.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  };
  const add = (s: S) => setRaw([...seats, s]);
  const remove = (i: number) => { if (i === 0) setMine(false); setRaw(seats.filter((_, j) => j !== i)); };
  return { seats, update, add, remove };
}

/** What's wrong with a list of names, or null when they'll do. */
export function namesProblem(names: string[]): string | null {
  const t = names.map((n) => n.trim());
  if (!t[0]) return 'Add your name to start.';
  if (t.some((n) => !n)) return 'Give every player a name.';
  if (t.some(isYou)) return 'Use a real name instead of “You”, so everyone can tell whose turn it is.';
  if (new Set(t.map((n) => n.toLowerCase())).size !== t.length) return 'Give every player a different name.';
  return null;
}

// ---------- games started before this ----------
interface NamedView { players: { name: string }[]; log: { text: string }[] }
/**
 * Older online games can hold a rival named "You". Everyone but that player sees them as
 * "Player 1" (their seat) instead, in the log too.
 */
export function nameYou<V extends NamedView>(view: V, seat: number): V {
  const at = view.players.findIndex((p, i) => i !== seat && isYou(p.name));
  if (at < 0) return view;
  const name = `Player ${at + 1}`;
  return { ...view, players: view.players.map((p, i) => (i === at ? { ...p, name } : p)), log: view.log.map((l) => (/\bYou\b/.test(l.text) ? { ...l, text: l.text.replace(/\bYou\b/g, name) } : l)) };
}
export const nameYouSeats = <R extends { name: string }>(seats: R[], seat: number): R[] => seats.map((x, i) => (i !== seat && isYou(x.name) ? { ...x, name: `Player ${i + 1}` } : x));
