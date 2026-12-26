#!/usr/bin/env node
// Paints Hedgerow's pictures into public/art/hedgerow. Everything is drawn by the code beside this file.
//   node art/hedgerow/build.mjs birds [id,id]   the 60 bird cards
//   node art/hedgerow/build.mjs plants | scene | menu [names]   or all (about three minutes); focus: just focus.ts
//   node art/hedgerow/build.mjs paint <folder> [birds/robin,plants/ivy,sky,...]   large PNGs to look at; publishes nothing
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const HERE = dirname(fileURLToPath(import.meta.url)), OUT = join(HERE, '../../public/art/hedgerow');
const [part = 'all', a1, a2] = process.argv.slice(2);
const tmp = mkdtempSync(join(tmpdir(), 'hedgerow-'));
const { outputFiles: [js] } = await build({ entryPoints: [join(HERE, 'stage.js')], bundle: true, write: false, format: 'iife' });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
page.on('pageerror', (e) => console.error('page:', e.message));
await page.setContent('<!doctype html><body style="margin:0">'); await page.addScriptTag({ content: js.text });
const png = async (expr, arg) => Buffer.from((await page.evaluate(expr, arg)).split(',')[1], 'base64');
const webp = (jobs) => { if (!jobs.length) return; writeFileSync(join(tmp, 'jobs.json'), JSON.stringify(jobs)); execFileSync('python3', ['-c', `
import json,os,sys
from PIL import Image
for src,dst,q,a in json.load(open(sys.argv[1])):
    os.makedirs(os.path.dirname(dst),exist_ok=True); im=Image.open(src)
    if im.mode=='RGBA' and im.getextrema()[3][0]==255: im=im.convert('RGB')
    im.save(dst,'WEBP',quality=q,method=6,alpha_quality=a)`, join(tmp, 'jobs.json')], { stdio: 'inherit' }); };
try {
  const all = await page.evaluate(() => window.hedgerow.ids);
  // a job is [name under public/art/hedgerow, how to paint it, its argument, WebP quality, quality of the cut-out edge]
  const only = a1 && part !== 'paint' ? a1.split(',') : null, want = (p) => part === p || part === 'all' || part === 'paint', jobs = [], add = (name, fn, arg, q, alpha = 45) => { if (!only || only.some((o) => name.split('/').pop().startsWith(o))) jobs.push([name, fn, arg, q, alpha]); };
  if (want('birds')) for (const id of all) add(`birds/${id}`, (i) => window.hedgerow.bird(i, 500, 600), id, 76);
  if (want('plants')) for (const id of await page.evaluate(() => window.hedgerow.plants)) for (const s of ['spring', 'summer', 'autumn', 'winter']) add(`plants/${id}-${s}`, ([i, t]) => window.hedgerow.plant(i, t, 200), [id, s], 72);
  if (want('scene')) { for (const h of ['dawn', 'day', 'dusk']) add(`sky-${h}`, (x) => window.hedgerow.sky(x), h, 84); for (const s of ['spring', 'summer', 'autumn', 'winter']) add(`hedge-${s}`, (x) => window.hedgerow.hedge(x), s, 58, 38); for (const k of ['singer', 'finch', 'climber', 'strider', 'hunter']) add(`away-${k}`, (x) => window.hedgerow.away(x), k, 70); add('back', () => window.hedgerow.back(), null, 74); }
  if (want('menu')) add('menu', () => window.hedgerow.menu(), null, 74);
  if (part === 'paint') { // look at anything without publishing it
    mkdirSync(a1, { recursive: true }); const pick = a2 ? a2.split(',') : null;
    for (const [name, fn, arg] of jobs) if (!pick || pick.some((o) => name === o || name.startsWith(o))) { const f = name.replace('/', '_'); writeFileSync(join(a1, `${f}.png`), await png(name.startsWith('birds/') ? (i) => window.hedgerow.bird(i, 750, 900) : fn, arg)); }
  } else {
    const list = []; for (const [i, [name, fn, arg, q, alpha]] of jobs.entries()) { const f = join(tmp, `${i}.png`); writeFileSync(f, await png(fn, arg)); list.push([f, join(OUT, `${name}.webp`), q, alpha]); } webp(list);
    if ((want('birds') || part === 'focus') && !only) { const f = {}; for (const id of all) f[id] = await page.evaluate((i) => window.hedgerow.focus(i), id); writeFileSync(join(HERE, '../../src/hedgerow/ui/art/focus.ts'), `// Written by art/hedgerow/build.mjs: where each bird is in its picture (middle x, middle y, width, height, the bill's x and y), as shares.\nexport const FOCUS: Record<string, [x: number, y: number, w: number, h: number, bx: number, by: number]> = {\n${Object.entries(f).map(([k, v]) => `  '${k}': [${v.join(', ')}],`).join('\n')}\n};\n`); }
  }
} finally { await browser.close(); rmSync(tmp, { recursive: true, force: true }); }
