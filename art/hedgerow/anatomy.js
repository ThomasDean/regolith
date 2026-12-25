// How a bird is put together. `BUILDS` holds the proportions of each family; `bird` poses one, clothes
// it feather by feather and hands the species a head frame and a body frame to paint its plumage in.
//
// Frames. All birds are drawn facing left (flip them with the card's camera).
//  - head frame: origin at the middle of the skull, 1 unit = the skull's radius, bill towards -x, crown -y.
//  - body chain: b.strip(u0, u1, v0, v1). u runs face 0, head .14, neck .29, shoulder .43, breast .57,
//    belly .71, vent .86, tail root 1. v runs -1 (back) to 1 (underside).
//  - wing frame: origin at the bend of the wing, +x to the tip, +y the lower edge.
import { css, dark, lerp, mix, pale, rad, INK } from './paint.js';

// ---------- feathers ----------
/** One feather: quill at (x, y), pointing along ang. */
export function feather(p, x, y, ang, len, w, col, { edge, tip, shaft = true, blunt = 0.5, ink = 0.9, inkA = 0.7, bend = 0, bars, pointed = 0 } = {}) {
  p.at(x, y, { r: ang }, () => {
    const s = p.blob(pointed ? [[0, 0, 1], [len * 0.3, -w * 0.5 + bend * 0.4], [len * 0.7, -w * 0.42 + bend * 0.8], [len, bend, 1], [len * 0.7, w * 0.46 + bend * 0.8], [len * 0.25, w * 0.46]]
      : [[0, 0, 1], [len * 0.3, -w * 0.5 + bend * 0.4], [len * 0.78, -w * 0.44 + bend], [len, -w * 0.05 * (1 - blunt) + bend * 1.2], [len * (0.97 - 0.06 * blunt), w * 0.28 * (1 + blunt * 0.4) + bend], [len * 0.72, w * 0.5 + bend * 0.8], [len * 0.25, w * 0.46]], 6);
    p.flat(s, col, { w: 0, light: 0.16 });
    const c = p.cx; c.save(); c.clip(s.path);
    if (bars) for (let i = 0; i < bars.n; i++) { const X = len * lerp(bars.from ?? 0.25, bars.to ?? 0.95, i / Math.max(1, bars.n - 1)); p.ink([[X, -w * 0.6 + bend * (X / len)], [X + w * (bars.slant ?? 0.15), bend * (X / len)], [X, w * 0.6 + bend * (X / len)]], bars.w, { col: bars.col, a: bars.a ?? 0.9, ends: [1, 1], wob: 0.6 }); }
    if (tip) p.dab(len * 1.0, bend, len * (tip.l ?? 0.16), w * 0.8, tip.col ?? tip, { soft: 0.15 });
    if (edge) p.ink([[len * 0.12, w * 0.44], [len * 0.6, w * 0.47 + bend * 0.7], [len * 0.98, w * 0.12 + bend]], w * 0.24, { col: edge, a: 0.95, ends: [0.4, 0.8] });
    if (shaft) p.ink([[0, 0], [len * 0.5, bend * 0.4], [len * 0.94, bend]], 0.8, { col: dark(col, 0.5), a: 0.6 });
    c.restore(); if (ink && inkA) p.trace(s, ink, { a: inkA });
  });
}
/**
 * A folded wing in side view, feather by feather. Colours: lesser (shoulder), cov (median coverts), greater,
 * tert, sec, prim, edge and pedge (pale fringes), bar1 and bar2 (wing bars), patch (pale shoulder),
 * flash (a patch across the base of the flight feathers). spots(p, len, w) paints anything else.
 */
export function foldedWing(p, x, y, ang, o) {
  const { len = 150, w = 56, cov = '#8a6a4a', sec = dark(cov, 0.2), prim = dark(cov, 0.4), greater = cov, edge = pale(cov, 0.35), pedge = edge, bar1, bar2, np = 6, ns = 5, inkA = 0.65, barL = 0.22 } = o, tert = o.tert ?? sec;
  p.at(x, y, { r: ang }, () => {
    for (let i = np - 1; i >= 0; i--) feather(p, len * 0.34, w * (0.36 - i * 0.055), 1.2 - i * 1.5, len * (0.66 - i * 0.05), w * 0.2, prim, { edge: pedge, blunt: 0.15, inkA, bend: -w * 0.03, bars: o.pbars, tip: o.ptip });
    for (let i = 0; i < ns; i++) { const t = i / (ns - 1); feather(p, len * lerp(0.26, 0.2, t), w * lerp(0.33, 0.02, t), lerp(-1.5, 2, t), len * lerp(0.47, 0.44, t), w * 0.2, sec, { edge: o.sedge ?? edge, blunt: 0.8, inkA, bars: o.sbars, tip: o.stip }); }
    for (let i = 0; i < 3; i++) feather(p, len * lerp(0.2, 0.18, i / 2), w * lerp(-0.06, -0.24, i / 2), lerp(3, 7, i / 2), len * lerp(0.44, 0.3, i / 2), w * 0.27, tert, { edge, blunt: 0.9, inkA, bars: o.tbars });
    if (o.flash) { const f = o.flash; p.part(p.blob([[len * f.x0, w * 0.44], [len * (f.x0 + 0.01), w * f.y], [len * f.x1, w * (f.y + 0.06)], [len * (f.x1 + 0.02), w * 0.4]]), { col: f.col, ink: 0.7, inkA: 0.5, round: 0.3, shadow: 0, rim: 0 }); }
    for (let i = 7; i >= 0; i--) { const t = i / 7; feather(p, len * lerp(0.09, 0.17, t), w * lerp(0.38, -0.26, t), lerp(-2, 12, t), len * lerp(0.23, 0.26, t), w * 0.2, greater, { tip: bar1 && { col: bar1, l: barL }, edge: bar1 || o.plain ? undefined : edge, shaft: false, blunt: 0.9, inkA: inkA * 0.8, bars: o.cbars }); }
    for (let i = 6; i >= 0; i--) { const t = i / 6; feather(p, len * lerp(0.02, 0.09, t), w * lerp(0.3, -0.26, t), lerp(-4, 14, t), len * 0.17, w * 0.2, cov, { tip: bar2 && { col: bar2, l: barL * 1.35 }, shaft: false, blunt: 1, inkA: inkA * 0.55 }); }
    const s = p.blob([[-w * 0.08, w * 0.08], [w * 0.08, -w * 0.28], [len * 0.15, -w * 0.42], [len * 0.24, -w * 0.32], [len * 0.17, w * 0.0], [len * 0.1, w * 0.28], [w * 0.02, w * 0.32]]);
    p.part(s, { col: o.lesser ?? cov, ink: 0, shadow: 0, round: 0.3, rim: 0, melt: [[w * 0.4, -w * 0.46, w * 0.4], [len * 0.22, -w * 0.4, w * 0.26], [-w * 0.05, 0, w * 0.24]], fur: { len: 10, w: 4, gap: 3.6, flow: 8, tip: 'round', vary: 0.08, wild: 0.3 }, marks: () => { if (o.patch) p.dab(len * 0.1, w * 0.06, len * 0.09, w * 0.24, o.patch, { soft: 0.2, rot: -10 }); } });
    o.spots?.(p, len, w);
  });
}
/** Tail feathers fanned from a point. grad > 0 is a wedge, notch > 0 a fork. */
export function tail(p, x, y, ang, len, w, col, { n = 5, fan = 3, edge, outer, tipCol, tipL = 0.12, blunt = 0.6, notch = 0.08, grad = 0, bars, pointed = 0, outerN = 1 } = {}) {
  for (let i = 0; i < n; i++) { const t = n > 1 ? (i / (n - 1)) * 2 - 1 : 0, L = len * (1 + notch * Math.abs(t) - grad * Math.abs(t)), out = i < outerN || i >= n - outerN; feather(p, x, y + t * w * 0.16, ang + t * fan, L, w * 0.42, out && outer ? outer : col, { edge, blunt, bars, pointed, tip: tipCol && { col: tipCol, l: tipL } }); }
}

// ---------- legs, feet and bills ----------
/** A perching foot, toes wrapped over a twig. */
export function perchFoot(p, x, y, from, col = '#7a5a48', s = 1, claw = '#2c2320') {
  p.ink([from, [lerp(from[0], x, 0.5) + 1, lerp(from[1], y, 0.5)], [x, y - 3 * s]], 5.4 * s, { col: dark(col, 0.12), a: 1, ends: [1, 1] });
  p.ink([[from[0] - 1, from[1]], [x - 1.2 * s, y - 3 * s]], 1.5 * s, { col: pale(col, 0.45), a: 0.7, ends: [1, 1] });
  for (const d of [-9, -1, 7]) { p.ink([[x, y - 4 * s], [x + d * s, y - 1 * s], [x + d * 1.25 * s, y + 9 * s]], 5 * s, { col: dark(col, 0.45), a: 0.9, ends: [1, 0.8] }); p.ink([[x, y - 4 * s], [x + d * s, y - 1 * s], [x + d * 1.25 * s, y + 9 * s]], 3.6 * s, { col, a: 1, ends: [1, 0.8] }); p.ink([[x + d * 1.25 * s, y + 8 * s], [x + d * 1.35 * s, y + 13 * s]], 2.4 * s, { col: claw, a: 1, ends: [1, 0] }); }
}
/** A standing foot, flat on the ground, toes forward. */
export function standFoot(p, x, y, from, col = '#7a5a48', s = 1) {
  p.ink([from, [lerp(from[0], x, 0.55), lerp(from[1], y, 0.5)], [x, y]], 5.6 * s, { col: dark(col, 0.4), a: 0.9, ends: [1, 1] });
  p.ink([from, [lerp(from[0], x, 0.55), lerp(from[1], y, 0.5)], [x, y]], 4.2 * s, { col, a: 1, ends: [1, 1] });
  for (const [a, l] of [[-14, 21], [4, 25], [24, 20], [172, 13]]) { const A = rad(a), ex = x - Math.cos(A) * l * s, ey = y + Math.sin(A) * l * s * 0.5 + 1; p.ink([[x, y], [lerp(x, ex, 0.6), lerp(y, ey, 0.6) - 2.4 * s], [ex, ey]], 3.8 * s, { col, a: 1, ends: [1, 0.3] }); }
}
/** A foot gripping bark: from the leg to (x, y), toes splayed upwards (ang turns the grip). */
export function clingFoot(p, x, y, from, col = '#7a7a78', s = 1, ang = 0) {
  p.ink([from, [x, y]], 7.4 * s, { col: '#241c1a', a: 0.7, ends: [1, 1] }); p.ink([from, [x, y]], 5.2 * s, { col, a: 1, ends: [1, 1] });
  p.at(x, y, { r: ang, s }, () => { for (const [a, l] of [[-104, 18], [-80, 19], [-140, 15], [80, 13]]) { const A = rad(a), ex = Math.cos(A) * l, ey = Math.sin(A) * l; p.ink([[0, 0], [ex * 0.55 - 1.4, ey * 0.55], [ex, ey]], 6.4, { col: '#241c1a', a: 0.8, ends: [1, 0.7] }); p.ink([[0, 0], [ex * 0.55 - 1.4, ey * 0.55], [ex, ey]], 4, { col, a: 1, ends: [1, 0.6] }); p.ink([[ex, ey], [ex * 1.32, ey * 1.3]], 2.4, { col: '#241c1a', a: 1, ends: [1, 0] }); } });
}
const BILL = { // [upper, lower] outlines in skull radii, pointing to -x; the sharp corner is the tip
  warbler: [[[0.16, -0.17], [-0.24, -0.12], [-0.62, 0.03, 1], [-0.28, 0.03], [0.16, 0.03]], [[0.16, 0.02], [-0.28, 0.03], [-0.56, 0.04, 1], [-0.22, 0.13], [0.16, 0.16]]],
  chat: [[[0.16, -0.19], [-0.22, -0.14], [-0.55, 0.03, 1], [-0.26, 0.03], [0.16, 0.03]], [[0.16, 0.02], [-0.26, 0.03], [-0.49, 0.05, 1], [-0.18, 0.15], [0.16, 0.18]]],
  creeper: [[[0.16, -0.14], [-0.4, -0.15], [-0.82, 0.0], [-1.06, 0.2, 1], [-0.7, 0.07], [0.16, 0.02]], [[0.16, 0.01], [-0.68, 0.07], [-1.0, 0.2, 1], [-0.62, 0.15], [0.16, 0.12]]],
  finch: [[[0.18, -0.36], [-0.1, -0.3], [-0.36, -0.12], [-0.52, 0.09, 1], [-0.18, 0.08], [0.18, 0.05]], [[0.18, 0.04], [-0.18, 0.08], [-0.46, 0.1, 1], [-0.26, 0.24], [0.18, 0.31]]],
  sharp: [[[0.18, -0.28], [-0.2, -0.19], [-0.68, 0.06, 1], [-0.24, 0.06], [0.18, 0.04]], [[0.18, 0.03], [-0.24, 0.06], [-0.62, 0.08, 1], [-0.24, 0.18], [0.18, 0.24]]],
  bunting: [[[0.18, -0.24], [-0.12, -0.22], [-0.36, -0.09], [-0.5, 0.08, 1], [-0.2, 0.02], [0.18, 0.05]], [[0.18, 0.04], [-0.2, 0.02], [-0.44, 0.1, 1], [-0.24, 0.26], [0.18, 0.31]]],
  stub: [[[0.18, -0.38], [-0.08, -0.38], [-0.33, -0.2], [-0.4, 0.14, 1], [-0.12, 0.09], [0.18, 0.06]], [[0.18, 0.05], [-0.12, 0.09], [-0.33, 0.12, 1], [-0.2, 0.28], [0.18, 0.36]]],
  haw: [[[0.2, -0.46], [-0.12, -0.42], [-0.5, -0.16], [-0.68, 0.12, 1], [-0.22, 0.1], [0.2, 0.06]], [[0.2, 0.05], [-0.22, 0.1], [-0.6, 0.14, 1], [-0.34, 0.34], [0.2, 0.42]]],
  tit: [[[0.16, -0.16], [-0.1, -0.14], [-0.34, 0.02, 1], [-0.14, 0.03], [0.16, 0.03]], [[0.16, 0.02], [-0.14, 0.03], [-0.3, 0.04, 1], [-0.1, 0.12], [0.16, 0.15]]],
  thrush: [[[0.16, -0.21], [-0.36, -0.18], [-0.78, 0.04, 1], [-0.36, 0.03], [0.16, 0.03]], [[0.16, 0.02], [-0.36, 0.03], [-0.72, 0.05, 1], [-0.32, 0.16], [0.16, 0.19]]],
  dagger: [[[0.18, -0.22], [-0.5, -0.14], [-1.12, 0.05, 1], [-0.5, 0.03], [0.18, 0.02]], [[0.18, 0.02], [-0.5, 0.03], [-1.06, 0.06, 1], [-0.46, 0.13], [0.18, 0.18]]],
  chisel: [[[0.2, -0.24], [-0.5, -0.17], [-1.08, -0.01], [-1.12, 0.05, 1], [-0.5, 0.04], [0.2, 0.03]], [[0.2, 0.02], [-0.5, 0.04], [-1.08, 0.07, 1], [-0.46, 0.16], [0.2, 0.2]]],
  crow: [[[0.2, -0.32], [-0.36, -0.33], [-0.86, -0.17], [-1.1, 0.12, 1], [-0.5, 0.05], [0.2, 0.04]], [[0.2, 0.03], [-0.5, 0.05], [-1.0, 0.12, 1], [-0.5, 0.23], [0.2, 0.27]]],
  rook: [[[0.2, -0.28], [-0.4, -0.26], [-0.94, -0.08], [-1.26, 0.1, 1], [-0.5, 0.05], [0.2, 0.04]], [[0.2, 0.03], [-0.5, 0.05], [-1.16, 0.11, 1], [-0.5, 0.2], [0.2, 0.25]]],
  jackdaw: [[[0.2, -0.28], [-0.24, -0.28], [-0.62, -0.12], [-0.78, 0.1, 1], [-0.36, 0.05], [0.2, 0.04]], [[0.2, 0.03], [-0.36, 0.05], [-0.7, 0.11, 1], [-0.34, 0.2], [0.2, 0.24]]],
  hook: [[[0.2, -0.36], [-0.14, -0.4], [-0.46, -0.24], [-0.56, 0.08], [-0.5, 0.32, 1], [-0.34, 0.1], [0.18, 0.1]], [[0.18, 0.09], [-0.2, 0.12], [-0.32, 0.24, 1], [-0.1, 0.28], [0.18, 0.28]]],
  shrike: [[[0.18, -0.28], [-0.24, -0.27], [-0.5, -0.12], [-0.58, 0.14, 1], [-0.44, 0.06], [0.18, 0.05]], [[0.18, 0.04], [-0.42, 0.06], [-0.46, 0.13, 1], [-0.24, 0.2], [0.18, 0.24]]],
  dove: [[[0.16, -0.12], [-0.12, -0.17], [-0.26, -0.11], [-0.44, -0.12], [-0.62, 0.08, 1], [-0.3, 0.05], [0.16, 0.04]], [[0.16, 0.03], [-0.3, 0.05], [-0.54, 0.09, 1], [-0.24, 0.14], [0.16, 0.14]]],
  game: [[[0.18, -0.3], [-0.1, -0.29], [-0.4, -0.1], [-0.5, 0.18, 1], [-0.18, 0.08], [0.16, 0.07]], [[0.16, 0.06], [-0.18, 0.08], [-0.38, 0.17, 1], [-0.18, 0.23], [0.16, 0.23]]],
  cuckoo: [[[0.18, -0.2], [-0.28, -0.19], [-0.62, -0.02], [-0.7, 0.09, 1], [-0.32, 0.04], [0.16, 0.03]], [[0.16, 0.02], [-0.32, 0.04], [-0.62, 0.09, 1], [-0.28, 0.15], [0.16, 0.18]]],
  long: [[[0.16, -0.15], [-0.7, -0.14], [-1.4, 0.05], [-1.72, 0.24, 1], [-1.2, 0.09], [0.16, 0.02]], [[0.16, 0.01], [-1.2, 0.09], [-1.66, 0.24, 1], [-1.0, 0.14], [0.16, 0.12]]],
  snipe: [[[0.2, -0.17], [-0.9, -0.05], [-2.0, 0.02], [-2.06, 0.07, 1], [-0.9, 0.05], [0.2, 0.02]], [[0.2, 0.01], [-0.9, 0.05], [-1.96, 0.08, 1], [-0.8, 0.12], [0.2, 0.17]]],
};
/** A bill at the origin of the current frame, 1 unit = the skull's radius. open 0..1 parts it. */
export function bill(p, kind, col, { len = 1, low, open = 0, gape = '#d8694a', tip, deep = 1 } = {}) {
  const [U, D] = BILL[kind].map((l) => l.map((q) => [q[0] < 0 ? q[0] * len : q[0], q[1] * deep, ...q.slice(2)])), tipOf = (l) => l.find((q) => q[2] === 1), line = 1.25 / p.k;
  if (open) p.fill(p.blob([[0.14, -0.05], [tipOf(U)[0] * 0.62, -0.06 - open * 0.1], [tipOf(U)[0] * 0.5, 0.08 + open * 0.34], [0.14, 0.12]]), gape);
  const half = (l, r, c, lt) => p.at(0.14, 0.04, { r }, () => p.at(-0.14, -0.04, {}, () => { const s = p.blob(l, 7); p.flat(s, c, { w: 0, light: lt }); if (tip) { p.cx.save(); p.cx.clip(s.path); p.dab(tipOf(U)[0], 0.05, Math.abs(tipOf(U)[0]) * 0.45, 0.3, tip, { soft: 0.6 }); p.cx.restore(); } const k = p.k; p.k = 1; p.trace(s, 1.15); p.k = k; }));
  half(D, -open * 30, low ?? dark(col, 0.12), 0.12);
  half(U, open * 13, col, 0.38);
  if (!open) p.ink([[0.14, 0.04], [tipOf(U)[0] * 0.5, U[U.length - 2][1] + 0.01], [tipOf(U)[0], tipOf(U)[1]]], line * 1.05, { a: 0.9, wob: 0 });
  p.at(0.14, -0.04, { r: open * 13 }, () => p.at(-0.14, 0.04, {}, () => p.dab(-0.03, -0.1 * deep, 0.055, 0.024, '#1c1210', { a: 0.8, soft: 0.1 })));
}

/** The body strokes that read as soft feathers. */
export const DOWN = { len: 13, w: 4.2, gap: 3.8, tip: 'round', vary: 0.07, wild: 0.16, swirl: 0.35, flare: 0.35, alpha: 0.85, shuffle: 40, neat: 0.75 };
/** Streaks that follow the body: u along it, v across it. */
export function streaks(p, b, { u = [0.4, 0.9], v = [-1, 1], n = 40, len = 14, w = 3, col = '#3a2a20', a = 0.8, taper = [0.2, 0.1] } = {}) {
  p.raw((k) => { p.k = 1; for (let i = 0; i < n; i++) { const U = p.rnd.in(...u), V = p.rnd.in(...v), q = b.at(U, V), t = b.at(Math.min(1, U + 0.03), V), l = Math.hypot(t[0] - q[0], t[1] - q[1]) || 1, L = len * k * p.rnd.in(0.7, 1.3), dx = (t[0] - q[0]) / l, dy = (t[1] - q[1]) / l; p.ink([q, [q[0] + dx * L * 0.5, q[1] + dy * L * 0.5 + 0.6], [q[0] + dx * L, q[1] + dy * L]], w * k * p.rnd.in(0.7, 1.2), { col, a, ends: taper }); } });
}
/** Rows of spots: kind 'arrow' (thrush), 'round' or 'drop'. */
export function spots(p, b, { u = [0.4, 0.85], v = [0.1, 0.95], rows = 10, cols = 7, r = 4.4, col = '#3c2a1e', a = 0.88, kind = 'arrow', jitter = 0.05 } = {}) {
  p.raw((k) => { p.k = 1; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const U = lerp(u[0], u[1], (i + (j % 2) * 0.5) / rows) + p.rnd.in(-0.01, 0.01), V = lerp(v[0], v[1], (j + 0.5) / cols) + p.rnd.in(-jitter, jitter), [x, y] = b.at(U, V), z = r * k * p.rnd.in(0.75, 1.2); if (kind === 'arrow') p.ink([[x - z * 0.9, y - z * 0.3], [x + z * 0.05, y + z * 1.1], [x + z, y - z * 0.4]], z * 0.95, { col, a, ends: [0.6, 0.6] }); else if (kind === 'drop') p.ink([[x, y - z * 1.3], [x, y + z * 0.7]], z * 1.4, { col, a, ends: [0.05, 0.9], smooth: false }); else p.dab(x, y, z, z * 0.85, col, { a, soft: 0.25 }); } });
}
/** Bars running across the body. */
export function bars(p, b, { u = [0.45, 0.9], v = [0, 1], n = 9, w = 3, col = '#3a2a20', a = 0.7, wave = 0.01, gap = 0 } = {}) {
  p.raw((k) => { p.k = 1; for (let i = 0; i < n; i++) { const U = lerp(u[0], u[1], (i + 0.5) / n), pts = []; for (let j = 0; j <= 8; j++) { const t = j / 8; pts.push(b.at(U + Math.sin(j * 1.9 + i) * wave + Math.sin(t * Math.PI) * 0.02, lerp(v[0], v[1], t))); } if (gap) for (let j = 0; j < 8; j += 2) p.ink([pts[j], pts[j + 1]], w * k, { col, a, ends: [0.5, 0.5] }); else p.ink(pts, w * k * p.rnd.in(0.8, 1.15), { col, a, ends: [0.4, 0.4] }); } });
}

// ---------- builds ----------
// L: shoulder to tail root in card units. D: depth of the body / L. H: skull radius / L. neck: skull centre from
// the shoulder, / L. tail, tailW, wing, wingW: / L. leg: visible leg in card units. A: how upright it sits.
const B = (o) => ({ L: 176, D: 0.94, H: 0.29, neck: [-0.13, -0.33], thick: 1, tail: 0.66, tailW: 0.23, wing: 1.06, wingW: 0.46, leg: 22, foot: 1, A: 48, bill: 'chat', eye: 0.19, ...o });
export const BUILDS = {
  chat: B({}),
  thrush: B({ L: 196, D: 0.84, H: 0.245, neck: [-0.12, -0.33], leg: 40, foot: 1.2, bill: 'thrush', wing: 1.12, tail: 0.68, wingW: 0.42, eye: 0.19 }),
  warbler: B({ L: 176, D: 0.74, H: 0.255, neck: [-0.14, -0.28], bill: 'warbler', A: 42, wingW: 0.38, tail: 0.72, tailW: 0.19 }),
  wren: B({ L: 156, D: 0.98, H: 0.29, neck: [-0.24, -0.2], A: 18, tail: 0.46, tailW: 0.24, wing: 0.92, wingW: 0.5, leg: 24, bill: 'chat' }),
  crest: B({ L: 150, D: 1.02, H: 0.36, neck: [-0.18, -0.26], A: 26, tail: 0.6, wing: 1, wingW: 0.52, leg: 18, bill: 'tit', eye: 0.2 }),
  lark: B({ L: 190, D: 0.78, H: 0.25, neck: [-0.16, -0.3], A: 34, tail: 0.56, wing: 1.12, wingW: 0.44, bill: 'chat', leg: 30 }),
  finch: B({ L: 176, D: 0.86, H: 0.285, neck: [-0.13, -0.3], bill: 'finch', A: 46, wingW: 0.44, tail: 0.66, tailW: 0.24, leg: 16 }),
  bunting: B({ L: 182, D: 0.82, H: 0.265, neck: [-0.12, -0.31], bill: 'bunting', A: 50, wingW: 0.42, tail: 0.82, tailW: 0.23, leg: 18 }),
  sparrow: B({ L: 172, D: 0.94, H: 0.31, neck: [-0.13, -0.3], bill: 'finch', A: 42, tail: 0.62, tailW: 0.24, leg: 20 }),
  tit: B({ L: 158, D: 0.94, H: 0.34, neck: [-0.16, -0.27], bill: 'tit', A: 38, wing: 1.02, wingW: 0.46, tail: 0.7, tailW: 0.24, leg: 16, eye: 0.17 }),
  woodpecker: B({ L: 208, D: 0.62, H: 0.215, neck: [-0.09, -0.27], bill: 'chisel', A: 74, wing: 1.02, wingW: 0.4, tail: 0.56, tailW: 0.24, eye: 0.17 }),
  creeper: B({ L: 178, D: 0.68, H: 0.235, neck: [-0.12, -0.2], bill: 'creeper', A: 68, wing: 0.94, wingW: 0.42, tail: 0.78, tailW: 0.2, eye: 0.2 }),
  nuthatch: B({ L: 180, D: 0.76, H: 0.29, neck: [-0.2, -0.18], bill: 'dagger', A: 30, wing: 1.02, wingW: 0.42, tail: 0.38, tailW: 0.28, eye: 0.17 }),
  crow: B({ L: 214, D: 0.72, H: 0.215, neck: [-0.15, -0.28], bill: 'crow', A: 34, wing: 1.22, wingW: 0.4, tail: 0.6, tailW: 0.26, leg: 44, foot: 1.5, eye: 0.15 }),
  pigeon: B({ L: 212, D: 0.86, H: 0.165, neck: [-0.13, -0.36], bill: 'dove', A: 36, wing: 1.2, wingW: 0.44, tail: 0.7, tailW: 0.24, leg: 14, foot: 1.25, eye: 0.2 }),
  game: B({ L: 208, D: 1.0, H: 0.15, neck: [-0.17, -0.44], bill: 'game', A: 26, wing: 0.84, wingW: 0.42, tail: 0.3, tailW: 0.28, leg: 34, foot: 1.4, eye: 0.21, thick: 0.86 }),
  shrike: B({ L: 182, D: 0.78, H: 0.285, neck: [-0.1, -0.33], bill: 'shrike', A: 56, wing: 0.98, wingW: 0.4, tail: 0.84, tailW: 0.2, leg: 18, eye: 0.17 }),
  hawk: B({ L: 214, D: 0.7, H: 0.19, neck: [-0.06, -0.34], bill: 'hook', A: 66, wing: 1.06, wingW: 0.42, tail: 0.8, tailW: 0.24, leg: 34, foot: 1.35, eye: 0.23 }),
  owl: B({ L: 196, D: 1.0, H: 0.4, neck: [-0.05, -0.32], bill: 'hook', A: 72, wing: 1.12, wingW: 0.5, tail: 0.46, tailW: 0.3, leg: 6, foot: 1.5, thick: 1.24 }),
  falcon: B({ L: 208, D: 0.68, H: 0.195, neck: [-0.06, -0.33], bill: 'hook', A: 66, wing: 1.22, wingW: 0.4, tail: 0.7, tailW: 0.21, leg: 18, foot: 1.3, eye: 0.24 }),
  buzzard: B({ L: 226, D: 0.82, H: 0.185, neck: [-0.07, -0.33], bill: 'hook', A: 62, wing: 1.12, wingW: 0.44, tail: 0.5, tailW: 0.3, leg: 24, foot: 1.6, eye: 0.21 }),
};

/** Bill, face and eye, drawn in the head frame. */
function visage(p, o, q, f) {
  const k = typeof o.billCol === 'object' ? o.billCol : { col: o.billCol ?? '#3a2f2c' }, snap = p.snapshot(), [bx, by] = q.billAt ?? [-0.9, 0.08];
  p.at(bx, by, { r: k.rot ?? 0 }, () => bill(p, q.bill, k.col, k)); p.billTip = p.pt([bx - (k.len ?? 1) * 0.7, by]);
  const c = p.pt([0, by]), t = p.pt([-1, by]), d = Math.hypot(t[0] - c[0], t[1] - c[1]) || 1;
  p.regrow(snap, p.ell(bx + 0.17, by - 0.03, 0.11, 0.3), { tip: 'round', vary: 0.08, wild: 0.4, len: (o.bristle?.len ?? 6) / p.k, w: (o.bristle?.w ?? 2.2) / p.k, gap: 2.4 / p.k }, { spine: [{ x: c[0], y: c[1], r: 40, tx: (t[0] - c[0]) / d, ty: (t[1] - c[1]) / d }] });
  o.face?.(p, f);
  const e = typeof o.eyeCol === 'object' ? o.eyeCol : { iris: o.eyeCol ?? '#24150f' }, [ex, ey] = e.at ?? [-0.4, -0.14];
  p.eye(ex, ey, e.r ?? q.eye, e);
}
/** A bird in the air: nodes of the body given outright, head = [x, y, radius]; wings and tail are drawn by the caller. */
export function flyer(p, o) {
  const [hx, hy, H] = o.head0, inHead = (fn) => p.at(hx, hy, { s: H, r: (o.turn ? -1 : 1) * (o.tilt ?? 0), flip: !!o.turn }, () => fn(p)), b = p.chain(o.nodes);
  p.part(b, { col: o.col, fur: { ...DOWN, ...o.fur }, ink: 1.4, rim: 0.55, round: 1, marks: () => { o.body?.(b); if (o.head) inHead(o.head); } }); o.mid?.(b);
  if (o.billCol !== null) inHead(() => visage(p, o, { bill: 'hook', eye: 0.22, ...o }, {}));
  return b;
}
/**
 * An open wing. S shoulder, W wrist, T tip (card units); a0 and a1 are the angles of the trailing feathers at the
 * shoulder and the wrist; sec and secW their lengths there. prim and secs give each feather's options (i, t) => ({ col, ... }).
 * rows are the coverts, longest first: { f: share of the feather's length, col, tip }. lead paints the leading edge.
 */
export function openWing(p, { S, W, T, a0, a1, sec, secW, np = 9, ns = 9, fw = 20, prim, secs, rows = [], lead, under = false, spread = 0.3, reach = 0.76, ease = 0.8, last = 0.94, blunt = 0.35, bend = 0 }) {
  const L = Math.hypot(T[0] - W[0], T[1] - W[1]), aT = (Math.atan2(T[1] - W[1], T[0] - W[0]) * 180) / Math.PI, turn = (((aT - a1) % 360) + 540) % 360 - 180;
  const S1 = Array.from({ length: ns }, (_, i) => { const t = i / (ns - 0.4); return { x: lerp(S[0], W[0], t), y: lerp(S[1], W[1], t), a: lerp(a0, a1, t), l: lerp(sec, secW, t), o: secs(i, t), k: 0 }; });
  const P1 = Array.from({ length: np }, (_, i) => { const t = i / (np - 1); return { x: lerp(W[0], T[0], t * spread), y: lerp(W[1], T[1], t * spread), a: a1 + turn * t, l: lerp(secW, L * reach, Math.pow(t, ease)) * (i === np - 1 ? last : 1), o: prim(i, t), k: 1 }; });
  const all = [...S1, ...P1]; if (!under) all.reverse();
  for (const f of all) feather(p, f.x, f.y, f.a, f.l, fw * (f.k ? 0.95 : 1.12), f.o.col, { blunt: f.k ? blunt : 0.85, inkA: 0.6, bend, ...f.o });
  for (const r of rows) { const rw = [...S1, ...P1.slice(0, Math.ceil(np * (r.to ?? 0.75)))]; if (!under) rw.reverse(); for (const f of rw) feather(p, f.x, f.y, f.a, (f.k ? lerp(secW, f.l, 0.35) : f.l) * r.f, fw * 1.1, typeof r.col === 'function' ? r.col(f.k) : r.col, { blunt: 1, shaft: false, inkA: 0.42, tip: r.tip, bars: r.bars }); }
  if (lead) { const w = lead.w ?? 13, c = p.chain([[S[0], S[1], w * 1.5], [lerp(S[0], W[0], 0.5), lerp(S[1], W[1], 0.5) - 1, w * 1.1], [W[0], W[1], w], [lerp(W[0], T[0], 0.3), lerp(W[1], T[1], 0.3), w * 0.62], [lerp(W[0], T[0], 0.6), lerp(W[1], T[1], 0.6), w * 0.3]]); p.part(c, { col: lead.col, ink: 1.1, inkA: 0.7, shadow: 0.1, round: 0.7, rim: 0.3, melt: [[S[0], S[1], w * 2.4], ...(lead.melt ?? [])], marks: () => lead.marks?.(c), fur: { ...DOWN, len: 11, w: 4, flow: (x, y) => [rad(lerp(a0, a1, 0.5)) , y, 0], neat: 0 } }); }
}

/** Works out where everything goes for a build and a pose, without drawing. */
export function frame(o) {
  const q = { ...BUILDS[o.build ?? 'chat'], ...o }, { L } = q, D = q.D * L, H = q.H * L, A = rad(q.A), a = [-Math.cos(A), -Math.sin(A)], n = [Math.sin(A), -Math.cos(A)], tl = q.tilt ?? 0, turn = q.turn ? -1 : 1;
  const P = (f, up) => [a[0] * L * f + n[0] * D * up, a[1] * L * f + n[1] * D * up], sh = P(0.34, 0.02), hc = [sh[0] + q.neck[0] * L, sh[1] + q.neck[1] * L], look = [-Math.cos(rad(tl)) * turn, -Math.sin(rad(tl))];
  const shR = 0.39 * D, puff = q.puff ?? 0;
  const nodes = [[hc[0] + look[0] * H * 0.2, hc[1] + look[1] * H * 0.2 + H * 0.05, H * 0.9], [hc[0], hc[1], H], [lerp(hc[0], sh[0], 0.52) + n[0] * D * 0.01, lerp(hc[1], sh[1], 0.52) + n[1] * D * 0.01, lerp(H, shR, 0.46) * q.thick], [sh[0], sh[1], shR],
    [...P(0.15, -0.03), 0.48 * D * (1 + puff)], [...P(-0.09, -0.02), 0.465 * D * (1 + puff)], [...P(-0.34, 0.06), 0.28 * D], [...P(-0.52, 0.12), 0.13 * D]];
  const low = Math.max(...nodes.slice(2).map((m) => m[1] + m[2])), leg0 = P(-0.13, -0.24);
  const X = (q.x ?? 250) - leg0[0], Y = q.perch === null ? (q.y ?? 330) : (q.perch ?? 476) - q.leg - low, mv = ([x, y, r]) => (r === undefined ? [x + X, y + Y] : [x + X, y + Y, r]);
  return { q, L, D, H, A: q.A, nodes: nodes.map(mv), head: mv(hc), wing: mv(P(0.3, 0.1)), tailAt: mv(P(-0.5, 0.12)), legAt: mv(leg0), low: low + Y, perch: q.perch ?? 476, P: (f, u) => mv(P(f, u)) };
}

/**
 * Draws a bird. o: a build, pose (A, tilt, turn, x, perch, puff...), colours and hooks:
 *   col        ground colour of the body
 *   body(b)    markings on the body, painted before the feathers
 *   head(p)    markings on the head, in the head frame
 *   wingCol    colours for foldedWing (angle offset `ang`), or false for none
 *   tailCol    colours for tail (angle offset `ang`: negative cocks it up)
 *   billCol    colour or { col, low, open, tip, len }
 *   eyeCol     iris or eye options; at sets its place
 *   after(f)   anything on top, in card units
 */
export function bird(p, o) {
  const f = frame(o), { q, L, D, H } = f, [hx, hy] = f.head, inHead = (fn) => p.at(hx, hy, { s: H, r: (q.turn ? -1 : 1) * (q.tilt ?? 0), flip: !!q.turn }, () => fn(p));
  const legs = q.legs ?? (q.perch === null || q.cling !== undefined ? [] : [-0.12, 0.12]), lc = q.legCol ?? '#8a5f48', foot = q.stand ? standFoot : perchFoot, fs = q.foot;
  const legPt = (i) => { const x = f.legAt[0] + legs[i] * L; return [x, Math.min(f.low + 2, f.legAt[1] + D * 0.24)]; }, legTo = (i) => [legPt(i)[0] - (q.slant ?? 0.05) * L, f.perch + (q.stand ? i * 7 : 0)];
  o.before?.(f);
  if (q.tail && !q.tailOver) { const t = q.tailCol ?? {}; tail(p, f.tailAt[0], f.tailAt[1], q.A + (t.ang ?? 0), q.tail * L, q.tailW * L, t.col ?? dark(o.col, 0.3), { edge: pale(t.col ?? o.col, 0.25), ...t }); }
  if (legs.length > 1) foot(p, ...legTo(1), legPt(1), dark(lc, 0.22), fs);
  const b = p.chain(f.nodes), puffy = { ...DOWN, ...o.fur };
  p.part(b, { col: o.col, fur: puffy, ink: 1.4, rim: 0.55, round: o.round ?? 1, marks: () => { o.body?.(b, f); if (o.head) inHead(o.head); } });
  legs.forEach((_, i) => {
    if (!i) foot(p, ...legTo(0), legPt(0), lc, fs);
    const [x, y] = legPt(i), z = fs * (q.thighS ?? 1), col = o.thigh ?? p.sample(x + 2, y - 20 * z);
    p.part(p.chain([[x + 8 * z, y - 30 * z, 17 * z], [x + 3 * z, y - 11 * z, 13 * z], [x, y + 7 * z, 5.4 * z]]), { col, ink: 0.9, inkA: 0.45, shadow: 0.12, round: 0.6, rim: 0, melt: [[x + 8 * z, y - 34 * z, 30 * z]], fur: { ...puffy, len: 10, w: 3.4, gap: 3.2, neat: 0 } });
  });
  // on bark: two feet reach sideways to the trunk's edge at x = cling
  if (q.cling !== undefined) for (const [k, dn] of [[0.1, -0.04], [-0.16, 0.05]]) { const [x, y] = f.P(k, -0.34), z = fs, tx = q.cling, ty = y + dn * L; clingFoot(p, tx, ty, [x, y], k > 0 ? dark(lc, 0.15) : lc, z, q.clingR ?? 0); p.part(p.chain([[x + 14 * z, y - 10 * z, 17 * z], [x + 3 * z, y - 2 * z, 12 * z], [lerp(x, tx, 0.35), lerp(y, ty, 0.35), 5.5 * z]]), { col: p.sample(x + 12, y - 6), ink: 0.9, inkA: 0.4, shadow: 0.12, round: 0.6, rim: 0, melt: [[x + 16 * z, y - 12 * z, 30 * z]], fur: { ...puffy, len: 10, w: 3.4, gap: 3.2, neat: 0 } }); }
  o.mid?.(f, b);
  if (o.wingCol !== false) {
    const w = { len: q.wing * L, w: q.wingW * L, ...(o.wingCol ?? {}) }, snap = p.snapshot(), ang = q.A + (w.ang ?? 2), [wx, wy] = w.at ? f.P(...w.at) : f.wing;
    foldedWing(p, wx, wy, ang, w); let sh;
    p.at(wx, wy, { r: ang }, () => { sh = p.blob([[-w.w * 0.24, -w.w * 0.22], [w.w * 0.08, -w.w * 0.08], [w.w * 0.1, w.w * 0.26], [w.len * 0.24, w.w * 0.44], [w.len * 0.36, w.w * 0.66], [0, w.w * 0.66], [-w.w * 0.32, w.w * 0.3]]); });
    if (o.tuck !== 0) p.regrow(snap, sh, { ...puffy, gap: 4.4 }, b);
  }
  if (q.tail && q.tailOver) { const t = q.tailCol ?? {}; tail(p, f.tailAt[0], f.tailAt[1], q.A + (t.ang ?? 0), q.tail * L, q.tailW * L, t.col ?? dark(o.col, 0.3), { edge: pale(t.col ?? o.col, 0.25), ...t }); }
  o.under?.(f, b);
  if (o.billCol !== null) inHead(() => visage(p, o, q, f));
  o.after?.(f, b);
  return f;
}
export { css, dark, lerp, mix, pale, rad, INK };
