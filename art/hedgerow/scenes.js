// The hedge itself: the landscape behind the table, the menu picture, the card back and the empty perches.
import { C, Painter, clamp, css, dark, fbm, finish, lerp, mix, noise, pale, rad, wash } from './paint.js';
import { berry, bower, grass, ground, leaf, spray, twig } from './nature.js';
import { feather } from './anatomy.js';

const LEAFY = {
  spring: { dark: ['#4f7040', '#5a7c46', '#46663c'], mid: ['#7a9c50', '#88aa58', '#6c9048'], light: ['#a8c46c', '#b8d078', '#98b862'], earth: '#7a6244', turf: ['#8aae56', '#a3c066', '#74984a'] },
  summer: { dark: ['#38563a', '#42603c', '#304c34'], mid: ['#557c44', '#628a4a', '#4b703e'], light: ['#83a556', '#92b25e', '#769a50'], earth: '#6f583e', turf: ['#7f9a4a', '#98ac58', '#668444'] },
  autumn: { dark: ['#5a4630', '#66502f', '#4c3f30'], mid: ['#94703a', '#a8803a', '#8a6236'], light: ['#cf9c48', '#d9ac54', '#c4823c'], earth: '#6b4a34', turf: ['#a09a50', '#b8a85c', '#888a48'] },
  winter: { dark: ['#4c4644', '#565050', '#423e40'], mid: ['#6c6460', '#787068', '#625c5a'], light: ['#a89a88', '#b8ac9a', '#948a7c'], earth: '#75685a', turf: ['#b3b49c', '#c9cab4', '#9a9c86'] },
};

/** One soft sprig of plain dabs: no pen line, so that it stays behind whatever is put on it. */
function dabLeaf(c, x, y, a, l, w, col, al) { const s = Math.sin(a), k = Math.cos(a), X = x + k * l, Y = y + s * l; c.globalAlpha = al; c.fillStyle = css(col); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + k * l * 0.4 - s * w, y + s * l * 0.4 + k * w, X, Y); c.quadraticCurveTo(x + k * l * 0.4 + s * w, y + s * l * 0.4 - k * w, x, y); c.fill(); }

/**
 * A stretch of hedge, w x h, cut out above. top(x) is the line of its crown and bank(x) of the ground; n thins the leaves.
 */
export function hedge(p, season, { top, bank, size = 15, n = 1, quiet = 1, bare = season === 'winter' ? 0.16 : 1 } = {}) {
  const c = p.cx, L = LEAFY[season], r = p.rnd, w = p.w, h = p.h;
  // the dark inside of the hedge
  const pts = []; for (let i = 0; i <= 40; i++) { const x = -20 + (i / 40) * (w + 40); pts.push([x, top(x) + size * 1.4 + r.in(-size, size) * 0.5]); }
  c.save(); c.filter = `blur(${size * 0.28 * p.S}px)`; const g = c.createLinearGradient(0, top(w / 2), 0, h); g.addColorStop(0, css(L.mid[0], bare < 1 ? 0.12 : 1)); g.addColorStop(0.3, css(mix(L.dark[0], L.mid[2], 0.3), bare < 1 ? 0.5 : 1)); g.addColorStop(0.62, css(L.dark[2], bare < 1 ? 0.8 : 1)); g.addColorStop(1, css(dark(L.earth, 0.3), 1));
  c.fillStyle = g; c.beginPath(); pts.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.lineTo(w + 20, h + 20); c.lineTo(-20, h + 20); c.fill(); c.restore();
  // stems: hawthorn and hazel poles going up into the crown, crossing
  const poles = Math.round(w / (bare < 1 ? 11 : 26)); for (let i = 0; i < poles; i++) { const x = ((i + r()) / poles) * w, b = bank(x), t = top(x) + r.in(-0.2, 0.3) * size * (bare < 1 ? 3 : 0), l = r.in(-0.16, 0.16) * h, cw = r.in(0.12, 0.42) * size, col = mix(r.pick(['#6a5646', '#7a6450', '#57483e']), L.dark[1], 0.35); p.ink([[x, b + 6], [x + l * 0.3 + r.in(-8, 8), lerp(b, t, 0.4)], [x + l * 0.7, lerp(b, t, 0.72)], [x + l, t]], cw * 1.6, { col, a: bare < 1 ? 0.8 : 0.62, ends: [1, 0.15] }); if (bare < 1 || i % 2) for (let j = 0; j < (bare < 1 ? 11 : 3); j++) { const q = r.in(0.25, 0.98), X = x + l * q, Y = lerp(b, t, q), a = -Math.PI / 2 + r.in(-1.1, 1.1), m = r.in(2, 6) * size; if (bare < 1 && j % 3 === 0) p.ink([[X + 1, Y - 2], [X + Math.cos(a) * m * 0.5 + 4, Y + Math.sin(a) * m * 0.5 - 2]], cw * 0.4, { col: '#eef3f7', a: 0.75, ends: [0.8, 0.1] }); p.ink([[X, Y], [X + Math.cos(a) * m * 0.5 + 3, Y + Math.sin(a) * m * 0.5], [X + Math.cos(a) * m, Y + Math.sin(a) * m]], cw * 0.6, { col, a: bare < 1 ? 0.75 : 0.45, ends: [1, 0.05] }); } }
  // leaves, dark to light, in clumps
  const total = Math.round((w * h) / (size * size) * 7 * n * bare);
  for (let i = 0; i < total; i++) {
    const t = i / total, x = r() * (w + 40) - 20, ty = top(x), by = bank(x), u = r(), y = lerp(ty - size * 0.5, by + size, u), clump = fbm(x / (size * 5) + 3, y / (size * 4), 3), depth = clamp((y - ty) / (by - ty)), lit = clump * 1.5 - 0.3 - depth * 0.45 + (y < ty + size * 2.4 ? 0.3 : 0);
    if (t > 0.45 && lit < t - 0.35) continue;
    const set = t < 0.42 ? L.dark : lit > 0.62 && t > 0.72 ? L.light : L.mid, a = r() * 6.283, l = size * r.in(0.75, 1.35);
    dabLeaf(c, x, y, a, l, l * r.in(0.28, 0.42), mix(r.pick(set), L.mid[1], quiet * 0.25), 0.72);
  }
  c.globalAlpha = 1;
  // sprigs that break the skyline
  if (bare === 1) for (let i = 0; i < w / (size * 1.6); i++) { const x = r() * w, y = top(x) + size, a = -Math.PI / 2 + r.in(-0.6, 0.6), m = size * r.in(1.6, 3.6); p.ink([[x, y], [x + Math.cos(a) * m, y + Math.sin(a) * m]], size * 0.13, { col: L.dark[0], a: 0.8, ends: [1, 0.2] }); for (let j = 1; j < 7; j++) dabLeaf(c, x + (Math.cos(a) * m * j) / 6, y + (Math.sin(a) * m * j) / 6, a + (j % 2 ? 0.95 : -0.95), size * 0.95, size * 0.33, r.pick([...L.mid, ...L.light]), 0.95); c.globalAlpha = 1; }
  // the season's own touch
  const spotsAt = (k, f) => { for (let i = 0; i < k; i++) { const x = r() * w, u = Math.pow(r(), 1.5), y = lerp(top(x), bank(x), u * 0.9); if (fbm(x / (size * 6) + 40, y / (size * 5), 2) < 0.5) continue; f(x, y, 1 - u * 0.5); } };
  if (season === 'spring') spotsAt((w * h) / 210 * n, (x, y, a) => { for (let j = 0; j < 5; j++) p.dab(x + Math.cos(j * 1.26) * size * 0.17, y + Math.sin(j * 1.26) * size * 0.17, size * 0.16, size * 0.16, j % 2 ? '#fbf6ee' : '#f3e3e2', { a: a * 0.9, soft: 0.2 }); });
  if (season === 'summer') spotsAt(w / 7, (x, y, a) => { for (let j = 0; j < 5; j++) p.dab(x + Math.cos(j * 1.26) * size * 0.3, y + Math.sin(j * 1.26) * size * 0.3, size * 0.27, size * 0.24, '#f1c3cc', { a: a * 0.85, soft: 0.3 }); p.dab(x, y, size * 0.12, size * 0.12, '#e8c860', { a, soft: 0.2 }); });
  if (season === 'autumn') spotsAt((w * h) / 330 * n, (x, y, a) => { for (let j = 0; j < 3; j++) { const X = x + r.in(-0.5, 0.5) * size, Y = y + r.in(-0.4, 0.5) * size; p.dab(X, Y, size * 0.17, size * 0.17, '#b8352a', { a, soft: 0.15 }); p.dab(X - size * 0.05, Y - size * 0.06, size * 0.04, size * 0.04, '#ffe6d0', { a: a * 0.8, soft: 0.2 }); } });
  if (season === 'winter') { spotsAt(w / 4, (x, y) => p.dab(x, y, size * 0.17, size * 0.17, '#a83a30', { a: 0.85, soft: 0.15 })); for (let i = 0; i < (w * h) / 170; i++) { const x = r() * w, u = Math.pow(r(), 2.2), y = lerp(top(x) - size, bank(x), u); p.dab(x, y, size * r.in(0.04, 0.12), size * r.in(0.03, 0.07), '#f3f7fb', { a: 0.75 * (1 - u * 0.6), soft: 0.4 }); } }
  // the bank: earth, roots and turf
  const bp = []; for (let i = 0; i <= 30; i++) { const x = -20 + (i / 30) * (w + 40); bp.push([x, bank(x) + r.in(-3, 3)]); }
  p.part(p.blob([...bp, [w + 20, h + 20, 1], [-20, h + 20, 1]], 4), { col: L.earth, ink: 0, round: 0.2, shadow: 0, rim: 0, drop: 0.7, marks: () => { for (let i = 0; i < w / 5; i++) { const x = r() * w, y = lerp(bank(x), h, r()); p.dab(x, y, r.in(0.5, 2) * size, r.in(0.2, 0.6) * size, r.pick([dark(L.earth, 0.3), pale(L.earth, 0.14), mix(L.earth, '#8a5a3a', 0.4)]), { a: 0.35, soft: 0.7 }); } } });
  for (let i = 0; i < w / 90; i++) { let x = r() * w, y = bank(x) + 2; const q = [[x, y]]; for (let j = 0; j < 4; j++) q.push([x += r.in(-2.4, 2.4) * size, y += r.in(0.6, 1.6) * size]); p.ink(q, size * 0.3, { col: pale(L.earth, 0.18), a: 0.6, ends: [1, 0.05] }); }
  if (season === 'autumn') for (let i = 0; i < w / 5; i++) { const x = r() * w; dabLeaf(c, x, lerp(bank(x), h, r()), r() * 6.28, size * 0.9, size * 0.3, r.pick(['#c98a3e', '#b5652f', '#d9a850', '#94582f']), 0.85); } c.globalAlpha = 1;
  for (let i = 0; i < w / 2.4; i++) { const x = r() * w, y = bank(x) + r.in(0, 0.5) * size, l = r.in(0.9, 2.4) * size, a = r.in(-0.5, 0.5); p.ink([[x, y], [x + a * l * 0.4, y - l * 0.6], [x + a * l, y - l]], size * 0.17, { col: r.pick(L.turf), a: 0.85, ends: [1, 0] }); }
}

/** A hedge standing a little way behind a bird, softened and washed with the hour's light. y is its top. */
export function hedgeBehind(p, season, y, { veil = 0.5, size = 24, tone } = {}) {
  const f = typeof y === 'function' ? y : (x) => y + Math.sin(x / 74 + y) * 12 + noise(x / 50, y) * 26, under = p.layer(); hedge(p, season, { top: f, bank: () => 690, size, n: 0.8, quiet: 0.6 });
  const c = p.cx; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop'; c.fillStyle = css(tone ?? { dawn: '#d9b49c', day: '#c3d6b8', dusk: '#a8624c' }[p.hour], veil); c.fillRect(0, 0, p.cv.width, p.cv.height); c.restore();
  const body = p.layer(under); p.cx.save(); p.cx.setTransform(1, 0, 0, 1, 0, 0); p.cx.filter = `blur(${1.5 * p.S}px)`; p.cx.globalAlpha = 0.86; p.cx.drawImage(body, 0, 0); p.cx.restore();
}
/** Behind the table: the sky and far fields for one hour. */
export function paintSky(hour) {
  const p = new Painter(600, 500, 1.2, 'sky' + hour, hour); wash(p, { hour, seed: 'sky' + hour, bare: 0, sky: { dawn: 2, day: 2, dusk: 0 }[hour], glow: { dawn: [0.22, 0.3, 0.42], day: [0.6, 0.12, 0.5], dusk: [0.76, 0.34, 0.4] }[hour] });
  const [a, b, s] = { dawn: ['#c9a898', '#a8957c', '#fff0d0'], day: ['#a9bfa0', '#8fa878', null], dusk: ['#94606a', '#6a4654', '#ffe0a0'] }[hour];
  if (s) { const x = hour === 'dawn' ? 128 : 470; p.dab(x, 128, 46, 46, s, { a: 0.4, soft: 1 }); p.dab(x, 128, 22, 22, s, { a: 0.95, soft: 0.1 }); }
  else for (const [x, y, k] of [[120, 70, 1], [420, 46, 0.8], [520, 96, 0.6]]) for (let i = 0; i < 9; i++) p.dab(x + (i - 4) * 15 * k, y - Math.sin((i / 8) * 3.1) * 14 * k, 20 * k, 11 * k, '#fbfaf0', { a: 0.45, soft: 0.8 });
  p.fill(p.blob([[-40, 190], [120, 168], [300, 186], [460, 164], [660, 184], [660, 560, 1], [-40, 560, 1]]), a, { soft: 1.6 }); p.fill(p.blob([[-40, 224], [150, 212], [330, 226], [500, 206], [660, 220], [660, 560, 1], [-40, 560, 1]]), b, { soft: 1.6 });
  finish(p.cv, 1.2, { grain: 0.03 }); return p.cv;
}
/** The hedge in front of it, dressed for one season and lit plainly: the hour's tint is laid over in CSS. */
export function paintHedge(season) {
  const p = new Painter(600, 500, 1.7, 'hedge', 'day'), top = (x) => 66 + Math.sin(x / 61) * 9 + Math.sin(x / 23 + 2) * 5 + noise(x / 40, 7) * 16, bank = (x) => 434 + Math.sin(x / 90 + 1) * 6 + noise(x / 50, 3) * 8;
  hedge(p, season, { top, bank, size: 12.5 }); p.cx.save(); p.cx.globalCompositeOperation = 'source-atop'; const g = p.cx.createLinearGradient(0, 0, 0, 500); g.addColorStop(0, 'rgba(255,246,214,0.12)'); g.addColorStop(0.35, 'rgba(40,40,46,0.06)'); g.addColorStop(0.8, 'rgba(28,24,34,0.26)'); g.addColorStop(1, 'rgba(28,24,34,0.1)'); p.cx.fillStyle = g; p.cx.fillRect(0, 0, 600, 500); p.cx.restore();
  finish(p.cv, 1.7, { grain: 0.03 }); return p.cv;
}

/** A dropped feather lying along +x: a curved shaft, vanes of barbs that part here and there, down at the base. */
function plume(p, len, w, col, edge, { bend = 0.1, bars, tip } = {}) {
  const y = (t) => -Math.sin(t * Math.PI * 0.62) * len * bend, V = (t, v) => [t * len, y(t) + v * w], up = [[0.1, -0.1], [0.2, -0.3], [0.42, -0.44], [0.66, -0.43], [0.86, -0.28]], dn = [[0.86, 0.22], [0.64, 0.5], [0.4, 0.56], [0.2, 0.4], [0.1, 0.12]];
  const O = p.pt([0, 0]), X = p.pt([1, 0]), base = Math.atan2(X[1] - O[1], X[0] - O[0]), L = Math.hypot(X[0] - O[0], X[1] - O[1]) * len, ux = Math.cos(base), uy = Math.sin(base);
  const flow = (px, py) => { const t = clamp(((px - O[0]) * ux + (py - O[1]) * uy) / L), v = -(px - O[0]) * uy + (py - O[1]) * ux - y(t) * p.k; return [base + (v < 0 ? -0.52 : 0.52) * (1 - t * 0.35), -t * 900, 0]; };
  p.part(p.blob([V(0.06, 0), ...up.map(([t, v]) => V(t, v)), [...V(1, 0), 1], ...dn.map(([t, v]) => V(t, v))]), { col, ink: 1.3, round: 0.5, shadow: 0.2, fur: { len: 26, w: 2.2, gap: 2.8, flow, wild: 0.05, swirl: 0.12, vary: 0.1, alpha: 0.85, neat: 0.8 }, marks: () => { if (edge) p.fill(p.blob([V(0.12, 0.04), V(0.4, 0.2), V(0.7, 0.16), V(0.96, 0.02), V(0.8, 0.6), V(0.4, 0.8), V(0.12, 0.6)]), edge, { soft: 5 }); if (bars) for (let i = 0; i < bars.n; i++) { const t = lerp(0.2, 0.93, i / (bars.n - 1)); p.ink([V(t + 0.07, -0.6), V(t, 0), V(t + 0.07, 0.7)], bars.w, { col: bars.col, a: 0.92, ends: [0.8, 0.8] }); } if (tip) p.dab(...V(0.97, 0), len * 0.1, w * 0.5, tip, { soft: 0.4 }); } });
  for (const [t, v] of [[0.5, -0.46], [0.74, 0.42], [0.34, 0.56]]) p.ink([V(t, v), V(t - 0.07, v * 0.45)], 1.6, { a: 0.55, ends: [1, 0.1] });
  for (let i = 0; i < 26; i++) { const q = i % 2 ? 1 : -1, t = p.rnd.in(0.0, 0.17); p.ink([V(t, 0), V(t + 0.02, q * 0.16), V(t - p.rnd.in(0.0, 0.07), q * p.rnd.in(0.24, 0.42))], 1.3, { col: '#f6efe2', a: 0.9, ends: [1, 0.1] }); }
  p.ink([V(-0.2, 0.06), V(0, 0), V(0.4, 0), V(0.75, 0), V(0.98, 0)], 4.2, { col: '#efe4d0', a: 1, ends: [0.7, 0.1] }); p.ink([V(-0.2, 0.09), V(0.1, 0.02), V(0.5, 0.02)], 1.1, { a: 0.5 });
}

/** What a card shows when its bird has flown south: the kin's usual perch, a little frost and one dropped feather. */
const PLUME = { singer: ['#8a6a4a', '#d9c4a0'], finch: ['#3a3634', '#f0c832'], climber: ['#3f78b0', '#e9edf2'], strider: ['#24303f', '#5fa3d0'], hunter: ['#b87a48', '#e8cba0'] };
export function paintAway(kin) {
  const p = new Painter(500, 600, 2, 'away' + kin, 'dawn'); wash(p, { hour: 'dawn', seed: 'away' + kin, sky: ['#a9b3c4', '#cdd0d4', '#e9e3d6', '#d3d3cb'], tint: '#b9c0c0' });
  const shut = () => { p.cx.save(); p.cx.setTransform(1, 0, 0, 1, 0, 0); p.cx.drawImage(p.paper, 0, 0); p.cx.restore(); };
  bower(p, ['#a3a8ac', '#b3b0a8', '#989c9c'], 34, { a: 0.42, size: [30, 54] }); let f;
  if (kin === 'strider') { ground(p, (x) => 452 + Math.sin(x / 70) * 5, { col: '#8a8274', turf: 34, n: 0, stones: 7 }); f = [250, 470, 8]; for (let i = 0; i < 6; i++) { const x = 130 + i * 52, y = 500 + (i % 2) * 26 - i * 3; for (const a of [-150, -180, -210, 0]) p.ink([[x, y], [x + Math.cos(rad(a)) * (a ? 21 : 12), y + Math.sin(rad(a)) * 14]], 3, { col: '#4c463e', a: 0.55 }); } }
  else { const s = twig(p, [[-40, 482, 12], [150, 466, 11], [330, 476, 10], [540, 436, 7]], '#6e6058', { bark: 1.6, lichen: 8, thorns: kin === 'climber' ? 0 : 6 }); twig(p, [[350, 474, 6], [420, 400, 4], [452, 322, 2]], '#6e6058', { thorns: 2 }); for (const [x, y] of [[424, 420], [446, 372]]) { p.ink([[x, y - 14], [x + 3, y]], 1.6); berry(p, x + 3, y + 9, 10); } p.raw(() => { for (let i = 0; i < 90; i++) { const [x, y] = s.at(p.rnd(), p.rnd.in(-1, -0.5)); p.dab(x, y - 1, p.rnd.in(2, 5), p.rnd.in(1.4, 2.6), '#fbfdff', { a: 0.9, soft: 0.3 }); } }); f = [214, 442, -34]; }
  shut();
  p.at(f[0] - (kin === 'strider' ? 90 : 20), f[1], { r: f[2] }, () => { p.dab(100, 22, 100, 8, '#4a4450', { a: kin === 'strider' ? 0.42 : 0.14, soft: 1 }); plume(p, 214, 62, PLUME[kin][0], PLUME[kin][1], { bars: kin === 'hunter' ? { n: 6, w: 10, col: '#3a241a' } : undefined, tip: kin === 'climber' ? '#e9edf2' : undefined }); });
  finish(p.cv, 2); return p.cv;
}

/** The card back: a cloth-bound field book with a pressed feather and two sprigs. */
export function paintBack() {
  const p = new Painter(500, 600, 2, 'back', 'day'), c = p.cx, w = p.cv.width, h = p.cv.height, im = c.createImageData(w, h), base = C('#2f4a3c'), hi = C('#446650');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x / 2, Y = y / 2, weave = (Math.sin(X * 2.4) + Math.sin(Y * 2.4)) * 0.09 + (noise(X / 1.4, Y / 9) + noise(X / 9, Y / 1.4) - 1) * 0.22, m = clamp(0.4 + weave + (fbm(X / 90, Y / 90, 3) - 0.5) * 0.7 - Math.hypot(X - 220, Y - 240) / 900), i = (y * w + x) * 4; for (let k = 0; k < 3; k++) im.data[i + k] = lerp(base[k], hi[k], m); im.data[i + 3] = 255; }
  c.putImageData(im, 0, 0); const gold = '#e3c98c';
  const rule = (d, a, t) => p.ink([[d, d], [500 - d, d], [500 - d, 600 - d], [d, 600 - d], [d, d]], t, { col: gold, a, smooth: false, ends: [1, 1], wob: 0.5 }); rule(26, 0.85, 3); rule(37, 0.5, 1.3);
  for (const s of [-1, 1]) p.at(250, 474, { sx: s }, () => { const at = p.chain([[0, 0, 2.4], [84, -26, 2.2], [142, -104, 1.9], [150, -216, 1.4], [118, -316, 0.8]], 12); p.fill(at, gold); p.raw((k) => { for (let i = 0; i < 13; i++) { const t = 0.1 + i * 0.069, [x, y] = at.at(t), [X, Y] = at.at(Math.min(1, t + 0.02)), a = (Math.atan2(Y - y, X - x) * 180) / Math.PI, d = i % 2 ? 1 : -1; if (i % 4 === 2) { p.ink([[x, y], [x + d * s * 13, y + 11]], 1.8, { col: gold, a: 1 }); p.dab(x + d * s * 15, y + 18, 7.5, 7.5, '#c9543c', { soft: 0.08 }); p.dab(x + d * s * 15 - 2, y + 15, 2, 1.6, '#ffe9d0', { soft: 0.2 }); } else leaf(p, x, y, a + d * 52, 56, i % 3 ? '#94b078' : '#b3c48a', { kind: 'hawthorn', w: 0.9, inkA: 0.5, veins: 3, stalk: 0.1 }); } }); });
  p.at(196, 424, { r: -64 }, () => { p.dab(110, 12, 130, 14, '#16241c', { a: 0.5, soft: 0.9 }); plume(p, 290, 78, '#c98a52', '#f0d6a4', { bars: { n: 8, w: 10, col: '#4a2e20' } }); });
  finish(p.cv, 2, { grain: 0.03 }); return p.cv;
}

/** The menu: a hedge at dusk with everyone coming home to it. `cut(id)` gives a bird cut out, with where its feet are. */
export function paintMenu(cut) {
  const W = 1200, H = 675, p = new Painter(W, H, 1, 'menu', 'dusk'), r = p.rnd; wash(p, { hour: 'dusk', seed: 'menu', bare: 0, sky: ['#473e68', '#8f5468', '#e8935a', '#f0b468'], glow: [0.62, 0.5, 0.36] });
  p.dab(742, 372, 90, 90, '#ffe2a0', { a: 0.45, soft: 1 }); p.dab(742, 372, 38, 38, '#fff0c8', { soft: 0.08 });
  for (const [col, y] of [['#b0705f', 408], ['#8c5560', 436], ['#694556', 468]]) { p.fill(p.blob([[-40, y + 12], [240, y - 8], [560, y + 10], [860, y - 12], [1260, y + 6], [1260, 800, 1], [-40, 800, 1]]), col, { soft: 1.5 }); for (let j = 0; j < 64; j++) p.dab(r() * W, y + 3, r.in(8, 26), r.in(5, 12), dark(col, 0.16), { a: 0.6, soft: 0.5 }); }
  for (let i = 0; i < 15; i++) { const x = 820 + r.in(-1, 1) * 170 + i * 6, y = 108 + r.in(-1, 1) * 44 - i * 2, k = r.in(5, 10), f = r.in(-0.4, 0.5); p.ink([[x - k * 1.5, y - k * 0.4 - f * k], [x - k * 0.7, y - k * 0.6 - f * k], [x, y], [x + k * 0.7, y - k * 0.6 - f * k], [x + k * 1.5, y - k * 0.3 - f * k]], 2.4, { col: '#2c2338', a: 0.8, ends: [0.1, 0.1] }); }
  const top = (x) => 500 + Math.sin(x / 130 + 0.6) * 12 + Math.sin(x / 47) * 8 - 262 * Math.exp(-(((x + 20) / 250) ** 2)) - 296 * Math.exp(-(((x - 1230) / 270) ** 2)), bank = (x) => 626 + Math.sin(x / 130) * 7, under = p.layer();
  hedge(p, 'autumn', { top, bank, size: 21, n: 0.9, quiet: 0 }); const c = p.cx; c.save(); c.globalCompositeOperation = 'source-atop'; const g = c.createLinearGradient(0, 220, 0, H); g.addColorStop(0, 'rgba(255,176,92,0.24)'); g.addColorStop(0.5, 'rgba(74,38,62,0.3)'); g.addColorStop(1, 'rgba(42,24,48,0.5)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore();
  const body = p.layer(under); p.cx.drawImage(body, 0, 0);
  const put = (id, x, y, k, flip) => { const b = cut(id, k); p.cx.save(); p.cx.translate(x, y); if (flip) p.cx.scale(-1, 1); p.cx.drawImage(b.cv, -b.foot[0], -b.foot[1]); p.cx.restore(); };
  const LV = ['#c98f34', '#a5602f', '#8f8a3c', '#b5762f'], haw = { fruit: 'haw', fr: 8.5, fn: 2, cols: LV, w: 2.6 }, hips = { kind: 'plain', fruit: 'hip', fr: 11, fn: 1, cols: ['#8f8a3c', '#b08a38'], w: 2.6 };
  // in the hedge, near to far
  put('barn-owl', 600, 372, 0.74);
  twig(p, [[700, 236, 1.6], [830, 268, 4], [960, 262, 6], [1220, 300, 10]], '#5a4038', { thorns: 6 }); spray(p, 760, 254, 120, 60, { ...haw, n: 4, size: 38 }); spray(p, 1120, 282, 70, 70, { ...haw, n: 4, size: 38 });
  put('long-tailed-tit', 858, 270, 0.38); put('long-tailed-tit', 956, 266, 0.38, true); put('long-tailed-tit', 1056, 274, 0.37);
  twig(p, [[770, 470, 2], [880, 492, 7], [1010, 486, 10], [1230, 520, 15]], '#543c36', { thorns: 8, bark: 1.4 }); spray(p, 838, 486, 210, 80, { ...hips, n: 4, size: 38 }); spray(p, 1130, 504, 80, 80, { ...hips, n: 4, size: 38 }); spray(p, 1160, 500, -50, 80, { ...hips, n: 4, size: 38 });
  put('bullfinch', 1000, 486, 0.6, true);
  twig(p, [[-20, 520, 17], [130, 480, 13], [290, 486, 9], [420, 446, 4], [480, 410, 1.6]], '#543c36', { thorns: 10, bark: 1.6 }); spray(p, 70, 492, 220, 90, { ...haw, n: 5, size: 50, fr: 11 }); spray(p, 370, 462, 40, 90, { ...haw, n: 5, size: 50, fr: 11 }); spray(p, 420, 444, -70, 70, { ...haw, n: 4, size: 44, fr: 10 });
  put('robin', 232, 482, 0.78);
  put('wren', 548, 628, 0.3, true); put('grey-partridge', 756, 648, 0.62);
  grass(p, -10, 1210, 700, 84, 130, ['#8a7a44', '#a8904c', '#6a6440', '#5f5a3c'], { w: 6, seed: 0.14 });
  finish(p.cv, 1, { grain: 0.03 }); return p.cv;
}
