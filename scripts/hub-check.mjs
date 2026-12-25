// Clicks through the hub, a Fathom game, next-game and forfeit, failing on any page error.
// Usage: node scripts/hub-check.mjs <url> <outdir>
import { chromium } from 'playwright';

const url = (process.argv[2] ?? 'http://localhost:4173').replace(/\/$/, '');
const out = process.argv[3] ?? '.';
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome' });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
p.on('pageerror', (e) => errors.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text())) errors.push(m.text()); });
const shot = (name) => p.screenshot({ path: `${out}/${name}.png`, fullPage: false });

await p.goto(`${url}/`);
await p.waitForSelector('.hub');
await shot('01-hub-empty');
await p.getByRole('button', { name: 'Play Fathom' }).click();
await p.waitForSelector('.fm-menu');
await shot('02-fathom-menu');
// no name yet: the game asks for one instead of calling you "You"
if (!(await p.getByRole('button', { name: 'Start game' }).isDisabled())) errors.push('a game can start without a name');
await p.locator('#fn-0').fill('Tom');
await p.getByRole('button', { name: 'Start game' }).click();
await p.waitForSelector('.fp');
await p.waitForTimeout(600);
await shot('03-fathom-start');

// play our own turns for a while on the phone table: release what we can, otherwise dive; answer prompts
const V = '.fp-page:not([inert]) ';
const at = (sel) => p.locator(V + sel);
let released = 0, dives = 0;
for (let step = 0; step < 400; step++) {
  if (await p.locator('.dialog[aria-label$="wins"]').count()) break;
  // the end-of-tide count: skip it, then continue
  if (await p.locator('.fm-recap').count()) {
    await shot('05a-fathom-tide-recap');
    await p.locator('.recap-foot .btn').click();
    await p.waitForTimeout(150);
    if (await p.locator('.fm-recap').count()) await p.locator('.recap-foot .btn').click();
    await p.waitForTimeout(200);
    await shot('05-fathom-tide2');
    break;
  }
  // the screen follows the others' moves: go straight back
  if (await p.locator('.fp-pane[data-play]').count()) { await at('.fp-btn.back').click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(400); continue; }
  const skip = at('.fp-act .fp-btn:has-text("Skip")');
  if (await skip.count()) {
    if (await at('.fp-slot.lit').count()) await at('.fp-slot.lit').first().click();
    else if (await at('.fp-act .fp-mini').count()) await at('.fp-act .fp-mini').first().click();
    else await skip.click();
    await p.waitForTimeout(80);
    continue;
  }
  if (!(await at('button[data-dive]').count())) { await p.waitForTimeout(200); continue; }
  if ((released + dives) % 3 !== 2 && await at('.fp-dock .fp-mini.ok').count()) {
    await at('.fp-dock .fp-mini.ok').first().click();
    await at('.fp-slot.lit').first().click();
    if (released === 0) await shot('04-fathom-release');
    await at('.fp-btn.gold:has-text("Release")').click();
    released++;
  } else {
    await at('button[data-dive]').nth(released % 3).click();
    if (dives === 0) await shot('04a-fathom-dive');
    await at('.fp-btn.gold').click();
    dives++;
  }
  if (released + dives === 3) { await p.locator('.fp-goal').click(); await shot('04b-fathom-compare'); await p.locator('.fp-compare .fp-x').click(); }
  await p.waitForTimeout(150);
}
if (released + dives < 6) errors.push(`only ${released + dives} turns were played`);
console.log({ released, dives });

// the hub lists the game; Regolith's game offers it as the next one
const menu = async (item) => { await p.locator('.fp-menu-btn').click(); await p.locator('.fp-menu').getByRole('button', { name: item }).click(); };
await menu('Leave game');
await p.getByRole('button', { name: '← All games' }).click();
await p.waitForSelector('.active-list');
await shot('06-hub-with-game');
await p.getByRole('button', { name: 'Play Regolith' }).click();
if ((await p.locator('#name-0').inputValue()) !== 'Tom') errors.push('Regolith did not remember the name typed in Fathom');
await p.getByRole('button', { name: 'Start game' }).click();
await p.waitForSelector('.start-view');
await p.waitForTimeout(400);
await shot('07-regolith-setup');
const next = p.locator('.next-game');
console.log('next game enabled in Regolith:', await next.isEnabled(), await next.getAttribute('aria-label'));
await p.keyboard.press('Escape');
await next.evaluate((b) => b.click());
await p.waitForSelector('.fm-game');
await shot('08-back-in-fathom');

// forfeit: one human against CPUs ends the game
await menu('Forfeit');
await shot('09-forfeit-confirm');
await p.locator('.dialog .btn.danger').click();
await p.waitForSelector('.dialog[aria-label$="wins"]');
await shot('10-forfeit-over');

// desktop look
await p.setViewportSize({ width: 1440, height: 960 });
await p.goto(`${url}/fathom`);
if ((await p.locator('#fn-0').inputValue()) !== 'Tom') errors.push('Fathom did not remember the name');
await p.getByRole('button', { name: 'Start game' }).click();
await p.waitForSelector('.ocean');
await p.waitForTimeout(2500);
await p.screenshot({ path: `${out}/11-fathom-desktop.png` });
await p.goto(`${url}/`);
await p.waitForSelector('.hub');
await p.screenshot({ path: `${out}/12-hub-desktop.png` });

await browser.close();
if (errors.length) { console.error('page errors:\n' + errors.join('\n')); process.exit(1); }
console.log('ok');
