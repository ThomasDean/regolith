// Inviting someone to a game: records it (regolith.srv_invite checks who may invite whom) and
// pushes it to the invited player's devices. Any game's Edge Function can answer it.
import { company } from '../src/shell/company';
import { GAME_INFO, type GameInfo } from '../src/shell/gameInfo';
import type { InviteReply, InviteRequest } from '../src/shell/invites';
import { HttpError, type Notice } from '../src/shell/referee';

interface Recorded { error?: string; id: string; to: string | null; alerts: boolean; from: string; players: string[]; cpus: number }

export interface InviteDeps {
  rpc<T>(fn: string, args: Record<string, unknown>): Promise<T>;
  /** absent when push isn't set up */
  notify?(n: Notice): Promise<void>;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** What the notification says. */
export function invitePush(from: string, game: string, players: string[], cpus: number): { title: string; body: string } {
  const info = (GAME_INFO as Record<string, GameInfo | undefined>)[game];
  const who = company(players.length > 2 ? [players[0], `${players.length - 1} others`] : players, cpus);
  return { title: `${from} invited you to ${info ? `play ${info.name}` : 'a game'}`, body: `${who ? `${who}. ` : ''}Tap to answer.` };
}

export async function sendInvite(req: InviteRequest, from: string, deps: InviteDeps): Promise<InviteReply> {
  const { game, room, to = null, email = null } = req;
  if (typeof game !== 'string' || !UUID.test(String(room))) throw new HttpError(400, 'Bad request');
  if (to !== null ? !UUID.test(String(to)) : typeof email !== 'string') throw new HttpError(400, 'Say who to invite');
  const r = await deps.rpc<Recorded>('srv_invite', { p_from: from, p_game: game, p_room: room, p_to: to, p_email: to === null ? email : null });
  if (r.error) throw new HttpError(400, r.error);
  if (r.to && deps.notify) await deps.notify({ room, users: [r.to], ...invitePush(r.from, game, r.players, r.cpus), tag: `invite-${room}`, url: `/?invite=${r.id}` });
  return { known: r.to !== null, alerts: r.alerts && !!deps.notify };
}
