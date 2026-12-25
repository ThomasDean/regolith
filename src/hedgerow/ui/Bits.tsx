// Small pieces the whole screen shares: amounts of forage, what a song does in signs, players' chips.
import type { CSSProperties, ReactNode } from 'react';
import { useCount } from '../../kit/ui/motion';
import { ABILITY_LABELS, abilityText, birdCount, costText, FORAGE, links, purseText, scoreOf, type Bird as BirdCard, type Cost, type Effect, type HPlayer, type Purse } from '../engine';
import { BirdIcon, CardsIcon, ForageIcon, KinIcon, LinkIcon, StoredIcon } from './art';
import { giftParts } from './facts';
import type { Hour } from '../engine';

export const css = (vars: Record<string, string | number>) => vars as CSSProperties;

const Many = ({ n, children }: { n: number; children: ReactNode }) => <>{Array.from({ length: n }, (_, i) => <span key={i} className="hg-one">{children}</span>)}</>;

/** Forage as signs, one for each: two berries and a grub. */
export const PurseIcons = ({ purse, size = 18 }: { purse: Purse; size?: number }) => (
  <span className="hg-purse" role="img" aria-label={purseText(purse)}>{FORAGE.map((f) => <Many key={f} n={purse[f] ?? 0}><ForageIcon kind={f} size={size} /></Many>)}</span>
);
export const CostIcons = ({ cost, size = 18 }: { cost: Cost; size?: number }) => (
  <span className="hg-purse" role="img" aria-label={`Costs ${costText(cost)}`}>{([...FORAGE, 'any'] as const).map((f) => <Many key={f} n={cost[f] ?? 0}><ForageIcon kind={f} size={size} /></Many>)}</span>
);

/** An hour's gift in signs. */
export const GiftIcons = ({ hour, size = 18 }: { hour: Hour; size?: number }) => (
  <span className="hg-purse" aria-hidden="true">{giftParts(hour).map((g) => <Many key={g.kind} n={g.n}>{g.kind === 'cards' ? <CardsIcon size={size} /> : g.kind === 'any' ? <ForageIcon kind="any" size={size} /> : <StoredIcon size={size} />}</Many>)}</span>
);

/** What a song brings, in signs, as things stand: `now` for one that counts something. */
export function EffectIcons({ e, now, size = 15 }: { e: Effect; now: number | null; size?: number }) {
  const of = (xs: readonly (keyof Purse)[]) => (xs.length > 2 ? <ForageIcon kind="any" size={size} /> : xs.map((f, i) => <span key={f} className="hg-one">{i > 0 && '/'}<ForageIcon kind={f} size={size} /></span>));
  switch (e.k) {
    case 'gain': return <>{e.n > 1 && e.n}{of(e.of)}</>;
    case 'near': case 'perLink': return <>{now ?? 0}{of(e.of)}</>;
    case 'draw': return <Many n={e.n}><CardsIcon size={size} /></Many>;
    case 'store': return <Many n={e.n}><StoredIcon size={size} /></Many>;
    case 'swap': return <>1→2<ForageIcon kind={e.to} size={size} /></>;
    case 'copy': return <CopyIcon size={size} />;
    case 'all': return <>{e.what === 'card' ? <Many n={2}><CardsIcon size={size} /></Many> : <Many n={2}><ForageIcon kind={e.what} size={size} /></Many>}</>;
  }
}

/** One note, for singing. */
export const Note = ({ size = 16 }: { size?: number }) => (
  <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" className="hg-note"><path d="M6.2 12.4V2.6c3 .3 5.2 1.7 5.7 4.9" fill="none" stroke="#fff6dc" strokeWidth="4" strokeLinecap="round" /><ellipse cx="4.3" cy="12.3" rx="4" ry="3.2" fill="#fff6dc" /><path d="M6.2 12.3V2.6c3 .3 5.2 1.7 5.7 4.9" fill="none" stroke="#2a1d1c" strokeWidth="1.7" strokeLinecap="round" /><ellipse cx="4.3" cy="12.3" rx="2.7" ry="2" transform="rotate(-18 4.3 12.3)" fill="#2a1d1c" /></svg>
);
/** A song echoed by a neighbour. */
export const CopyIcon = ({ size = 16 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="h-icon"><g fill="none" stroke="var(--h-ink)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M7 16V5.5c2.5.3 4.2 1.6 4.6 4" /><path d="M17 20.5V10c2.5.3 4.2 1.6 4.6 4" opacity=".55" /><path d="M11.5 3.2c3-1 6 0 7.6 2.5l.2-3M19.1 5.7l-2.9-.3" strokeWidth="1.5" /></g><ellipse cx="4.9" cy="16.2" rx="2.9" ry="2.2" fill="var(--h-ink)" /><ellipse cx="14.9" cy="20.7" rx="2.9" ry="2.2" fill="var(--h-ink)" opacity=".55" /></svg>
);

/** "Song: Draw a card", with its label picked out. */
export function Ability({ card }: { card: BirdCard }) {
  const label = ABILITY_LABELS[card.ability.on], text = abilityText(card.id).slice(label.length + 2);
  return <span className="hg-ability" data-on={card.ability.on}><b>{label}</b> {text}</span>;
}

/** What it feeds on and whose company it likes, lit when it has them. */
export const Likes = ({ card, size = 17, on }: { card: BirdCard; size?: number; on?: { food: boolean; company: boolean } }) => (
  <span className="hg-likes">
    <span data-on={on?.food || undefined}><LinkIcon why="food" size={size} on={on?.food ?? true} /><ForageIcon kind={card.food} size={size} label={`Likes a plant that grows ${card.food}`} /></span>
    {card.company
      ? <span data-on={on?.company || undefined}><LinkIcon why="company" size={size} on={on?.company ?? true} /><KinIcon kin={card.company} size={size} label={`Likes a ${card.company} beside it`} /></span>
      : <span className="alone">Loner</span>}
  </span>
);

export const Counting = ({ n }: { n: number }) => <>{useCount(n, 450)}</>;

/** A player at a glance: score, birds and links. Tap to see their hedge. */
export function Chip({ p, you, active, open, onOpen }: { p: HPlayer; you: boolean; active: boolean; open: boolean; onOpen: () => void }) {
  const score = scoreOf(p), birds = birdCount(p), threads = links(p).length;
  return (
    <button type="button" className="hg-chip" data-chip={p.id} data-active={active || undefined} data-gone={p.forfeited || undefined} aria-pressed={open} onClick={onOpen} style={css({ '--pc': p.color })}
      aria-label={`${you ? 'Your' : `${p.name}’s`} hedge: ${score} points, ${birds} birds, ${threads} links${active ? ', to move' : ''}`}>
      <span className="who"><i aria-hidden="true" />{you ? 'You' : p.name}</span>
      <b className="pts"><Counting n={score} /></b>
      <span className="nums"><span><BirdIcon size={15} />{birds}</span><span><LinkIcon why="company" size={15} />{threads}</span></span>
    </button>
  );
}
