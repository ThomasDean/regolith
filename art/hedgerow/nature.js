// What the birds live among: leaves, twigs, trunks, grass, stones, blossom, berries and earth.
import { TAU, css, curve, dark, lerp, mix, pale, rad } from './paint.js';

/** Half-outlines of leaves, from stalk (0,0) to tip (1,0); y is half the width. */
const LEAF = {
  plain: [[0, 0], [0.12, 0.13], [0.35, 0.25], [0.6, 0.22], [0.85, 0.09], [1, 0]],
  round: [[0, 0], [0.06, 0.24], [0.3, 0.42], [0.62, 0.4], [0.86, 0.2], [1, 0]],
  long: [[0, 0], [0.15, 0.08], [0.4, 0.13], [0.7, 0.1], [1, 0]],
  hazel: [[0, 0], [-0.03, 0.2], [0.12, 0.38], [0.2, 0.36], [0.3, 0.45], [0.4, 0.4], [0.52, 0.45], [0.6, 0.37], [0.74, 0.35], [0.8, 0.22], [0.9, 0.13], [1.04, 0]],
  hawthorn: [[0, 0], [0.16, 0.04], [0.22, 0.24], [0.3, 0.42], [0.42, 0.43], [0.46, 0.2], [0.52, 0.16], [0.58, 0.36], [0.7, 0.38], [0.74, 0.16], [0.86, 0.2], [0.95, 0.1], [1, 0]],
  oak: [[0, 0], [0.12, 0.06], [0.18, 0.17], [0.27, 0.16], [0.3, 0.1], [0.38, 0.24], [0.48, 0.27], [0.5, 0.15], [0.6, 0.29], [0.72, 0.28], [0.73, 0.16], [0.86, 0.2], [0.97, 0.12], [1, 0]],
  bramble: [[0, 0], [0.06, 0.2], [0.17, 0.3], [0.22, 0.27], [0.34, 0.36], [0.4, 0.31], [0.52, 0.34], [0.58, 0.27], [0.7, 0.26], [0.75, 0.18], [0.87, 0.13], [1, 0]],
  nettle: [[0, 0], [-0.04, 0.2], [0.1, 0.3], [0.13, 0.25], [0.25, 0.32], [0.29, 0.25], [0.41, 0.29], [0.45, 0.21], [0.57, 0.22], [0.61, 0.15], [0.73, 0.14], [0.78, 0.08], [1, 0]],
  ivy: [[0, 0], [-0.12, 0.1], [-0.16, 0.32], [0.02, 0.42], [0.16, 0.5], [0.3, 0.52], [0.36, 0.34], [0.46, 0.26], [0.66, 0.18], [0.84, 0.08], [1, 0]],
  maple: [[0, 0], [-0.03, 0.14], [-0.08, 0.36], [0.06, 0.38], [0.14, 0.36], [0.22, 0.52], [0.36, 0.6], [0.46, 0.58], [0.44, 0.36], [0.44, 0.2], [0.58, 0.2], [0.7, 0.26], [0.78, 0.14], [0.94, 0.12], [1, 0]],
  heart: [[0, 0], [-0.1, 0.2], [0.02, 0.38], [0.25, 0.42], [0.55, 0.3], [0.82, 0.12], [1, 0]],
};
/** A painted leaf: base at (x, y), pointing along `ang` degrees. fold < 1 turns one half away. */
export function leaf(p, x, y, ang, len, col = '#6f8f4a', { kind = 'plain', fold = 0.8, w = 1.2, vein, stalk = 0.16, veins = 5, a = 1, gloss = 0, holes = 0, inkA = 0.8 } = {}) {
  const half = LEAF[kind], sharp = /hazel|nettle|bramble|hawthorn|maple|ivy|oak/.test(kind) ? 5 : 8;
  p.at(x, y, { r: ang, s: len }, () => {
    const up = curve(half, false, sharp).map((q) => [q[0], -q[1] * fold]), dn = curve(half, false, sharp).map((q) => [q[0], q[1]]), bow = (q) => [q[0], q[1] + Math.sin(Math.max(0, q[0]) * Math.PI) * -0.05];
    const poly = (l) => { const pts = l.map((q) => p.pt(bow(q))), path = new Path2D(); pts.forEach((q, i) => (i ? path.lineTo(...q) : path.moveTo(...q))); path.closePath(); let bx = [1e9, 1e9, -1e9, -1e9]; for (const q of pts) bx = [Math.min(bx[0], q[0]), Math.min(bx[1], q[1]), Math.max(bx[2], q[0]), Math.max(bx[3], q[1])]; return { path, poly: pts, box: bx }; };
    const cx = p.cx; cx.save(); cx.globalAlpha = a;
    const lit = Math.cos(rad(ang) + Math.PI / 2) * p.light.to[0] + Math.sin(rad(ang) + Math.PI / 2) * p.light.to[1] > 0, c1 = mix(col, p.light.warm, 0.26), c2 = mix(col, p.light.shade, 0.3);
    const U = poly([...up, [0, 0]]), D = poly([...dn, [0, 0]]), all = poly([...up, ...dn.slice().reverse()]);
    if (stalk) p.ink([[-stalk, 0.03], [-stalk * 0.5, 0.0], [0.02, 0]], 0.03 + 1.4 / (p.k || 1), { col: dark(col, 0.25), a: 1, ends: [1, 1] });
    p.fill(U, lit ? c2 : c1); p.fill(D, lit ? c1 : c2);
    cx.clip(all.path);
    for (let i = 0; i < 5; i++) p.dab(p.rnd.in(0.1, 0.95), p.rnd.in(-0.3, 0.3), p.rnd.in(0.05, 0.2), p.rnd.in(0.03, 0.08), i % 2 ? pale(col, 0.3) : dark(col, 0.25), { a: 0.28, soft: 0.8, rot: 30 });
    if (gloss) p.dab(0.42, -0.14 * fold, 0.3, 0.05, '#ffffff', { a: gloss, soft: 1, rot: -6 });
    const vc = vein ?? mix(col, p.light.warm, 0.5), px = 1 / (p.k || 1);
    p.ink([[0, 0], [0.5, -0.05], [0.98, 0]], 1.5 * px, { col: vc, a: 0.75, ends: [1, 0.2], wob: 0 });
    for (let i = 1; i <= veins; i++) { const t = i / (veins + 1.1); for (const s of [-1, 1]) p.ink([[t * 0.86, -0.045], [t * 0.86 + 0.1, s * 0.13 * (s < 0 ? fold : 1)], [t * 0.86 + 0.2, s * 0.4 * (s < 0 ? fold : 1)]], 0.9 * px, { col: vc, a: 0.5, wob: 0 }); }
    for (let i = 0; i < holes; i++) p.dab(p.rnd.in(0.2, 0.8), p.rnd.in(-0.2, 0.2), 0.03, 0.022, dark(col, 0.6), { soft: 0.1, a: 0.7 });
    cx.restore(); if (w) { const T = p.T, k = p.k; p.k = 1; p.trace(all, w, { a: inkA * a, wob: 0 }); p.T = T; p.k = k; }
  });
}
/** A twig or bramble stem: nodes [x, y, r]. */
export function twig(p, nodes, col = '#6b5140', { thorns = 0, thornCol, bark = 1, smooth = false, lichen = 0 } = {}) {
  const s = p.chain(nodes), r = p.rnd;
  for (let i = 0; i < thorns; i++) { const u = (i + 0.5 + r.in(-0.2, 0.2)) / thorns, v = i % 2 ? 1 : -1, a = s.at(u - 0.012, v * 0.7), b = s.at(u + 0.012, v * 0.7), m = s.at(u + 0.01, v * (1 + 5.5 / (nodes[0][2] + 1.5) + 0.7)); const pth = new Path2D(); pth.moveTo(...a); pth.lineTo(...m); pth.lineTo(...b); p.cx.fillStyle = css(thornCol ?? dark(col, 0.2)); p.cx.fill(pth); }
  p.part(s, { col, round: 1.1, ink: 1.2, shadow: 0.3, marks: () => { if (bark) for (let i = 0; i < nodes.length * 14 * bark; i++) { const u = r(), v = r.in(-0.9, 0.9), a = s.at(u, v), b = s.at(u + r.in(0.01, 0.05), v + r.in(-0.1, 0.1)); const c = p.mc; c.strokeStyle = css(r() > 0.5 ? pale(col, 0.35) : dark(col, 0.5), 0.5); c.lineWidth = r.in(0.5, 1.6); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); } for (let i = 0; i < lichen; i++) { const a = s.at(r(), r.in(-1, 0.2)), T = p.T, k = p.k; p.T = [1, 0, 0, 1, 0, 0]; p.k = 1; p.dab(a[0], a[1], r.in(3, 8), r.in(2, 4), r.pick(['#a9b38a', '#c4b768', '#8e9b78']), { a: 0.8, soft: 0.4 }); p.T = T; p.k = k; } } });
  return s;
}
/** A standing trunk with cracked bark, from x0 to x1 at the bottom and shifted by `lean` at the top. */
export function trunk(p, x0, x1, col = '#7a6a58', { lean = 0, ivy = 0, lichen = 12, rough = 1, smooth = false, hole } = {}) {
  const r = p.rnd, w = x1 - x0, s = p.blob([[x0 + lean, -60, 1], [x1 + lean, -60, 1], [x1 + lean * 0.7 + 5, 130], [x1 + lean * 0.4 - 4, 300], [x1 + 3, 460], [x1 + 14, 680, 1], [x0 - 14, 680, 1], [x0, 300]]), at = (u, y) => [x0 + u * w + lean * (1 - (y + 60) / 740), y];
  p.part(s, { col, ink: 1.6, round: 1.1, R: w * 0.5, shadow: 0.3, marks: () => {
    for (let i = 0; i < 110 * rough; i++) { const u = r(), y = r.in(-60, 660), l = smooth ? r.in(4, 10) : r.in(24, 80), [X, Y] = at(u, y); if (smooth) p.ink([[X - l * 2, Y], [X, Y + 2], [X + l * 2, Y]], r.in(1.4, 3), { col: r() > 0.5 ? dark(col, 0.45) : pale(col, 0.4), a: 0.55 }); else p.ink([[X, Y], [X + r.in(-7, 7), Y + l * 0.5], [X + r.in(-5, 5), Y + l]], r.in(1.6, 5), { col: r() > 0.42 ? dark(col, r.in(0.35, 0.7)) : pale(col, r.in(0.2, 0.4)), a: 0.6 }); }
    for (let i = 0; i < lichen; i++) { const [X, Y] = at(r(), r() * 600); p.dab(X, Y, r.in(5, 16), r.in(5, 13), r.pick(['#a9b38a', '#c4b768', '#8e9b78', '#b9bfa4']), { a: 0.6, soft: 0.5 }); }
    if (hole) { p.dab(hole[0], hole[1], hole[2] * 1.25, hole[2] * 1.3, pale(col, 0.3), { soft: 0.2 }); p.dab(hole[0], hole[1], hole[2], hole[2] * 1.08, '#1d1412', { soft: 0.08 }); }
  }, fur: { len: 16, w: 3, gap: 5.4, flow: 90, wild: 0.2, vary: 0.14, alpha: 0.45, neat: 0.8 } });
  for (let i = 0; i < ivy; i++) { const [X, Y] = at(r.in(-0.05, 1), r.in(20, 600)); leaf(p, X, Y, r.in(30, 150), r.in(34, 56), r.pick(['#5f7f44', '#4d6c3c', '#6f8f4a']), { kind: 'ivy', gloss: 0.25 }); }
}
/** Grass blades rising from a line. */
export function grass(p, x0, x1, y, h, n, cols = ['#6f8a45', '#8aa256', '#4f6d3a'], { lean = 0, w = 5, seed = 0, spread = 0.5 } = {}) {
  const r = p.rnd;
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, (i + r()) / n), H = h * r.in(0.55, 1.1), l = (lean + r.in(-spread, spread)) * H * 0.6, col = r.pick(cols), wd = w * r.in(0.6, 1.1);
    const Y = typeof y === 'function' ? y(x) : y, tip = [x + l, Y - H], m = [x + l * 0.3, Y - H * 0.55];
    const s = p.blob([[x - wd / 2, Y, 1], [m[0] - wd * 0.42, m[1]], [tip[0], tip[1], 1], [m[0] + wd * 0.42, m[1]], [x + wd / 2, Y, 1]], 6);
    p.flat(s, col, { w: 0.8, light: 0.2, inkA: 0.55 }); if (wd > 4) p.ink([[x, Y], m, tip], 0.7, { col: pale(col, 0.4), a: 0.55 });
    if (seed && r() < seed) for (let j = 0; j < 7; j++) p.dab(tip[0] - l * j * 0.02 + (j % 2 ? 2.2 : -2.2), tip[1] + j * 4.4 - 6, 1.7, 3.4, mix(col, '#d8b878', 0.65), { soft: 0.2, rot: j % 2 ? 20 : -20 });
  }
}
/** A round fruit with a glint. kind: haw, hip, sloe, elder, blackberry, ivy. */
export function berry(p, x, y, r, kind = 'haw') {
  const col = { haw: '#b3271f', hip: '#cf3b1c', sloe: '#33406b', elder: '#241a30', blackberry: '#2a1a33', ivy: '#2d3130', red: '#c22f22', spindle: '#d9527c', green: '#8aa04c' }[kind] ?? kind;
  if (kind === 'blackberry') { for (const [a, b] of [[0, -0.62], [-0.55, -0.4], [0.55, -0.4], [-0.75, 0.05], [0, -0.05], [0.72, 0.08], [-0.48, 0.5], [0.42, 0.52], [0, 0.78]]) { p.part(p.ell(x + a * r, y + b * r, r * 0.4), { col: p.rnd() > 0.75 ? '#5a2138' : col, ink: 0.6, round: 1.4, shadow: 0.2 }); p.dab(x + a * r - r * 0.12, y + b * r - r * 0.14, r * 0.09, r * 0.08, '#efe4f4', { soft: 0.2 }); } return; }
  p.part(p.ell(x, y, r * (kind === 'hip' ? 0.8 : 1), r * (kind === 'hip' ? 1.15 : 1), p.rnd.in(-15, 15)), { col, ink: 1, round: 1.35, shadow: 0.25, marks: () => { if (kind === 'sloe') p.dab(x - r * 0.3, y - r * 0.3, r * 0.7, r * 0.6, '#8f9fc4', { a: 0.6 }); } });
  if (/haw|hip|red/.test(kind)) for (let i = -1; i <= 1; i++) p.ink([[x + i * r * 0.12, y + r * (kind === 'hip' ? 1.05 : 0.88)], [x + i * r * 0.4, y + r * (kind === 'hip' ? 1.45 : 1.2)]], 1.4, { col: '#3a2320' });
  p.dab(x - r * 0.34, y - r * 0.38, r * 0.2, r * 0.14, '#fff6e6', { a: 0.9, soft: 0.3, rot: -35 });
}
/** Open five-petalled blossom. */
export function blossom(p, x, y, r, col = '#f7eee6', { heart = '#c9a23a', stamens = '#b06a5a', petals = 5, tilt = 1, rot = 0, notch = 0.1 } = {}) {
  p.at(x, y, { sy: tilt, r: rot }, () => {
    for (let i = 0; i < petals; i++) p.at(0, 0, { r: (i / petals) * 360 }, () => { const s = p.blob([[0, 0, 1], [-r * 0.42, -r * 0.5], [-r * 0.36, -r * 0.92], [0, -r * (1 - notch)], [r * 0.36, -r * 0.92], [r * 0.42, -r * 0.5]], 6); p.flat(s, col, { w: Math.max(0.6, r * 0.05), light: 0.14, inkA: 0.6 }); p.ink([[0, -r * 0.2], [0, -r * 0.65]], 0.7, { a: 0.18 }); });
    p.dab(0, 0, r * 0.24, r * 0.24, mix(heart, '#8a9a4a', 0.4), { soft: 0.3 });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + p.rnd() * 0.3, q = r * p.rnd.in(0.3, 0.5); p.ink([[0, 0], [Math.cos(a) * q, Math.sin(a) * q]], 0.6, { col: heart, a: 0.8 }); p.dab(Math.cos(a) * q, Math.sin(a) * q, r * 0.055, r * 0.055, stamens, { soft: 0.1 }); }
  });
}
/** A rough bank of earth across the foot of the picture; top(x) is its surface. */
export function ground(p, top, { col = '#6b4d38', turf, n = 26, stones = 5, roots = 0, moss = 0 } = {}) {
  const w = p.w, h = p.h, r = p.rnd, pts = []; for (let i = 0; i <= 22; i++) { const x = (i / 22) * (w + 240) - 120; pts.push([x, top(x) + r.in(-3, 3)]); }
  const s = p.blob([...pts, [w + 120, h + 120, 1], [-120, h + 120, 1]], 5);
  p.part(s, { col, ink: 1.2, round: 0.35, shadow: 0, rim: 0, drop: 0.9, marks: () => {
    for (let i = 0; i < 90; i++) { const x = r() * w, y = top(x) + r() * r() * (h - top(x)) + 5; p.dab(x, y, r.in(6, 26), r.in(3, 9), r.pick([dark(col, 0.35), pale(col, 0.16), mix(col, '#8a5a3a', 0.5), dark(col, 0.2)]), { a: 0.35, soft: 0.6, rot: r.in(-15, 15) }); }
    if (moss) for (let i = 0; i < 60 * moss; i++) { const x = r() * w; p.dab(x, top(x) + r.in(-4, 14), r.in(5, 14), r.in(3, 7), r.pick(['#7f9046', '#93a452', '#5f7a3c']), { a: 0.7, soft: 0.4 }); }
  }, fur: { len: 11, w: 2.6, gap: 5, flow: 0, wild: 0.5, vary: 0.16, alpha: 0.5, tip: 'round' } });
  for (let i = 0; i < stones; i++) { const x = r() * w, y = lerp(top(x) + 16, h, r()), q = r.in(6, 17); p.part(p.blob([[x - q, y + q * 0.2], [x - q * 0.5, y - q * 0.6], [x + q * 0.5, y - q * 0.55], [x + q, y + q * 0.1], [x + q * 0.4, y + q * 0.55], [x - q * 0.5, y + q * 0.5]]), { col: r.pick(['#a39b8b', '#8b8378', '#b5a98f']), ink: 0.9, shadow: 0.4, round: 1.1 }); }
  for (let i = 0; i < roots; i++) { let x = r() * w, y = top(x) + 8; const pt = [[x, y, r.in(1.6, 3.4)]]; for (let j = 0; j < 4; j++) { x += r.in(-34, 34); y += r.in(14, 32); pt.push([x, y, Math.max(0.5, pt[pt.length - 1][2] * 0.72)]); } twig(p, pt, '#a07a55', { bark: 0.3 }); }
  if (turf) grass(p, -5, w + 5, (x) => top(x) + 5, turf === true ? 34 : turf, n);
}
/** Fallen leaves over the ground. */
export function litter(p, x0, x1, y0, y1, n, cols = ['#a5642f', '#c08a3e', '#7d4a2c', '#b8772f', '#8f6a3f'], kinds = ['oak', 'hazel', 'plain', 'maple', 'hawthorn'], size = [34, 62]) { for (let i = 0; i < n; i++) { const t = (i + p.rnd()) / n; leaf(p, lerp(x0, x1, p.rnd()), lerp(y0, y1, t), p.rnd.in(-35, 215), p.rnd.in(...size), p.rnd.pick(cols), { kind: p.rnd.pick(kinds), fold: p.rnd.in(0.3, 0.9), w: 1, veins: 4 }); } }
/** Soft out-of-focus foliage behind the subject. */
export function thicket(p, cols, n = 18, { y0 = 0, y1 = 600, x0 = 0, x1 = 500, size = [26, 60], a = 0.34, kind = 'plain' } = {}) { p.soften(1.6, () => { const c = p.cx; for (let i = 0; i < n; i++) { c.globalAlpha = a * p.rnd.in(0.6, 1.2); const s = p.rnd.in(...size), an = p.rnd() * 360, x = p.rnd.in(x0, x1), y = p.rnd.in(y0, y1); p.at(x, y, { r: an, s }, () => { const h = curve(LEAF[kind], false, 6); c.fillStyle = css(p.rnd.pick(cols)); c.beginPath(); [...h, ...h.slice().reverse().map((q) => [q[0], -q[1]])].forEach((q, j) => { const t = p.pt(q); j ? c.lineTo(...t) : c.moveTo(...t); }); c.fill(); }); } }); }
/** Out-of-focus sprigs leaning in from the edges, leaving a clearing round (x, y): what a bird in a hedge is seen through. */
export function bower(p, cols, n = 60, { x = 250, y = 285, r = 215, size = [44, 84], a = 0.62, kind = 'plain', blur = 1.7 } = {}) {
  const h = curve(LEAF[kind], false, 6), out = [...h, ...h.slice().reverse().map((q) => [q[0], -q[1]])], k = Math.round(n / 4.6);
  p.soften(blur, () => { const c = p.cx;
  const put = (X, Y, A, s, col, al) => p.at(X, Y, { r: A, s }, () => { c.globalAlpha = al; c.fillStyle = css(col); c.beginPath(); out.forEach((q, j) => { const t = p.pt(q); j ? c.lineTo(...t) : c.moveTo(...t); }); c.fill(); });
  for (let i = 0; i < k; i++) {
    const A = (i / k) * TAU + p.rnd.in(-0.2, 0.2), sx = x + Math.cos(A) * 340, sy = y + Math.sin(A) * 420, inw = Math.atan2(y - sy, x - sx) + p.rnd.in(-0.75, 0.75), L = p.rnd.in(0.5, 1) * (Math.hypot(sx - x, (sy - y) * 0.85) - r * 0.92), col = p.rnd.pick(cols), al = a * p.rnd.in(0.55, 1.05), m = 5 + Math.floor(p.rnd() * 3), sz = p.rnd.in(...size);
    p.ink([[sx, sy], [sx + Math.cos(inw) * L * 0.5 + 5, sy + Math.sin(inw) * L * 0.5 - 5], [sx + Math.cos(inw) * L, sy + Math.sin(inw) * L]], 4, { col: mix(col, '#5a4038', 0.5), a: al * 0.8 });
    for (let j = 0; j <= m; j++) { const t = (j + 0.4) / (m + 0.4), s = j === m ? 0 : j % 2 ? 1 : -1; put(sx + Math.cos(inw) * L * t, sy + Math.sin(inw) * L * t, (inw * 180) / Math.PI + s * p.rnd.in(36, 64), sz * p.rnd.in(0.8, 1.15) * (1 - t * 0.2), mix(col, p.rnd.pick(cols), 0.4), al); }
  }
  });
}
/** A leafy sprig: stem from (x, y) heading along ang, leaves in turn, fruit or flowers at the joints. */
export function spray(p, x, y, ang, len, { kind = 'hawthorn', col = '#7c9450', cols, n = 5, size = 56, stem = '#6e5544', w = 3.4, sag = 12, fruit, fr = 9, fn = 2, bloom, br = 16, thorns = 0, fold, end = true, holes = 0 } = {}) {
  const r = p.rnd, a = rad(ang), pt = (t) => [x + Math.cos(a) * len * t, y + Math.sin(a) * len * t + sag * t * t], s = twig(p, [0, 0.33, 0.66, 1].map((t) => [...pt(t), w * (1 - t * 0.6)]), stem, { thorns, bark: 0.5 });
  const put = (t, side) => { const [X, Y] = pt(t); leaf(p, X, Y, ang + side * r.in(38, 66) + (side ? 0 : r.in(-8, 8)), size * r.in(0.8, 1.12), cols ? r.pick(cols) : mix(col, r() > 0.5 ? '#c9c060' : '#3f6a3c', r() * 0.22), { kind, fold: fold ?? r.in(0.5, 0.95), holes }); };
  for (let i = 0; i < n; i++) { const t = (i + 0.7) / (n + 0.3), side = i % 2 ? 1 : -1; if (bloom || !fruit) put(t, side); else { put(t, side); if (i % 2 === 0) { const [X, Y] = pt(t); for (let j = 0; j < fn; j++) { const bx = X + (j - (fn - 1) / 2) * fr * 2.1 + r.in(-3, 3), by = Y + fr * 2.4 + r.in(0, fr * 1.4); p.ink([[X, Y], [(X + bx) / 2, Y + fr], [bx, by - fr * 0.6]], 1.7, { col: '#5d6a38', a: 1, ends: [1, 1] }); berry(p, bx, by, fr * r.in(0.88, 1.08), fruit); } } } if (bloom && i % 2 === 1) { const [X, Y] = pt(t); blossom(p, X + r.in(-6, 6), Y - br * 0.7, br * r.in(0.85, 1.1), bloom, { rot: r() * 70, tilt: r.in(0.75, 1) }); } }
  if (end) put(1, 0); return s;
}
/** Soft stems and stalks crossing behind the subject. */
export function stems(p, col, n = 6, { w = [3, 9], a = 0.4, lean = 0.3, x0 = 0, x1 = 500, y0 = -10, y1 = 610 } = {}) { p.soften(1.2, () => { const c = p.cx; for (let i = 0; i < n; i++) { const x = lerp(x0, x1, (i + p.rnd()) / n), l = p.rnd.in(-lean, lean) * 500, s = p.chain([[x, y1, p.rnd.in(...w) / 2], [x + l * 0.4 + p.rnd.in(-14, 14), (y0 + y1) / 2, p.rnd.in(...w) / 2.4], [x + l, y0, p.rnd.in(...w) / 3.2]]); c.globalAlpha = a; c.fillStyle = css(col); c.fill(s.path); } }); }
/** The bird's own shadow where it touches down. */
export function contact(p, x, y, rx, ry = rx * 0.16, a = 0.45) { p.dab(x, y, rx, ry, p.light.shade, { a, soft: 0.9 }); }
