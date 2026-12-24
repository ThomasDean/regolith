// The online simulation (#online-sim) on a phone: two people and a CPU, every move through the
// real referee, each on their own phone table. Checks the waiting note after an early pick, that
// a rival's hand stays hidden, and plays on at random without page errors.
// Usage: node scripts/online-phone-check.mjs <dev-url> <outdir> [taps]
import { chromium } from 'playwright';

const url = (process.argv[2] ?? 'http://localhost:5173/regolith') + '#online-sim';
const out = process.argv[3] ?? '.';
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const ctx = await browser.newContext({ viewport: { width: 390, height: 763 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errors.push(m.text()); });
await p.goto(url);
const seat = (u) => p.locator(`[data-seat=${u}]`).first();
// the bar that swaps between the two phones is only part of the test: keep it off the table
await p.addStyleTag({ content: '.sim-bar { transform: scale(0.01); transform-origin: 0 100%; }' });
const viewAs = (name) => p.evaluate((n) => [...document.querySelectorAll('.sim-bar button')].find((b) => b.textContent === n).click(), name).then(() => p.waitForTimeout(80));
const start = async (u, cards) => {
  await seat(u).locator('.start-group[aria-label="Corporations"] .card').first().click();
  for (let i = 0; i < cards; i++) await seat(u).locator('.start-group[aria-label="Starting cards"] .card').nth(i).click();
  await seat(u).locator('.start-bar').getByRole('button', { name: /^Start with/ }).click();
  await p.waitForTimeout(500);
};
await seat('u0').locator('.start-view').waitFor();
await viewAs('Ana');
await start('u1', 1);
console.log('Ana after picking early:', await seat('u1').locator('.pt-note').first().textContent());
await p.screenshot({ path: `${out}/online-phone-1.png` });
await viewAs('Tom');
await start('u0', 2);
await p.waitForTimeout(2500);
await p.screenshot({ path: `${out}/online-phone-2.png` });
console.log('Tom:', await seat('u0').locator('.pt-status').textContent(), '·', await seat('u0').locator('.pt-dock').innerText().then((t) => t.replace(/\s+/g, ' ')));
await viewAs('Ana');
console.log('Ana:', await seat('u1').locator('.pt-status').textContent(), '·', await seat('u1').locator('.pt-dock').innerText().then((t) => t.replace(/\s+/g, ' ')));

let taps = 0, idle = 0;
for (let i = 0; i < Number(process.argv[4] ?? 500) && idle < 80; i++) {
  if (await seat('u0').locator('.scores').count()) break;
  let u = null;
  for (const c of ['u0', 'u1']) {
    const st = (await seat(c).locator('.pt-status').first().textContent().catch(() => '')) ?? '';
    if (/^(Your|Confirm|Buy your|Play your|Place your|Choose your)/.test(st)) { u = c; break; }
  }
  if (!u) { idle++; await p.waitForTimeout(120); continue; }
  await viewAs(u === 'u0' ? 'Tom' : 'Ana');
  const hit = await p.evaluate(({ uid, r, r2 }) => {
    const root = [...document.querySelectorAll(`[data-seat=${uid}]`)][0];
    const all = [...root.querySelectorAll('.dialog button:not([disabled]), .sheet button:not([disabled]), .pt-over button:not([disabled]), .pt-big button:not([disabled]), .pt-big .hex.pickable, .pt-dock button:not([disabled]), .pt-tabs button, .pt-panel button:not([disabled]), .pt-mats button:not([disabled])')].filter((el) => {
      const b = el.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
      const at = x > 0 && y > 0 && x < innerWidth && y < innerHeight ? document.elementFromPoint(x, y) : null;
      return !!at && (el.contains(at) || at.contains(el)) && !/forfeit|leave the table|seats/i.test(el.textContent ?? '');
    });
    const key = all.filter((el) => /confirm turn|place it here|remove it|claim it|play for|use action|go ahead|buy|keep|pass$|end turn|confirm|discard/i.test(el.textContent ?? ''));
    const el = r2 < 0.5 && key.length ? key[Math.floor(r * key.length)] : all[Math.floor(r * all.length)];
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
  }, { uid: u, r: Math.random(), r2: Math.random() });
  if (!hit) { idle++; await p.waitForTimeout(100); continue; }
  idle = 0;
  await p.touchscreen.tap(hit.x, hit.y);
  taps++;
  await p.waitForTimeout(25);
}
await p.screenshot({ path: `${out}/online-phone-3.png` });
console.log(`${taps} taps, generation ${await seat('u0').locator('.pt-gen b').first().textContent().catch(() => 'over')}`);
console.log(errors.length ? `ERRORS:\n${[...new Set(errors)].slice(0, 8).join('\n')}` : 'no page errors');
await browser.close();
if (errors.length) process.exit(1);
