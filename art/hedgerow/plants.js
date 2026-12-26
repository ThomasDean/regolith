// The nine plants of the hedge foot in their four seasons, cut out on clear paper. Each is drawn in a
// 300 x 300 box, rooted at the bottom middle, with its own habit so that they can be told apart small.
import { Painter, dark, finish, rad } from './paint.js';
import { berry, blossom, grass, leaf, twig } from './nature.js';
import { acorn } from './birds/striders.js';
import { teasel } from './birds/finches.js';

export const PLANT_IDS = ['hawthorn', 'bramble', 'dog-rose', 'hazel', 'field-maple', 'teasel', 'nettle', 'ivy', 'oak'];
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

const G = { spring: ['#94b85a', '#a9c66a', '#86ab50'], summer: ['#6f9444', '#5f8540', '#83a350'], autumn: ['#c9973a', '#b9722f', '#a8963f', '#c25f2e'], winter: ['#8a6a48', '#7a5a40'] };
/** A stem as points, with a helper that walks along it. */
function stem(p, pts, w, col, o) { twig(p, pts.map((q, i) => [q[0], q[1], w * (1 - (i / pts.length) * 0.75)]), col, { bark: 0.6, ...o }); const s = p.chain(pts.map((q) => [q[0], q[1], 1])); return (t) => { const a = s.at(Math.max(0, t - 0.02)), b = s.at(Math.min(1, t + 0.02)), c = s.at(t); return [c[0], c[1], (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI]; }; }
const frost = (p, at, n) => { for (let i = 0; i < n; i++) { const [x, y] = at(p.rnd()); p.dab(x + p.rnd.in(-2, 2), y - p.rnd.in(1, 4), p.rnd.in(1.4, 3.2), p.rnd.in(1, 2), '#fbfdff', { a: 0.95, soft: 0.2 }); } };
/** Leaves in turn along a stem. */
function dress(p, at, n, kind, cols, size, { from = 0.25, spread = 52, w = 1.2, ...o } = {}) { for (let i = 0; i < n; i++) { const t = from + ((1 - from) * (i + 0.5)) / n, s = i % 2 ? 1 : -1, [x, y, a] = at(t); leaf(p, x, y, a + s * p.rnd.in(spread * 0.75, spread * 1.25), size * p.rnd.in(0.8, 1.15), p.rnd.pick(cols), { kind, fold: p.rnd.in(0.6, 0.98), w, veins: 4, ...o }); } const [x, y, a] = at(1); if (n) leaf(p, x, y, a, size, p.rnd.pick(cols), { kind, w, veins: 4, ...o }); }
const fan = (p, tips, w, col, o) => tips.map(([x, y, b = 0]) => stem(p, [[150 + (x - 150) * 0.08, 304], [150 + (x - 150) * 0.45 + b, 304 - (304 - y) * 0.5], [x, y]], w, col, o));

const PLANT = {
  hawthorn(p, s) {
    const at = fan(p, [[62, 110, -10], [236, 100, 10], [120, 44, -6], [190, 52, 8], [32, 196, -6], [272, 190, 8]], 6, '#6a5546', { thorns: 6 });
    if (s !== 'winter') at.forEach((f) => dress(p, f, s === 'autumn' ? 4 : 6, 'hawthorn', G[s], s === 'spring' ? 44 : 52, { from: 0.3 }));
    if (s === 'spring') for (const f of at) for (const t of [0.5, 0.75, 1]) { const [x, y] = f(t); for (let i = 0; i < 3; i++) blossom(p, x + p.rnd.in(-15, 15), y + p.rnd.in(-13, 9), 13, '#fdf6f0', { rot: p.rnd() * 70, stamens: '#d9708a' }); }
    else for (const f of at) for (const t of s === 'winter' ? [0.7] : [0.55, 0.85]) { const [x, y] = f(t); for (let i = 0; i < (s === 'autumn' ? 3 : 2); i++) { const X = x - 10 + i * 13, Y = y + 20 + p.rnd.in(0, 8); p.ink([[x, y], [X, Y - 6]], 1.8, { col: '#6a6a3c', a: 1 }); berry(p, X, Y, s === 'summer' ? 7 : 9.5, s === 'summer' ? 'green' : 'haw'); } }
    if (s === 'winter') at.forEach((f) => frost(p, f, 26));
  },
  bramble(p, s) {
    const col = s === 'winter' ? '#7a4452' : '#8a4a4a', at = [[[140, 304], [108, 160], [58, 122], [34, 206]], [[160, 304], [188, 134], [238, 100], [262, 188]], [[150, 304], [140, 160], [160, 74], [204, 58]]].map((q) => stem(p, q, 5.4, col, { thorns: 12 })), L = { spring: G.spring, summer: G.summer, autumn: ['#8a8a40', '#b5542f', '#a03c30', '#6f8a44'], winter: ['#7a4a50', '#5f6a44'] }[s];
    at.forEach((f, j) => { for (const t of s === 'winter' ? [0.35, 0.7] : [0.26, 0.5, 0.74, 1]) { const [x, y, a] = f(t), up = j === 1 ? -70 : -110, A = a + (t * 10 % 2 > 1 ? 50 : -50); for (const d of [-52, 52, 0]) leaf(p, x, y, (A + up) / 2 + d, 50, p.rnd.pick(L), { kind: 'bramble', veins: 4 }); } });
    const spots = at.flatMap((f) => [0.38, 0.62, 0.88].map((t) => f(t)));
    spots.forEach(([x, y], i) => { if (s === 'spring') { if (i % 2) blossom(p, x, y + 6, 11, '#f9eef2', {}); } else if (s === 'summer') { if (i % 2) blossom(p, x, y + 4, 17, '#f8dfe8', { stamens: '#9a8a5c' }); else berry(p, x, y + 16, 10, i % 4 ? 'red' : 'green'); } else if (s === 'autumn') { berry(p, x - 8, y + 18, 13, 'blackberry'); if (i % 2) berry(p, x + 14, y + 26, 11, i % 3 ? 'blackberry' : 'red'); } });
    if (s === 'winter') at.forEach((f) => frost(p, f, 40));
  },
  'dog-rose'(p, s) {
    const at = [[[146, 304], [112, 184], [70, 128], [48, 72]], [[154, 304], [192, 194], [230, 130], [252, 84]], [[150, 304], [150, 176], [142, 100], [156, 44]]].map((q) => stem(p, q, 5, s === 'winter' ? '#7a5a44' : '#7f7a48', { thorns: 9 }));
    if (s !== 'winter') at.forEach((f) => { for (const [i, t] of [0.3, 0.52, 0.74, 0.95].entries()) { const [x, y, a] = f(t), A = a + (i % 2 ? 62 : -62), c = Math.cos(rad(A)), n = Math.sin(rad(A)); p.ink([[x, y], [x + c * 52, y + n * 52]], 2, { col: '#8a9a50', a: 1, ends: [1, 1] }); for (const k of [0.45, 0.85]) for (const d of [-68, 68]) leaf(p, x + c * 52 * k, y + n * 52 * k, A + d, 26, p.rnd.pick(G[s]), { kind: 'plain', veins: 3, w: 1.1 }); leaf(p, x + c * 52, y + n * 52, A, 29, p.rnd.pick(G[s]), { kind: 'plain', veins: 3, w: 1.1 }); } });
    const tips = at.flatMap((f) => [0.6, 0.98].map((t) => f(t)));
    tips.forEach(([x, y], i) => { if (s === 'summer') blossom(p, x, y, 27, i % 2 ? '#f6b9c8' : '#fbd5dc', { heart: '#e2b23c', stamens: '#c9862c', notch: 0.18, rot: i * 25, tilt: 0.9 }); else if (s === 'spring') { p.part(p.ell(x, y - 4, 7, 11), { col: '#e88aa4', ink: 1.1 }); p.part(p.ell(x, y + 6, 7, 6), { col: '#7a9a4c', ink: 1 }); } else { for (const d of i % 2 ? [-13, 13] : [0]) { p.ink([[x, y], [x + d, y + 14]], 2.2, { col: '#6a6a3c', a: 1 }); berry(p, x + d, y + 26, 13, 'hip'); } } });
    if (s === 'winter') at.forEach((f) => frost(p, f, 34));
  },
  hazel(p, s) {
    const at = fan(p, [[54, 90, -14], [250, 80, 14], [118, 30, -4], [196, 34, 4]], 7, '#94745a', { bark: 0.4 });
    const cat = (x, y, l) => { p.part(p.chain([[x, y, 4.5], [x + 1.5, y + l * 0.5, 6], [x, y + l, 4]]), { col: '#dcc152', ink: 1.1, round: 1.1 }); for (let i = 0; i < l / 5; i++) p.ink([[x - 5, y + 4 + i * 5], [x, y + 7 + i * 5], [x + 5, y + 4 + i * 5]], 1.2, { col: '#a58a2c', a: 0.8 }); };
    if (s !== 'winter') at.forEach((f) => dress(p, f, s === 'spring' ? 3 : 4, 'hazel', s === 'autumn' ? ['#d9b03c', '#c9973a', '#b9a044'] : G[s], s === 'spring' ? 42 : 66, { from: 0.32, spread: 60 }));
    if (s === 'winter' || s === 'spring') at.forEach((f) => { for (const t of s === 'winter' ? [0.42, 0.62, 0.8, 0.98] : [0.5, 0.9]) { const [x, y] = f(t); for (const d of [-7, 7]) cat(x + d, y + 3, p.rnd.in(34, 50)); } });
    else at.forEach((f) => { for (const t of [0.55, 0.92]) { const [x, y] = f(t); for (const d of [-11, 11]) { p.part(p.blob([[x + d - 12, y + 12], [x + d - 13, y + 24], [x + d - 8, y + 34, 1], [x + d - 3, y + 28], [x + d + 2, y + 36, 1], [x + d + 7, y + 28], [x + d + 13, y + 32, 1], [x + d + 12, y + 14], [x + d, y + 6]]), { col: '#a3b45c', ink: 1 }); p.part(p.ell(x + d, y + 27, 9.6, 11), { col: s === 'autumn' ? '#b97a3c' : '#c9cc7c', ink: 1.2, round: 1.3 }); p.dab(x + d - 3, y + 23, 2.4, 3.4, '#fff3d0', { a: 0.7, soft: 0.3 }); } } });
    if (s === 'winter') at.forEach((f) => frost(p, f, 22));
  },
  'field-maple'(p, s) {
    const at = fan(p, [[50, 100, -12], [252, 96, 12], [106, 40, -4], [200, 36, 6], [24, 186, -4], [280, 180, 4]], 6.4, '#86705a', { bark: 1.6 });
    if (s !== 'winter') at.forEach((f) => dress(p, f, 4, 'maple', s === 'autumn' ? ['#f0b92c', '#e8a02c', '#d9b63c', '#e07f2c'] : G[s], s === 'spring' ? 36 : 50, { from: 0.36, spread: 58 }));
    const key = (x, y, c) => { for (const d of [-1, 1]) { p.flat(p.blob([[x, y], [x + d * 16, y - 9], [x + d * 36, y - 8], [x + d * 40, y + 1], [x + d * 24, y + 6], [x + d * 8, y + 6]]), c, { w: 1.1 }); p.ink([[x + d * 6, y - 1], [x + d * 35, y - 5]], 1, { a: 0.4 }); p.part(p.ell(x + d * 7, y + 2, 7, 6), { col: dark(c, 0.15), ink: 1, round: 1.2 }); } p.ink([[x, y - 18], [x, y]], 2, { col: '#7a8a48', a: 1 }); };
    if (s !== 'spring') at.slice(0, s === 'winter' ? 4 : 6).forEach((f, i) => { const [x, y] = f(i % 2 ? 0.7 : 0.94); key(x, y + 18, s === 'summer' ? '#d9a47c' : s === 'autumn' ? '#c98a50' : '#a07a54'); });
    else at.forEach((f) => { const [x, y] = f(0.9); for (let i = 0; i < 9; i++) p.dab(x + p.rnd.in(-14, 14), y + p.rnd.in(-12, 12), 3, 3, '#dfe07c', { soft: 0.1 }); });
    if (s === 'winter') at.forEach((f) => frost(p, f, 24));
  },
  teasel(p, s) {
    if (s === 'spring') { for (let i = 0; i < 12; i++) { const a = -170 + i * 14.6; leaf(p, 150 + (i - 5.5) * 5, 296, a, 128 - Math.abs(i - 5.5) * 5, p.rnd.pick(G.spring), { kind: 'long', fold: 0.95, veins: 6 }); } return; }
    for (const [x, y, r] of [[76, 128, 30], [230, 112, 32], [150, 66, 40]]) { teasel(p, 150 + (x - 150) * 0.2, 306, x, y, r); if (s === 'summer') { for (let i = 0; i < 40; i++) p.dab(x + p.rnd.in(-0.7, 0.7) * r, y + p.rnd.in(-0.34, 0.2) * r, 3.4, 3, i % 3 ? '#b58ad0' : '#d3b3e8', { soft: 0.2 }); } if (s === 'winter') { for (let i = 0; i < 34; i++) p.dab(x + p.rnd.in(-0.6, 0.6) * r, y - r * p.rnd.in(0.3, 1.3), 2.6, 2, '#fbfdff', { soft: 0.2, a: 0.95 }); } }
    if (s === 'summer') for (const [x, y, a] of [[132, 236, 200], [166, 230, -24], [140, 270, 170], [160, 276, 8]]) leaf(p, x, y, a, 96, '#7f9a4c', { kind: 'long', fold: 0.9, veins: 6 });
    if (s === 'autumn') for (const [x, y, a] of [[136, 262, 200], [164, 260, -20]]) leaf(p, x, y, a, 84, '#a08a4c', { kind: 'long', fold: 0.6, veins: 5 });
  },
  nettle(p, s) {
    const tops = { spring: [[70, 190], [118, 160], [170, 168], [226, 186]], summer: [[56, 90], [112, 40], [176, 52], [242, 84]], autumn: [[60, 120], [116, 74], [180, 84], [240, 124]], winter: [[84, 190], [140, 150], [206, 180]] }[s];
    for (const [x, y] of tops) { const f = stem(p, [[150 + (x - 150) * 0.6, 304], [x + (x - 150) * 0.04, (304 + y) / 2], [x, y]], 4, s === 'winter' ? '#8a7458' : '#7a8a48', { bark: 0.3 }), n = s === 'winter' ? 2 : s === 'spring' ? 4 : 6; for (let i = 0; i < n; i++) { const t = 0.2 + (i / n) * 0.8, [X, Y] = f(t), L = (s === 'spring' ? 44 : 56) * (1 - t * 0.4); for (const d of [-1, 1]) leaf(p, X, Y, -90 + d * (s === 'winter' ? 130 : 84 - t * 24), L, p.rnd.pick(s === 'autumn' ? ['#8a9a48', '#a8a048', '#7a8a44'] : s === 'winter' ? ['#7a6a4c'] : G[s]), { kind: 'nettle', veins: 4, holes: s === 'autumn' ? 2 : 0 }); if (s === 'summer' && i > 1) for (const d of [-1, 1]) for (let k = 0; k < 7; k++) p.dab(X + d * (8 + k * 2.4), Y + 6 + k * 4.4, 2.6, 2.2, '#cfd08a', { soft: 0.1 }); } if (s !== 'winter') { const [X, Y] = f(1); for (const a of [-130, -90, -50]) leaf(p, X, Y, a, 22, G.spring[1], { kind: 'nettle', veins: 3 }); } else frost(p, f, 24); }
    if (s === 'summer') p.part(p.chain([[188, 122, 5], [200, 116, 6.4], [214, 118, 6.4], [228, 112, 6]]), { col: '#26222a', ink: 1, fur: { len: 9, w: 1.2, gap: 2.6, wild: 1.4, flow: -90 } });
  },
  ivy(p, s) {
    const at = [[[150, 304], [92, 214], [40, 150], [50, 70]], [[150, 304], [208, 220], [262, 150], [250, 66]], [[150, 304], [146, 200], [156, 110], [146, 36]]].map((q) => stem(p, q, 4.4, '#7a6450', { bark: 0.4 })), L = s === 'spring' ? ['#6f9a4c', '#83ab56', '#5f8a48'] : s === 'winter' ? ['#4a6a48', '#5a7a54', '#3f5c44'] : ['#4f7a42', '#5f8a48', '#41683c'];
    at.forEach((f) => dress(p, f, 8, 'ivy', L, 52, { from: 0.1, spread: 74, gloss: 0.3, vein: '#d3deb0' }));
    const umb = (x, y, c, r) => { for (let i = 0; i < 15; i++) { const q = i < 9 ? 21 : 10, a = i < 9 ? -Math.PI * 1.12 + (i / 8) * Math.PI * 1.24 : -Math.PI * 1.1 + ((i - 9) / 5) * Math.PI * 1.2, X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q * 0.95; p.ink([[x, y + 4], [X, Y]], 1.4, { col: '#8a9a58', a: 1 }); c === 'flower' ? (p.dab(X, Y, 4.6, 4.6, '#d9d878', { soft: 0.15 }), p.dab(X, Y, 1.8, 1.8, '#94a03c', { soft: 0.1 }), p.trace(p.ell(X, Y, 4.8, 4.8), 0.8, { a: 0.5 })) : berry(p, X, Y, r, c); } };
    if (s === 'autumn') at.forEach((f) => { const [x, y] = f(1); umb(x, y - 6, 'flower'); }); if (s === 'winter' || s === 'spring') at.forEach((f) => { const [x, y] = f(1); umb(x, y - 6, 'ivy', 5.2); });
    if (s === 'winter') at.forEach((f) => { for (let i = 0; i < 40; i++) { const [x, y] = f(p.rnd()); p.dab(x + p.rnd.in(-26, 26), y + p.rnd.in(-24, 10), 2.4, 1.6, '#fbfdff', { a: 0.95, soft: 0.2 }); } });
  },
  oak(p, s) {
    const at = fan(p, [[46, 116, -14], [256, 108, 14], [104, 46, -10], [204, 40, 10]], 9, '#7f7060', { bark: 2, lichen: 2 });
    if (s !== 'winter') at.forEach((f) => dress(p, f, 5, 'oak', s === 'spring' ? ['#c9b25a', '#b8c060', '#d9a860'] : s === 'autumn' ? ['#b9722f', '#c98a3a', '#a85a2c', '#a8883c'] : G[s], s === 'spring' ? 46 : 66, { from: 0.3, spread: 56 }));
    else at.forEach((f, i) => { if (i % 2) dress(p, f, 2, 'oak', ['#94683f', '#a87a4a'], 48, { from: 0.5 }); for (const t of [0.6, 0.8, 1]) { const [x, y] = f(t); for (const d of [-5, 0, 5]) p.part(p.ell(x + d, y - 5, 4, 6), { col: '#a8683c', ink: 0.9 }); } frost(p, f, 22); });
    if (s === 'spring') at.forEach((f) => { const [x, y] = f(0.7); for (const d of [-9, 0, 9]) for (let k = 0; k < 8; k++) p.dab(x + d + Math.sin(k) * 1.6, y + 5 + k * 4.6, 2.6, 2.2, '#dcd66c', { soft: 0.1 }); });
    if (s === 'summer' || s === 'autumn') at.forEach((f) => { const [x, y] = f(0.72); for (const d of [-13, 13]) { p.ink([[x, y], [x + d, y + 14]], 2.4, { col: '#7a8a48', a: 1 }); p.at(x + d, y + 28, { r: -90 }, () => acorn(p, 0, 0, s === 'summer' ? 10 : 12.5)); } });
  },
};

export function paintPlant(id, season, { S = 2 } = {}) {
  const p = new Painter(300, 300, S, id + season, season === 'winter' ? 'dawn' : 'day');
  PLANT[id](p, season);
  grass(p, 60, 240, 306, season === 'winter' ? 26 : 38, 13, season === 'winter' ? ['#a3a07c', '#b8b494', '#8a8a6c'] : season === 'autumn' ? ['#a89a50', '#8a9048', '#b8a860'] : ['#7f9a45', '#94ae56', '#688a40'], { w: 5 });
  finish(p.cv, S, { grain: 0.04 }); return p.cv;
}
