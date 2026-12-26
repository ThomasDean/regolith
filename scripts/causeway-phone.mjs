// Plays a whole game of Causeway against Easy CPUs on a phone, by touch, and fails on any page
// error, a table that stops, a control that's off the screen or under 44px, or a page that scrolls.
// Also tries the map by touch: pinch, drag, double tap, and the most crowded links.
// Usage: node scripts/causeway-phone.mjs <url> <outdir> [WxH ...]   (default 360x640 and 390x844)
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

const url = (process.argv[2] ?? 'http://localhost:5173').replace(/\/$/, '').replace(/\/causeway$/, '');
const out = process.argv[3] ?? '.';
const sizes = (process.argv.length > 4 ? process.argv.slice(4) : ['360x640', '390x844']).map((x) => x.split('x').map(Number));
mkdirSync(out, { recursive: true });
const FALLBACK = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}).catch(() => chromium.launch({ executablePath: FALLBACK }));
const home = new URL(url).hostname;
let failed = 0;

for (const [width, height] of sizes) {
  const bad = new Set(), name = `${width}x${height}`;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route((u) => u.hostname !== home, (r) => r.abort());
  const p = await ctx.newPage(), touch = await ctx.newCDPSession(p);
  p.setDefaultTimeout(20000);
  p.on('pageerror', (e) => bad.add(`page error: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) bad.add(`console: ${m.text().slice(0, 300)}`); });
  const shot = (x) => p.screenshot({ path: `${out}/causeway-${name}-${x}.png` });
  const has = async (q) => (await p.locator(q).count()) > 0;
  const rest = (ms = 350) => p.waitForTimeout(ms);

  /** Every control that shows must be on the screen and big enough for a thumb, and the page must not move. */
  const check = async (where) => {
    for (const x of await p.evaluate(() => {
      const W = innerWidth, H = innerHeight, out = [], el = document.scrollingElement;
      if (document.querySelector('.kg-game') && (el.scrollHeight > H + 1 || el.scrollWidth > W + 1 || el.scrollTop || el.scrollLeft)) out.push('the page scrolls');
      for (const x of document.querySelectorAll('.kg-table, .ct, .ct-map, .ct-stage, .ct-foot, .ct-dock')) if (x.scrollTop || x.scrollLeft) out.push(`${x.className} has slipped by ${x.scrollLeft}, ${x.scrollTop}`);
      const root = document.querySelector('.kg-over') ?? document.querySelector('.kg-game');
      for (const b of root?.querySelectorAll('button, select, a[href], [role=radio], summary') ?? []) {
        const r = b.getBoundingClientRect(), css = getComputedStyle(b);
        if (!r.width || !r.height || css.visibility === 'hidden' || b.closest('[inert]')) continue;
        const what = (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().slice(0, 50);
        if (r.width < 43.5 || r.height < 43.5) out.push(`"${what}" is ${Math.round(r.width)}x${Math.round(r.height)}`);
        const sx = b.closest('.ct-row, .deeds'), sy = b.closest('.kg-sheet-body, .ct-recap ol, .ct-ready');
        if ((!sx && (r.left < -1 || r.right > W + 1)) || (!sy && (r.top < -1 || r.bottom > H + 1))) out.push(`"${what}" is off the screen (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
      }
      return out;
    })) bad.add(`${where}: ${x}`);
  };
  /** One finger from a to b; two at once for a pinch. */
  const drag = async (from, to, steps = 8) => {
    const at = (k) => from.map(([x, y], i) => ({ x: x + (to[i][0] - x) * k, y: y + (to[i][1] - y) * k, id: i }));
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
    for (let i = 1; i <= steps; i++) { await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(i / steps) }); await p.waitForTimeout(16); }
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const sheet = () => p.locator('.ct-sheet').evaluate((x) => { const r = x.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; });
  const middle = () => p.locator('.ct-stage').evaluate((x) => { const r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.6]; });

  // ---------------------------------------------------------------- set up a game
  await p.goto(`${url}/causeway`);
  await p.locator('#kn-0').fill('Tom');
  for (const i of [2, 3]) await p.getByLabel(`Who plays seat ${i}`).selectOption('easy');
  if (width >= 390) await p.locator('.ct-options label', { hasText: 'On' }).tap();
  await p.locator('.kg-seed summary').tap();
  await p.locator('.kg-seed input').fill(`phone ${name}`);
  await shot('00-menu');
  await p.getByRole('button', { name: 'Start game' }).tap();
  await p.waitForSelector('.ct-stage');
  await rest(600);
  await p.getByRole('button', { name: 'Game menu' }).tap();
  await p.locator('.kg-seg label', { hasText: 'Fast' }).tap();
  await p.getByRole('button', { name: 'How to play' }).tap();
  await rest();
  await shot('01-rules');
  await check('rules');
  await p.locator('.kg-sheet header .kg-x').tap();

  const face = () => p.evaluate(() => [document.querySelector('.kg-bar')?.textContent, ...[...document.querySelectorAll('.ct-chip, .ct-pile b, .ct-panel h3')].map((x) => x.textContent)].join('|'));
  const mine = () => p.evaluate(() => document.querySelector('.kg-game')?.dataset.turn === 'mine');
  const seen = new Set(), once = async (x) => { if (!seen.has(x)) { seen.add(x); await rest(250); await shot(x); } };
  let tapped = 0, turns = 0, builds = 0, still = 0, before = '', handled = '';

  for (let step = 0; step < 900 && bad.size < 12; step++) {
    if (await has('.kg-final')) break;
    if (!(await mine())) {
      const now = await face();
      still = now === before ? still + 1 : 0;
      before = now;
      if (still > 120) { bad.add(`stalled: ${now.slice(0, 120)}`); await shot('stalled'); break; }
      await p.waitForTimeout(100);
      continue;
    }
    still = 0;
    await rest(120);
    await check(`turn ${turns}`);

    if (await has('.ct-choose')) {
      const n = await p.locator('button.ct-ticket').count();
      for (let i = 0; i < Math.min(2, n); i++) { await p.locator('button.ct-ticket').nth(i).tap(); await rest(120); }
      await once('02-choose');
      await check('choosing charters');
      await p.locator('.ct-choose footer .kg-btn').tap();
      await rest(150);
      continue;
    }
    if (await has('.ct-discard')) {
      await once('08-discard');
      while (await p.locator('.ct-discard footer .kg-btn:not(.ghost)').isDisabled()) await p.locator('.ct-discard .ct-pile:not([data-none])').first().tap();
      await p.locator('.ct-discard footer .kg-btn:not(.ghost)').tap();
      await rest(150);
      continue;
    }
    turns++;
    if (await has('[data-lastlap]')) await once('16-last-lap');
    if (turns === 8) { await p.locator('[data-recap]').tap(); await rest(400); }
    if (await has('.ct-recap')) { await once('09-recap'); await p.locator('.ct-recap header .kg-x').tap(); await rest(200); }

    if (turns === 1) {
      await once('03-table');
      // moving the map: a drag and a pinch pick nothing, and the fit button puts it back
      const a = await sheet(), [x, y] = await middle();
      await p.evaluate(() => { window.redraws = 0; const el = document.querySelector('.ct-sheet'); new MutationObserver((r) => { window.redraws += r.filter((m) => m.target !== el).length; }).observe(el, { subtree: true, childList: true, attributes: true }); });
      await drag([[x - 30, y], [x + 30, y]], [[x - 110, y - 30], [x + 110, y + 30]]);
      await rest(400);
      const b = await sheet();
      if (b.w < a.w * 1.6) bad.add(`a pinch only took the map from ${Math.round(a.w)} to ${Math.round(b.w)}`);
      const drawn = await p.evaluate(() => window.redraws);
      await drag([[x, y]], [[x - 90, y - 60]]);
      if ((await p.evaluate(() => window.redraws)) !== drawn) bad.add('the map was redrawn while it moved');
      await rest(700);
      const c = await sheet();
      if (b.x - c.x < 60) bad.add('a drag didn’t move the map');
      if (await has('.ct-panel')) bad.add('moving the map picked something');
      await once('04-zoomed');
      await p.getByRole('button', { name: 'Show the whole map' }).tap();
      await rest(600);
      if (Math.abs((await sheet()).w - a.w) > 2) bad.add('the fit button didn’t bring back the whole map');
      const [mx, my] = [x, y - 60];
      await Promise.all(['touchStart', 'touchEnd', 'touchStart', 'touchEnd'].map((type) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchStart' ? [{ x: mx, y: my }] : [] })));
      await rest(600);
      if ((await sheet()).w < a.w * 1.5) bad.add('a double tap didn’t zoom in');
      if (await has('.ct-panel')) bad.add('a double tap left a panel up');
      await p.getByRole('button', { name: 'Show the whole map' }).tap();
      await rest(500);
    }
    if (turns === 2) {
      // the links most hemmed in by others, tapped a little off their middles with the whole map showing
      const tight = await p.evaluate(async () => {
        const m = document.querySelector('script[src*="/src/main"]') ? await import('/src/causeway/engine/map.ts').catch(() => null) : null;
        if (!m) return [];
        const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
        return m.LINKS.map((l) => {
          const c = m.linkMiddle(l), at = [c.x, c.y];
          return { name: m.linkName(l), at, room: Math.min(...m.LINKS.filter((o) => o !== l).flatMap((o) => m.measure(o).pts.map((q) => gap(q, at)))) };
        }).sort((a, b) => a.room - b.room).slice(0, 14);
      });
      if (!tight.length) console.log(`${name}: not a dev server, so crowded links weren’t tried`);
      for (const [i, l] of tight.entries()) {
        const q = await sheet(), x = q.x + (l.at[0] * q.w) / 100 + (i % 2 ? 2 : -2), y = q.y + (l.at[1] * q.w) / 100 + (i % 3) - 1;
        if (!(await p.evaluate(([a, b]) => !!document.elementFromPoint(a, b)?.closest('.ct-stage'), [x, y]))) continue; // under a tag or a pill for now
        await p.touchscreen.tap(x, y);
        tapped++;
        await rest(330); // and past the time a second tap would count as a double
        const got = await p.locator('.ct-foot > .ct-panel').getAttribute('aria-label').catch(() => 'nothing');
        if (got !== `${l.name} link`) bad.add(`tapping ${l.name} opened ${got}`);
        if (await has('.ct-foot > .ct-panel')) { await p.locator('.ct-foot > .ct-panel header .kg-x').tap(); await rest(330); }
      }
      if (tight.length && tapped < 8) bad.add(`only ${tapped} crowded links could be reached`);
      // a drag that starts on a link moves the map and picks nothing
      await drag([[width * 0.55, height * 0.45]], [[width * 0.55 + 70, height * 0.45 + 40]]);
      await rest(200);
      if (await has('.ct-foot > .ct-panel')) bad.add('a drag across the links picked one');
    }
    if (turns === 4 || turns === 12) {
      await p.locator('.ct-tag').first().tap(); await rest(500); await once(`05-mail-${turns}`); await check('mailbag');
      await p.locator('.ct-tag').first().tap();
      await p.locator('.ct-chip').nth(1).tap(); await rest(500); await once(`06-rival-${turns}`); await check('rival');
      await p.getByRole('button', { name: 'Next company' }).tap();
      await p.locator('.ct-company header .kg-x').tap();
      await p.locator('.ct-deeds').tap(); await rest(); await p.locator('.deeds button').first().tap(); await rest(500); await once(`07-charters-${turns}`); await check('charters');
      await p.locator('.ct-mine header .kg-x').tap();
      await p.locator('.ct-pile[data-pile=pines]').tap(); await rest(); await check('a suit'); await p.locator('.ct-bar .kg-x').tap();
    }
    if (turns === 6) {
      await p.locator('[data-prospect]').tap(); await rest(200); await once('10-prospect'); await check('prospecting');
      if (await has('[data-confirm]')) { await p.locator('[data-confirm]').tap(); await rest(200); continue; }
      await p.locator('.ct-bar .kg-x').tap();
    }

    // build when there's something worth building: from the list, or by tapping the map itself
    const ready = p.locator('[data-ready]'), can = (await ready.count()) && (await ready.isEnabled());
    const held = await p.locator('.ct-hand .ct-pile b').allTextContents().then((x) => x.reduce((n, t) => n + Number(t), 0));
    if (can && (held >= 7 || turns % 3 === 0)) {
      if (builds % 2) {
        const at = await p.evaluate(() => {
          const top = document.querySelector('.ct-mail')?.getBoundingClientRect().bottom ?? 0;
          for (const g of document.querySelectorAll('.cw-link[data-glow=lit]')) {
            const b = g.querySelector('circle')?.getBoundingClientRect();
            if (!b) continue;
            const x = b.left + b.width / 2, y = b.top + b.height / 2;
            if (y > top + 20 && document.elementFromPoint(x, y)?.closest('.ct-stage')) return [x, y];
          }
          return null;
        });
        if (at) await p.touchscreen.tap(at[0], at[1]);
      }
      await rest(150);
      if (!(await has('.ct-link'))) { await ready.tap(); await rest(200); await once('11-ready'); await check('ready list'); await p.locator('.ct-ready button').first().tap(); await rest(200); }
      if (await has('.ct-link .change')) { await p.locator('.ct-link .change').tap(); await check('changing cards'); await once('12-change'); await p.locator('.ct-link .ways button').last().tap(); }
      const build = p.locator('.ct-link footer .kg-btn');
      if (await build.count()) {
        await rest(250);
        await once(`13-link-${builds}`); await check('a link');
        await build.tap();
        if (builds < 6) { await p.waitForTimeout(170); await shot(`14-building-${builds}`); }
        builds++;
        await rest(80);
        continue;
      }
      await p.locator('.ct-panel header .kg-x').tap();
    }
    // otherwise gather: the fullest wagon, or the deck
    const loads = await p.locator('.ct-wagon').evaluateAll((xs) => xs.map((x) => x.querySelectorAll('[data-place]').length));
    const best = loads.indexOf(Math.max(...loads));
    handled = loads[best] >= 2 ? `[data-wagon="${best}"]` : '[data-deck]';
    await p.locator(handled).tap();
    await rest(120);
    await once('15-gather'); await check('gathering');
    await p.locator('[data-confirm]').tap();
    await rest(80);
  }

  if (await has('.kg-final')) {
    await p.waitForTimeout(4200);
    await shot('17-final');
    await check('final scores');
    await p.getByRole('button', { name: 'See the table' }).tap();
    await rest(500);
    await p.locator('.ct-chip').first().tap();
    await rest(600);
    await shot('18-after');
    await check('after the end');
    const days = await p.locator('.kg-round').textContent();
    console.log(`${name}: finished on ${days} after ${turns} turns and ${builds} builds; ${tapped} crowded links tapped`);
  } else { bad.add(`the game didn’t finish (${turns} turns)`); await shot('unfinished'); }
  if (builds < 5) bad.add(`only ${builds} links built`);
  for (const x of bad) console.log(`${name}: ${x}`);
  failed += bad.size;
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} problems` : 'All good');
process.exit(failed ? 1 : 0);
