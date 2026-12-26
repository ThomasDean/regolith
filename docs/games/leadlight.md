# Leadlight

2-4 players, 25-40 min. Glasswrights race to glaze a rose window before the feast day. Draw coloured glass from the kilns, set panes, and make the joints between them sing.

## Pieces
- **Glass colours (5)** plus clear: `amber` (sun), `rose` (petal), `cobalt` (wave), `moss` (leaf), `violet` (star), `clear` (diamond). The symbol is etched on every piece. Clear pays for any colour.
- **Window**: each player has the same 19 panes, a hexagon of hexagons (axial q,r with radius 2). A pane may be glazed in any colour. Its **weight** is how many shards it takes: centre 4, the six panes around it 3, and the outer twelve alternate 1 and 2 going round.
- **Joints**: the 24 points inside the window where three panes meet.
- **Kilns**: 4, 5 or 6 lit, for 2, 3 or 4 players (players + 2), so that small games still have kilns worth choosing between.
- **Offcuts bin**: shared, holds up to 6 shards, face up.
- **Commissions**: 4 face up per game out of 16: one modest, two proud, one grand.
- **Start**: the first player is chosen by chance. Everyone else starts with 1 clear shard from the bag, which makes up for going later. No other glass to begin with.

## A firing (round). There are 5.
Fill: draw `5 x players` shards from the bag (26 of each colour and 10 clear; when it runs out mid-draw, spent glass goes back in and drawing carries on) and deal them over the kilns as evenly as possible. Put `players + 1` more from the bag in the offcuts bin, up to its limit.

Turns go clockwise from the first player. On your turn do **one** thing:
1. **Draw glass.** Choose any kiln and take **all the shards of one colour** there, plus any clear shards there. The rest stay in that kiln for later turns. (Clear can be asked for by itself only when nothing else is there.) If you emptied the kiln you also take 1 shard of your choice from the offcuts bin, if there is one.
2. **Glaze a pane.** Pick an empty pane, which must touch a glazed one after your first, and a colour. Pay its weight in shards of that colour (clear counts, but at least one must be the real colour). Score **1 point per point of weight**, then every joint this pane completes:
   - all three the same colour: an **ember**, 4 points
   - three different colours: a **prism**, 3 points
   - two and one: **dull**, no points, but take 1 shard of your choice from the offcuts bin if there is one (automatic when there is no choice)
3. **Bank the fires** (pass): only once all the kilns are empty. You're out for this firing, and keep 4 shards of your choice; any beyond that crack (1 point lost each, never taking your score below 0, into spent glass).

When the kilns are empty, players keep taking turns, glazing or passing, until all have passed. The player who emptied the last kiln goes first next firing.

The game ends after the fifth firing, or at the end of a firing in which someone finished all 19 panes.

### Settled along the way
- **Nobody waits for nothing**: a player with nothing they could do is passed for automatically. That is someone with no pane they can pay for once the kilns are empty, or with a finished window at any time.
- **Keeping glass is decided as you pass**, not when everyone is done: nothing can change your rack in between, and nobody has to come back for it. It's automatic when the shards are all one kind, and in the last firing, when what's kept will never be used (extras still crack).
- **Offcuts** can't be declined. Several dull joints from one pane take one shard each, one at a time. It's automatic when there are no more shards than you're owed, or they're all alike.
- **Nothing is hidden** but the order glass comes out of the bag: racks, bin, and what's left in the bag are open. Undo stops at a new firing.
- **Fields and finish score as you go**, so the running total is always what you'd end with. The order after glazing is: weight, joints, field, commissions, offcuts.

## Commissions
Public goals about pattern, checked straight after glazing. The first player to meet one scores the big number, everyone after the small one: **modest 6/3, proud 8/4, grand 12/6**. One pane can meet several. Each is named like an order from a client. The full set, with each rule in full, is in `engine/commissions.ts`:
- Modest: the Lamplighter's Ladder (a line of five through the centre), the Clockmaker's Dial (rim panes at 12, 3, 6 and 9), the Fruitseller's Awning (two rim panes in each of four colours), the Surveyor's Six Stakes (all corners), the Gatekeeper's Archway (eight in a row round the rim), the Spice Merchant's Scales (two embers and two prisms).
- Proud: the Harbourmaster's Lantern (centre and ring), the Quilter's Sampler (each colour twice), the Blacksmith's Hearth (four embers), the Ferrywoman's River (six of a colour in one patch), the Stargazer's Almanac (seven prisms).
- Grand: the Miller's Great Wheel (the whole rim), the Beekeeper's Whole Harvest (eight of a colour), the Twin Sisters' Doorway (four mirrored pairs), the Dancing Master's Ribbon (five colours in a row round the rim), the Bellringer's Candle (two embers touching the centre).

## End
**Fields**: for each colour, your largest connected group of 3 or more panes scores 1 point a pane, and 6 more if you have a field in at least four colours. +1 per glazed pane beyond 12. Shards left over score nothing. Ties: fewer shards left, then earlier in the last firing's turn order.
Score `parts`: `panes`, `embers`, `prisms`, `fields`, `commissions`, `finish`, `cracks` (negative).

Options: `{ commissions: boolean }` (default true).

Balance targets (3 players): winner 75-110; 14-18 panes glazed; embers, prisms, fields and commissions each worth pursuing (each 10-35% of a winning score); at least a third of dulls taken on purpose by Hard. Tune numbers if simulations say so, and update this file.

Measured with the first, one-move-ahead CPU (`npx tsx scripts/leadlight-sim.ts hard,hard,hard 250`): winner 100 (96 with two players, 102 with four), 15.5 panes, about 41 actions a player. Shares of a winning score with three: panes 34%, prisms 21%, embers 17%, commissions 16%, fields 9%, finish 4%. Two things to recheck once Hard is stronger: fields sit just under target, and 27% of dull joints pay an offcut, because emptied kilns usually get to the bin first. Prisms score 3 and not 2 because a dull joint that pays an offcut is worth about 2.

## Engine types (names the UI relies on)
`LState extends BaseState { kilns: Glass[][]; bag: Counts; spent: Counts; bin: Glass[]; commissions: { id; doneBy: number[] }[]; active: number; first: number; emptied: number | null; choice: null | { kind: 'offcut' | 'keep'; pid; left: number }; events: LEvent[] }`, players with `glass: Record<Glass, number>`, `window: (Colour|null)[]` (19), `passed`, `points: Record<part, number>`.
Actions: `{t:'draw', kiln, colour}`, `{t:'glaze', pane, colour, clear: number}` (how many clears to spend), `{t:'pass'}`, `{t:'offcut', glass}`, `{t:'keep', glass: Glass[]}`.
Export geometry from `engine/window.ts`: `PANES` (q, r, weight), `JOINTS` (three pane ids each), `NEIGHBOURS`, and `preview(s, pid, pane, colour)` giving cost, points and what each joint becomes (and why not, when it can't be done).

## Look
Night workshop: soot-dark slate and iron with molten light. Glass is the hero: luminous, textured, uneven, with lead cames between panes, and light that spills onto the table as the window fills. Kilns glow. Embers burn warm gold at the joint; prisms throw a small spectrum. Tokens: `--k-bg` near-black blue-green slate, accent molten amber. Display type should feel like carved or cast lettering; self-host one font from `@fontsource` only if already installable, else use good system serif stacks.

## Phone layout
Top: rivals' chips, each with a tiny live window. Middle: your rose window, as large as the width allows. Below: the 4 to 6 kilns in one row or two rows, all visible, within thumb reach; tap a colour in a kiln to see exactly what you would take. Bottom: your shards, as a rack of 6 colours with counts; tap a colour to light the panes you can afford, tap a pane to preview, confirm. Commissions: four small seals that open into a sheet and light when met.
Signature motion: shards arc from kiln to rack, an emptied kiln goes dark, the pane is laid and light sweeps through it, joints flare.
