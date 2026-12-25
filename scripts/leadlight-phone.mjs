// Leadlight on a phone: plays whole games against Easy CPUs with real taps, trying each way of
// drawing, glazing, taking offcuts and banking, and looking at rivals, commissions, scores and the
// recap on the way. Fails on a page error, a stall, a control that's off screen, covered or under
// 44px, text that's cut off, a page that scrolls, or a table that doesn't match the saved game.
// Usage: node scripts/leadlight-phone.mjs <leadlight-url> <outdir> [WxH,WxH] [players 2-4] [seed]
//   PACE=normal plays at that CPU speed (fast by default); MOTION=reduce asks for reduced motion
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5173/leadlight', out = process.argv[3] ?? '.';
const sizes = (process.argv[4] ?? '360x640,390x844').split(',').map((x) => x.split('x').map(Number));
const players = Number(process.argv[5] ?? 3), seed = process.argv[6] ?? '7';
mkdirSync(out, { recursive: true });

const BROWSER = process.env.CHROME ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const args = ['--disable-background-networking', '--disable-component-update'];
const browser = await chromium.launch({ args }).catch((e) => { if (!existsSync(BROWSER)) throw e; return chromium.launch({ args, executablePath: BROWSER }); });
let failed = 0;
for (const [width, height] of sizes) await play(width, height);
await browser.close();
process.exit(failed ? 1 : 0);

async function play(width, height) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, reducedMotion: process.env.MOTION === 'reduce' ? 'reduce' : 'no-preference' });
  // nothing outside the site itself: no sign-in, no web fonts
  await ctx.route((u) => u.hostname !== new URL(url).hostname, (route) => route.abort());
  const p = await ctx.newPage();
  const problems = new Set();
  const fail = (t) => { if (!problems.has(t)) { problems.add(t); console.log('  !', t); } };
  p.on('pageerror', (e) => fail(`page error: ${e}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|fonts\.g/.test(m.text())) fail(`console: ${m.text().slice(0, 200)}`); });

  // the script's own choices are repeatable, so a failure can be played again
  let r = Number(seed) * 7919 + players;
  const chance = () => { r = (r * 48271) % 2147483647; return r / 2147483647; };
  const pick = (xs) => xs[Math.floor(chance() * xs.length)];
  const wait = (ms) => p.waitForTimeout(ms);
  let shots = 0;
  const seen = new Set();
  const shot = async (name) => { if (seen.has(name)) return; seen.add(name); await p.screenshot({ path: `${out}/${width}-${players}p-${String(++shots).padStart(2, '0')}-${name}.png` }); };

  /** A real tap in the middle of an element, but only if a finger there would reach it. */
  async function tap(locator, what) {
    const box = await locator.boundingBox().catch(() => null);
    if (!box) { fail(`${what}: not on the page`); return false; }
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    const hit = await locator.evaluate((el, [px, py]) => { const at = document.elementFromPoint(px, py); return !!at && (el === at || el.contains(at) || at.contains(el)); }, [x, y]);
    if (!hit) { fail(`${what}: something covers it, or it's off screen`); return false; }
    await p.touchscreen.tap(x, y);
    await wait(60);
    return true;
  }

  /** Every control on the table: on screen, big enough, and nothing scrolled or cut off. */
  async function audit(where) {
    const bad = await p.evaluate(() => {
      const found = [], W = innerWidth, H = innerHeight, sheet = document.querySelector('.kg-over');
      const page = document.scrollingElement;
      if (page.scrollTop || page.scrollLeft || page.scrollWidth > W || page.scrollHeight > H) found.push(`the page scrolls (${page.scrollWidth}x${page.scrollHeight})`);
      for (const el of document.querySelectorAll('.kg-table, .lt, .lt-stage, .lt-panel')) if (el.scrollTop || el.scrollLeft) found.push(`${el.className} is scrolled`);
      const all = [...(sheet ?? document.querySelector('.kg-game')).querySelectorAll('button, [role=button], input, select')];
      for (const el of all) {
        if (sheet && el.closest('.kg-sheet-body')) continue; // sheets may scroll
        const b = el.getBoundingClientRect(), name = `“${(el.getAttribute('aria-label') ?? el.textContent).trim().slice(0, 40)}”`;
        if (!b.width || el.getAnimations().some((x) => x.playState === 'running')) continue; // popping for a moment
        const x = b.left + b.width / 2, y = b.top + b.height / 2, at = document.elementFromPoint(x, y);
        const under = at?.closest('.lt-panel, .lt-note, .kg-error');
        if (under && !under.contains(el)) continue; // a panel is open over it
        if (b.left < -0.5 || b.top < -0.5 || b.right > W + 0.5 || b.bottom > H + 0.5) found.push(`${name} runs off screen (${[b.left, b.top, b.right, b.bottom].map(Math.round)})`);
        if (b.width < 43.5 || b.height < 43.5) found.push(`${name} is ${b.width.toFixed(1)}x${b.height.toFixed(1)}`);
        if (!at || !(el === at || el.contains(at) || at.contains(el))) found.push(`${name} is covered`);
      }
      for (const el of document.querySelectorAll('.lt-strip p, .lt-strip small, .lt-panel h3, .lt-go, .lt-who, .lt-score')) if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflow !== 'visible') found.push(`text cut off: “${el.textContent.slice(0, 90)}”`);
      for (const el of document.querySelectorAll('.kg-game *')) if (el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && el.getBoundingClientRect().width && parseFloat(getComputedStyle(el).fontSize) < 11.9 && !el.closest('svg')) found.push(`tiny text: “${el.textContent.slice(0, 30)}” ${getComputedStyle(el).fontSize}`);
      return found;
    });
    for (const b of bad) fail(`${where}: ${b}`);
  }

  // ---------------------------------------------------------------- the menu

  await p.addInitScript((x) => localStorage.setItem('kit-pace', x), process.env.PACE ?? 'fast');
  await p.goto(url);
  await p.locator('.kg-panel h1').waitFor();
  await p.locator('#kn-0').fill('Tom');
  for (let n = await p.locator('.kg-setup li').count(); n !== players; n = await p.locator('.kg-setup li').count()) {
    if (n < players) await p.getByRole('button', { name: 'Add player' }).tap();
    else await p.locator('.kg-setup .kg-x').last().tap();
  }
  for (let i = 1; i < players; i++) await p.getByLabel(`Who plays seat ${i + 1}`).selectOption('easy');
  await p.locator('.kg-seed summary').tap();
  await p.getByPlaceholder('Random').fill(String(seed));
  await p.getByRole('button', { name: 'How to play' }).tap();
  await wait(400); await shot('rules');
  await p.getByRole('button', { name: 'Close' }).tap();
  await p.getByRole('button', { name: 'Start game' }).tap();
  await p.locator('.lt').waitFor();
  await wait(600); await shot('start');

  // ---------------------------------------------------------------- one thing at a time

  const lit = () => p.locator('.lt-hero .ll-pane').evaluateAll((xs) => xs.flatMap((x, i) => (x.hasAttribute('data-can') ? [i] : [])));
  const panes = p.locator('.lt-hero .ll-hit'), go = p.locator('.lt-panel .lt-go');
  const cancel = async () => { const x = p.locator('.lt-panel .kg-x, .lt-strip .kg-x').first(); if (await x.count()) await tap(x, 'cancel'); };

  async function draw() {
    const heaps = p.locator('.lt-kilns [data-kiln] .ll-pick'), n = await heaps.count();
    if (!n) return false;
    await tap(heaps.nth(Math.floor(chance() * n)), 'glass in a kiln');
    const button = p.locator('.lt-strip .kg-btn', { hasText: 'Draw' });
    if (!(await button.count())) { await shot('clear-comes-along'); return false; } // clear alone, which only explains itself
    await audit('drawing'); await shot('draw');
    return tap(button, 'Draw');
  }

  async function glazeByColour() {
    const colours = await p.locator('.lt-rack button:not([data-dim]):not([data-rack=clear])').evaluateAll((xs) => xs.map((x) => x.dataset.rack));
    for (const c of colours.sort(() => chance() - 0.5)) {
      await tap(p.locator(`[data-rack=${c}]`), `the ${c} rack`);
      const can = await lit();
      if (!can.length) continue;
      await audit('a colour in hand'); await shot('colour');
      await tap(panes.nth(pick(can)), 'a lit pane');
      await wait(120); await audit('the glaze panel'); await shot('glaze');
      const more = p.locator('.lt-step button').last();
      if (chance() < 0.3 && await more.count() && await more.isEnabled()) { await tap(more, 'one more clear'); await shot('spend-clear'); }
      return tap(go, 'Glaze');
    }
    await cancel();
    return false;
  }

  async function glazeByPane() {
    const open = await p.locator('.lt-hero .ll-hit').evaluateAll((xs) => xs.flatMap((x, i) => (/empty/.test(x.getAttribute('aria-label')) ? [i] : [])));
    for (const i of open.sort(() => chance() - 0.5).slice(0, 7)) {
      await tap(panes.nth(i), 'an empty pane');
      if (await p.locator('.lt-note').count()) { await audit('a pane explained'); await shot('why-not'); continue; }
      await wait(120); await audit('the pane panel'); await shot('pane');
      const fits = p.locator('.lt-fits button');
      if (await fits.count()) await tap(fits.nth(Math.floor(chance() * await fits.count())), 'a colour that fits');
      if (await go.count() && await go.isEnabled()) return tap(go, 'Glaze');
      if (await go.count()) await shot('short');
    }
    await cancel();
    return false;
  }

  /** The panel that says what will crack: swap a shard now and then, then agree. */
  async function settle(where) {
    await wait(120); await audit(where); await shot(await p.locator('.lt-keep').count() ? `${where}-choose` : where);
    const keep = p.locator('.lt-keep [data-kept]');
    if (await keep.count() && chance() < 0.6) {
      await tap(p.locator('.lt-keep button:not([data-kept])').first(), 'a fifth shard'); // one too many, which it should explain
      if (!(await p.locator('.lt-ask[data-warn]').count())) fail('keeping too many shards isn’t explained');
      await tap(keep.first(), 'a kept shard'); await tap(p.locator('.lt-keep button:not([data-kept])').last(), 'a shard to keep');
      await audit(`${where}, swapped`); await shot(`${where}-swapped`);
    }
    return tap(go, 'Bank the fires');
  }
  async function bankFires() {
    const b = p.locator('.lt-bank');
    if (!(await b.count())) return false;
    await tap(b, 'Bank');
    return settle('bank');
  }

  /** Things people do between moves, each in turn. */
  const WANDERS = [
    async () => {
      await tap(p.locator('.lt-chip').nth(Math.floor(chance() * (players - 1))), 'a rival');
      await wait(120); await audit('a rival’s window'); await shot('rival');
      await tap(p.locator('.lt-score'), 'a rival’s score');
      await wait(200); await audit('a rival’s score'); await shot('rival-score');
      await tap(p.locator('.lt-panel .kg-x'), 'close the score');
      await tap(p.locator('.lt-strip .kg-btn'), 'back to your window');
    },
    async () => {
      if (!(await p.locator('[data-seal]').count())) return;
      await tap(p.locator('[data-seal]').nth(Math.floor(chance() * 4)), 'a commission');
      await wait(350); await audit('the commissions sheet'); await shot('commissions');
      await tap(p.getByRole('button', { name: 'Close' }), 'close');
    },
    async () => {
      await tap(p.locator('.lt-score'), 'your score');
      await wait(200); await audit('the score panel'); await shot('score');
      await tap(p.locator('.lt-score'), 'your score again');
    },
    async () => {
      const b = p.locator('.lt-strip .kg-btn', { hasText: 'Recap' });
      if (!(await b.count())) return;
      await tap(b, 'Recap'); await wait(350); await audit('the recap'); await shot('recap');
      await tap(p.getByRole('button', { name: 'Close' }), 'close');
    },
    async () => {
      const b = await p.locator('.lt-stage').boundingBox(), y = b.y + b.height * 0.5, cdp = await ctx.newCDPSession(p);
      const touch = (type, x2) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x2, y }] });
      await touch('touchStart', b.x + b.width * 0.8); for (const f of [0.65, 0.5, 0.35, 0.2]) await touch('touchMove', b.x + b.width * f); await touch('touchEnd');
      await wait(150);
      if (!(await p.locator('.lt-stage[data-theirs]').count())) fail('swiping the window doesn’t show a rival');
      else { await shot('swiped'); await tap(p.locator('.lt-strip .kg-btn'), 'back to your window'); }
    },
    async () => {
      await tap(p.locator('.lt-bin'), 'the offcuts bin');
      if (!(await p.locator('.lt-note').count())) fail('the offcuts bin doesn’t say what it is');
      await audit('the offcuts explained'); await shot('bin');
    },
  ];
  let wandered = 0;
  const wander = () => WANDERS[wandered++ % WANDERS.length]();

  /** When the show is over, the table must say exactly what the saved game says. */
  async function matches() {
    let wrong = '';
    for (let i = 0; i < 40; i++) {
      wrong = await p.evaluate(() => {
        const id = new URLSearchParams(location.search).get('local'), s = JSON.parse(localStorage.getItem(`leadlight-save:${id}`)), me = s.players.findIndex((x) => !x.cpu);
        const total = (x) => String(Object.values(x.points).reduce((n, k) => n + k, 0)), out = [], text = (q) => document.querySelector(q)?.textContent;
        const same = (what, on, real) => { if (on !== real) out.push(`${what} shows ${on}, not ${real}`); };
        for (const [g, n] of Object.entries(s.players[me].glass)) same(`your ${g}`, text(`[data-rack=${g}] b`), String(n));
        same('your score', text('.lt-score b'), total(s.players[me]));
        same('your panes', String([...document.querySelectorAll('.lt-hero .ll-hit')].filter((x) => /glazed in/.test(x.getAttribute('aria-label'))).length), String(s.players[me].window.filter(Boolean).length));
        s.kilns.forEach((k, i) => same(`kiln ${i + 1}`, [...document.querySelectorAll(`[data-kiln="${i}"] .ll-shard`)].map((x) => x.dataset.glass).sort().join(), [...k].sort().join()));
        same('the bin', [...document.querySelectorAll('.lt-bin .ll-shard')].map((x) => x.dataset.glass).join(), s.bin.join());
        for (const x of s.players) if (x.id !== me) same(`${x.name}’s score`, text(`[data-chip="${x.id}"] .lt-nums b`), total(x));
        if (document.querySelector('.kg-ghost')) out.push('a flying piece is left over');
        return out.join('; ');
      });
      if (!wrong) return;
      await wait(80);
    }
    fail(`the table is wrong: ${wrong}`);
  }

  // ---------------------------------------------------------------- the whole game

  const marker = () => p.evaluate(() => `${document.querySelector('.kg-status')?.textContent}|${document.querySelector('.kg-round')?.textContent}|${document.querySelector('.lt')?.textContent.length}|${document.querySelector('.lt-strip')?.textContent}`);
  let last = '', since = Date.now(), moves = 0, tries = 0, round = '';
  while (!(await p.locator('.kg-final').count())) {
    const now = await marker();
    if (now !== last) { last = now; since = Date.now(); }
    if (Date.now() - since > 9000) { fail(`stalled at “${now}”`); break; }
    if (moves > 400 || tries > 900) { fail('the game never ended'); break; }
    if (!(await p.locator('.kg-game[data-turn=mine]').count())) { await wait(70); continue; }
    const r2 = await p.locator('.kg-round').textContent();
    if (r2 !== round) { round = r2; await wait(400); await audit(`${r2}, your turn`); await p.screenshot({ path: `${out}/${width}-${players}p-firing-${r2.replace(/\D.*?(\d).*/, '$1')}.png` }); }
    if (await p.locator('.lt-panel[aria-label="Take an offcut"]').count()) {
      await audit('taking an offcut');
      const xs = p.locator('.lt-panel button.ll-pick');
      await tap(xs.nth(Math.floor(chance() * await xs.count())), 'an offcut'); await shot('offcut');
      if (await tap(go, 'Take')) moves++;
      await wait(80);
      continue;
    }
    if (await p.locator('.lt-panel[aria-label="Bank the fires"]').count()) { if (await settle('keep')) moves++; await wait(80); continue; }
    if (/offcut|keep/.test(await p.locator('.kg-status').textContent())) { await wait(80); continue; } // its panel comes when the glass has landed
    tries++;
    if (chance() < 0.5) await matches(); // otherwise tap straight through whatever is still moving
    if (tries % 4 === 3) await wander();
    const kilns = await p.locator('.lt-kilns [data-kiln] .ll-pick').count(), x = chance();
    // some firings hoard glass, so that there's something to lose at the end of them
    const hoard = /[23] of/.test(round), done = kilns ? (x < (hoard ? 0.1 : 0.4) ? await glazeByColour() : x < (hoard ? 0.15 : 0.55) ? await glazeByPane() : false) || await draw()
      : (x < (hoard ? 0.7 : 0.25) && await bankFires()) || (await glazeByColour()) || (await bankFires());
    if (done) moves++;
    await wait(90);
  }
  if (await p.locator('.kg-final').count()) {
    await wait(5200); await shot('final');
    await p.getByRole('button', { name: 'See the table' }).tap(); await wait(400); await audit('the finished table'); await shot('finished');
  }
  const never = ['draw', 'colour', 'glaze', 'pane', 'offcut', 'bank-choose', 'rival', 'commissions', 'score', 'recap', 'swiped'].filter((x) => !seen.has(x));
  if (never.length) console.log(`  (this seed never tried: ${never.join(', ')})`);
  console.log(`${width}x${height}, ${players} players, seed ${seed}: ${moves} moves, ${shots} screenshots in ${out}. ${problems.size ? `${problems.size} problem(s)` : 'No problems.'}`);
  failed += problems.size;
  await ctx.close();
}
