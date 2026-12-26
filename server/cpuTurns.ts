// Computer turns that nobody's screen is playing. While someone has the game open, their screen
// asks for each CPU step so it can be followed (see 'advance' in the referees). If they close the
// app, nobody asks, and the next player would never hear it's their turn. So after every request
// that leaves a CPU to move, the server waits a while, and if the game hasn't moved it plays on
// itself, one step at a time, until a person is up (which sends their alert) or the game ends.
//
// Each step is a request of its own to the same Edge Function: Supabase allows an instance 2
// seconds of processing, and starts a fresh one for new requests once an instance has used a lot.

/** What this needs to know about a room of any game. */
export interface TurnRoom { id: string; version: number; status: string; decider: number | null; seats: { kind: string }[] }

export interface TurnDeps {
  /** the room's version now (null: it's gone) */
  version(room: string): Promise<number | null>;
  /** plays one CPU step if the room is still at `version`; rejects if it failed */
  step(room: string, version: number): Promise<void>;
  /** keeps the server alive until the job is done */
  background(job: Promise<void>): void;
  wait(ms: number): Promise<void>;
  /** how long screens get to play a CPU turn first: longer than the slowest of them takes, and than most people look at a tide's results */
  graceMs: number;
  /** between the server's own steps. Supabase lets a function call itself 30 times a minute, and someone may be watching */
  paceMs: number;
}

const TRIES = 3;

export const cpuIsUp = (r: TurnRoom): boolean => {
  const kind = r.status === 'playing' && r.decider !== null ? r.seats[r.decider]?.kind : undefined;
  return kind !== undefined && kind !== 'human' && kind !== 'open';
};

export function cpuTurns(d: TurnDeps) {
  const watching = new Set<string>();

  async function follow(room: string, version: number, ms: number) {
    await d.wait(ms);
    for (let n = 1; ; n++) {
      try {
        // someone's screen played it, or the game closed
        if ((await d.version(room)) !== version) return;
        await d.step(room, version);
        return;
      } catch (e) {
        if (n === TRIES) { console.error('CPU turn failed', room, version, e); return; }
        await d.wait((e as { retryAfterMs?: number }).retryAfterMs ?? 2000);
      }
    }
  }

  function watch(r: TurnRoom, ms: number) {
    const key = `${r.id}:${r.version}`;
    // several screens may ask about the same moment
    if (!cpuIsUp(r) || watching.has(key)) return;
    watching.add(key);
    d.background(follow(r.id, r.version, ms).finally(() => { watching.delete(key); }));
  }

  return {
    /** after a player's request: their screen, or someone else's, gets first go */
    afterRequest: (r: TurnRoom) => watch(r, d.graceMs),
    /** after the server's own step: straight on to the next */
    afterStep: (r: TurnRoom) => watch(r, d.paceMs),
  };
}
