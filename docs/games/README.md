# Building a kit game: read this first

Three new games share one kit (`src/kit`). Each game adds only `src/<game>/engine`, `src/<game>/ui` and `public/art/<game>`.

**These are original games.** Leadlight, Hedgerow and Causeway belong to familiar genres (tile drafting, wildlife engine building, route building), but every rule text, card, number, name, map, layout and picture is our own. Do not look up, recall or copy cards, card text, boards, maps, place names, scoring tables, characters, logos or artwork from any published game, and don't steer a design toward one. If something you're making starts to resemble a published game's component, change it. Never name a published game in code, comments, art or on screen. Real species names, real geography (town names, coastlines, rivers) and general facts are fine; write any fact in your own words, and lay out every link and number ourselves.

## Who plays, and where
One family and their friends, mostly on iPhones in portrait, often online with hours between turns. They come back to a game cold, so the screen must say what changed, whose turn it is and what they can do. Design at 390x844 first; check 360x640 and 430x932; then make 1280x800 good.

## The kit
- `src/kit/engine.ts`: the `GameEngine` contract, seeded `random/randInt/shuffle` (the only chance allowed in an engine), `log`, `forfeitSeat`. Read the comments; `tests/kit.test.ts` enforces them for every game.
- `src/kit/ui/types.ts`: `GameUi` and `TableProps`. `src/<game>/ui/App.tsx` default-exports `kitApp(ui)`.
- `src/kit/ui/GameScreen.tsx` already gives: top bar with round and status, menu (rules, log, seats, forfeit, speed), undo, pass-the-device curtain, errors, final scores. Don't rebuild these. The table gets everything below a ~52px bar and **must not scroll as a page**.
- `src/kit/ui/Sheet.tsx`: bottom sheet. `src/kit/ui/motion.ts`: `fly`, `pop`, `buzz`, `useCount`, `EASE`, `reducedMotion`.
- `kit.css`: set the `--k-*` tokens on `.<game>`; use `.kg-btn`, `.kg-seg` and friends.

## Engine rules
- Pure TypeScript, no DOM, no Date, no Math.random. State is plain JSON (no undefined-vs-missing surprises, no Map/Set), under 60 kB.
- `engine/index.ts` exports `engine`. `engine/types.ts` holds state, actions, constants. `engine/game.ts` the rules. `engine/cpu.ts` the CPU. `import type` across to UI is fine; UI never mutates state.
- Every action validates fully before changing anything, and throws `new Error('…')` in plain words a player can act on.
- One decider at a time. Everything another player gains on your turn is automatic (no waiting on a sleeping friend).
- `s.events`: the engine overwrites this list on every applied action with what just happened, in order, as small typed records with enough detail to animate (who, what, from where, to where, points). It is the UI's only source for animation. It must respect `view` (no hidden cards leaked).
- `legal()` lists every legal action. If a payment has many equivalent forms, list one sensible payment per target and let `applyMut` accept any valid one.
- `s.turn` goes up by one per applied action.

## UI rules
- Everything reachable by thumb; tap targets at least 44px; text at least 12px, body 15px+. No hover-only information. Long-press is only ever a shortcut.
- One primary place, always visible (the board), with other things docked or one tap/swipe away. Rivals are always visible as compact chips with score and the 2 numbers that matter; tapping one shows their board; swipe left/right moves between players' boards.
- Choose, preview, confirm: tapping a piece selects it and lights up every legal target; the preview shows the exact cost and points; a clear confirm bar commits. Never commit an irreversible move on the first tap. Illegal things explain why when tapped.
- Tasteful motion: things that change hands travel (`fly`), scores count up, 200-600 ms, never blocks input for more than ~600 ms, never loops distractingly, all off under `prefers-reduced-motion`. A CPU's move must read clearly within `pace`.
- Colour is never the only signal: each colour, suit or kind also has its own shape or symbol.
- Animate transform and opacity only. Keep it at 60fps on a phone: no giant SVG filters on moving things.
- `aria-label`s on every control; `role="status"` text for what just happened.

## Art rules
- Original, rich and cohesive. Two tools: rendered pictures (write a generator in `art/<game>/`, C with gcc or Python with numpy/Pillow, like `art/`; output WebP to `public/art/<game>/`, committed), and SVG React components in `src/<game>/ui/art/` for anything that must be crisp, recoloured or animated.
- Budget per game: 2.5 MB of images in total, no single picture over 160 kB, nothing on the menu over 120 kB. Reference as `${import.meta.env.BASE_URL}art/<game>/x.webp`, always with width/height and a plain fallback behind it.
- Judge your work by looking at it: render contact sheets and screenshots, at the size it'll be seen on a phone, and iterate until it's genuinely good. No emoji as art. No gradients-and-blobs filler.

## Working alongside others
Several agents share this checkout. Touch only the files your task names. Don't run git commands that change anything (no commit, stash, checkout, reset). Don't edit `src/kit`, `src/shell` or another game; if the kit needs a change, say so in your report. The box has 2 cores: run only your own tests (`npx vitest run tests/<game>*.test.ts`), check types with `npx tsc -p tsconfig.app.json --noEmit | grep src/<game>`, use one browser at a time (`playwright`'s `chromium.launch()` works), and give a dev server its own port with `npx vite --port N --strictPort`, stopping only the one you started.
