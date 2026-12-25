// Plain words for the table: what just happened, what to do now, and what a returning player missed.
import { sayGlass } from '../engine/game';
import { FIRINGS, GLASS_NAME, type LEvent, type LState } from '../engine/types';
import { PANES, paneName } from '../engine/window';

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "+7", "−2" with a proper minus */
export const signed = (n: number) => (n < 0 ? `−${-n}` : `+${n}`);
export const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const join = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0] ?? '');

const who = (s: LState, pid: number, me: number | null) => (pid === me ? 'You' : s.players[pid].name);

/** Roughly what fits in three lines of the bar on a small phone. */
const FITS = 112;
/** The same, after "Since your last turn:" */
const LINE = 88;

/** One to three short sentences for the last action. Empty before anyone has moved. */
export function tell(s: LState, me: number | null): string {
  const e = s.events[0];
  if (!e) return '';
  const all = s.events, name = (pid: number) => who(s, pid, me), after: string[] = [];
  const moved = (brief: boolean): string[] => {
    if (e.k === 'draw') {
      const extra = all.find((x) => x.k === 'offcut');
      return [`${name(e.pid)} drew ${sayGlass(e.glass)}${e.left ? '' : extra?.k === 'offcut' ? `, then ${GLASS_NAME[extra.glass]} from the offcuts` : ' and emptied the kiln'}`];
    }
    if (e.k === 'offcut') return [`${name(e.pid)} took ${GLASS_NAME[e.glass]} from the offcuts`];
    if (e.k !== 'glaze') return [];
    const mine = all.filter((x) => 'pid' in x && x.pid === e.pid && x.k !== 'crack');
    const points = mine.reduce((n, x) => n + ('points' in x ? x.points : 0) + (x.k === 'glaze' ? x.finish : 0), 0);
    const n = (kind: string) => mine.filter((x) => x.k === 'joint' && x.kind === kind).length, orders = mine.filter((x) => x.k === 'commission').length;
    const made = [n('ember') && plural(n('ember'), 'ember'), n('prism') && plural(n('prism'), 'prism'), orders && (orders > 1 ? `${orders} commissions` : 'a commission')].filter((x) => typeof x === 'string');
    return [`${name(e.pid)} glazed ${brief ? 'a pane' : paneName(e.pane)} in ${GLASS_NAME[e.colour]}: ${signed(points)}${made.length ? `, with ${join(made)}` : ''}`];
  };
  const f = all.find((x): x is Extract<LEvent, { k: 'firing' }> => x.k === 'firing');
  // a new firing says by itself that everyone was done
  const out = f ? [] : all.flatMap((x) => (x.k === 'pass' ? [name(x.pid)] : []));
  if (out.length) after.push(`${join(out)} banked the fires`);
  const broke = all.flatMap((x) => (x.k === 'crack' ? [`${name(x.pid)} cracked ${all.length > 1 ? plural(x.glass.length, 'shard') : sayGlass(x.glass)}${x.points ? ` (${signed(x.points)})` : ''}`] : []));
  if (broke.length) after.push(join(broke));
  if (f) after.push(`${f.round === FIRINGS ? 'The last firing' : `Firing ${f.round}`}: ${f.first === me ? 'you go' : `${s.players[f.first].name} goes`} first`);
  const say = (brief: boolean) => [...moved(brief), ...after].join('. ') + '.';
  return say(false).length > FITS ? say(true) : say(false);
}

/** The top bar's line for whoever must decide. */
export function prompt(s: LState): string {
  if (s.choice) return s.choice.kind === 'offcut' ? 'Take an offcut' : 'Choose what to keep';
  return s.kilns.some((k) => k.length) ? 'Draw or glaze' : 'Glaze or bank the fires';
}

// ---------------------------------------------------------------- since your last turn

export interface Missed {
  /** they haven't had a turn yet, so this is the whole game so far */
  opening: boolean;
  /** what each other player did, in turn order from yours */
  players: { pid: number; lines: string[]; panes: number[]; draws: number; points: number }[];
  /** what became of you meanwhile: fires banked for you, shards cracked */
  you: string[];
  /** firings that began */
  firings: number[];
}

const AFTER = /(banks the fires|cracks .*)\.$/; // things that happen to you between turns
const PAST: Record<string, string> = { glazes: 'glazed', draws: 'drew', takes: 'took', banks: 'banked', cracks: 'cracked', meets: 'met', forfeits: 'forfeited' };
const POINTS = /\(([+−])(\d+)\)/g;

/** What happened since this player last chose something, from the log, or null if nothing has. */
export function sinceLastTurn(s: LState, pid: number): Missed | null {
  let from = s.log.length;
  while (from > 0 && !(s.log[from - 1].pid === pid && !AFTER.test(s.log[from - 1].text))) from--;
  const news = s.log.slice(from), n = s.players.length;
  if (!news.some((e) => e.pid !== null && e.pid !== pid)) return null;
  const tidy = (text: string, name: string) => upper((text.startsWith(name) ? text.slice(name.length).trim() : text).replace(/^\w+/, (w) => PAST[w] ?? w));
  return {
    opening: from === 0,
    players: Array.from({ length: n - 1 }, (_, i) => (pid + 1 + i) % n).map((id) => {
      const own = news.filter((e) => e.pid === id);
      return {
        pid: id,
        lines: own.map((e) => tidy(e.text, s.players[id].name)),
        panes: PANES.map((p) => p.id).filter((i) => own.some((e) => e.text.includes(` glazes ${paneName(i)} in `))),
        draws: own.filter((e) => e.text.includes(' draws ')).length,
        points: own.reduce((sum, e) => sum + [...e.text.matchAll(POINTS)].reduce((k, m) => k + (m[1] === '+' ? 1 : -1) * Number(m[2]), 0), 0),
      };
    }),
    you: news.filter((e) => e.pid === pid).map((e) => tidy(e.text, s.players[pid].name)),
    firings: news.flatMap((e) => (e.pid === null ? [...e.text.matchAll(/^Firing (\d+) begins/g)].map((m) => Number(m[1])) : [])).filter((n) => n > 1),
  };
}

/** How many separate things the others did. */
export const missedCount = (m: Missed): number => m.players.reduce((n, p) => n + p.lines.length, 0);

/** The same in a line: "Mira glazed 2 panes (+9), Otto drew 2 rose". Says less when there's more to say. */
export function missedLine(s: LState, m: Missed): string {
  const began = m.firings.length ? [`firing ${m.firings.at(-1)} began`] : [];
  const say = (brief: boolean) => [...m.players.flatMap((p) => {
    const { name } = s.players[p.pid];
    if (p.panes.length) return [`${name} glazed ${p.panes.length > 1 ? `${p.panes.length} panes` : 'a pane'}${p.points ? ` (${signed(p.points)})` : ''}`];
    if (!p.draws) return p.lines.length ? [`${name} banked the fires`] : [];
    const drew = p.lines.map((x) => /^Drew (.+?) from /.exec(x)?.[1]).filter(Boolean);
    return [`${name} drew ${!brief && drew.length === 1 ? drew[0] : 'glass'}`];
  }), ...began].join(', ');
  const full = say(false), brief = say(true);
  if (full.length <= LINE) return full;
  if (brief.length <= LINE) return brief;
  const panes = m.players.reduce((n, p) => n + p.panes.length, 0), points = m.players.reduce((n, p) => n + p.points, 0);
  return [panes ? `the others glazed ${plural(panes, 'pane')}${points ? ` (${signed(points)})` : ''}` : 'the others drew glass', ...began].join(', ');
}
