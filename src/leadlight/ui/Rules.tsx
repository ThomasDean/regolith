// How to play, drawn with the real pieces. Every number comes from the engine.
import type { ReactNode } from 'react';
import { TIER_POINTS } from '../engine/commissions';
import { BIN_SIZE, CLEARS, EMBER, FIELD_BONUS, FIELD_COLOURS, FIELD_FROM, FINISH_FROM, FIRINGS, GLASS, GLASS_NAME, KEEP, PER_COLOUR, PRISM, SHARDS_EACH, SYMBOL, binFill, kilnsFor, type Colour, type JointKind } from '../engine/types';
import { JOINTS, JOINT_AT, PANES, fields } from '../engine/window';
import { FieldMark, JointMark, Kiln, OffcutsBin, Seal, Shard, Symbol as Mark, Window as Rose } from './art';

type W = (Colour | null)[];
const glaze = (at: Partial<Record<number, Colour>>): W => PANES.map((p) => at[p.id] ?? null);

const FINE: W = ['amber', 'rose', 'amber', 'rose', 'amber', 'rose', 'amber', 'cobalt', 'violet', 'cobalt', 'moss', 'cobalt', 'violet', 'cobalt', 'moss', 'cobalt', 'violet', 'cobalt', 'moss'];
const START = glaze({ 0: 'amber', 2: 'rose', 3: 'amber' });
const PATCH = glaze({ 2: 'moss', 9: 'moss', 10: 'moss', 3: 'moss', 0: 'rose', 1: 'cobalt', 8: 'violet' });
const TRIO = JOINTS.findIndex((j) => j.join() === '0,1,2');

/** Three panes and the joint they share, cut close from a real window. */
function JointPicture({ kind, colours: [a, b, c] }: { kind: JointKind; colours: [Colour, Colour, Colour] }) {
  const size = 400, unit = size / 972, box = 104;
  return (
    <div className="lt-crop" style={{ width: box, height: box }}>
      <div style={{ width: size, left: box / 2 - (JOINT_AT[TRIO].x * 100 + 486) * unit, top: box / 2 - (JOINT_AT[TRIO].y * 100 + 486) * unit }}>
        <Rose panes={glaze({ 0: a, 1: b, 2: c })} spill={false} label={`Three panes, ${[a, b, c].map((x) => GLASS_NAME[x]).join(', ')}, with ${kind === 'ember' ? 'an ember' : `a ${kind} joint`} between them`} />
      </div>
    </div>
  );
}

const Card = ({ title, art, children }: { title: ReactNode; art?: ReactNode; children: ReactNode }) => <section className="lt-rule">{art && <div className="pic">{art}</div>}<div><h3>{title}</h3>{children}</div></section>;

export function Rules() {
  const { modest, grand } = TIER_POINTS;
  return (
    <div className="lt-rules">
      <div className="intro">
        <Rose panes={FINE} size={148} spill label="A finished rose window" />
        <p>Glaze the finest rose window before the feast day. A game is <b>{FIRINGS} firings</b> of the kilns, and the most points wins.</p>
      </div>

      <h2>On your turn, do one thing</h2>
      <Card title="Draw glass" art={<Kiln glass={['rose', 'rose', 'clear', 'moss']} picked="rose" size={132} />}>
        <p>Pick a kiln and a colour. Take <b>every shard of that colour</b> there, and any clear with it. The rest stays for whoever comes next.</p>
        <p>Empty a kiln and you also take one shard you choose from the offcuts.</p>
      </Card>
      <Card title="Glaze a pane" art={<Rose panes={START} selectable={[1, 4]} size={132} spill={false} label="A window with two panes that could be glazed next" />}>
        <p>The strokes on a pane say how many shards it takes, all <b>one colour</b>. Clear stands in for any colour, but at least one shard must be the real thing.</p>
        <p>Score <b>1 point a shard</b>. After your first pane, each new one must touch a glazed one.</p>
      </Card>
      <Card title="Bank the fires" art={<Kiln glass={[]} size={132} label="An empty kiln" />}>
        <p>Only when <b>every kiln is empty</b>. You’re out until the next firing and keep {KEEP} shards. Any more crack, for <b>1 point</b> lost each (never below zero).</p>
      </Card>

      <h2>Joints</h2>
      <p>Wherever three panes meet there’s a joint. Finish one and it becomes:</p>
      <ul className="joints">
        <li><JointPicture kind="ember" colours={['amber', 'amber', 'amber']} /><h3><JointMark kind="ember" size={24} />Ember <b>{EMBER}</b></h3><p>all three alike</p></li>
        <li><JointPicture kind="prism" colours={['cobalt', 'rose', 'moss']} /><h3><JointMark kind="prism" size={24} />Prism <b>{PRISM}</b></h3><p>all three different</p></li>
        <li><JointPicture kind="dull" colours={['violet', 'violet', 'moss']} /><h3>Dull <b>0</b></h3><p>two and one: take an offcut instead</p></li>
      </ul>
      <p>One pane can finish several joints at once, and every one of them counts.</p>

      <h2>More points</h2>
      <Card title={<><FieldMark size={20} /> Fields</>} art={<Rose panes={PATCH} fields={fields(PATCH).map((f) => f.panes)} size={132} spill={false} label="A moss field of four panes" />}>
        <p>For each colour, your largest patch of {FIELD_FROM} or more touching panes scores <b>1 point a pane</b>. Have fields in {FIELD_COLOURS} colours for <b>{FIELD_BONUS} more</b>.</p>
      </Card>
      <Card title="Commissions" art={<div className="seals"><Seal id="lantern" size={62} lit /><Seal id="wheel" size={62} /><Seal id="corners" size={62} /><Seal id="river" size={62} /></div>}>
        <p>Four orders for a pattern, open to all. The first window to meet one scores most, from {modest[0]} to {grand[0]} points; later ones score {modest[1]} to {grand[1]}. Tap a seal to read it.</p>
      </Card>
      <Card title="Finishing">
        <p>Each pane past your {FINISH_FROM}th scores <b>1 more</b>.</p>
      </Card>

      <h2>A firing</h2>
      <div className="lt-rule wide">
        <OffcutsBin glass={['violet', 'clear', 'rose', 'amber']} shape="row" size="min(100%, 300px)" />
        <ol>
          <li>The kilns are filled from the bag: {SHARDS_EACH} shards a player, spread over {kilnsFor(2)}, {kilnsFor(3)} or {kilnsFor(4)} kilns for 2, 3 or 4 of you. The offcuts bin gets {binFill(2)} to {binFill(4)} more, and holds {BIN_SIZE}.</li>
          <li>Take turns clockwise until the kilns are empty, then go on glazing until everyone has banked their fires.</li>
          <li>Whoever emptied the last kiln goes first in the next firing.</li>
        </ol>
      </div>

      <h2>The end</h2>
      <p>The game ends after firing {FIRINGS}, or after any firing in which someone glazes all {PANES.length} panes. On a tie, fewer shards left wins; then whoever sits earlier in the last firing’s order.</p>

      <h2>The glass</h2>
      <ul className="glass">{GLASS.map((g) => <li key={g}><Shard glass={g} size={42} /><span>{GLASS_NAME[g]}<small><Mark glass={g} size={13} /> {SYMBOL[g]}</small></span></li>)}</ul>
      <p>The bag starts with {PER_COLOUR} of each colour and {CLEARS} clear. Everyone but the first player starts with one clear shard.</p>

      <h2>Finding your way round</h2>
      <ul className="tips">
        <li>Tap a pane first, or a colour on your rack first: both show the points before you agree to anything.</li>
        <li>Tap a rival, or swipe the window, to look at theirs. White outlines are panes laid since your last turn.</li>
        <li>Tap your score to see where it comes from, with your fields glowing.</li>
      </ul>
    </div>
  );
}
