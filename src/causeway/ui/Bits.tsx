// The table's fixed pieces: company chips, mail tags, the yard (wagons, deck, prospect), the hand,
// and small shared marks. They show state and report taps; Table.tsx decides what a tap means.
import type { ReactNode } from 'react';
import { TOWN } from '../engine/map';
import { scoreOf } from '../engine/game';
import { suitOf } from '../engine/pay';
import { DECK_DRAW, KEEP_LATER, PROSPECT, SUITS, TERRAIN_NAMES, type CPlayer, type CState, type Source, type Suit, type Work } from '../engine/types';
import { useCount } from '../../kit/ui/motion';
import { Badge, CardBack, companyOf, SuitChip, Wagon, WeatherMark, WorksCard } from './art';
import { cardsText, nameWidth, plural, suitName, type Counts } from './facts';
import { useLanded, type Due } from './useMotion';

const GLYPHS = {
  piece: <path d="M1 5.2h14M1 10.8h14M3.4 2.6v10.8M8 2.6v10.8M12.6 2.6v10.8" stroke="currentColor" strokeWidth="1.9" fill="none" strokeLinecap="round" />,
  card: <><rect x="1.8" y="3.4" width="8" height="11" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M6 1.6h6.5a1.7 1.7 0 0 1 1.7 1.7v8.5" fill="none" stroke="currentColor" strokeWidth="1.6" /></>,
  bag: <path d="M5.3 1.2h5.4L9.9 4.4c3 1.5 4.6 4 4.6 6.6 0 2.6-1.9 4-6.5 4s-6.5-1.4-6.5-4c0-2.6 1.6-5.1 4.6-6.600Z" fill="currentColor" />,
  charter: <><path d="M2 2.4h12v11.2H2Z" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M4.5 5.8h7M4.5 8.5h4" stroke="currentColor" strokeWidth="1.4" /><circle cx="11" cy="10.3" r="1.7" fill="currentColor" /></>,
  link: <><path d="M4.2 11.8 11.8 4.2" stroke="currentColor" strokeWidth="2.4" /><circle cx="3.3" cy="12.7" r="2.2" fill="currentColor" /><circle cx="12.7" cy="3.3" r="2.2" fill="currentColor" /></>,
  whole: <path d="M1.5 5.5v-4h4M10.5 1.5h4v4M14.5 10.5v4h-4M5.5 14.5h-4v-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />,
  back: <path d="M10.5 2.5 5 8l5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />,
  on: <path d="M5.5 2.5 11 8l-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />,
  tick: <path d="m2.5 8.5 3.8 4 7.2-9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />,
  clock: <><circle cx="8" cy="8" r="6.3" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M8 4.3V8l2.6 1.7" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></>,
};
export const Glyph = ({ name, size = 14 }: { name: keyof typeof GLYPHS; size?: number }) => <svg className="ct-glyph" width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">{GLYPHS[name]}</svg>;

/** Points pressed in wax, as on the tags and charters. */
export const Wax = ({ n, tone }: { n: number | string; tone?: 'done' | 'missed' }) => <span className="ct-wax" data-tone={tone} aria-hidden="true">{n}</span>;

// ---------------------------------------------------------------- companies

export function Chip({ s, p, due, me, now, on, onTap }: { s: CState; p: CPlayer; due: readonly Due[]; me: boolean; now: boolean; on: boolean; onTap: () => void }) {
  const score = scoreOf(p), shown = useCount(useLanded(score, p.id, due), 320);
  return (
    <button type="button" className="ct-chip" data-chip={p.id} data-now={now || undefined} data-first={s.first === p.id || undefined} aria-pressed={on} onClick={onTap}
      style={{ ['--co' as string]: companyOf(p.color).line }}
      aria-label={`${p.name}${me ? ', you' : ''}${now ? ', playing now' : ''}: ${plural(score, 'point')}, ${plural(p.pieces, 'piece')} left, ${plural(p.hand.length, 'card')}, ${plural(p.bags.length, 'mailbag')} delivered. See their lines`}>
      <Badge color={p.color} size={24} />
      <span className="who">{me ? 'You' : p.name}</span>
      <b className="score">{shown}</b>
      <span className="nums"><span><Glyph name="piece" size={11} />{p.pieces}</span><span><Glyph name="card" size={11} />{p.hand.length}</span><span><Glyph name="bag" size={11} />{p.bags.length}</span></span>
    </button>
  );
}

// ---------------------------------------------------------------- mail

/** `room` is the width there is for a name; `near` marks a bag one link away; `ready` one that goes with the next build. */
export function MailTags({ s, picked, near, room, onTap }: { s: CState; room: number; picked: string | null; near: Record<string, 'near' | 'ready' | undefined>; onTap: (id: string) => void }) {
  // long names draw in a little to fit, never under 12px
  const size = (name: string) => ({ fontSize: Math.max(12, Math.min(room > 88 ? 15 : 13.5, (room * 3.3) / nameWidth(name))) });
  return (
    <div className="ct-mail" role="group" aria-label="Mailbags anyone can deliver">
      {s.mail.map((b, i) => (
        <button key={i} type="button" className="ct-tag" data-bag={i} data-near={near[b.id]} aria-pressed={picked === b.id} onClick={() => onTap(b.id)}
          aria-label={`Mail from ${TOWN[b.a].name} to ${TOWN[b.b].name}, ${plural(b.points, 'point')}${near[b.id] === 'near' ? '. One link away' : near[b.id] === 'ready' ? '. Goes with your next build' : ''}. Show it on the map`}>
          <span style={size(TOWN[b.a].name)}>{TOWN[b.a].name}</span><span style={size(TOWN[b.b].name)}>{TOWN[b.b].name}</span><Wax n={b.points} />
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the yard

const suits = (cards: Work[]): Suit[] => cards.map((c) => suitOf(c) ?? 'crew');
export function Yard({ s, width, wide, picked, can, onTake, onProspect }: { s: CState; width: number; wide: boolean; picked: Source | 'prospect' | null; can: boolean; onTake: (x: Source) => void; onProspect: () => void }) {
  const deck = s.deck.length + s.discard.length, col = width >= 370 ? 90 : 86, w = Math.min(124, Math.floor((width - (wide ? -8 : col) - 3 * 8) / 3));
  return (
    <div className="ct-yard" data-can={can || undefined}>
      {s.wagons.map((cards, i) => (
        <button key={i} type="button" className="ct-wagon" data-wagon={i} aria-pressed={picked === i} onClick={() => onTake(i as Source)} aria-label={`Wagon ${i + 1}: ${cards.length ? cardsText(cards) : 'empty'}`}>
          <Wagon cards={suits(cards)} number={i + 1} width={w} selected={picked === i} />
          <span className="load" aria-hidden="true">{suits(cards).map((x, k) => <SuitChip key={k} suit={x} size={Math.min(20, (w - 8) / 4 - 2)} />)}</span>
        </button>
      ))}
      <div className="ct-side" style={wide ? undefined : { width: col }}>
        <button type="button" className="ct-deck" data-deck aria-pressed={picked === 'deck'} onClick={() => onTake('deck')} aria-label={`The deck: draw ${DECK_DRAW} cards. ${plural(s.deck.length, 'card')} left before the played cards are shuffled in`} data-out={!deck || undefined}>
          <CardBack width={24} /><span>Deck<small>draw {DECK_DRAW}</small></span>
        </button>
        <button type="button" className="ct-deck" data-prospect aria-pressed={picked === 'prospect'} onClick={onProspect} aria-label={`Prospect: draw ${PROSPECT} charters and keep at least ${KEEP_LATER}. ${plural(s.charterDeck.length, 'charter')} left`} data-out={!s.charterDeck.length || undefined}>
          <Glyph name="charter" size={20} /><span>Prospect<small>charters</small></span>
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the hand

export function Pile({ suit, n, width, crop, mark, on, onTap, label, disabled }: { suit: Suit; n: number; width: number; crop?: number; mark?: string | null; on?: boolean; onTap?: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" className="ct-pile" data-pile={suit} data-none={!n || undefined} aria-pressed={on} aria-label={label} onClick={onTap} disabled={disabled} style={{ width, height: crop ?? width * 1.4 }}>
      <WorksCard suit={suit} width={width} selected={on} />
      <b>{n}</b>{mark && <i>{mark}</i>}
    </button>
  );
}
export function Hand({ n, width, crop, gained, coming, picked, onSuit, children }: { n: Counts | null; width: number; crop?: number; gained: Partial<Record<Suit, number>> | null; coming: Counts | null; picked: Suit | null; onSuit: (x: Suit) => void; children?: ReactNode }) {
  return (
    <div className="ct-hand" role="group" aria-label="Your cards">
      {SUITS.map((x) => {
        const add = coming?.[x] || gained?.[x] || 0;
        return <Pile key={x} suit={x} n={n?.[x] ?? 0} width={width} crop={crop} on={picked === x} mark={add ? `+${add}` : null} onTap={() => onSuit(x)}
          label={`${n?.[x] ?? 0} ${suitName(x)}${coming?.[x] ? `, ${coming[x]} more in what you’ve picked` : ''}. ${x === 'crew' ? 'Crew stand in for any suit' : `Show ${TERRAIN_NAMES[x]} links`}`} />;
      })}
      {children}
    </div>
  );
}

/** One of every card, kept out of sight, for flying copies about. */
export const Mint = () => (
  <div className="ct-mint" aria-hidden="true">
    {SUITS.map((x) => <div key={x} data-mint={x}><WorksCard suit={x} width={44} /></div>)}
    <div data-mint="back"><CardBack width={44} /></div>
  </div>
);

// ---------------------------------------------------------------- notices

export function WeatherSlip({ s, onTap }: { s: CState; onTap: () => void }) {
  const w = s.weather;
  if (!w) return null;
  const row = (d: { fair: Suit; foul: Suit }, size: number) => <><WeatherMark kind="fair" size={size} /><SuitChip suit={d.fair} size={size} /><WeatherMark kind="foul" size={size} /><SuitChip suit={d.foul} size={size} /></>;
  return (
    <button type="button" className="ct-slip" data-weather onClick={onTap}
      aria-label={`Weather. Today ${TERRAIN_NAMES[w.fair]} is fair, a card less, and ${TERRAIN_NAMES[w.foul]} is foul, a card more. Tomorrow ${TERRAIN_NAMES[w.next.fair]} fair, ${TERRAIN_NAMES[w.next.foul]} foul`}>
      <span><em>Today</em>{row(w, 20)}</span><span className="next"><em>Next</em>{row(w.next, 16)}</span>
    </button>
  );
}
