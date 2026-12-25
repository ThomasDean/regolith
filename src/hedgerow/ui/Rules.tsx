// How to play: short, illustrated with the game's own pieces, and every number read from the engine.
import type { ReactNode } from 'react';
import {
  ANSWER_TEXT, BIRDS, FORAGE, FORAGE_NAMES, FORAGE_PER_POINT, GIFT_TEXT, HAND_LIMIT, HOUR_NAMES, HOURS, joined, KIN_NAMES, KIN_WHO, KINS, LANE, LAYER_NAMES, LAYERS, LINK_POINTS, NO_CARDS_TEXT,
  plainName, PLANTS, points, purseText, SEASON_NAMES, START_HAND, STATIONS, TALLIES, TALLY_POINTS, TURNS, WINTER_MEAL, WINTER_TEXT, type HPlayer,
} from '../engine';
import { AwayIcon, CardsIcon, ForageIcon, HedgeScene, HourIcon, KinIcon, LayerIcon, LinkIcon, SongIcon, StoredIcon, TallyBadge } from './art';
import { picture } from './art/paths';
import { example, type Geo } from './facts';
import { Board } from './Hedge';

const Item = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => <li>{icon}<span>{children}</span></li>;

/** the bank and its plants, at a size to read: the rows above and the last two stations fall outside the frame */
const GEO: Geo = { W: 298, H: 236, cw: 88, ch: 150, gx: 8, gy: 10, x0: 9, y0: 14 - 2 * 160, foot: 62, label: 27, wide: false };

function Example() {
  const p = example(), [a, b, c] = p.hedge.slice(2 * STATIONS, 2 * STATIONS + 3).map((t) => BIRDS[t!.id]), [pa, pb, pc] = p.plants.map((id) => PLANTS[id]);
  const many = (f: typeof a.food) => purseText({ [f]: 2 }).slice(2);
  return (
    <figure className="hg-example">
      <div className="scene" style={{ height: GEO.H }} role="img" aria-label={`A ${plainName(a.id)} above a ${pa.name.toLowerCase()}, a ${plainName(b.id)} above a ${pb.name.toLowerCase()} and a ${plainName(c.id)} above a ${pc.name.toLowerCase()}`}>
        <HedgeScene hour={a.hour} season="summer" className="hg-scene" />
        <Board p={{ ...p, id: 0, name: '', color: '', cpu: null, hand: [], forage: { berry: 0, seed: 0, grub: 0 }, tallyPoints: [] } as unknown as HPlayer} g={GEO} season="summer" />
      </div>
      <ul>
        <Item icon={<LinkIcon why="food" size={20} />}>The <b>{plainName(a.id)}</b> eats {many(a.food)}, and the {pa.name.toLowerCase()} below it grows them: a <b>food</b> link.</Item>
        <Item icon={<LinkIcon why="company" size={20} />}>It likes a {a.company} next to it, and the {plainName(b.id)} is one: a <b>company</b> link. Both links: {points(2 * LINK_POINTS)}, and it sings twice.</Item>
        <Item icon={<LinkIcon why="food" size={20} on={false} />}>The <b>{plainName(b.id)}</b> eats {many(b.food)} too{b.food === a.food ? '' : ' (not the same as its neighbour)'}, but the {pb.name.toLowerCase()} grows {many(pb.grows)}. No links, so it will eat {WINTER_MEAL} forage in winter.</Item>
        <Item icon={<LinkIcon why="food" size={20} />}>The <b>{plainName(c.id)}</b> has its food. It’s a loner, so that’s the only link it can have.</Item>
      </ul>
    </figure>
  );
}

export const Rules = () => (
  <div className="hg-rules">
    <p>You each tend a stretch of hedge for one year. Bring birds to it, seat them well, set them singing, and see them through the winter. Most points wins.</p>

    <h3>On your turn, do one thing</h3>
    <ul>
      <Item icon={<CardsIcon size={26} />}><b>Lure a bird</b> from your hand into an empty space in a layer it lives in, and pay its cost. Any 2 forage can stand in for 1 you’re missing. If it does something on arrival, that happens now.</Item>
      <Item icon={<SongIcon size={26} />}><b>Call an hour.</b> You get the hour’s gift, then your birds of that hour sing, from left to right and top to bottom.</Item>
    </ul>
    <div className="hg-hours-table">
      {HOURS.map((h) => <div key={h}><span className="sky" style={{ backgroundImage: `url(${picture(`sky-${h}`)})` }}><HourIcon hour={h} size={22} /><b>{HOUR_NAMES[h]}</b></span><p>{GIFT_TEXT[h]}</p></div>)}
    </div>
    <p>{ANSWER_TEXT}. Cards come from the {LANE} face up in the lane, or unseen from the deck.</p>

    <h3>Links</h3>
    <p>A bird can have two links, and each is worth {points(LINK_POINTS)}. A bird with both <b>sings twice</b>.</p>
    <Example />

    <h3>Kins and layers</h3>
    <ul>{KINS.map((k) => <Item key={k} icon={<KinIcon kin={k} size={24} />}><b>{KIN_NAMES[k]}</b>: {KIN_WHO[k].charAt(0).toLowerCase() + KIN_WHO[k].slice(1)}</Item>)}</ul>
    <p className="hg-kins">{LAYERS.map((l) => <span key={l}><LayerIcon layer={l} size={24} />{LAYER_NAMES[l]}</span>)}{FORAGE.map((f) => <span key={f}><ForageIcon kind={f} size={24} />{FORAGE_NAMES[f]}</span>)}<span><ForageIcon kind="any" size={24} />Any kind</span></p>

    <h3>The seasons</h3>
    <p>You start with {START_HAND} cards and 1 of each forage. You each take {joined(TURNS.map((n, i) => `${n} turns in ${SEASON_NAMES[i].toLowerCase()}`))}.</p>
    <ul>
      <Item icon={<TallyBadge id={Object.keys(TALLIES)[0]} size={30} label="" />}>{joined(TALLY_POINTS.map((_, i) => SEASON_NAMES[i]))} each end with a tally, such as “{Object.values(TALLIES)[0].text.toLowerCase()}”. It scores {joined(TALLY_POINTS.map((xs, i) => `${xs.join(', ')} in ${SEASON_NAMES[i].toLowerCase()}`), 'and')} for first, second and third. If you’re level, you all get the higher score.</Item>
      <Item icon={<CardsIcon size={26} />}>After your last turn of each of those seasons, discard down to {HAND_LIMIT} cards. The lane is dealt afresh, and the first turn passes on.</Item>
    </ul>

    <h3>Winter</h3>
    <ul>
      <Item icon={<AwayIcon size={28} />}>{WINTER_TEXT}</Item>
      <Item icon={<StoredIcon size={26} />}>Birds eat what’s stored on them, or from your supply. The game feeds them in the way that leaves you the most points. A feather beside the season shows how many would go hungry now.</Item>
    </ul>

    <h3>Scoring</h3>
    <ul>
      <Item icon={<b className="pip">1</b>}>The points printed on your birds</Item>
      <Item icon={<LinkIcon why="company" size={22} />}>{points(LINK_POINTS)} for each link</Item>
      <Item icon={<StoredIcon size={22} />}>1 for each forage still stored on a bird, and 1 for every {FORAGE_PER_POINT} left in your supply</Item>
      <Item icon={<TallyBadge id={Object.keys(TALLIES)[2]} size={24} label="" />}>What you won in the tallies</Item>
      <Item icon={<HourIcon hour="dusk" size={22} />}>Birds with a year’s-end rule</Item>
    </ul>
    <p>If it’s level, most links wins, then most birds.</p>
    <p className="muted">{NO_CARDS_TEXT}.</p>
  </div>
);
