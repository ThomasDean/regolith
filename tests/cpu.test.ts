import { it, expect } from 'vitest';
import { createGame, applyAction } from '../src/engine/game';
import { cpuAction } from '../src/engine/ai/cpu';
import { leadMargin, makeCtx } from '../src/engine/ai/value';
import { score } from '../src/engine/queries';
import type { GameState, Level } from '../src/engine/types';

function rng(seed: number) { let t = seed; return () => { t = (t + 0x6d2b79f5) | 0; let x = Math.imul(t ^ (t >>> 15), t | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

export function playGame(levels: Level[], seed: number) {
  let s = createGame(levels.map((l, i) => ({ name: `${l}${i}`, color: '#000', cpu: l })), { seed });
  const r = rng(seed);
  let steps = 0;
  const t0 = Date.now();
  while (s.phase !== 'over' && steps < 20000) {
    const pid = s.prompt ? s.prompt.pid : s.active;
    s = applyAction(s, cpuAction(s, s.players[pid].cpu!, r));
    steps++;
  }
  return { s, steps, ms: Date.now() - t0 };
}

it('normal CPUs finish a 3-player game', () => {
  const { s, steps, ms } = playGame(['normal', 'normal', 'normal'], 42);
  console.log('gens', s.generation, 'steps', steps, 'ms', ms, s.players.map((p) => [p.corp, score(s, p.id).total, p.played.length]));
  expect(s.phase).toBe('over');
}, 300000);

/** A CPU about to play a card that takes animals, facing a rival whose corporation (Arklight) holds some. */
function facingArklight(level: Level, played: (s: GameState) => GameState): GameState {
  let s = createGame([0, 1, 2].map((i) => ({ name: `P${i}`, color: '#000', cpu: level })), { seed: 16, expansions: { colonies: true } });
  while (s.phase === 'setup') s = applyAction(s, { t: 'setup', corp: 'beginner-corporation', keep: [] });
  s = structuredClone(s);
  s.phase = 'action'; s.prompt = null; s.queue = []; s.pendingAction = null; s.active = 0; s.actionsThisTurn = 0;
  s.players.forEach((p) => { p.corp = 'credicor'; p.firstActionDone = true; p.hand = []; p.played = []; p.cardRes = {}; p.res.mc = 60; });
  s.players[1].corp = 'arklight';
  s.players[1].cardRes = { arklight: 3 };
  s.players[2].played = ['birds'];
  s.players[2].cardRes = { birds: 2 };
  return played(s);
}
const CASES: [string, (s: GameState) => GameState][] = [
  ['Virus', (s) => { s.players[0].hand = ['virus']; return applyAction(applyAction(s, { t: 'play', card: 'virus', pay: {} }), { t: 'answer', option: 0 }); }],
  ['Predators', (s) => { s.players[0].played = ['predators']; return applyAction(s, { t: 'cardAction', card: 'predators' }); }],
];
for (const level of ['easy', 'normal', 'hard'] as Level[]) {
  it.each(CASES)(`${level} CPUs can take animals from a corporation (%s)`, (_, play) => {
    const s = facingArklight(level, play);
    expect(s.prompt).toMatchObject({ kind: 'card', pid: 0 });
    expect((s.prompt as { options: string[] }).options).toContain('arklight');
    const a = cpuAction(s, level, rng(1));
    const next = applyAction(s, a);
    expect(next.prompt).toBeNull();
    const animals = (g: GameState) => (g.players[1].cardRes.arklight ?? 0) + (g.players[2].cardRes.birds ?? 0);
    expect(animals(next)).toBeLessThanOrEqual(animals(s));
  });
}

it('remembers the score lead per position, for whichever player is asked about', () => {
  let s = createGame([0, 1, 2].map((i) => ({ name: `P${i}`, color: '#fff', cpu: 'normal' as Level })), { seed: 77 });
  for (let i = 0; i < 60; i++) s = applyAction(s, cpuAction(s, 'normal'));
  const w = { lambda: 0.3, synergy: true, tempo: false };
  const lead = (x: GameState, pid: number) => score(x, pid).total - Math.max(...x.players.filter((p) => p.id !== pid).map((p) => score(x, p.id).total));
  const c = makeCtx(s, 0, w);
  // the evaluator values things for rivals through copies of the same notes
  for (const pid of [0, 1, 2, 0]) expect(leadMargin({ ...c, pid })).toBe(lead(s, pid));
  // a different position starts afresh
  const later = structuredClone(s);
  later.players[1].tr += 9;
  expect(leadMargin(makeCtx(later, 0, w))).toBe(lead(later, 0));
  expect(leadMargin(c)).toBe(lead(s, 0));
});
