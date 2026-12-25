// How to play, told with the real pieces. Short enough to scan, complete enough to start from.
import type { ReactNode } from 'react';
import { LINK, REGIONS, TOWN } from '../engine/map';
import { BAGS, CHARTERS } from '../engine/mail';
import {
  DEALT, DECK_DRAW, HAND_LIMIT, KEEP_FIRST, LAST_PIECES, LINE_POINTS, LINK_POINTS, MAIL_OPEN, PIECES, PROSPECT, REGION_POINTS, SUITS, TERRAIN_NAMES, TOLL, WAGON_MAX,
  type LinkId, type Suit, type TownId,
} from '../engine/types';
import { CharterCard, Chart, LinkTrack, Mailbag, SuitChip, TownLabel, TownMark, TrackSample, Wagon, WeatherMark, WorksCard } from './art';

const ME = '#e4574a', RIVAL = '#4a9fe4';
const Step = ({ n, title, children }: { n: number; title: string; children: ReactNode }) => <section className="ct-rule"><h3><i aria-hidden="true">{n}</i>{title}</h3>{children}</section>;
const Cards = ({ of, width = 46 }: { of: Suit[]; width?: number }) => <span className="ct-fan" aria-hidden="true">{of.map((x, i) => <WorksCard key={i} suit={x} width={width} />)}</span>;

/** A corner of the real map with some track on it. */
function Patch({ view, built, towns, glow, label }: { view: [number, number, number, number]; built: Record<LinkId, (string | null)[]>; towns: TownId[]; glow?: LinkId; label: string }) {
  const [x, y, w, h] = view, ids = [...new Set([...Object.keys(built), ...(glow ? [glow] : [])])];
  return (
    <figure className="ct-patch" style={{ aspectRatio: `${w} / ${h}` }} role="img" aria-label={label}>
      <div style={{ position: 'absolute', width: `${10000 / w}%`, height: `${10800 / h}%`, left: `${(-100 * x) / w}%`, top: `${(-100 * y) / h}%` }}><Chart detail furniture={false} /></div>
      <svg viewBox={view.join(' ')} aria-hidden="true">
        {ids.map((id) => <LinkTrack key={id} link={LINK[id]} built={built[id] ?? []} glow={glow === id ? 'lit' : undefined} k={0.8} />)}
        {towns.map((t) => <TownMark key={t} town={TOWN[t]} network={Object.entries(built).some(([id, who]) => who.includes(ME) && (LINK[id].a === t || LINK[id].b === t)) ? ME : null} k={0.75} />)}
        {towns.map((t) => <TownLabel key={t} town={TOWN[t]} k={0.72} />)}
      </svg>
    </figure>
  );
}

export function Rules() {
  const bag = BAGS[20], deed = CHARTERS[0];
  return (
    <div className="ct-rules">
      <p className="lede">Rival railway companies lay track across Texas and throw causeways over its bays. Build links, carry the mail, and join the towns on your secret charters. Most points wins.</p>

      <Step n={1} title="Your turn: do one thing">
        <ul className="ct-three">
          <li><Wagon cards={['pines', 'coast', 'crew']} number={1} width={92} /><b>Gather</b>Take everything on one wagon, or draw {DECK_DRAW} unseen cards from the deck.</li>
          <li><TrackSample color={ME} width={84} /><b>Build</b>Play cards to lay one link between two towns.</li>
          <li><CharterCard from={TOWN[deed.a].name} to={TOWN[deed.b].name} points={deed.points} width={104} /><b>Prospect</b>Draw {PROSPECT} charters and keep at least one.</li>
        </ul>
        <p>A wagon that’s taken gets one new card. At the end of each day, every wagon nobody took from that day gets one more, up to {WAGON_MAX}. You can hold {HAND_LIMIT} cards; put back the rest at the end of your turn. Whoever goes first starts with the fewest cards, and each later seat with more.</p>
      </Step>

      <Step n={2} title="Building a link">
        <Patch view={[44, 57.5, 54, 23]} built={{ 'austin-sanantonio': [ME, null], 'kerrville-austin': [RIVAL], 'huntsville-houston': [null, null], 'sanantonio-victoria': [null], 'austin-victoria': [null], 'houston-victoria': [null], 'houston-galveston': [null, null] }} glow="austin-houston" towns={['kerrville', 'austin', 'sanantonio', 'houston', 'victoria', 'galveston']} label="Part of the map: your link from Austin to San Antonio, and the Austin to Houston link lit up" />
        <p className="ct-pays"><Cards of={['prairie', 'prairie', 'crew']} /><span>Austin to Houston is three sections of prairie: play three Prairie cards. <b>Crew</b> stand in for any suit, but at least one card must be the real thing.</span></p>
        <p className="ct-suits">{SUITS.filter((x) => x !== 'crew').map((x) => <span key={x}><SuitChip suit={x} size={24} />{TERRAIN_NAMES[x]}</span>)}<span><SuitChip suit="open" size={24} />Open: any one suit</span></p>
        <p>Build anywhere; your track doesn’t have to join up. A double link has room for two companies. You have {PIECES} pieces, and each section uses one. Trestles and ferries are built just like rail.</p>
        <table className="ct-points"><tbody>
          <tr><th scope="row">Sections</th>{LINK_POINTS.slice(1).map((_, i) => <td key={i}>{i + 1}</td>)}</tr>
          <tr><th scope="row">Points</th>{LINK_POINTS.slice(1).map((n, i) => <td key={i}><b>{n}</b></td>)}</tr>
        </tbody></table>
      </Step>

      <Step n={3} title="Carrying the mail">
        <div className="ct-side-by"><Mailbag from={TOWN[bag.a].name} to={TOWN[bag.b].name} points={bag.points} width={128} />
          <p>{MAIL_OPEN} mailbags are open to everyone. When you build and your track joins both towns on a bag, you carry it at once, score it, and a new bag comes out.</p></div>
        <p>On the way, each bag may cross <b>one link of a rival’s</b>. They score {TOLL} for it. A new bag you already join goes with your next build.</p>
      </Step>

      <Step n={4} title="Charters">
        <div className="ct-side-by"><CharterCard from={TOWN[deed.a].name} to={TOWN[deed.b].name} points={deed.points} width={150} />
          <p>Yours alone, scored at the end. Join both towns with <b>only your own track</b> for the points; miss, and you lose half of them.</p></div>
        <p>You start by choosing from {DEALT}, and must keep at least {KEEP_FIRST}. Tap Charters, by your hand, to see what each still needs.</p>
      </Step>

      <Step n={5} title="The end">
        <p>When someone ends a turn with {LAST_PIECES} pieces or fewer, that day is played out, and then one last day. Then add:</p>
        <ul className="ct-end">
          <li><b>Charters</b>Joined for their points, or missed for half as a loss</li>
          <li><b>Regions</b>How many of the {REGIONS.length} your largest joined-up network touches</li>
          <li><b>Longest line</b>{LINE_POINTS} points for the longest run of track that uses no link twice; everyone tied for it scores</li>
        </ul>
        <table className="ct-points"><tbody>
          <tr><th scope="row">Regions</th>{[3, 4, 5, 6, 7].map((n) => <td key={n}>{n}</td>)}</tr>
          <tr><th scope="row">Points</th>{[3, 4, 5, 6, 7].map((n) => <td key={n}><b>{REGION_POINTS[n]}</b></td>)}</tr>
        </tbody></table>
        <p>If it’s level: most mailbags, then most cards in hand, then whoever sat later in the turn order.</p>
      </Step>

      <Step n={6} title="Weather, if you play with it">
        <p className="ct-sky-rule"><span><WeatherMark kind="fair" size={28} /><b>Fair</b>Links there cost a card less, but never under one.</span><span><WeatherMark kind="foul" size={28} /><b>Foul</b>Links there cost a card more.</span></p>
        <p>It changes every day, and tomorrow’s is always on show. Points and pieces stay the same.</p>
      </Step>

      <Step n={7} title="Finding your way about">
        <ul className="ct-end">
          <li><b>Map</b>Drag to move, pinch or double-tap to zoom, tap a link or a town to look at it</li>
          <li><b>Gold track</b>Links you could build this turn; “ready to build” lists them</li>
          <li><b>Mail tags</b>Tap one to see the track you still need for it</li>
          <li><b>Company chips</b>Pieces, cards and mailbags; tap one to see their lines</li>
          <li><b>Your cards</b>Tap a suit to see where it builds</li>
        </ul>
      </Step>
    </div>
  );
}
