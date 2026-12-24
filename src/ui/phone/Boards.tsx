// The shared boards, one per tab: the global tracks step by step, milestones and awards, the
// colony tiles with their fleets, and Turmoil.
import { useState } from 'react';
import type { Action, GameState, PartyId } from '../../engine/types';
import { NEUTRAL, PARTIES } from '../../engine/types';
import { canBuildOn, colonyDef, canTrade, fleetsFree, tradeCost, tradeTrack } from '../../engine/colonies';
import { delegateCost, eventDef, influence, PARTY_DEFS, T } from '../../engine/turmoil';
import { awardCost, canClaimMilestone, canSP, MILESTONE_COST, spCost } from '../../engine/queries';
import { MADialog, type MAPick } from '../MA';
import { Pic } from '../Art';
import { projectMove } from '../turn';
import { colonyGains, eventGains, EVENT_ART, gainsText, goalArt, goalList, partyGain, PARTY_ART, REWARD_PIC, towers, tradeStep, type Tower } from './facts';
import { Cube, Figure, GainView, Pict, Ship } from './Pict';
import { BottomSheet, OverTable } from './BottomSheet';
import type { TableProps } from './types';

const colorOf = (s: GameState, d: number) => (d === NEUTRAL ? '#c9bfb2' : s.players[d].color);
const who = (s: GameState, d: number, viewer: number | null) => (d === NEUTRAL ? 'Neutral' : d === viewer ? 'You' : s.players[d].name);

// ---------------- tracks ----------------
const mix = (a: number[], b: number[], k: number) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k)).join(',')})`;
const HEAT = [[108, 168, 226], [176, 148, 220], [238, 176, 96], [234, 104, 70]];
/** The colour a filled step wears: temperature runs from cold blue to hot red. */
export function stepColor(t: Pick<Tower, 'id' | 'count'>, i: number): string {
  if (t.id === 'oxy') return '#86d3cc';
  if (t.id === 'ocean') return '#4fa3cf';
  if (t.id === 'venus') return '#e3c15f';
  const f = (i / Math.max(1, t.count - 1)) * 3, j = Math.min(2, Math.floor(f));
  return mix(HEAT[j], HEAT[j + 1], f - j);
}

export function Tracks({ t }: { t: TableProps }) {
  const list = towers(t.view, t.viewer);
  return (
    <div className="pt-towers" style={{ ['--n' as string]: list.length }}>
      {list.map((w) => (
        <section key={w.id} className={`pt-tower ${w.id}`} role="meter" aria-label={w.name} aria-valuemin={0} aria-valuemax={w.count} aria-valuenow={w.done} aria-valuetext={`${w.value}, ${w.done} of ${w.count} steps. ${w.next} ${w.when}`}>
          <header><span>{w.name}</span><b>{w.value}</b></header>
          <ol>
            {w.labels.map((label, i) => {
              const on = i < w.done, b = w.bonus[i];
              return (
                <li key={i} className={on ? 'on' : i === w.done ? 'next' : ''} style={on ? { ['--c' as string]: stepColor(w, i) } : undefined}>
                  {on && w.id === 'ocean' ? <Pic path={`tiles/ocean-${(i % 4) + 1}`} className="pt-sea" /> : label}
                  {b && <span className={`pt-plate ${on ? 'got' : ''}`}><Pict p={REWARD_PIC[b]} size={22} /></span>}
                </li>
              );
            })}
          </ol>
          <footer><b>{w.next}</b><span>{w.when}</span>{w.done < w.count && <span className="way">{w.way}</span>}</footer>
        </section>
      ))}
    </div>
  );
}

// ---------------- milestones and awards ----------------
/** A copper plaque for a milestone, a ribboned gold medal for an award, with what it counts inside. */
function GoalMedal({ kind, id, chip, owner }: { kind: MAPick['kind']; id: string; chip: string; owner?: string }) {
  const { pics } = goalArt(id);
  const size = pics.length === 1 ? 32 : pics.length === 2 ? 25 : 20;
  return (
    <span className={`pt-medal ${kind}`}>
      {kind === 'milestone'
        ? <svg viewBox="0 0 56 62" aria-hidden="true"><path d="M28 2 54 16.5v29L28 60 2 45.5v-29Z" fill={owner ?? '#c9793f'} stroke="#1a0f0c" strokeWidth="2" /><path d="M28 8 48.5 19.5v23L28 54 7.5 42.5v-23Z" fill="#35211a" /></svg>
        : <svg viewBox="0 0 56 66" aria-hidden="true"><path d="M15 42 9 65l10-5 7 5 2-14 2 14 7-5 10 5-6-23Z" fill={owner ?? '#8f3a2c'} stroke="#1a0f0c" strokeWidth="2" strokeLinejoin="round" /><circle cx="28" cy="27" r="26" fill={owner ?? '#edb951'} stroke="#1a0f0c" strokeWidth="2" /><circle cx="28" cy="27" r="20.5" fill="#33261a" /></svg>}
      <span className="pt-medal-pics" data-n={pics.length}>{pics.map((p) => <Pict key={p} p={p} size={size} />)}</span>
      <span className="pt-medal-chip">{chip}</span>
    </span>
  );
}

export function Goals({ t }: { t: TableProps }) {
  const { view: s, viewer } = t;
  const [pick, setPick] = useState<MAPick | null>(null);
  const { milestones, awards } = goalList(s);
  // four or five players: a number each over a short bar, side by side, so ten goals still fit
  const many = s.players.length > 3;
  const ownerOf = (p: MAPick) => { const o = (p.kind === 'milestone' ? s.milestones : s.awards).find((x) => x.id === p.id); return o && s.players[o.pid].color; };
  const tile = (kind: MAPick['kind'], g: (typeof milestones)[number] | (typeof awards)[number]) => {
    const isM = kind === 'milestone';
    const need = isM ? (g as (typeof milestones)[number]).need : 0;
    const owner = (isM ? s.milestones : s.awards).find((x) => x.id === g.id);
    const closed = !owner && (isM ? s.milestones : s.awards).length >= 3;
    const vals = s.players.map((p) => ({ p, v: g.metric(s, p.id) }));
    const top = Math.max(1, ...vals.map((x) => x.v));
    const ready = isM && !owner && viewer !== null && !closed && vals[viewer].v >= need;
    const canClaim = ready && t.canPlay && canClaimMilestone(t.s, viewer!, g.id);
    const art = goalArt(g.id);
    // long counts are drawn as one bar, short ones as a box for each thing needed
    const boxes = isM && need <= 10;
    return (
      <button key={g.id} type="button" className={`pt-goal ${owner ? 'owned' : ''} ${closed ? 'closed' : ''} ${ready ? 'ready' : ''}`} onClick={() => setPick({ kind, id: g.id })}
        style={owner ? { ['--pc' as string]: s.players[owner.pid].color } : undefined}
        aria-label={`${g.name}, ${isM ? 'milestone' : 'award'}: ${g.text}. ${owner ? `${isM ? 'Claimed' : 'Funded'} by ${who(s, owner.pid, viewer)}. ` : ''}${vals.map((x) => `${who(s, x.p.id, viewer)} ${x.v}`).join(', ')}`}>
        <GoalMedal kind={kind} id={g.id} chip={isM ? (g.id === 'terraformer' ? `${need}` : `×${need}`) : 'most'} owner={owner ? s.players[owner.pid].color : undefined} />
        <span className="pt-goal-body">
          <b>{g.name}</b>
          <span className="pt-goal-what">{owner ? `${owner.pid === viewer ? 'You' : s.players[owner.pid].name} ${isM ? 'claimed it' : 'funded it'}` : canClaim ? `Claim for ${MILESTONE_COST} M€` : art.short || g.text}</span>
          <span className={`pt-bars ${many ? 'many' : ''}`}>
            {vals.map(({ p, v }) => {
              const lead = v > 0 && v === top;
              return (
                <span key={p.id} className="pt-bar" style={{ ['--pc' as string]: p.color }}>
                  <span className="pt-bar-track">
                    {boxes && !many ? Array.from({ length: need }, (_, i) => <i key={i} className={i < v ? 'on' : ''} />)
                      : <i className="fill" style={{ ['--f' as string]: Math.min(1, v / (isM ? need : top)) }} />}
                  </span>
                  <b className={lead ? 'lead' : ''}>{v}</b>
                </span>
              );
            })}
          </span>
        </span>
      </button>
    );
  };
  return (
    <div className="pt-goals">
      <h3>Milestones <span>{s.milestones.length < 3 ? `${MILESTONE_COST} M€, ${3 - s.milestones.length} left` : 'all claimed'}</span></h3>
      <h3>Awards <span>{s.awards.length < 3 ? `${awardCost(s)} M€, ${3 - s.awards.length} left` : 'all funded'}</span></h3>
      <div>{milestones.map((m) => tile('milestone', m))}</div>
      <div>{awards.map((a) => tile('award', a))}</div>
      {pick && <OverTable><MADialog s={t.s} pick={pick} hero={<GoalMedal kind={pick.kind} id={pick.id} chip={pick.kind === 'milestone' ? `${milestones.find((m) => m.id === pick.id)?.need}` : 'most'} owner={ownerOf(pick)} />} viewer={viewer} canAct={t.canPlay} onClose={() => setPick(null)} act={(a: Action) => { setPick(null); t.act(a); }} /></OverTable>}
    </div>
  );
}

// ---------------- colonies ----------------
const PAYS = ['mc', 'energy', 'titanium'] as const;
export function Colonies({ t }: { t: TableProps }) {
  const { view, s, viewer } = t;
  const [trade, setTrade] = useState<string | null>(null);
  const tiles = view.colonies ?? [];
  const free = viewer !== null ? fleetsFree(view, viewer) : 0;
  const canBuild = viewer !== null && t.canPlay && canSP(s, viewer, 'colony');
  const build = (id: string) => t.actThen(projectMove(s, viewer!, 'colony'), (next) => {
    const at = next.prompt?.kind === 'choice' ? next.prompt.keys?.indexOf(id) ?? -1 : -1;
    return at >= 0 ? { t: 'answer', option: at } : null;
  });
  return (
    <div className="pt-colonies">
      <div className="pt-fleets" role="group" aria-label="Trade fleets">
        {view.players.length < 4 && <b>Fleets</b>}
        {view.players.map((p) => (
          <span key={p.id} className="pt-fleet" title={`${who(view, p.id, viewer)}: ${fleetsFree(view, p.id)} of ${p.fleets ?? 0} fleets free`}>
            <span className="pt-fleet-name" style={{ color: p.color }}>{who(view, p.id, viewer)}</span>
            {Array.from({ length: p.fleets ?? 0 }, (_, i) => <Ship key={i} color={p.color} size={22} out={i >= (p.fleets ?? 0) - (p.fleetsUsed ?? 0)} />)}
          </span>
        ))}
      </div>
      {tiles.filter((c) => c.active).map((c) => {
        const d = colonyDef(c.id), g = colonyGains(c.id);
        const at = viewer !== null ? tradeTrack(view, viewer, c) : c.track;
        const pays = tradeStep(c.id, at);
        const canGo = viewer !== null && t.canPlay && c.fleet === null && free > 0 && PAYS.some((k) => canTrade(s, viewer, c.id, k));
        const canPlace = canBuild && canBuildOn(s, viewer!, c);
        return (
          <section key={c.id} className="pt-colony" data-colony={c.id} aria-label={d.name}>
            <Pic path={`moons/${c.id}`} className="pt-world" />
            <div className="pt-colony-head">
              <div className="pt-colony-id">
                <b>{d.name}</b>
                <span title={`Owners get ${d.bonusText} whenever anyone trades here. Building gives ${d.buildText}.`}>Owners {g.bonus.map((x) => <GainView key={x.pic} g={x} size={15} />)}<i />Build {g.build.map((x) => <GainView key={x.pic} g={x} size={15} />)}</span>
              </div>
              <span className={`pt-dock-ring ${c.fleet !== null ? 'in' : ''}`} style={c.fleet !== null ? { ['--pc' as string]: colorOf(view, c.fleet) } : undefined} title={c.fleet !== null ? `${who(view, c.fleet, viewer)} traded here this generation` : 'No fleet here yet'}>
                {c.fleet !== null && <Ship color={colorOf(view, c.fleet)} size={24} />}
              </span>
              <button type="button" className={`pt-trade ${canGo ? 'go' : ''}`} disabled={!canGo} aria-expanded={trade === c.id} onClick={() => setTrade(trade === c.id ? null : c.id)}
                aria-label={c.fleet !== null ? `${who(view, c.fleet, viewer)} traded here` : `Trade with ${d.name} for ${pays.n} ${d.tradeText}`}>
                {c.fleet !== null ? <><small>{who(view, c.fleet, viewer)}</small><b>traded</b></> : viewer !== null && !free ? <><small>Your fleet</small><b>is out</b></> : <><small>Trade for</small><b className="pt-trade-get">{pays.n}<Pict p={pays.pic} size={18} /></b></>}
              </button>
            </div>
            {trade === c.id && canGo && (
              <div className="pt-pay"><b>Pay</b>
                {PAYS.map((k) => <button key={k} type="button" disabled={!canTrade(s, viewer!, c.id, k)} onClick={() => { setTrade(null); t.act({ t: 'trade', colony: c.id, pay: k }); }}><Pict p={`res-${k}`} size={20} />{tradeCost(s, viewer!, k)}</button>)}
              </div>
            )}
            <ol className="pt-colony-track" aria-label={`Trade track: ${d.tradeText}`}>
              {d.steps.map((_, i) => {
                const v = tradeStep(c.id, i), owner = c.colonies[i];
                return (
                  <li key={i} className={`${i === c.track ? 'here' : i < c.track ? 'under' : ''} ${i === at && at !== c.track ? 'boost' : ''} ${i < 3 ? 'berth' : ''}`}>
                    {i === c.track && <span className="pt-marker"><Cube color="#fffaf0" size={19} /></span>}
                    <span className="pt-step">{typeof d.steps[i] === 'number' && <b>{v.n}</b>}<Pict p={v.pic} size={16} /></span>
                    {i < 3 && (owner !== undefined ? <span className="pt-berth" title={`${who(view, owner, viewer)}’s colony`}><Cube color={colorOf(view, owner)} size={16} /></span>
                      : canPlace && i === c.colonies.length ? <button type="button" className="pt-berth build" onClick={() => build(c.id)} aria-label={`Build a colony on ${d.name} for ${spCost(s, viewer!, 'colony')} M€`}>{spCost(s, viewer!, 'colony')} M€</button>
                        : <span className="pt-berth empty" title="Open colony space" />)}
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
      {tiles.some((c) => !c.active) && (
        <div className="pt-asleep">
          {tiles.filter((c) => !c.active).map((c) => <span key={c.id}><Pic path={`moons/${c.id}`} size={32} /><span><b>{colonyDef(c.id).name}</b>Opens with a card that holds {colonyDef(c.id).resource}s</span></span>)}
        </div>
      )}
    </div>
  );
}

// ---------------- Turmoil ----------------
/** Delegates on a party's bench: the leader first, then the rest, grouped once they'd run out of room. */
function Bench({ s, id }: { s: GameState; id: PartyId }) {
  const ps = T(s).parties[id];
  if (!ps.delegates.length) return <span className="pt-none">No delegates</span>;
  const rest = [...ps.delegates];
  if (ps.leader !== null) rest.splice(rest.indexOf(ps.leader), 1);
  const groups = rest.length > 5 ? [...new Set(rest)].map((d) => ({ d, n: rest.filter((x) => x === d).length })) : rest.map((d) => ({ d, n: 1 }));
  return (
    <>
      {ps.leader !== null && <Figure color={colorOf(s, ps.leader)} size={31} lead />}
      {groups.map(({ d, n }, i) => <span key={i} className="pt-fig"><Figure color={colorOf(s, d)} size={23} />{n > 1 && <small>×{n}</small>}</span>)}
    </>
  );
}

export function Turmoil({ t }: { t: TableProps }) {
  const { view, s, viewer } = t;
  const [party, setParty] = useState<PartyId | null>(null);
  const [event, setEvent] = useState<string | null>(null);
  const tm = T(view);
  const cost = viewer !== null ? delegateCost(view, viewer) : 0;
  const left = viewer !== null ? tm.reserve[viewer] : 0;
  const canSend = viewer !== null && t.canPlay && T(s).reserve[viewer] > 0 && s.players[viewer].res.mc >= delegateCost(s, viewer);
  const events = [['Now', tm.current], ['Next', tm.coming], ['Later', tm.distant]] as const;
  const rule = PARTY_DEFS[tm.ruling], next = PARTY_DEFS[tm.dominant];
  const nextChair = tm.parties[tm.dominant].leader;
  const pol = rule.policyAction;
  const me = viewer !== null ? s.players[viewer] : null;
  const canPolicy = !!pol && !!me && t.canPlay && !(pol.once && me.policyUsed) && me.res.mc >= pol.cost;
  const pd = party ? PARTY_DEFS[party] : null;
  const usual = (gs: ReturnType<typeof eventGains>) => (gs.length ? gs.map((g) => <GainView key={g.pic} g={g} size={16} />) : <span className="pt-nil">no effect</span>);
  return (
    <div className="pt-turmoil">
      <div className="pt-agenda">
        {events.map(([when, id], i) => (
          <button key={when} type="button" className={`pt-event ${i === 0 ? 'now' : ''} ${id && eventDef(id).negative ? 'bad' : ''}`} disabled={!id} onClick={() => setEvent(id)}
            aria-label={id ? `${when}: ${eventDef(id).name}. ${eventDef(id).text}` : `${when}: no event`}>
            <span className="pt-when">{when === 'Now' ? 'End of this gen' : when}</span>
            {id ? (
              <>
                <Pict p={EVENT_ART[id] ?? 'any'} size={32} />
                <b className="pt-event-name">{eventDef(id).name}</b>
                {viewer !== null && <span className="pt-event-me">You {usual(eventGains(view, id, viewer))}</span>}
                {i > 0 && <span className="pt-event-note">{PARTY_DEFS[eventDef(id).current].name} +1<Figure color="#c9bfb2" size={13} /></span>}
              </>
            ) : <span className="pt-nil">Nothing yet</span>}
          </button>
        ))}
      </div>
      <div className="pt-power">
        <div className="pt-gov" style={{ ['--party' as string]: rule.color }}>
          <div className="pt-gov-head"><Figure color={colorOf(view, tm.chairman)} size={38} crown={rule.color} /><span><small>In power</small><b>{rule.name}</b><span>{tm.chairman === viewer ? 'You chair' : `${who(view, tm.chairman, viewer)} chair${tm.chairman === NEUTRAL ? '' : 's'}`}</span></span></div>
          {pol && viewer !== null
            ? <button type="button" className={`pt-policy ${canPolicy ? 'go' : ''}`} disabled={!canPolicy} onClick={() => t.act({ t: 'policy' })}>{pol.once && me?.policyUsed ? 'Used this generation' : pol.text}</button>
            : <p>{rule.policyText}</p>}
        </div>
        <div className="pt-gov next" style={{ ['--party' as string]: next.color }}>
          <div className="pt-gov-head"><Figure color={nextChair === null ? '#c9bfb2' : colorOf(view, nextChair)} size={38} crown={next.color} /><span><small>Next in power</small><b>{next.name}</b><span>{nextChair === null ? 'No leader yet' : nextChair === viewer ? 'You will chair' : `${who(view, nextChair, viewer)} will chair`}</span></span></div>
          <p className="pt-share" title={next.bonusText}>{view.players.map((p) => { const g = partyGain(view, tm.dominant, p.id); return <span key={p.id} style={{ color: p.color }}>{who(view, p.id, viewer)} {g ? <GainView g={g} size={15} /> : '0'}</span>; })}</p>
        </div>
      </div>
      <div className="pt-benches">
        {PARTIES.map((id) => (
          <button key={id} type="button" className={`pt-bench ${party === id ? 'sel' : ''} ${tm.dominant === id ? 'dominant' : ''}`} style={{ ['--party' as string]: PARTY_DEFS[id].color }} aria-pressed={party === id}
            onClick={() => setParty(party === id ? null : id)} aria-label={`${PARTY_DEFS[id].name}, ${tm.parties[id].delegates.length} delegates${tm.ruling === id ? ', in power' : ''}${tm.dominant === id ? ', next in power' : ''}`}>
            <span className="pt-bench-tag"><Pict p={PARTY_ART[id]} size={25} /></span>
            <span className="pt-bench-name"><b>{PARTY_DEFS[id].name}</b><small>{tm.ruling === id ? 'now' : tm.dominant === id ? 'next' : ''}</small></span>
            <span className="pt-bench-seats"><Bench s={view} id={id} /></span>
          </button>
        ))}
      </div>
      {pd ? (
        <div className="pt-send picked" style={{ ['--party' as string]: pd.color }}>
          <span><b>{pd.name}</b><small>Bonus: {pd.bonusText}. In power: {pd.policyText}</small></span>
          {viewer !== null && <button type="button" className="go" disabled={!canSend} onClick={() => { t.act({ t: 'delegate', party: pd.id }); setParty(null); }}>Send{left ? <small>{cost ? `${cost} M€` : 'free'}</small> : <small>none left</small>}</button>}
        </div>
      ) : viewer !== null ? (
        <div className="pt-send" style={{ ['--pc' as string]: view.players[viewer].color }}>
          <span><b>Yours to send</b><small>{left ? 'Tap a party for details' : 'None left'} · influence {influence(view, viewer)}</small></span>
          <span className="pt-pool">{Array.from({ length: left }, (_, i) => <span key={i}><Figure color={view.players[viewer].color} size={22} /><small>{i === 0 && !cost ? 'free' : '5'}</small></span>)}</span>
        </div>
      ) : null}
      {event && (
        <BottomSheet title={eventDef(event).name} onClose={() => setEvent(null)}>
          <p>{eventDef(event).text}</p>
          <p className="muted">{event === tm.current ? 'It happens at the end of this generation.' : `When it moves up to happen, a neutral delegate joins ${PARTY_DEFS[eventDef(event).current].name}.`} As things stand:</p>
          <ul className="pt-each">{view.players.map((p) => { const gs = eventGains(view, event, p.id); return <li key={p.id} style={{ ['--pc' as string]: p.color }} aria-label={`${who(view, p.id, viewer)}: ${gainsText(gs) || 'no effect'}`}><b>{who(view, p.id, viewer)}</b><span>{usual(gs)}</span><small>influence {influence(view, p.id)}</small></li>; })}</ul>
        </BottomSheet>
      )}
    </div>
  );
}
