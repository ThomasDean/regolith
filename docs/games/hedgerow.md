# Hedgerow

2-4 players, 40-60 min. You each tend a stretch of hedge through one year. Lure birds into it, call the hours to set them singing, seat them by good food and good company, and see them through the winter.

## Pieces
- **Hedge**: each player has a grid of 3 layers by 5 stations: `crown` (top), `thicket`, `bank` (bottom). One bird per space.
- **Forage (3)**: `berry`, `seed`, `grub`. **Any** means your choice.
- **Birds**: 60 cards, real birds of European hedges, orchards, farmland and lanes. Each has: name, a one-line original field note, `layers` it can live in (1-2), `hour` (`dawn`, `day`, `dusk`), `cost` (0-4 forage), `points` (0-7), `kin` (`singer`: thrushes, warblers, wrens; `finch`: finches, buntings, sparrows; `climber`: tits, woodpeckers, treecreepers; `strider`: crows, pigeons, gamebirds; `hunter`: hawks, owls, shrikes), `food` (one forage it feeds on; for a hunter, what draws its prey), `company` (a kin it likes beside it, or null: about a third are loners, who can only ever have one link) and one `ability`.
- **Plants**: 5 along the hedge foot, one under each station, dealt at the start: each grows one forage (hawthorn berry, bramble berry, dog rose berry, hazel seed, field maple seed, teasel seed, nettle grub, ivy grub, oak grub: nine in all). The game draws five, one or two for each forage; every player has the same five, each in their own order. A plant feeds every space in its station.

## Links
A bird has up to two links: **food** (its station's plant grows its `food`) and **company** (a bird of the kin it likes is next to it: up, down, left or right). Links are recomputed whenever the hedge changes and drawn as glowing threads.

## The year
Four seasons: spring 6 turns each, summer 6, autumn 5, winter 4. Start with 5 birds in hand and 1 of each forage; everyone but the first player gets 1 more berry, which evens out going first. The **lane** shows 4 birds face up; a bird taken is replaced at once, and each new season sweeps the lane and deals a new one. When the deck runs out the discards become a new one; if there are no birds left at all (common late in a 4-player year), take 1 forage of any kind for each one you can't draw. Hand limit 8: you discard down to it at the end of your own last turn of spring, summer and autumn (so nobody waits on a sleeping friend). The first turn of each season passes to the next player.

On your turn do one:
1. **Lure** a bird from your hand: pay its cost, put it in an empty space in one of its layers. Any two forage can stand in for one. An `arrive` ability happens now.
2. **Call an hour**, any of the three. You get the hour's gift, then every bird of yours of that hour sings: its `wake` ability happens, left to right, top to bottom. A bird with **both** links sings twice.
   - `dawn`: draw 2 birds, each from the lane or the deck.
   - `day`: take 3 forage of any kinds (one choice: all three at once).
   - `dusk`: take 1 forage of any kind, and store 1 forage from the common stock on each of 2 different birds of yours (on all of them if you have 2 or fewer).
   **Answering call**: each rival with a bird of that hour takes 1 forage of the kind grown by the plant under their first such bird (reading order, whatever its ability). It's automatic.
Choices are the active player's only, asked one at a time.

**Abilities** are data, from a small set of verbs the CPU and UI can read: gain forage; draw; store; gain per neighbour of a kin; gain per link; swap one forage for two; copy a neighbour's song as its own (any hour's, but never another copier's); everyone gains and you gain one more. Each card has `wake`, `arrive` or an `end` scoring rule. Text is generated from the data in one place (`abilityText`). No eggs, nests-as-capacity, dice, tucked cards or habitat rows: hours wake birds wherever they sit, and position matters only through links.

**Season's tally**: at the end of spring, summer and autumn one public tally, drawn from about 10, scores 1st/2nd/3rd 5/3/1 (6/3/1 in summer, 7/4/2 in autumn); tied players each get the higher value. A count of 0 scores nothing. The ten: most links, most birds with both links, most birds, most singers, most finches and climbers, most dawn birds, most dusk birds, most points printed on birds, most forage (supply and stored), most birds in the crown.

**Winter**: when the year ends, each bird eats **2 forage, less 1 for each of its links**, from what's stored on it or from your supply. Any you can't feed **fly south** and score half their printed points, rounded down. The engine feeds the hedge in whatever way leaves the player most points; `winterPlan(player)` shows how it would go right now. (The first version, 1 forage for a bird with no links, cost players 0.2 points a game: winter never happened.)

## End
Parts: `birds` (printed points after winter), `links` (2 per link, birds flown south included), `stores` (stored forage left, plus 1 per 3 leftover forage), `tallies`, `endings` (end rules). Ties: most links, then most birds.

Options: `{ gentle: boolean }`: no bird flies south (default false).

Balance targets (3 players): winner 75-110; 11-14 birds; 10-16 links; each hour 25-42% of calls; winter costs the typical player 1-5 points; no card's win-rate-when-played outside 0.7-1.35x average. `npx tsx scripts/hedgerow-sim.ts 600 3 normal birds` prints all of these.

## Engine types (names the UI relies on)
`HState extends BaseState { deck: string[]; discard: string[]; lane: string[]; lastHour: Hour | null; tallies: string[]; turnsLeft: number (per player, this season); active; first; queue: Task[]; choice: Choice | null; events: HEvent[] }`; players with `hand: string[]`, `forage: Record<Forage, number>`, `hedge: (null | { id: string; stored: number; away?: boolean })[]` (15, index = layer*5 + station), `plants: string[]` (5), `tallyPoints: number[]`.
Actions: `{t:'lure', card, space, pay: Partial<Record<Forage, number>>}`, `{t:'call', hour}`, `{t:'answer', choice: number | null}` over `choice.options`, `{t:'discard', card}` at season's end.
Export `BIRDS` (record by id), `PLANTS`, `links(player)` (list of {space, why: 'food' | 'company', from: space | 'plant'}), `previewLure(s, pid, card, space)` (links made for it and its neighbours, points), `autoPay`, `abilityText`, `whyNot`.
Hands are secret: `view` hides rivals' hands and the deck.

## Look
A naturalist's painted sketchbook at the turn of light. The whole scene is lit by the last hour called: rose dawn, clear day, amber dusk; and the season changes the hedge (blossom, full leaf, berries, frost). The birds are this game's heart: all 60 painted with real character, accurate silhouette, plumage and posture, each its own recognisable picture and our own drawing. Paper texture, ink line, gouache colour. Links glow like gossamer.

## Phone layout
The hedge fills the screen's width: 5 stations by 3 layers, portrait cards about 70px wide showing picture, hour mark, link state and points; plants along the foot; ground and sky behind lit by the hour. Above it, rivals' chips (score, birds, links). Below, a dock: three big hour buttons (each showing what you'd get and how many of your birds would sing), and your hand as a peeking fan that pulls up into a tall sheet of large readable cards with a "can afford" filter. Tap a card to read it large; "Lure" lights the spaces it can go, each previewing the links it would make.
Signature motion: the light changes when an hour is called; birds sing in sequence with their gains floating to your stores; threads draw themselves; at season's turn the hedge changes dress; at year's end frost creeps in and unfed birds fly off south.
