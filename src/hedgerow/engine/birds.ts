// The 60 birds and 9 plants. Real birds of European hedges, orchards, farmland and lanes; every
// number, ability and field note here is our own.
import type { Ability, Bird, Cost, Effect, EndRule, Forage, Hour, Kin, Layer, Plant } from './types';

const LAYER: Record<string, Layer> = { C: 'crown', T: 'thicket', B: 'bank' };
const PAY: Record<string, Forage | 'any'> = { b: 'berry', s: 'seed', g: 'grub', '*': 'any' };
const costOf = (code: string): Cost => {
  const c: Cost = {};
  for (const x of code) c[PAY[x]] = (c[PAY[x]] ?? 0) + 1;
  return c;
};

const ANY: Forage[] = ['berry', 'seed', 'grub'];
const wake = (e: Effect): Ability => ({ on: 'wake', do: e });
const arrive = (e: Effect): Ability => ({ on: 'arrive', do: e });
const end = (rule: EndRule): Ability => ({ on: 'end', rule });
const gain = (of: Forage[] = ANY, n = 1): Effect => ({ k: 'gain', of, n });
const draw = (n = 1): Effect => ({ k: 'draw', n });
const store = (n = 1): Effect => ({ k: 'store', n });
const near = (kin: Kin, ...of: Forage[]): Effect => ({ k: 'near', kin, of: of.length ? of : ANY });
const perLink = (...of: Forage[]): Effect => ({ k: 'perLink', of: of.length ? of : ANY });
const swap = (to: Forage): Effect => ({ k: 'swap', to });
const all = (what: Forage | 'card'): Effect => ({ k: 'all', what });
const COPY: Effect = { k: 'copy' };

/** layers: C crown, T thicket, B bank. cost: b berry, s seed, g grub, * any. */
type Row = [id: string, name: string, kin: Kin, layers: string, food: Forage, company: Kin | null, points: number, cost: string, ability: Ability, note: string];

const ROWS: Record<Hour, Row[]> = {
  dawn: [
    ['wren', 'Wren', 'singer', 'TB', 'grub', null, 3, 'g*', wake(draw()), 'Weighs about as much as a coin, yet its song can fill a whole lane.'],
    ['blackbird', 'Blackbird', 'singer', 'TB', 'berry', 'singer', 2, 'bg**', wake(gain(['berry', 'grub'])), 'Tilts its head at damp grass, then tugs out the worm it has noticed.'],
    ['song-thrush', 'Song thrush', 'singer', 'C', 'berry', 'singer', 0, 'bgg*', wake(perLink('grub')), 'Keeps a favourite stone for smashing snails, ringed with broken shells.'],
    ['redstart', 'Redstart', 'singer', 'CT', 'grub', 'climber', 3, 'ggg*', arrive(draw(2)), 'Its name is old English for red tail, and that tail is hardly ever still.'],
    ['dunnock', 'Dunnock', 'singer', 'TB', 'seed', 'finch', 1, 's*', wake(gain(['seed', 'grub'])), 'Creeps along the hedge foot like a mouse, flicking its wings as it goes.'],
    ['yellowhammer', 'Yellowhammer', 'finch', 'B', 'seed', 'finch', 1, 'ss', wake(swap('seed')), 'Its eggs look scribbled on, as if someone had been trying out a pen.'],
    ['chaffinch', 'Chaffinch', 'finch', 'CT', 'seed', 'finch', 1, 'ss*', wake(near('finch', 'seed')), 'Chicks learn the song by listening, so each region has its own accent.'],
    ['corn-bunting', 'Corn bunting', 'finch', 'B', 'seed', 'strider', 0, 'sss*', end({ k: 'layer', layer: 'bank', pts: 1 }), 'Sings a short rattle from a post, like someone shaking a bunch of keys.'],
    ['cirl-bunting', 'Cirl bunting', 'finch', 'T', 'seed', null, 3, 'ss*', arrive(gain(['berry', 'seed'], 2)), 'Needs weedy winter stubble beside thick hedges, and rarely strays far.'],
    ['great-tit', 'Great tit', 'climber', 'CT', 'seed', 'finch', 1, 's*', wake(COPY), 'Has so many calls that birdwatchers blame it for any they can’t place.'],
    ['great-spotted-woodpecker', 'Great spotted woodpecker', 'climber', 'C', 'seed', null, 4, 'sg*', wake(store()), 'Drums on a dead branch so fast that the blows blur into one sound.'],
    ['lesser-spotted-woodpecker', 'Lesser spotted woodpecker', 'climber', 'C', 'grub', 'climber', 2, 'gg*', end({ k: 'kin', kin: 'climber', pts: 1 }), 'Hardly bigger than a sparrow, it works twigs too thin for its cousins.'],
    ['coal-tit', 'Coal tit', 'climber', 'C', 'seed', 'climber', 0, 'ss*', wake(store()), 'Hides seeds one at a time in autumn, and remembers where it put them.'],
    ['wryneck', 'Wryneck', 'climber', 'B', 'grub', null, 4, 'gg**', arrive(gain(ANY, 2)), 'Writhes its neck and hisses like a snake if something disturbs its nest.'],
    ['rook', 'Rook', 'strider', 'CB', 'grub', 'strider', 2, 'gg*', wake(gain(['grub'])), 'Digs in pasture for grubs; you can tell the adults by their bare, pale faces.'],
    ['woodpigeon', 'Woodpigeon', 'strider', 'T', 'berry', 'hunter', 2, 'bbb*', end({ k: 'links', per: 4 }), 'Feeds its chicks on a rich milk that both parents make in their throats.'],
    ['pheasant', 'Pheasant', 'strider', 'B', 'berry', null, 4, 'bss*', arrive(all('seed')), 'The cock gives a double crow like a rusty hinge, then whirrs his wings.'],
    ['hoopoe', 'Hoopoe', 'strider', 'B', 'grub', 'climber', 1, 'gg*', end({ k: 'kins', pts: 1 }), 'Fans out its crest as it lands, and is named after its own call.'],
    ['sparrowhawk', 'Sparrowhawk', 'hunter', 'T', 'berry', null, 4, 'bgg*', end({ k: 'kin', kin: 'finch', pts: 1 }), 'Skims low beside a hedge, then flips over it to surprise birds at the berries.'],
    ['great-grey-shrike', 'Great grey shrike', 'hunter', 'C', 'grub', 'finch', 2, 'ggg*', end({ k: 'hour', hour: 'dawn', pts: 1 }), 'Sits up on the topmost twig in winter, and can hover like a kestrel.'],
  ],
  day: [
    ['whitethroat', 'Whitethroat', 'singer', 'T', 'berry', 'finch', 3, 'bbb*', arrive(draw(2)), 'Fattens on blackberries before crossing the Sahara for the winter.'],
    ['chiffchaff', 'Chiffchaff', 'singer', 'C', 'grub', 'climber', 1, 'g', wake(swap('grub')), 'Sings its own name over and over, from the first mild days of March.'],
    ['waxwing', 'Waxwing', 'singer', 'C', 'berry', 'singer', 4, 'bbb*', arrive(all('berry')), 'Pours south in winter flocks when the northern berry crop fails.'],
    ['blackcap', 'Blackcap', 'singer', 'T', 'berry', null, 3, 'b*', arrive(gain(ANY, 2)), 'Feasts on ivy berries. Only his cap is black; hers is chestnut brown.'],
    ['goldfinch', 'Goldfinch', 'finch', 'C', 'seed', 'finch', 1, 'sss*', wake(store()), 'Its fine, pointed bill can tweeze seeds from deep in a teasel head.'],
    ['bullfinch', 'Bullfinch', 'finch', 'T', 'berry', null, 4, 'bbs*', arrive(store(2)), 'Pairs stay close all year, keeping in touch with a low, sad whistle.'],
    ['greenfinch', 'Greenfinch', 'finch', 'CT', 'berry', 'finch', 2, 'bb', wake(swap('berry')), 'Splits rose hips for the seeds inside, and lets the red flesh drop.'],
    ['linnet', 'Linnet', 'finch', 'T', 'seed', 'singer', 2, 'sss*', wake(draw()), 'Raises its chicks almost wholly on seeds, when most finches turn to insects.'],
    ['house-sparrow', 'House sparrow', 'finch', 'T', 'seed', 'finch', 1, 'ss*', end({ k: 'beside', pts: 1 }), 'Bathes in dust as gladly as in water, and likes company for both.'],
    ['blue-tit', 'Blue tit', 'climber', 'CT', 'grub', 'climber', 1, 'g*', wake(gain(['seed', 'grub'])), 'One brood can get through ten thousand caterpillars before it leaves home.'],
    ['nuthatch', 'Nuthatch', 'climber', 'C', 'seed', 'climber', 2, 'ss*', arrive(store(2)), 'Walks down trunks head first, and wedges nuts in bark to hammer them open.'],
    ['green-woodpecker', 'Green woodpecker', 'climber', 'B', 'grub', null, 4, 'ggg*', wake(gain(['grub', 'seed'])), 'Laps up ants with a tongue so long that it wraps around its skull.'],
    ['marsh-tit', 'Marsh tit', 'climber', 'T', 'berry', null, 3, 'b*', wake(store()), 'A pair holds the same patch all year round, and hides food all over it.'],
    ['jay', 'Jay', 'strider', 'C', 'seed', 'hunter', 2, 'ss*', wake(COPY), 'Buries acorns by the thousand each autumn; the forgotten ones become oaks.'],
    ['turtle-dove', 'Turtle dove', 'strider', 'T', 'seed', 'singer', 1, 'ss*', end({ k: 'hour', hour: 'day', pts: 1 }), 'Purrs from deep in a thorn bush, home from a winter south of the Sahara.'],
    ['collared-dove', 'Collared dove', 'strider', 'B', 'seed', 'strider', 3, 's**', arrive(draw()), 'Spread by itself right across Europe in less than a hundred years.'],
    ['kestrel', 'Kestrel', 'hunter', 'C', 'grub', 'strider', 1, 'gg*', end({ k: 'layer', layer: 'crown', pts: 1 }), 'Hangs on the wind with its head quite still, and often nests in an old crow’s nest.'],
    ['buzzard', 'Buzzard', 'hunter', 'CB', 'grub', 'strider', 4, 'gg**', wake(draw()), 'For all its size, it is often seen plodding over wet fields after worms.'],
    ['red-kite', 'Red kite', 'hunter', 'C', 'grub', 'hunter', 1, 'gg**', end({ k: 'both', pts: 1 }), 'Steers with its forked tail, and lines its nest with rags and stolen scraps.'],
    ['red-backed-shrike', 'Red-backed shrike', 'hunter', 'T', 'grub', null, 3, 'gg', wake(store()), 'Spikes beetles and lizards on thorns, to come back for later.'],
  ],
  dusk: [
    ['robin', 'Robin', 'singer', 'TB', 'berry', null, 3, 'b*', wake(all('grub')), 'Sings all winter long to hold its patch, hens as well as cocks.'],
    ['nightingale', 'Nightingale', 'singer', 'T', 'grub', null, 4, 'gg**', arrive(all('card')), 'Nests low in dense scrub, and sings on through the small hours of May.'],
    ['redwing', 'Redwing', 'singer', 'B', 'berry', 'singer', 3, 'bb*', wake(near('singer', 'berry')), 'Crosses the North Sea in the dark; you can hear thin calls pass overhead.'],
    ['fieldfare', 'Fieldfare', 'singer', 'CB', 'berry', 'hunter', 2, 'bb**', end({ k: 'kin', kin: 'singer', pts: 1 }), 'A nesting flock dives at raiders together, and spatters them with droppings.'],
    ['brambling', 'Brambling', 'finch', 'B', 'seed', 'finch', 2, 'ss**', arrive(gain(ANY, 2)), 'Comes south for fallen beech nuts, now and then in flocks of millions.'],
    ['tree-sparrow', 'Tree sparrow', 'finch', 'CT', 'seed', 'climber', 1, 's*', arrive(gain(['berry', 'seed'], 2)), 'Both sexes wear a chestnut cap, and a black spot on each white cheek.'],
    ['hawfinch', 'Hawfinch', 'finch', 'T', 'berry', null, 4, 'bss*', arrive(store(2)), 'Its great bill presses hard enough to crack a cherry stone.'],
    ['long-tailed-tit', 'Long-tailed tit', 'climber', 'T', 'grub', 'climber', 1, 'gg**', wake(near('climber', 'seed', 'grub')), 'Binds its nest with spider silk, so it can stretch as the chicks grow.'],
    ['treecreeper', 'Treecreeper', 'climber', 'C', 'grub', 'climber', 2, 'g*', arrive(store(2)), 'Spirals up one trunk like a mouse, then flies down to the foot of the next.'],
    ['goldcrest', 'Goldcrest', 'climber', 'C', 'grub', 'climber', 2, 'g*', arrive(store()), 'Lighter than two sheets of paper, it must eat almost all day in winter.'],
    ['jackdaw', 'Jackdaw', 'strider', 'CB', 'grub', 'strider', 1, 'gg*', wake(draw()), 'Pairs stay side by side for life, even in the middle of a noisy flock.'],
    ['woodcock', 'Woodcock', 'strider', 'B', 'grub', null, 4, 'ggg*', arrive(draw(2)), 'Its eyes sit so far back that it can see all round without turning its head.'],
    ['quail', 'Quail', 'strider', 'B', 'seed', null, 2, 'ss*', end({ k: 'hour', hour: 'dusk', pts: 1 }), 'Heard far more than seen: three quick notes from somewhere in the corn.'],
    ['grey-partridge', 'Grey partridge', 'strider', 'B', 'seed', 'strider', 2, 'ss*', end({ k: 'kin', kin: 'strider', pts: 1 }), 'Families sleep on open ground in a ring, every head facing outwards.'],
    ['magpie', 'Magpie', 'strider', 'T', 'berry', null, 2, 'bb', end({ k: 'layer', layer: 'thicket', pts: 1 }), 'Builds a dome of thorny sticks over its nest, to keep other thieves out.'],
    ['barn-owl', 'Barn owl', 'hunter', 'B', 'seed', 'hunter', 4, 'sgg*', arrive(store(2)), 'Hears a vole nibbling seed in the dark, and flies too softly to be heard.'],
    ['tawny-owl', 'Tawny owl', 'hunter', 'C', 'grub', null, 4, 'gg**', arrive(store(3)), 'The famous two-part hoot is often two owls: one calls, another answers.'],
    ['little-owl', 'Little owl', 'hunter', 'B', 'grub', null, 4, 'gg', wake(gain(['grub'])), 'Bobs up and down when it is worried, and chases beetles on foot.'],
    ['long-eared-owl', 'Long-eared owl', 'hunter', 'T', 'berry', 'strider', 3, 'bg*', wake(COPY), 'Those ears are only feathers. By day it sits in a thorn bush, stretched thin.'],
    ['hobby', 'Hobby', 'hunter', 'C', 'grub', 'strider', 4, 'gg**', arrive(gain(['grub'], 3)), 'Catches dragonflies in its feet and eats them without landing.'],
  ],
};

export const BIRDS: Record<string, Bird> = Object.fromEntries((Object.keys(ROWS) as Hour[]).flatMap((hour) => ROWS[hour].map(
  ([id, name, kin, layers, food, company, points, cost, ability, note]) => [id, { id, name, kin, hour, layers: [...layers].map((x) => LAYER[x]), cost: costOf(cost), points, food, company, ability, note }],
)));
export const DECK: string[] = Object.keys(BIRDS);

/** The hedge foot. A plant feeds every space above it. */
export const PLANTS: Record<string, Plant> = Object.fromEntries(([
  ['hawthorn', 'Hawthorn', 'berry', 'Its red haws feed thrushes until long after the leaves have gone.'],
  ['bramble', 'Bramble', 'berry', 'Flowers and ripe fruit often share one stem in late summer.'],
  ['dog-rose', 'Dog rose', 'berry', 'Scrambles up its neighbours on hooked thorns to reach the light.'],
  ['hazel', 'Hazel', 'seed', 'Hangs out its catkins in the cold, weeks before its leaves open.'],
  ['field-maple', 'Field maple', 'seed', 'Sends off its seeds in pairs, spinning on straight, level wings.'],
  ['teasel', 'Teasel', 'seed', 'The dead heads stand all winter, still offering seed to finches.'],
  ['nettle', 'Nettle', 'grub', 'Its stings keep off cattle, but not the caterpillars of butterflies.'],
  ['ivy', 'Ivy', 'grub', 'Flowers in autumn, when there is little else for insects to visit.'],
  ['oak', 'Oak', 'grub', 'Feeds more kinds of insect than almost any other tree in Europe.'],
] as [string, string, Forage, string][]).map(([id, name, grows, note]) => [id, { id, name, grows, note }]));
