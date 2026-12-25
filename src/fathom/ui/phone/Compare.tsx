// Everyone's ocean at once, each under its own name: what every place is worth now, which places
// count for the tide's goal, and the score line by line with the leader marked.
import { fishDef, ZONE_NAMES } from '../../engine/cards';
import { endAbility, goalPoints, GOALS, score, top } from '../../engine/game';
import { ROWS, SLOTS, zoneOf, type FState, type GoalId, type Zone } from '../../engine/types';
import { FishArt } from '../FishArt';
import { GoalMedal } from '../GoalArt';
import { Ico, type IcoName } from './Ico';
import { goalNow, goalSlots } from './story';

export function Compare({ s, order, viewer, who, look, close }: { s: FState; order: number[]; viewer: number | null; who: (pid: number) => string; look: (pid: number) => void; close: () => void }) {
  const g = goalNow(s), sc = order.map((pid) => score(s, pid));
  const lines: { name: string; full: string; ico?: IcoName; goal?: GoalId; v: number[]; now?: boolean }[] = [
    ...s.goals.map((x, i) => ({ name: `T${i + 1}`, full: `Tide ${i + 1} goal: ${GOALS[x].name}`, goal: x, v: order.map((pid) => (i + 1 < s.tide || s.phase === 'over' ? s.players[pid].goals[i] ?? 0 : goalPoints(s.players[pid], x))), now: s.phase !== 'over' && i + 1 === s.tide })).filter((_, i) => i + 1 <= s.tide),
    { name: 'Fish', full: 'Points on fish', v: sc.map((x) => x.fish) }, { name: 'Ends', full: 'Game end abilities', ico: 'star', v: sc.map((x) => x.abilities) }, { name: 'School', full: 'Schools', ico: 'school', v: sc.map((x) => x.schools) },
    { name: 'Eggs', full: 'Eggs', ico: 'egg', v: sc.map((x) => x.eggs) }, { name: 'Fry', full: 'Fry', ico: 'fry', v: sc.map((x) => x.fry) }, { name: 'Eaten', full: 'Eaten fish', ico: 'eat', v: sc.map((x) => x.eaten) },
  ];
  return (
    <section className="fp-compare" aria-label="Compare everyone">
      <header>
        <GoalMedal id={g ?? 'final'} size={44} />
        <div><b>{g ? `${GOALS[g].name}, end of tide ${s.tide}` : s.phase === 'over' ? 'Final oceans' : 'The last tide has no goal'}</b><span>{g ? `${GOALS[g].text}${s.options.variable ? '. Leader gets 3 more' : ''}` : 'The highest total wins'}</span></div>
        <button type="button" className="fp-x" onClick={close} aria-label="Close"><Ico n="x" size={20} /></button>
      </header>
      <div className="fp-cmp-seas">
        <div className="fp-cmp-zones" aria-hidden="true">{(['sun', 'twi', 'mid'] as Zone[]).map((z) => <span key={z}>{ZONE_NAMES[z]}</span>)}</div>
        {order.map((pid) => {
          const p = s.players[pid], lit = g ? goalSlots(p, g) : new Set<number>();
          return (
            <button key={pid} type="button" className={`fp-cmp-sea ${pid === viewer ? 'mine' : ''}`} style={{ ['--pc' as string]: p.color, gridTemplateRows: `repeat(${ROWS}, minmax(0, 1fr))` }} onClick={() => look(pid)} aria-label={`Go to ${who(pid) === 'You' ? 'your' : `${who(pid)}’s`} ocean`}>
              {Array.from({ length: SLOTS }, (_, i) => {
                const x = p.ocean[i], t = top(x), worth = (t ? fishDef(t).pts + endAbility(p, i) + x.fish.length - 1 : 0) + (x.egg ? 1 : 0) + x.fry + (x.school ? 6 : 0);
                return <span key={i} className={`fp-cell ${zoneOf(i)} ${lit.has(i) ? 'counts' : ''}`}>{t && <FishArt id={t} size="mini" />}{(t || worth > 0) && <b>{worth}</b>}{(x.egg || x.fry > 0 || x.school) && <i>{x.egg && <Ico n="egg" size={11} />}{x.fry > 0 && <Ico n="fry" size={11} />}{x.school && <Ico n="school" size={12} />}</i>}</span>;
              })}
            </button>
          );
        })}
      </div>
      <p className="fp-cmp-key">Numbers are what each place is worth now.{g ? ' Gold places count for the goal.' : ''} Tap an ocean to visit it.</p>
      <table className="fp-cmp-table">
        <colgroup><col className="a" />{order.map((x) => <col key={x} />)}<col className="z" /></colgroup>
        <tbody>
          {lines.map((l, row) => {
            const best = Math.max(...l.v);
            return <tr key={row} className={l.now ? 'now' : ''}><th scope="row" title={l.full} aria-label={l.full}>{l.goal && <GoalMedal id={l.goal} size={19} />}{l.ico && <Ico n={l.ico} size={14} />}{l.name}</th>{l.v.map((v, k) => <td key={order[k]} className={v === best && v > 0 ? 'best' : ''}>{v}</td>)}<td /></tr>;
          })}
        </tbody>
      </table>
    </section>
  );
}
