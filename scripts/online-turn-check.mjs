// The online simulation with a slow referee (?lag=), on a phone and on a desktop: "Your turn" must
// pop up for the player whose turn has just come and for nobody else, whoever made the last move.
// Usage: node scripts/online-turn-check.mjs <dev-url>
import { chromium } from 'playwright';

const url = `${process.argv[2] ?? 'http://localhost:5173/regolith'}?lag=180#online-sim`;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errors = [];
for (const [width, height] of [[390, 763], [1440, 960]]) {
  const phone = width < 700, size = `${width}x${height}`;
  const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: 'no-preference', isMobile: phone, hasTouch: phone });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${size}: ${e}`));
  await p.addInitScript(() => {
    window.banners = [];
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) {
        const x = n.nodeType !== 1 ? null : n.matches('.banner') ? n : n.querySelector('.banner');
        if (x) window.banners.push(`${x.closest('[data-seat]')?.getAttribute('data-seat')}: ${x.textContent}`);
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await p.goto(url);
  await p.locator('.sim-bar button').first().waitFor();
  const seat = (u) => p.locator(`[data-seat=${u}]`).first();
  const viewAs = async (name) => {
    await p.evaluate((n) => [...document.querySelectorAll('.sim-bar button')].find((x) => x.textContent === n).click(), name);
    await p.waitForTimeout(120);
  };
  const press = (u, sel, re) => p.evaluate(({ u, sel, re }) => {
    const el = [...document.querySelector(`[data-seat=${u}]`).querySelectorAll(sel)].find((x) => !x.disabled && new RegExp(re, 'i').test(x.textContent));
    el?.click();
    return !!el;
  }, { u, sel, re });
  for (const [u, name] of [['u0', 'Tom'], ['u1', 'Ana']]) {
    await viewAs(name);
    await seat(u).locator('.start-group[aria-label="Corporations"] .card', { hasText: 'Beginner' }).click();
    await press(u, 'button', '^Start with');
    await p.waitForTimeout(1200);
  }
  const status = (u) => seat(u).locator(phone ? '.pt-status' : '.status').first().textContent().catch(() => '');
  const power = async (u) => {
    if (!phone) return press(u, '.sp-btn', 'Power plant');
    await press(u, '.pt-dock button', '^Projects');
    await p.waitForTimeout(150);
    return press(u, '.pt-proj', 'Power plant');
  };
  let moves = 0;
  for (let turn = 0; turn < 5; turn++) {
    await p.waitForTimeout(turn ? 1500 : 4500);
    const up = /^Your/.test(await status('u0')) ? 'u0' : /^Your/.test(await status('u1')) ? 'u1' : null;
    if (!up) continue;
    await viewAs(up === 'u0' ? 'Tom' : 'Ana');
    await p.evaluate(() => { window.banners = []; });
    let how = 'passed';
    if (turn < 4 && await power(up)) {
      await p.waitForTimeout(250);
      how = await power(up) ? 'built twice' : 'built once';
      if (how === 'built once') await press(up, 'button', '^End turn$');
    } else await press(up, 'button', '^Pass$');
    await p.waitForTimeout(300);
    await press(up, 'button', '^Confirm turn');
    await p.waitForTimeout(3800);
    const seen = await p.evaluate(() => window.banners), rival = up === 'u0' ? 'u1' : 'u0';
    const now = [await status('u0'), await status('u1')];
    console.log(`${size}: ${up} ${how}. Banners: ${JSON.stringify(seen)}. Statuses: ${JSON.stringify(now)}`);
    if (seen.join() !== `${rival}: Your turn`) errors.push(`${size}: after ${up} ${how}, the banners were ${JSON.stringify(seen)}`);
    if (now.filter((x) => /^Your/.test(x)).length !== 1) errors.push(`${size}: "Your turn" shows on ${JSON.stringify(now)}`);
    moves++;
  }
  if (moves < 4) errors.push(`${size}: only ${moves} turns were played`);
  await ctx.close();
}
await browser.close();
console.log(errors.length ? `FAILED\n${errors.join('\n')}` : 'Turn announcements OK');
process.exit(errors.length ? 1 : 0);
