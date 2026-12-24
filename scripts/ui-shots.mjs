// Screenshots of every main screen at desktop and phone widths, from saved states made with
// scripts/ui-state.ts. Usage: node scripts/ui-shots.mjs <origin> <outdir> <statedir> [only]
//   statedir holds mid.json, exp.json and over.json
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const [origin = 'http://localhost:4173', out = '.', states = '.', only = ''] = process.argv.slice(2);
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errors = [];
const load = (n) => readFileSync(`${states}/${n}.json`, 'utf8');
const SAVES = { mid: load('mid'), exp: load('exp'), over: load('over') };

async function open(path, width, height, mobile = false) {
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  await ctx.addInitScript((saves) => {
    const idx = [];
    for (const [k, v] of Object.entries(saves)) {
      localStorage.setItem(`regolith-save:${k}`, v);
      const s = JSON.parse(v);
      idx.push({ id: k, updated: Date.now(), over: s.phase === 'over', title: `Generation ${s.generation}`, players: s.players.map((p) => p.name).join(', ') });
    }
    localStorage.setItem('regolith-save:index', JSON.stringify(idx));
  }, SAVES);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${path}: ${e}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|fonts\.g/.test(m.text())) errors.push(`${path}: ${m.text()}`); });
  await p.goto(origin + path);
  await p.waitForTimeout(900);
  return p;
}
const shot = async (name, path, w, h, { full = false, mobile = false, act } = {}) => {
  if (only && !name.includes(only)) return;
  const p = await open(path, w, h, mobile);
  if (act) await act(p);
  await p.screenshot({ path: `${out}/${name}.png`, fullPage: full });
  const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (over > 0) console.log(`${name}: horizontal overflow ${over}px`);
  await p.context().close();
};
const reveal = async (p) => { const b = p.getByRole('button', { name: /show my hand/ }); if (await b.count()) { await b.click(); await p.waitForTimeout(500); } };

await shot('d-hub', '/', 1440, 900);
await shot('d-menu', '/regolith', 1440, 960);
await shot('d-table', '/regolith?local=mid', 1440, 960, { act: reveal });
await shot('d-table-full', '/regolith?local=mid', 1440, 960, { full: true, act: reveal });
await shot('d-exp-full', '/regolith?local=exp', 1440, 960, { full: true, act: reveal });
await shot('d-over', '/regolith?local=over', 1440, 960);
await shot('d-gallery', '/regolith#gallery', 1440, 960);
await shot('d-start', '/regolith', 1440, 960, { act: async (p) => { await p.locator('#name-0').fill('Tom'); await p.getByRole('button', { name: 'Start game' }).click(); await p.waitForSelector('.start-view'); await p.waitForTimeout(500); } });
await shot('d-card', '/regolith?local=mid', 1440, 960, { act: async (p) => { await reveal(p); await p.locator('.hand-cards .card').first().click(); await p.waitForTimeout(400); } });
await shot('d-ma', '/regolith?local=mid', 1440, 960, { act: async (p) => { await reveal(p); await p.locator('.ma-chip').first().click(); await p.waitForTimeout(400); } });
await shot('m-hub', '/', 390, 844, { mobile: true, full: true });
await shot('m-menu', '/regolith', 390, 844, { mobile: true });
await shot('m-table', '/regolith?local=mid', 390, 844, { mobile: true, act: reveal });
await shot('m-table-full', '/regolith?local=mid', 390, 844, { mobile: true, full: true, act: reveal });
await shot('m-start', '/regolith', 390, 844, { mobile: true, act: async (p) => { await p.locator('#name-0').fill('Tom'); await p.getByRole('button', { name: 'Start game' }).click(); await p.waitForSelector('.start-view'); await p.waitForTimeout(500); } });
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
