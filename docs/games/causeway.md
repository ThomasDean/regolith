# Causeway

2-4 players, 35-55 min. Texas, in the great days of rail. Rival companies lay track from the Caprock to the Gulf, throw causeways over the bays, and carry the state's mail.

## Pieces
- **Map**: Texas, 100 wide x about 108 tall units, drawn from real geography: 32 real towns placed by latitude and longitude (nudged so nothing is cramped), and 65 links **we lay out ourselves** to make a good game. Each link: two towns, `terrain`, `length` 1-5, `kind` for how it's drawn (`rail`; `trestle` where it crosses a bay or the broad half of a river; `ferry` along the Gulf). Kind never changes the rules, and `slots` 1-2 (two companies may build a double, not the same one twice).
- **Terrain is the suit**: `prairie`, `pines`, `desert`, `hills`, `coast`. A link's terrain is the country it really crosses. A few links are `open`: any one suit.
- **Regions (7)**: Panhandle, West Texas, Hill Country, North Texas, Piney Woods, Gulf Coast, South Texas. Every town is in one.
- **Works cards**: 12 of each suit and 10 `crew` (counts as any suit): 70 cards.
- **Wagons**: 3 open wagons, each starting with 2 cards face up. A wagon that's taken is reloaded with 1. At the end of every round of turns, each wagon nobody took from that round gets 1 more card, up to 4.
- **Pieces**: 32 per company.
- **Post**: public **mailbags** (from-town, to-town, points), 4 face up, from 40; and private **charters**: 4 dealt, keep at least 2, from 35.
- **Starting cards**: 4 for the first player, then 6, 7 and 8 in turn order, which evens out going first.

## Your turn: one thing
1. **Gather**: take everything in one wagon (it's reloaded with 1), or 3 cards from the deck. Hand limit 14: discard down at the end of your turn.
2. **Build** a link of length n: play n cards of its suit; crew count as any, but at least one card must be the real suit. Score at once: length 1/2/3/4/5 = 1/3/5/8/12.
3. **Prospect**: draw 3 charters, keep at least 1; the rest go under the deck.

**Mail**: after building, any face-up mailbag whose two towns your network joins is delivered: you score it and it's replaced (new bags already joined aren't delivered until your next build). Your route may cross **one link of a rival's per bag** ("running rights"): that rival scores 2. The engine uses a route that needs no rival's link if there is one; if two rivals could carry the bag, the one with fewer points is paid.
Charters are private, scored at the end: points if joined by your own links only, minus half (rounded down) if not.

## End
When someone ends a turn with 3 or fewer pieces, the day is played out and then one last full day, so everyone has the same number of turns. Then: charters; **regions** your network's largest connected part touches: 3/4/5/6/7 -> 3/6/10/15/21; and the longest continuous line (no link used twice): 8 for the leader; tied leaders each score the 8.
Parts: `links`, `mail`, `tolls`, `charters`, `regions`, `line`. Ties: most mailbags, then most cards in hand, then whoever sat later in turn order.

Rounds are "Days": `round` goes up with each full round of turns.

Options: `{ weather: boolean }` (default false). With weather, a forecast shows today's and tomorrow's: each day one terrain is **fair** (its links cost 1 card less, minimum 1) and one is **foul** (1 card more). Pieces and points don't change, open country has no weather, and neither terrain repeats from the day before.

Balance targets (3 players): 18-26 days; winner 90-140; delivered bags 3-6 each; every terrain built roughly in proportion to its share; wagons and deck both used (each 25%+ of gathers); charters kept finished 65%+ of the time by Hard.

## Engine types (names the UI relies on)
`CState extends BaseState { deck; discard; wagons: string[][] (3); taken: boolean[] (3, this round); weather: null | { fair: Terrain; foul: Terrain; next: { fair; foul } }; built: Record<linkId, (number | null)[]> (seat per slot); mail: Bag[]; bagDeck; charterDeck; active; first; lastLap: number | null (turns left once triggered); choice: null | { kind: 'charters' | 'discard'; pid; ... }; events: CEvent[] }`; players with `hand: string[]` (ids like `pines-5`, `crew-2`), `pieces`, `charters: {id, kept}[]`, `bags: string[]`, `points: Record<part, number>`.
Actions: `{t:'gather', from: 0 | 1 | 2 | 'deck'}`, `{t:'build', link, slot, cards: string[]}`, `{t:'prospect'}`, `{t:'keep', ids: string[]}`, `{t:'discard', cards: string[]}`.
Export `TOWNS` (id, name, x, y, region), `LINKS` (id, a, b, terrain, kind, length, slots, path control points), `REGIONS` (id, name, a place to letter it), `OUTLINE` (the state's outline polygon), `GULF` (the sea), `BARRIERS` (the sandy islands offshore) and `RIVERS`, `costOf(s, link)`, `bestPay(s, pid, link)` (a legal set of cards or null with the reason), `network(s, pid)`, `routeFor(s, pid, a, b)`, `missing(s, pid, a, b)` (the shortest track still to build between two towns, for a charter's progress), and geometry helpers in `map.ts` (`linkPath`, `sections`, `along`, `linkMiddle`, `linkNear`).
Hands, charters and decks are secret. The game opens with each player choosing charters in turn.

## Decided while building
- **Reload 1, draw 3** (was 2 and 2): with bigger reloads nobody ever drew from the deck. Now a wagon is worth waiting for and the deck is a fair answer to poor ones.
- **A last full day** (was one more turn each) and **a card more for each later seat**: before these, the first of three players won almost half the games; now it's about a third each (52/48 with two players, 32/23/20/25 with four).
- **Mailbags pay about a point a section** (one less from six sections up, one more if an end is El Paso, Dalhart, Brownsville or Texarkana); **charters pay a point more than their distance**, plus one for each of those corners.
- **Every terrain has 27-34 sections of single track** (open country 16), because every suit has the same number of cards.
- The map is about 12% taller than true, to fill a phone. Lufkin, not Nacogdoches, because the name has to fit.

## Look
A hand-painted relief map of Texas in golden light: red Caprock canyons and high plains, desert mountains out west, limestone hills and green rivers, blackland prairie, deep pine woods, barrier islands and a luminous Gulf; engraved lettering, a compass and a title cartouche of our own. Built links are proper track, trestle and ferry lines in the company's colour and pattern (each company also has its own dash pattern and badge). Travel-poster boldness for the cards, one landscape per suit. No real railroad names, liveries or logos.

## Phone layout
The map fills the screen between the bar and the dock; pinch to zoom, drag to pan, double-tap to zoom to a spot, and a button to fit. Labels stay readable at every zoom (scale-aware). Links are easy to tap (fat invisible hit areas, nearest wins). Tapping a link opens a small card: towns, terrain, length, the cards you'd play, points and any mail it would deliver, with Build. Mailbags sit as tags along the top and pulse their two towns when touched; charters are behind a tab in the dock, each showing what's still missing. Dock: your hand stacked by suit with counts, the three wagons with their loads, the deck, and Prospect. Links you could build right now are lit. Rivals as chips above: pieces, cards, bags, points.
Signature motion: cards travel from a wagon to the hand; track lays itself sleeper by sleeper; a little engine, or a ferry, runs the route with the mailbag when it's delivered.
