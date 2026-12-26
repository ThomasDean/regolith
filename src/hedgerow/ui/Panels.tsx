// The compact panels that take the dock's place while the hedge stays in view: calling an hour,
// luring a bird, every choice a song asks for, a rival's stores, and what you missed.
import type { ReactNode, Ref } from 'react';
import {
  ABILITY_LABELS, BIRDS, costText, effectText, FORAGE, FORAGE_NAMES, GIFT_TEXT, HAND_LIMIT, HOUR_NAMES, HOURS, answerTo, joined, layerOf, nameOf, plainName, partsOf, PLANTS, points, purseText, scoreOf, stationOf, storedTotal, TALLIES, whyNot,
  type Choice, type Hour, type HPlayer, type HState, type LurePreview, type Purse,
} from '../engine';
import { Bird, CardBack, CardsIcon, ForageIcon, HourIcon, LinkIcon, StoredIcon } from './art';
import { Ability, CostIcons, css, GiftIcons, PurseIcons } from './Bits';
import { LaneCard } from './Cards';
import { answers, nudge, placeText, samePurse, singers, songCount, standing, sum, type Move } from './facts';

export function Panel({ title, icon, aside, onClose, children, actions, panelRef, kind }: {
  title: ReactNode; icon?: ReactNode; aside?: ReactNode; onClose?: () => void; children?: ReactNode; actions?: ReactNode; panelRef?: Ref<HTMLElement>; kind: string;
}) {
  return (
    <section className="hg-panel" data-kind={kind} ref={panelRef} aria-label={typeof title === 'string' ? title : undefined}>
      <header><h3>{icon}{title}</h3>{aside && <span className="aside">{aside}</span>}{onClose && <button type="button" className="kg-x" onClick={onClose} aria-label="Close">×</button>}</header>
      {children && <div className="body">{children}</div>}
      {actions && <footer>{actions}</footer>}
    </section>
  );
}

const Go = ({ children, onClick, why }: { children: ReactNode; onClick: () => void; /** set: it can't be done now, and this is why */ why?: string | null }) => (
  <button type="button" className="kg-btn go" data-confirm disabled={!!why} onClick={onClick}>{children}</button>
);

// ---------------------------------------------------------------- calling an hour

export function HourPanel({ s, p, hour, wait, onClose, onCall, panelRef }: { s: HState; p: HPlayer; hour: Hour; wait: string | null; onClose: () => void; onCall: () => void; panelRef: Ref<HTMLElement> }) {
  const sing = singers(p, hour), theirs = answers(s, p.id, hour);
  return (
    <Panel kind="hour" panelRef={panelRef} title={`Call ${hour}?`} icon={<HourIcon hour={hour} size={26} />} onClose={onClose} aside={<GiftIcons hour={hour} size={20} />}
      actions={<>{wait && <p className="why">{wait}</p>}<Go onClick={onCall} why={wait}>Call {hour}</Go></>}>
      <p className="lead">{GIFT_TEXT[hour]}{hour === 'dawn' ? ', each from the lane or the deck' : ''}.</p>
      <ul className="hg-songs">
        {sing.map(({ space, times }) => {
          const c = BIRDS[p.hedge[space]!.id], n = songCount(p, space);
          return c.ability.on === 'wake' && <li key={space}><b>{c.name}{times > 1 && ' sings twice'}</b><span>{effectText(c.ability.do)}{n !== null && ` (${n} now)`}</span></li>;
        })}
        {!sing.length && <li><span>None of your birds would sing.</span></li>}
      </ul>
      <p className="hg-rivals">{theirs.map((r) => <span key={r.pid} style={css({ '--pc': s.players[r.pid].color })}><i aria-hidden="true" />{r.name} {r.takes ? <>takes <ForageIcon kind={r.takes.forage} size={17} label={`1 ${r.takes.forage}`} /></> : 'gets nothing'}</span>)}</p>
    </Panel>
  );
}

// ---------------------------------------------------------------- luring

export function LurePanel({ p, card, at, made, pays, pay, wrong, wait, onPay, onClose, onLure, onRead, panelRef }: {
  p: HPlayer; card: string; at: number | null; made: LurePreview | null; pays: Purse[]; pay: Purse | null; wrong: string | null; wait: string | null;
  onPay: (x: Purse) => void; onClose: () => void; onLure: () => void; onRead: () => void; panelRef: Ref<HTMLElement>;
}) {
  const c = BIRDS[card], cant = whyNot(p, card, at ?? undefined);
  const say = made && at !== null ? made.links.map((l) => {
    const who = l.space === at ? 'It' : `The ${plainName(p.hedge[l.space]!.id)}`;
    if (l.why === 'food') return { l, text: `${who} feeds on the ${plainName(p.plants[stationOf(l.space)])}` };
    return { l, text: l.space === at ? `It likes the ${plainName(p.hedge[l.from as number]!.id)} beside it` : `${who} likes its company` };
  }) : [];
  return (
    <Panel kind="lure" panelRef={panelRef} title={at === null ? `Where should the ${c.name.toLowerCase()} live?` : `${c.name} in the ${layerOf(at)}`} icon={<button type="button" className="face" onClick={onRead} aria-label={`Read ${c.name}`}><Bird id={card} size="small" alt="" /></button>} onClose={onClose}
      actions={<>
        {at !== null && !cant && pays.length > 1 && (
          <div className="hg-pays"><span>Costs {costText(c.cost)}. Pay with</span>
            <div role="radiogroup" aria-label="Payment">{pays.map((x) => <button key={purseText(x)} type="button" role="radio" aria-checked={!!pay && samePurse(x, pay)} aria-label={purseText(x)} onClick={() => onPay(x)}><PurseIcons purse={x} size={17} /></button>)}</div>
          </div>
        )}
        {(cant ?? wait) && <p className="why">{cant ?? wait}</p>}
        {at !== null && <Go onClick={onLure} why={cant ?? wait}>{pay && !cant ? <>Lure for <PurseIcons purse={pay} size={20} />{!sum(pay) && 'nothing'}</> : 'Lure'}</Go>}
      </>}>
      {wrong && at === null && <p className="wrong" role="alert">{wrong}</p>}
      {at === null && !wrong && <p className="lead">Tap a lit space. Each shows the points and links the bird would bring there.</p>}
      {at !== null && made && (
        <ul className="hg-links">
          {say.map(({ l, text }) => <li key={`${l.space}${l.why}`}><LinkIcon why={l.why} size={18} />{text}</li>)}
          {!say.length && <li className="none">No links here{c.company ? '' : ' (it’s a loner)'}</li>}
          <li className="sum"><b>+{made.points}</b> {made.points === 1 ? 'point' : 'points'} now{made.twice.length > 0 && <>, and {joined(made.twice.map((i) => (i === at ? 'it' : `the ${plainName(p.hedge[i]!.id)}`)))} {made.twice.length > 1 || made.twice[0] !== at ? 'will sing twice' : 'sings twice'}</>}</li>
        </ul>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------- the engine's choices

/** What's picked so far: an option, or a mix of forage. */
export interface Draft { at: number | null; mix: Purse }

function asker(s: HState, c: Choice): { title: string; icon: ReactNode } {
  const bird = c.space !== null ? s.players[c.pid].hedge[c.space] : null;
  if (!bird) return { title: s.lastHour ? `${HOUR_NAMES[s.lastHour]}’s gift` : 'Choose', icon: s.lastHour && <HourIcon hour={s.lastHour} size={24} /> };
  return { title: `${nameOf(bird.id)} ${c.why === 'arrive' ? 'arrives' : 'sings'}`, icon: <span className="face"><Bird id={bird.id} size="small" alt="" /></span> };
}

export function ChoicePanel({ s, c, draft, onDraft, onAnswer, onRead, panelRef }: { s: HState; c: Choice; draft: Draft; onDraft: (d: Draft) => void; onAnswer: (choice: number | null) => void; onRead: (card: string) => void; panelRef: Ref<HTMLElement> }) {
  const p = s.players[c.pid], { title, icon } = asker(s, c), o = draft.at === null ? null : c.options[draft.at], songs = s.queue.filter((t) => t.k === 'sing').length;
  const mixed = c.pick ? c.options.findIndex((x) => samePurse(x.gain ?? {}, draft.mix)) : -1;
  const pick = (at: number) => onDraft({ ...draft, at });
  const go = c.kind === 'gain' ? <Go onClick={() => onAnswer(mixed)} why={mixed < 0 ? 'x' : null}>Take <PurseIcons purse={draft.mix} size={20} /></Go>
    : <Go onClick={() => onAnswer(draft.at)} why={o ? null : 'x'}>{!o ? 'Choose one' : c.kind === 'draw' ? (o.card ? `Take the ${plainName(o.card)}` : 'Draw from the deck') : c.kind === 'store' ? `Store on the ${plainName(o.card!)}` : c.kind === 'copy' ? `Copy the ${plainName(o.card!)}` : <>Swap <PurseIcons purse={{ [o.give!]: 1 }} size={20} /> for <PurseIcons purse={c.gets ?? {}} size={20} /></>}</Go>;
  // an empty deck is made up again from the discards as soon as a card is drawn
  const left = s.deck.length || s.discard.length;
  return (
    <Panel kind={c.kind} panelRef={panelRef} title={title} icon={icon} aside={songs > 0 ? `${songs} more to sing` : undefined}
      actions={<>{c.optional && <button type="button" className="kg-btn ghost" data-skip onClick={() => onAnswer(null)}>{c.kind === 'swap' ? 'Don’t swap' : 'Skip'}</button>}{go}</>}>
      <p className="lead">{c.prompt}{c.kind === 'store' ? ': tap one in your hedge' : ''}</p>
      {c.pick && (
        <div className="hg-mix" data-few={c.pick.n === 1 || undefined}>
          {c.pick.of.map((f) => {
            const n = draft.mix[f] ?? 0;
            if (c.pick!.n === 1) return <button key={f} type="button" className="one" aria-pressed={n === 1} onClick={() => onDraft({ ...draft, mix: { [f]: 1 } })}><ForageIcon kind={f} size={32} />{FORAGE_NAMES[f]}<small>you have {p.forage[f]}</small></button>;
            const step = (by: 1 | -1) => { const next = nudge(draft.mix, c.pick!.of, f, by, c.pick!.n); return { next, off: samePurse(next, draft.mix) }; }, up = step(1), down = step(-1);
            return (
              <div key={f} className="step" role="group" aria-label={FORAGE_NAMES[f]}>
                <span className="have"><ForageIcon kind={f} size={30} /><b aria-live="polite">{n}</b></span>
                <span className="by">
                  <button type="button" aria-label={`One ${f} fewer`} disabled={down.off} onClick={() => onDraft({ ...draft, mix: down.next })}>−</button>
                  <button type="button" aria-label={`One ${f} more`} disabled={up.off} onClick={() => onDraft({ ...draft, mix: up.next })}>+</button>
                </span>
              </div>
            );
          })}
        </div>
      )}
      {c.kind === 'draw' && <>
        <div className="hg-lane" role="radiogroup" aria-label="Cards to draw">
          {c.options.map((x, i) => (
            <button key={`${i}${x.card ?? ''}`} type="button" role="radio" aria-checked={draft.at === i} data-lane={typeof x.draw === 'number' ? x.draw : 'deck'} aria-label={x.card ? `${nameOf(x.card)} from the lane` : `Top of the deck, unseen: ${left} cards left`} onClick={() => pick(i)}>
              {x.card ? <LaneCard id={x.card} /> : <span className="hg-lane-card"><CardBack /><span className="foot"><CardsIcon size={15} /><b>{left}</b></span></span>}
            </button>
          ))}
        </div>
        <div className="hg-line">
          {o?.card ? <><span><b>{nameOf(o.card)}</b> <CostIcons cost={BIRDS[o.card].cost} size={15} /><Ability card={BIRDS[o.card]} /></span><button type="button" className="kg-btn ghost small" onClick={() => onRead(o.card!)}>Read</button></>
            : <span className="muted">{o ? 'A card nobody has seen.' : 'Tap a bird to see what it does.'}</span>}
        </div>
      </>}
      {c.kind === 'swap' && (
        <div className="hg-mix" data-few>
          {c.options.map((x, i) => <button key={x.give} type="button" className="one" aria-pressed={draft.at === i} onClick={() => pick(i)}><ForageIcon kind={x.give!} size={32} />Give 1<small>you have {p.forage[x.give!]}</small></button>)}
        </div>
      )}
      {c.kind === 'copy' && <ul className="hg-pick">{c.options.map((x, i) => <li key={i}><button type="button" aria-pressed={draft.at === i} onClick={() => pick(i)}><span className="face"><Bird id={x.card!} size="small" alt="" /></span><span><b>{nameOf(x.card!)}</b> {abilityWords(x.card!)}</span></button></li>)}</ul>}
    </Panel>
  );
}
const abilityWords = (id: string) => { const a = BIRDS[id].ability; return a.on === 'wake' ? effectText(a.do) : ABILITY_LABELS[a.on]; };

export const DiscardPanel = ({ n, onOpen, panelRef }: { n: number; onOpen: () => void; panelRef: Ref<HTMLElement> }) => (
  <Panel kind="discard" panelRef={panelRef} title={`Discard ${n} card${n === 1 ? '' : 's'}`} icon={<CardsIcon size={24} />} actions={<button type="button" className="kg-btn go" data-discard onClick={onOpen}>Choose what goes</button>}>
    <p className="lead">The season is over for you. You can carry {HAND_LIMIT} cards into the next.</p>
  </Panel>
);

// ---------------------------------------------------------------- everyone else

export function RivalPanel({ s, p, back, onBack, panelRef }: { s: HState; p: HPlayer; back: string | null; onBack: () => void; panelRef: Ref<HTMLElement> }) {
  const st = standing(s), row = st?.rows.find((r) => r.pid === p.id);
  return (
    <Panel kind="rival" panelRef={panelRef} title={`${p.name}’s stores`} icon={<i className="dot" style={css({ '--pc': p.color })} aria-hidden="true" />} aside={p.forfeited ? 'gave up; a CPU plays on' : undefined}
      actions={back && <button type="button" className="kg-btn go" data-home onClick={onBack}>{back}</button>}>
      <p className="hg-stores">
        {FORAGE.map((f) => <span key={f}><ForageIcon kind={f} size={22} label={FORAGE_NAMES[f]} /><b>{p.forage[f]}</b></span>)}
        <span><StoredIcon size={22} label="Stored on birds" /><b>{storedTotal(p)}</b></span>
        <span><CardsIcon size={22} label="Cards in hand" /><b>{p.hand.length}</b></span>
      </p>
      {st && row && <p className="hg-answers">{TALLIES[st.id].text}: {row.value}, {placeText(st.rows, p.id)}</p>}
      <p className="hg-answers">Answers a call at {HOURS.map((h) => { const a = answerTo(p, h); return <span key={h}><HourIcon hour={h} size={19} label={HOUR_NAMES[h]} />{a ? <ForageIcon kind={a.forage} size={18} label={`1 ${a.forage}`} /> : <em>nothing</em>}</span>; })}</p>
    </Panel>
  );
}

const PARTS = [['birds', 'Birds'], ['links', 'Links'], ['stores', 'Stores'], ['tallies', 'Tallies'], ['endings', 'Year’s end']] as const;
/** Once the year is over: how the hedge on the screen scored. */
export function EndPanel({ p, you, onBack, panelRef }: { p: HPlayer; you: boolean; onBack?: () => void; panelRef: Ref<HTMLElement> }) {
  const parts = partsOf(p);
  return (
    <Panel kind="over" panelRef={panelRef} title={`${you ? 'Your' : `${p.name}’s`} year: ${points(scoreOf(p))}`} icon={<i className="dot" style={css({ '--pc': p.color })} aria-hidden="true" />}
      actions={onBack && <button type="button" className="kg-btn go" data-home onClick={onBack}>Back to your hedge</button>}>
      <dl className="hg-parts">{PARTS.map(([k, label]) => <div key={k}><dt>{label}</dt><dd>{parts[k]}</dd></div>)}</dl>
    </Panel>
  );
}

export function PlantPanel({ p, station, onClose, panelRef }: { p: HPlayer; station: number; onClose: () => void; panelRef: Ref<HTMLElement> }) {
  const plant = PLANTS[p.plants[station]], fed = p.hedge.filter((t, i) => t && stationOf(i) === station && BIRDS[t.id].food === plant.grows).map((t) => plainName(t!.id));
  return (
    <Panel kind="plant" panelRef={panelRef} title={plant.name} icon={<ForageIcon kind={plant.grows} size={26} />} onClose={onClose}>
      <p className="lead">Grows {purseText({ [plant.grows]: 2 }).slice(2)}: a food link for any bird above it that feeds on them.{fed.length > 0 && ` It feeds your ${joined(fed)}.`}</p>
      <p className="muted">{plant.note}</p>
    </Panel>
  );
}

export function RecapPanel({ s, moves, onClose, onRead, panelRef }: { s: HState; moves: Move[]; onClose: () => void; onRead: (card: string) => void; panelRef: Ref<HTMLElement> }) {
  return (
    <Panel kind="recap" panelRef={panelRef} title="Since your last turn" actions={<button type="button" className="kg-btn go" data-recap onClick={onClose}>Back to the hedge</button>}>
      <ol className="hg-recap">
        {moves.map((m, i) => (
          <li key={i} data-kind={m.kind} style={m.pid !== null ? css({ '--pc': s.players[m.pid].color }) : undefined}>
            {m.card ? <button type="button" className="face" onClick={() => onRead(m.card!)} aria-label={`Read ${nameOf(m.card)}`}><Bird id={m.card} size="small" alt="" /></button> : m.hour ? <span className="face"><HourIcon hour={m.hour} size={28} /></span> : null}
            <span>{m.text}{m.got && <small> Gained {m.got}.</small>}{m.you && (sum(m.you.forage) > 0 || m.you.cards > 0) && <em>You got {sum(m.you.forage) > 0 && <PurseIcons purse={m.you.forage} size={17} />}{m.you.cards > 0 && <>{m.you.cards} <CardsIcon size={17} label={m.you.cards === 1 ? 'card' : 'cards'} /></>}</em>}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

