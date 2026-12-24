// Plays whole games on the phone table by tapping at random, at a few phone sizes, and fails on
// page errors, sideways scrolling, or a table that stops answering.
// Usage: node scripts/ui-phone.mjs <url> <outdir> [games] [taps] [first game: sets the size and expansions]
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:4173/regolith';
const out = process.argv[3] ?? '.';
const games = Number(process.argv[4] ?? 3);
const taps = Number(process.argv[5] ?? 1500);
const SIZES = [[390, 763], [390, 664], [375, 553], [430, 850], [360, 640]];
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
let bad = 0;

// everything on the phone that can be tapped; leaving the game and forfeiting are left alone
const TAPPABLE = [
  '.dialog button:not([disabled])', '.dialog .card', '.sheet button:not([disabled])', '.sheet button.card',
  '.pt-over button:not([disabled])', '.pt-big button:not([disabled])', '.pt-big .hex.pickable', '.pt-dock button:not([disabled])',
  '.pt-tabs button', '.pt-seats button', '.pt-panel button:not([disabled])', '.pt-mats button:not([disabled])', '.start-view .card', '.start-bar button:not([disabled])', '.pt-notes button',
].join(',');

/** The final scores are up, or a tap that was already on its way pressed "Back to menu" under them. */
const finished = (p) => p.evaluate(() => {
  if (document.querySelector('.scores')) return true;
  if (document.querySelector('.pt, .start-view')) return false;
  try { return JSON.parse(localStorage.getItem('regolith-save:index') ?? '[]').some((x) => x.over); } catch { return false; }
});

const first = Number(process.argv[6] ?? 0);
for (let g = first; g < first + games; g++) {
  const [width, height] = SIZES[g % SIZES.length];
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e)));
  p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await p.goto(url);
  if (g % 2 === 0) for (const name of ['Prelude', 'Venus Next', 'Colonies', 'Turmoil']) await p.locator('.exp-opt', { hasText: name }).locator('input').check();
  await p.locator('#name-0').fill('Tom');
  await p.getByRole('button', { name: 'Start game' }).click();
  await p.waitForSelector('.start-view');
  await p.locator('.start-group[aria-label="Corporations"] .card').first().click();
  if (g % 2 === 0) for (const k of [0, 1]) await p.locator('.start-group[aria-label="Preludes"] .card').nth(k).click();
  for (let i = 0; i < 3; i++) await p.locator('.start-group[aria-label="Starting cards"] .card').nth(i).click();
  await p.screenshot({ path: `${out}/phone-${g}-start.png` });
  await p.locator('.start-bar').getByRole('button', { name: /^Start with/ }).click();
  await p.waitForSelector('.pt');
  // CPUs at full speed
  await p.getByRole('button', { name: 'Menu' }).click();
  await p.locator('.pt-menu select').selectOption('120');
  await p.locator('.pt-sheet header .pt-icon-btn').click();

  let done = 0, stuck = 0, lastState = '', since = 0;
  const seen = new Set();
  for (let i = 0; i < taps; i++) {
    if (await finished(p)) break;
    const hit = await p.evaluate(({ sel, r, r2 }) => {
      const top = (el) => {
        const b = el.getBoundingClientRect();
        if (b.width < 4 || b.height < 4) return false;
        const x = b.left + b.width / 2, y = b.top + b.height / 2;
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false;
        const at = document.elementFromPoint(x, y);
        return !!at && (el.contains(at) || at.contains(el));
      };
      const all = [...document.querySelectorAll(sel)].filter((el) => !/forfeit|leave the table|back to menu/i.test(el.textContent ?? '') && top(el));
      if (!all.length) return null;
      // half the time go for what moves the game on
      const key = all.filter((el) => /confirm turn|place it here|remove it|claim it|play for|use action|go ahead|buy|keep|pass$|end turn|confirm|claim for|discard/i.test(el.textContent ?? ''));
      const el = r2 < 0.45 && key.length ? key[Math.floor(r * key.length)] : all[Math.floor(r * all.length)];
      const b = el.getBoundingClientRect();
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, what: `${el.className?.baseVal ?? el.className}`.split(' ')[0], phase: document.querySelector('.pt')?.getAttribute('data-stage') ?? 'start' };
    }, { sel: TAPPABLE, r: Math.random(), r2: Math.random() });
    if (!hit) { await p.waitForTimeout(120); if (++stuck > 150) { errors.push('nothing to tap for 18 seconds'); break; } continue; }
    stuck = 0;
    seen.add(hit.what);
    await p.touchscreen.tap(hit.x, hit.y);
    done++;
    await p.waitForTimeout(12);
    if (i % 60 === 0) {
      const w = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, scrollY, document.querySelector('.pt-body')?.scrollTop ?? 0]);
      if (w.some((x) => x > 0)) { errors.push(`the page moved: ${w} after ${hit.what}`); break; }
      // whatever moves the game on must be on screen, not scrolled out of sight
      const lost = await p.evaluate(() => [...document.querySelectorAll('.pt-big footer .btn, .pt-dock .pt-btn, .pt-tabs button, .pt-seats button')].filter((el) => { const b = el.getBoundingClientRect(); return b.height > 0 && (b.bottom > innerHeight + 1 || b.right > innerWidth + 1 || b.top < 0 || b.left < 0); }).map((el) => el.textContent));
      if (lost.length) { errors.push(`off the screen: ${lost.join(', ')}`); await p.screenshot({ path: `${out}/phone-${g}-lost.png` }); break; }
      const st = await p.locator('.pt-gen, .scores').first().textContent().catch(() => '');
      if (st !== lastState) { lastState = st; since = i; }
      if (i - since > 900) { errors.push(`stalled in ${st} for ${i - since} taps`); break; }
    }
  }
  await p.screenshot({ path: `${out}/phone-${g}-end.png` });
  const over = await finished(p);
  console.log(`${width}x${height}${g % 2 ? '' : ' all expansions'}: ${done} taps, ${lastState}, ${over ? 'finished' : 'not finished'}; tapped ${[...seen].join(' ')}`);
  if (errors.length) { bad++; console.log(`  ERRORS:\n  ${[...new Set(errors)].slice(0, 6).join('\n  ')}`); }
  await ctx.close();
}
await browser.close();
if (bad) { console.log(`${bad} game${bad === 1 ? '' : 's'} with errors`); process.exit(1); }
console.log('no page errors');
