// Hedgerow on a phone: plays a whole game against Easy CPUs with real taps, calling every hour, luring
// birds, answering every kind of choice and discarding, and looking at rivals, plants, birds, the lane,
// the season and the recap on the way. Fails on a page error, a stall, a control that's off screen,
// covered or under 44px, text that's cut off or tiny, or a page that scrolls.
// Usage: node scripts/hedgerow-phone.mjs <hedgerow-url> <outdir> [WxH] [players 2-4] [seed]
import { chromium } from 'playwright';
import { existsSync, mkdirSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5173/hedgerow', out = process.argv[3] ?? '.';
const [width, height] = (process.argv[4] ?? '390x844').split('x').map(Number);
const players = Number(process.argv[5] ?? 3), seed = process.argv[6] ?? '7';
mkdirSync(out, { recursive: true });

const BROWSER = process.env.CHROME ?? '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const browser = await chromium.launch().catch((e) => { if (!existsSync(BROWSER)) throw e; return chromium.launch({ executablePath: BROWSER }); });
const phone = width < 700;
const ctx = await browser.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: true, deviceScaleFactor: phone ? 2 : 1 });
const p = await ctx.newPage();
const problems = new Set();
const fail = (t) => { if (!problems.has(t)) { problems.add(t); console.log('  !', t); } };
p.on('pageerror', (e) => fail(`page error: ${e}`));
p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|fonts\.g/.test(m.text())) fail(`console: ${m.text().slice(0, 200)}`); });

// the script's own choices are repeatable, so a failure can be played again
let r = Number(seed) * 7919 + players;
const chance = () => { r = (r * 48271) % 2147483647; return r / 2147483647; };
const wait = (ms) => p.waitForTimeout(ms);
let shots = 0;
const seen = new Set();
const shot = async (name) => { if (seen.has(name)) return; seen.add(name); await p.screenshot({ path: `${out}/${width}-${players}p-${String(++shots).padStart(2, '0')}-${name}.png` }); };

/** A real tap in the middle of an element, but only if a finger there would reach it. */
async function tap(locator, what) {
  const box = await locator.boundingBox().catch(() => null);
  if (!box) { fail(`${what}: not on the page`); return false; }
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const over = await locator.evaluate((el, [px, py]) => { const at = document.elementFromPoint(px, py); return at && (el === at || el.contains(at) || at.contains(el)) ? '' : `${at?.tagName}.${at?.getAttribute('class')}`; }, [x, y]);
  if (over) { fail(`${what}: covered by ${over}, or off screen`); await shot('covered'); return false; }
  await p.touchscreen.tap(x, y);
  await wait(60);
  return true;
}
const any = async (locator) => { const n = await locator.count(); return n ? locator.nth(Math.floor(chance() * n)) : null; };
const close = async () => { await tap(p.locator('.kg-sheet > header .kg-x'), 'close the sheet'); await wait(80); };

/** Every control on the table: on screen, big enough, and nothing scrolled or cut off. */
async function audit(where) {
  await wait(340); // panels and sheets slide in
  const bad = await p.evaluate(() => {
    const found = [], W = innerWidth, H = innerHeight, sheet = document.querySelector('.kg-over');
    const page = document.scrollingElement;
    if (page.scrollTop || page.scrollLeft || page.scrollWidth > W || page.scrollHeight > H) found.push(`the page scrolls (${page.scrollWidth}x${page.scrollHeight})`);
    for (const el of document.querySelectorAll('.kg-table, .hg, .hg-stage, .hg-dock, .hg-panel')) if (el.scrollTop || el.scrollLeft) found.push(`${el.className} is scrolled`);
    for (const el of (sheet ?? document.querySelector('.kg-game')).querySelectorAll('button, [role=button], input, select')) {
      if (sheet && el.closest('.kg-sheet-body')) continue; // sheets may scroll
      const b = el.getBoundingClientRect(), name = `“${(el.getAttribute('aria-label') ?? el.textContent).trim().slice(0, 40)}”`;
      if (!b.width) continue;
      const scroller = el.closest('.hg-panel .body, .hg-pays > div');
      if (scroller) { const c = scroller.getBoundingClientRect(); if (b.top < c.top - 1 || b.bottom > c.bottom + 1 || b.left < c.left - 1 || b.right > c.right + 1) continue; } // a scroll away
      const x = b.left + b.width / 2, y = b.top + b.height / 2, at = document.elementFromPoint(x, y);
      const under = at?.closest('.hg-panel, .hg-row, .kg-error');
      if (under && !under.contains(el)) continue; // a panel is open over it
      if (b.left < -0.5 || b.top < -0.5 || b.right > W + 0.5 || b.bottom > H + 0.5) found.push(`${name} runs off screen (${[b.left, b.top, b.right, b.bottom].map(Math.round)})`);
      if (b.width < 43.5 || b.height < 43.5) found.push(`${name} is ${b.width.toFixed(1)}x${b.height.toFixed(1)}`);
      if (!at || !(el === at || el.contains(at) || at.contains(el))) found.push(`${name} is covered`);
    }
    for (const el of document.querySelectorAll('.hg-hour .sing, .hg-hour .gift, .hg-strip .turns, .hg-chip .nums, .hg-bird .signs, .hg-panel h3, .hg-panel .go, .hg-read-foot .kg-btn, .hg-tabs button'))
      if (el.getBoundingClientRect().width && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 3)) found.push(`doesn’t fit: .${el.className} “${(el.textContent || el.getAttribute('aria-label') || '').slice(0, 60)}” (${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight})`);
    for (const el of document.querySelectorAll('.kg-game *')) if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && el.getBoundingClientRect().width && parseFloat(getComputedStyle(el).fontSize) < 11.9 && !el.closest('svg')) found.push(`tiny text: “${el.textContent.slice(0, 30)}” ${getComputedStyle(el).fontSize}`);
    // while something is being decided, the hedge has to stay in view
    const panel = document.querySelector('.hg-panel'), board = document.querySelector('.hg-board'), dock = document.querySelector('.hg-row');
    if (!sheet && panel && board && dock?.getBoundingClientRect().left < 40) {
      const foot = dock.getBoundingClientRect().top;
      const hidden = [...board.querySelectorAll('.hg-bird')].filter((x) => x.getBoundingClientRect().bottom > foot + 12).length;
      if (hidden && panel.dataset.kind !== 'recap') found.push(`the ${panel.dataset.kind} panel hides ${hidden} bird(s)`);
    }
    return found;
  });
  for (const b of bad) fail(`${where}: ${b}`);
  if (bad.length) await shot(`problem-${where.replace(/[^a-z]+/gi, '-')}`);
}

// ---------------------------------------------------------------- the menu

await p.addInitScript(() => localStorage.setItem('kit-pace', 'fast'));
await p.goto(url);
await p.locator('.kg-panel h1').waitFor();
await wait(500); await shot('menu');
await p.locator('#kn-0').fill('Tom');
for (let n = await p.locator('.kg-setup li').count(); n !== players; n = await p.locator('.kg-setup li').count()) {
  if (n < players) await p.getByRole('button', { name: 'Add player' }).tap();
  else await p.locator('.kg-setup .kg-x').last().tap();
}
for (let i = 1; i < players; i++) await p.getByLabel(`Who plays seat ${i + 1}`).selectOption('easy');
await p.locator('.kg-seed summary').tap();
await p.getByPlaceholder('Random').fill(String(seed));
await p.getByRole('button', { name: 'How to play' }).tap();
await wait(500); await shot('rules');
for (let i = 1; i <= 9; i++) {
  const more = await p.locator('.kg-sheet-body').evaluate((el) => { const at = el.scrollTop; el.scrollTop += el.clientHeight * 0.9; return el.scrollTop > at + 2; });
  if (!more) break;
  await wait(250); await shot(`rules-${i}`);
}
await p.getByRole('button', { name: 'Close' }).tap();
await p.getByRole('button', { name: 'Start game' }).tap();
await p.locator('.hg').waitFor();
await wait(900); await shot('start');

// ---------------------------------------------------------------- one thing at a time

const go = p.locator('.hg-panel .go[data-confirm]');
const kind = () => p.locator('.hg-panel').getAttribute('data-kind', { timeout: 300 }).catch(() => null);
const cancel = async () => { const x = p.locator('.hg-panel > header .kg-x'); if (await x.count()) await tap(x, 'cancel'); };

async function callHour(i) {
  const which = ['dawn', 'day', 'dusk'][i];
  await tap(p.locator(`.hg-hour[data-hour=${which}]`), `the ${which} button`);
  await audit(`before calling ${which}`); await shot(`call-${which}`);
  if (chance() < 0.12) { await cancel(); return false; }
  return tap(go, `Call ${which}`);
}

/** Up from the hand: read a card, see where it fits, look at two spaces, pay, confirm. */
async function lure() {
  await tap(p.locator('[data-hand] .tab'), 'your hand');
  await audit('the hand'); await shot('hand');
  await tap(p.locator('.hg-can'), 'Can afford');
  await shot('can-afford');
  const cards = p.locator('.hg-grid > button'), n = await cards.count();
  if (!n) { await close(); return false; }
  const card = cards.nth(Math.floor(chance() * n));
  await card.scrollIntoViewIfNeeded();
  await tap(card, 'a card in the hand');
  await audit('reading a card'); await shot('read');
  const b = p.locator('[data-lure]');
  if (!(await b.isEnabled())) { await close(); return false; }
  await tap(b, 'Lure');
  await audit('choosing a space'); await shot('where');
  if (chance() < 0.25) { const no = await any(p.locator('.hg-space[data-wrong]')); if (no) { await tap(no, 'a space it can’t live in'); await wait(80); await shot('why-not'); } }
  for (let k = chance() < 0.3 ? 2 : 1; k > 0; k--) {
    const lit = await any(p.locator('.hg-space[data-lit]:not([data-here])'));
    if (!lit) break;
    await tap(lit, 'a lit space');
  }
  await audit('previewing a lure'); await shot('preview');
  if (await p.locator('.hg-links li:not(.sum, .none)').count()) await shot('preview-links');
  const pays = p.locator('.hg-pays button');
  if (await pays.count() > 1) { await shot('payment'); await tap(pays.nth(1), 'another payment'); }
  if (!(await go.count()) || !(await go.isEnabled())) { await shot('lure-stuck'); await cancel(); return false; }
  return tap(go, 'Lure for');
}

async function answer(k) {
  await audit(`a choice (${k})`); await shot(`choice-${k}`);
  if (await p.locator('[data-skip]').count() && chance() < 0.35) return tap(p.locator('[data-skip]'), 'skip');
  if (k === 'gain' || k === 'swap') {
    const x = await any(p.locator('.hg-mix button:enabled'));
    if (x) await tap(x, 'a stepper');
  } else if (k === 'draw') await tap(await any(p.locator('.hg-panel .hg-lane button')), 'a card to draw');
  else if (k === 'store' || k === 'copy') await tap(await any(p.locator('.hg-bird[data-lit]')), 'a lit bird');
  await shot(`choice-${k}-made`);
  return tap(go, `answer ${k}`);
}

async function discard() {
  await audit('told to discard'); await shot('discard');
  await tap(p.locator('[data-discard]'), 'Choose what goes');
  const f = p.locator('.kg-sheet > footer .go');
  for (let i = 0; i < 6 && !(await f.isEnabled()); i++) { const c = p.locator('.hg-grid > button[aria-pressed=false]').first(); await c.scrollIntoViewIfNeeded(); await tap(c, 'a card to let go'); }
  await audit('choosing what goes'); await shot('discard-chosen');
  return tap(f, 'Discard');
}

/** Things people do between moves. */
async function wander() {
  const x = chance();
  if (x < 0.25) {
    await tap(p.locator('.hg-chip').nth(1 + Math.floor(chance() * (players - 1))), 'a rival');
    await audit('a rival’s hedge'); await shot('rival');
    const bird = await any(p.locator('.hg-bird'));
    if (bird && chance() < 0.5) { await tap(bird, 'a rival’s bird'); await wait(300); await shot('rival-bird'); await close(); }
    await tap(p.locator('[data-home]'), 'back to your hedge');
  } else if (x < 0.4) {
    await tap(p.locator('[data-season-strip]'), 'the season');
    await audit('the season’s sheet'); await shot('season'); await close();
  } else if (x < 0.55) {
    await tap(p.locator('.hg-mini'), 'the lane');
    await audit('the lane'); await shot('lane'); await close();
  } else if (x < 0.65) {
    await tap(await any(p.locator('.hg-plant')), 'a plant');
    await audit('a plant'); await shot('plant'); await cancel();
  } else if (x < 0.8) {
    const bird = await any(p.locator('.hg-bird'));
    if (!bird) return;
    await tap(bird, 'one of your birds'); await audit('one of your birds'); await shot('bird'); await close();
  } else {
    const b = await p.locator('.hg-stage').boundingBox(), y = b.y + b.height * 0.5, cdp = await ctx.newCDPSession(p);
    const touch = (type, x2) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: x2, y }] });
    await touch('touchStart', b.x + b.width * 0.8); for (const f of [0.65, 0.5, 0.35, 0.2]) await touch('touchMove', b.x + b.width * f); await touch('touchEnd');
    await wait(350);
    if (!(await p.locator('[data-home]').count())) fail('swiping the hedge doesn’t show a rival');
    else { await shot('swiped'); await tap(p.locator('[data-home]'), 'back to your hedge'); }
  }
  await wait(320);
}

// ---------------------------------------------------------------- the whole game

const marker = () => p.evaluate(() => `${document.querySelector('.kg-status')?.textContent}|${document.querySelector('.kg-round')?.textContent}|${document.querySelector('.hg-chips')?.textContent}|${document.querySelector('.hg-dock')?.textContent.length}`);
let last = '', since = Date.now(), moves = 0, tries = 0, round = '', wins = 0;
const kinds = new Set();
while (!(await p.locator('.kg-final').count())) {
  const now = await marker();
  if (now !== last) { last = now; since = Date.now(); }
  if (Date.now() - since > 12000) { fail(`stalled at “${now}”`); await shot('stalled'); break; }
  if (moves > 500 || tries > 1200) { fail('the game never ended'); break; }
  if (await p.locator('.hg-tally').count()) await shot('tally');
  if (!(await p.locator('.kg-game[data-turn=mine]').count())) { await wait(60); continue; }
  const k = await kind();
  if (['gain', 'draw', 'store', 'swap', 'copy'].includes(k)) { kinds.add(k); if (await answer(k)) moves++; await wait(90); continue; }
  if (k === 'discard') { if (await discard()) moves++; await wait(120); continue; }
  if (k === 'recap') { await audit('since your last turn'); await shot('recap'); await tap(p.locator('[data-recap]'), 'Back to the hedge'); continue; }
  if (/choose|copy|swap|store|draw|discard/i.test((await p.locator('.kg-status').textContent()).split(':').slice(1).join(':')) && !k) { await wait(60); continue; }
  const r2 = await p.locator('.kg-round').textContent();
  if (r2 !== round) { round = r2; await wait(1300); await audit(`${r2}, your turn`); await p.screenshot({ path: `${out}/${width}-${players}p-turn-${r2.replace(/\W+/g, '-')}.png` }); }
  tries++;
  if (chance() < 0.16) await wander();
  if (await p.locator('.hg-says[data-news]').count() && chance() < 0.08) { await tap(p.locator('.hg-says[data-news]'), 'Since your turn'); continue; }
  const ready = await p.locator('.hg-hand .tab em').count();
  const done = (ready && chance() < 0.75 && await lure()) || await callHour(Math.floor(chance() * 3));
  if (done) { moves++; wins++; }
  await wait(110);
}
if (await p.locator('.kg-final').count()) {
  await wait(5200); await shot('final');
  await p.getByRole('button', { name: 'See the table' }).tap(); await audit('the finished table'); await shot('finished');
}
console.log(`${width}x${height}, ${players} players, seed ${seed}: ${wins} turns, ${moves} moves, choices seen: ${[...kinds].join(', ')}; ${shots} screenshots in ${out}. ${problems.size ? `${problems.size} problem(s)` : 'No problems.'}`);
await browser.close();
process.exit(problems.size ? 1 : 0);
