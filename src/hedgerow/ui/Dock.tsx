// What the thumb rests on: your forage and the lane, the three hours, and your hand peeking up.
import { useRef } from 'react';
import { useNoFling } from '../../kit/ui/motion';
import { BIRDS, FORAGE, FORAGE_NAMES, GIFT_TEXT, HOUR_NAMES, HOURS, nameOf, SEASON_NAMES, songsAt, TALLIES, TURNS, whyNot, type Hour, type HPlayer, type HState } from '../engine';
import { AwayIcon, Bird, CardsIcon, ForageIcon, HourIcon, SongIcon, TallyBadge } from './art';
import { Counting, css, GiftIcons } from './Bits';
import { FanCard } from './Cards';
import { hungry, placeText, singers, standing, turnsLeftFor } from './facts';
import { picture } from './art/paths';

/** The season's tally, how it stands, and the turns you have left to change it. One tap for the detail. */
export function SeasonStrip({ s, me, onOpen }: { s: HState; me: HPlayer | null; onOpen: () => void }) {
  const st = standing(s), row = st?.rows.find((r) => r.pid === me?.id), left = me ? turnsLeftFor(s, me.id) : s.turnsLeft, all = TURNS[s.round - 1], gone = me ? hungry(s, me).length : 0, over = s.phase === 'over';
  const others = st?.rows.filter((r) => r.pid !== me?.id) ?? [], rival = others[0];
  return (
    <button type="button" className="hg-strip" onClick={onOpen} data-season-strip
      aria-label={`${SEASON_NAMES[s.round - 1]}. ${st ? `Tally: ${TALLIES[st.id].text}. ` : ''}${over ? 'The year is over' : `${left} turns left`}. Tap for detail`}>
      {st ? <TallyBadge id={st.id} size={38} label="" /> : <span className="winter"><AwayIcon size={28} /></span>}
      <span className="words">
        <b>{st ? TALLIES[st.id].text : s.options.gentle ? 'A gentle winter' : over ? 'The year is over' : 'Winter is coming'}</b>
        <span>
          {st && row ? <>You {row.value}, <em data-good={row.place === 1 || undefined}>{placeText(st.rows, me!.id)}</em>{row.points > 0 && ` (+${row.points})`}{rival && <> · {s.players[rival.pid].name} {rival.value}</>}</>
            : st ? others.slice(0, 2).map((r) => `${s.players[r.pid].name} ${r.value}`).join(' · ')
              : s.options.gentle ? 'No bird goes hungry' : over ? 'See how it went' : gone ? `${gone} of your birds would go hungry` : 'Every bird of yours would eat'}
        </span>
      </span>
      {st && gone > 0 && !s.options.gentle && <span className="gone" aria-label={`${gone} would go hungry in winter`}><AwayIcon size={19} />{gone}</span>}
      {!over && <span className="turns"><b>{left}</b><span>{left === 1 ? 'turn' : 'turns'} left</span><span className="pips" aria-hidden="true">{Array.from({ length: all }, (_, i) => <i key={i} data-on={i < left || undefined} />)}</span></span>}
    </button>
  );
}

export function Dock({ s, me, live, onHour, onHand, onLane }: { s: HState; me: HPlayer; /** you may act */ live: boolean; onHour: (h: Hour) => void; onHand: (card?: string) => void; onLane: () => void }) {
  const fan = useRef<HTMLButtonElement>(null);
  useNoFling(fan);
  const from = useRef<number | null>(null), n = me.hand.length, can = me.hand.filter((id) => BIRDS[id] && !whyNot(me, id)).length;
  return (
    <>
      <div className="hg-row">
        <div className="hg-stores" aria-label="Your forage">
          {FORAGE.map((f) => <span key={f} data-store={f} data-none={!me.forage[f] || undefined}><ForageIcon kind={f} size={27} label={FORAGE_NAMES[f]} /><b><Counting n={me.forage[f]} /></b></span>)}
        </div>
        <button type="button" className="hg-mini" onClick={onLane} aria-label={`The lane: ${s.lane.map(nameOf).join(', ') || 'empty'}`}>
          <span>{s.lane.length ? 'Lane' : 'Lane empty'}</span>{s.lane.map((id, i) => <span key={`${i}${id}`} className="mini" data-mini={i}><Bird id={id} size="small" alt="" style={{ height: '100%', aspectRatio: 'auto' }} /></span>)}
        </button>
      </div>
      <div className="hg-hours" data-live={live || undefined}>
        {HOURS.map((h) => {
          const songs = songsAt(me, h).length, sing = singers(me, h), twice = sing.filter((x) => x.times > 1).length;
          return (
            <button key={h} type="button" className="hg-hour" data-hour={h} onClick={() => onHour(h)}
              aria-label={`${HOUR_NAMES[h]}: ${GIFT_TEXT[h]}. ${sing.length ? `${sing.length} of your birds sing${twice ? `, ${twice} of them twice` : ''}` : 'None of your birds sing'}`}>
              <span className="sky" style={{ backgroundImage: `url(${picture(`sky-${h}`)})` }}><HourIcon hour={h} size={24} /><b>{HOUR_NAMES[h]}</b></span>
              <span className="gift"><GiftIcons hour={h} size={17} /></span>
              <span className="sing" data-none={!songs || undefined}><SongIcon size={16} />{sing.length ? <>{sing.length} sing{sing.length === 1 && 's'}{twice > 0 && <b>{twice === sing.length ? ' twice' : `, ${twice} twice`}</b>}</> : 'none sing'}</span>
            </button>
          );
        })}
      </div>
      <button type="button" ref={fan} className="hg-hand" data-hand aria-label={`Your hand: ${n} card${n === 1 ? '' : 's'}, ${can} you can afford. Open it`}
        onPointerDown={(e) => { from.current = e.clientY; }}
        onPointerUp={(e) => { if (from.current !== null && from.current - e.clientY > 24) { from.current = null; onHand(); } }}
        onClick={(e) => { const c = (e.target as Element).closest<HTMLElement>('[data-fan]'); onHand(c?.dataset.fan); }}>
        <span className="tab"><CardsIcon size={18} /><b>{n}</b> in hand{can > 0 && <em>{can} ready</em>}</span>
        <span className="fan" aria-hidden="true" style={css({ '--n': Math.max(n, 1) })}>
          {me.hand.map((id, i) => <span key={id === '?' ? i : id} className="slot" data-fan={id} style={css({ '--i': i, '--off': i - (n - 1) / 2 })}><FanCard id={id} can={!!BIRDS[id] && !whyNot(me, id)} /></span>)}
          {!n && <span className="empty">No cards. Call the dawn to draw.</span>}
        </span>
      </button>
    </>
  );
}
