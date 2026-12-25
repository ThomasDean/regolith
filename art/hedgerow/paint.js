// Hedgerow's paintbox. A small 2.5D painter on canvas: every body is built from drawn outlines and
// "chains" (a spine of circles, like modelling clay on wire), then lit, brushed over with thousands
// of directional strokes sampled from the lit colour, and finished with a broken ink line.
// Units are card units (500 x 600); `S` is how many pixels each unit gets while painting.

export const TAU = Math.PI * 2;
export const rad = (d) => (d * Math.PI) / 180;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- colour ----------
const cache = new Map();
export function C(c) {
  if (Array.isArray(c)) return c;
  let v = cache.get(c);
  if (!v) {
    const h = c.length === 4 ? c.slice(1).replace(/./g, '$&$&') : c.slice(1);
    v = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    cache.set(c, v);
  }
  return v;
}
export const css = (c, a = 1) => { const [r, g, b] = C(c); return `rgba(${r | 0},${g | 0},${b | 0},${a})`; };
export const mix = (a, b, t) => { a = C(a); b = C(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
export const dark = (c, t = 0.3) => mix(c, '#1c1420', t);
export const pale = (c, t = 0.3) => mix(c, '#fff4dc', t);

// ---------- seeded chance and noise ----------
export function rng(seed) {
  let h = 2166136261;
  for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const r = () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.in = (a, b) => a + (b - a) * r();
  r.pick = (l) => l[Math.floor(r() * l.length)];
  return r;
}
const NT = new Float32Array(65536);
{ const r = rng('noise'); for (let i = 0; i < 65536; i++) NT[i] = r(); }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = NT[((yi & 255) << 8) | (xi & 255)], b = NT[((yi & 255) << 8) | ((xi + 1) & 255)];
  const c = NT[(((yi + 1) & 255) << 8) | (xi & 255)], d = NT[(((yi + 1) & 255) << 8) | ((xi + 1) & 255)];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export const fbm = (x, y, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); t += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.03 + 9.7; } return s / t; };

// ---------- the light of each hour ----------
export const LIGHT = {
  dawn: { to: [-0.62, -0.68], warm: '#ffeacb', shade: '#4a3b4c', rim: '#ffc0a0', rimA: 0.34 },
  day: { to: [-0.42, -0.85], warm: '#fff7dc', shade: '#33405a', rim: '#e9f3d8', rimA: 0.22 },
  dusk: { to: [-0.62, -0.68], warm: '#ffdba0', shade: '#43284a', rim: '#ffa45c', rimA: 0.42 },
};
export const INK = '#2a1d1c';

// ---------- geometry ----------
/** Points of a smooth curve through pts. A point [x, y, 1] is a sharp corner. */
export function curve(pts, closed = false, per = 10) {
  const n = pts.length, out = [];
  const g = (i) => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
    const d1 = Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])) || 1e-3, d2 = Math.sqrt(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])) || 1e-3, d3 = Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])) || 1e-3;
    const m1 = [0, 1].map((k) => (p1[2] === 1 ? (p2[k] - p1[k]) * 0.4 : (p2[k] - p1[k] + d2 * ((p1[k] - p0[k]) / d1 - (p2[k] - p0[k]) / (d1 + d2)))));
    const m2 = [0, 1].map((k) => (p2[2] === 1 ? (p2[k] - p1[k]) * 0.4 : (p2[k] - p1[k] + d2 * ((p3[k] - p2[k]) / d3 - (p3[k] - p1[k]) / (d2 + d3)))));
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((k) => (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1[k] + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * m2[k]));
    }
  }
  if (!closed) out.push([pts[n - 1][0], pts[n - 1][1]]);
  return out;
}
function orient(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return a < 0 ? poly.slice().reverse() : poly;
}
function addPoly(path, poly) { orient(poly).forEach((p, i) => (i ? path.lineTo(p[0], p[1]) : path.moveTo(p[0], p[1]))); path.closePath(); }
const bbox = (pts) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
const joinBox = (l) => [Math.min(...l.map((b) => b[0])), Math.min(...l.map((b) => b[1])), Math.max(...l.map((b) => b[2])), Math.max(...l.map((b) => b[3]))];

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

/** Three box passes: close to a gaussian, in floats so that broad gradients never band. */
function blur(src, w, h, r) {
  let a = src.slice(), b = new Float32Array(a.length);
  const R = Math.max(1, Math.round(r));
  for (let k = 0; k < 3; k++) {
    for (let y = 0; y < h; y++) {
      let s = 0; const o = y * w;
      for (let x = -R; x <= R; x++) s += x >= 0 && x < w ? a[o + x] : 0;
      for (let x = 0; x < w; x++) { b[o + x] = s / (2 * R + 1); s += (x + R + 1 < w ? a[o + x + R + 1] : 0) - (x - R >= 0 ? a[o + x - R] : 0); }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -R; y <= R; y++) s += y >= 0 && y < h ? b[y * w + x] : 0;
      for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * R + 1); s += (y + R + 1 < h ? b[(y + R + 1) * w + x] : 0) - (y - R >= 0 ? b[(y - R) * w + x] : 0); }
    }
  }
  return a;
}

export class Painter {
  constructor(w = 500, h = 600, S = 2, seed = 'x', hour = 'day') {
    this.w = w; this.h = h; this.S = S; this.rnd = rng(seed); this.hour = hour; this.light = LIGHT[hour];
    this.stack = []; this.T = [1, 0, 0, 1, 0, 0]; this.k = 1;
    this.layer();
  }
  /** Starts a fresh transparent layer and returns the one that was being painted. */
  layer(cv) {
    const old = this.cv;
    this.cv = cv ?? canvas(this.w * this.S, this.h * this.S);
    this.cx = this.cv.getContext('2d', { willReadFrequently: true });
    if (!cv) this.cx.scale(this.S, this.S);
    this.cx.lineCap = this.cx.lineJoin = 'round';
    return old;
  }
  /** Paints with fn on a clear sheet, then lays it down softened: far cheaper than softening every stroke. */
  soften(px, fn, alpha = 1) { const under = this.layer(); fn(); const top = this.layer(under), c = this.cx; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.filter = `blur(${px * this.S}px)`; c.globalAlpha = alpha; c.drawImage(top, 0, 0); c.restore(); }
  // ----- transforms: shapes made inside `at` are moved, scaled, turned and flipped -----
  at(x, y, o, fn) {
    const { s = 1, sx = 1, sy = 1, r = 0, flip = false } = o; const c = Math.cos(rad(r)), n = Math.sin(rad(r));
    const a = s * sx * (flip ? -1 : 1), d = s * sy;
    const M = [c * a, n * a, -n * d, c * d, x, y], T = this.T;
    this.stack.push([T, this.k]);
    this.T = [T[0] * M[0] + T[2] * M[1], T[1] * M[0] + T[3] * M[1], T[0] * M[2] + T[2] * M[3], T[1] * M[2] + T[3] * M[3], T[0] * M[4] + T[2] * M[5] + T[4], T[1] * M[4] + T[3] * M[5] + T[5]];
    this.k *= Math.sqrt(Math.abs(a * d));
    fn(this);
    [this.T, this.k] = this.stack.pop();
  }
  pt(p) { const T = this.T; return [T[0] * p[0] + T[2] * p[1] + T[4], T[1] * p[0] + T[3] * p[1] + T[5]]; }

  /** Runs fn with shapes given in final card units (for points that came from chain.at). */
  raw(fn) { const T = this.T, k = this.k; this.T = [1, 0, 0, 1, 0, 0]; fn(k); this.T = T; this.k = k; }

  // ----- shapes -----
  /** A closed smooth outline. */
  blob(pts, per = 10) { const poly = curve(pts, true, per).map((p) => this.pt(p)); const path = new Path2D(); addPoly(path, poly); return { path, poly, box: bbox(poly) }; }
  ell(x, y, rx, ry = rx, rot = 0) {
    const c = Math.cos(rad(rot)), s = Math.sin(rad(rot)), poly = [];
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, u = Math.cos(a) * rx, v = Math.sin(a) * ry; poly.push(this.pt([x + u * c - v * s, y + u * s + v * c])); }
    const path = new Path2D(); addPoly(path, poly); return { path, poly, box: bbox(poly) };
  }
  /** Clay on wire: nodes [x, y, r] from head to tail. `at(u, v)` gives a point on it, v = -1..1 across. */
  chain(nodes, per = 14) {
    const xs = curve(nodes.map((n) => [n[0], n[1]]), false, per), rs = curve(nodes.map((n, i) => [i * 10, n[2]]), false, per), sp = [];
    for (let i = 0; i < xs.length; i++) { const [x, y] = this.pt(xs[i]); sp.push({ x, y, r: Math.max(0.15, rs[i][1]) * this.k }); }
    for (let i = 0; i < sp.length; i++) { const a = sp[Math.max(0, i - 1)], b = sp[Math.min(sp.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; sp[i].tx = (b.x - a.x) / l; sp[i].ty = (b.y - a.y) / l; }
    const path = new Path2D(), all = [];
    sp.forEach((q, i) => {
      const poly = []; for (let j = 0; j < 26; j++) { const a = (j / 26) * TAU; poly.push([q.x + Math.cos(a) * q.r, q.y + Math.sin(a) * q.r]); }
      addPoly(path, poly); all.push(...poly);
      const o = sp[i + 1]; if (o) addPoly(path, [[q.x - q.ty * q.r, q.y + q.tx * q.r], [o.x - o.ty * o.r, o.y + o.tx * o.r], [o.x + o.ty * o.r, o.y - o.tx * o.r], [q.x + q.ty * q.r, q.y - q.tx * q.r]]);
    });
    const sg = Math.sign(this.T[0] * this.T[3] - this.T[1] * this.T[2]) || 1;
    const at = (u, v0 = 0) => { const v = v0 * sg, f = clamp(u) * (sp.length - 1), i = Math.min(sp.length - 2, Math.floor(f)), t = f - i, a = sp[i], b = sp[i + 1], r = lerp(a.r, b.r, t); return [lerp(a.x, b.x, t) - lerp(a.ty, b.ty, t) * r * v, lerp(a.y, b.y, t) + lerp(a.tx, b.tx, t) * r * v]; };
    const strip = (u0, u1, v0, v1, n = 24) => {
      const f = (v, u) => (typeof v === 'function' ? v(u) : v), poly = [], end = (i, u, v) => { const q = sp[i], [x, y] = at(u, v), d = (i ? 1 : -1) * q.r * 1.15; return [x + q.tx * d, y + q.ty * d]; };
      if (u0 <= 0) poly.push(end(0, 0, f(v0, 0)));
      for (let i = 0; i <= n; i++) { const u = lerp(u0, u1, i / n); poly.push(at(u, f(v0, u))); }
      if (u1 >= 1) poly.push(end(sp.length - 1, 1, f(v0, 1)), end(sp.length - 1, 1, f(v1, 1)));
      for (let i = n; i >= 0; i--) { const u = lerp(u0, u1, i / n); poly.push(at(u, f(v1, u))); }
      if (u0 <= 0) poly.push(end(0, 0, f(v1, 0)));
      const p = new Path2D(); poly.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); return { path: p, poly, box: bbox(poly) };
    };
    return { path, spine: sp, at, strip, box: bbox(all) };
  }
  join(...l) { const path = new Path2D(); for (const s of l) path.addPath(s.path); return { path, box: joinBox(l.map((s) => s.box)), spine: l.find((s) => s.spine)?.spine, at: l.find((s) => s.at)?.at, strip: l.find((s) => s.strip)?.strip }; }

  // ----- a lit, brushed, inked body part -----
  /**
   * shape: what to fill.  o.col: local colour.  o.marks(c): paints markings on the colour map.
   * o.fur: { len, w, gap, flow, flare, vary, wild, tip }; o.ink: line width; o.round: how hard the form turns.
   * o.melt: [[x, y, r]...] places where this part fades into what's behind it.
   */
  part(shape, o = {}) {
    const S = this.S, k = this.k, L = o.light ?? this.light;
    const fur = o.fur === undefined ? null : o.fur;
    const pad = 14 + (fur ? (fur.len ?? 8) * k : 0);
    const x0 = Math.max(0, Math.floor((shape.box[0] - pad) * S)), y0 = Math.max(0, Math.floor((shape.box[1] - pad) * S));
    const x1 = Math.min(this.cv.width, Math.ceil((shape.box[2] + pad) * S)), y1 = Math.min(this.cv.height, Math.ceil((shape.box[3] + pad) * S));
    const w = x1 - x0, h = y1 - y0; if (w < 3 || h < 3) return this;
    const mk = () => { const cv = canvas(w, h), c = cv.getContext('2d', { willReadFrequently: true }); c.setTransform(S, 0, 0, S, -x0, -y0); c.lineCap = c.lineJoin = 'round'; return [cv, c]; };
    // mask
    const [, mc] = mk(); mc.fillStyle = '#fff'; mc.fill(shape.path, 'nonzero');
    const md = mc.getImageData(0, 0, w, h).data, M = new Float32Array(w * h); let area = 0;
    for (let i = 0; i < M.length; i++) { M[i] = md[i * 4 + 3] / 255; area += M[i]; }
    const melt = (o.melt ?? []).map(([x, y, r]) => { const [X, Y] = this.pt([x, y]); return [X * S - x0, Y * S - y0, r * k * S]; });
    let F = null;
    if (melt.length) { F = new Float32Array(w * h).fill(1); for (const [mx, my, mr] of melt) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot(x - mx, y - my) / mr; if (d < 1) F[y * w + x] *= sstep(0.45, 1, d); } }
    // form: the blurred mask is a soft relief; its slope turns to or from the light
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), m2 = new Float32Array(hw * hh);
    for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) m2[y * hw + x] = M[Math.min(h - 1, y * 2) * w + Math.min(w - 1, x * 2)];
    const R = (o.R ? (o.R * k * S) / 2 : Math.sqrt(area / Math.PI) / 2), gx = new Float32Array(hw * hh), gy = new Float32Array(hw * hh);
    for (const [q, amp] of o.relief ?? [[0.07, 0.35], [0.2, 0.6], [0.42, 0.75]]) {
      const r = Math.max(1, q * R), b = blur(m2, hw, hh, r), f = amp * r * 2.4;
      for (let y = 1; y < hh - 1; y++) for (let x = 1; x < hw - 1; x++) { const i = y * hw + x; gx[i] += (b[i + 1] - b[i - 1]) * 0.5 * f; gy[i] += (b[i + hw] - b[i - hw]) * 0.5 * f; }
    }
    // local colour
    const [ac, a] = mk(); a.save(); a.setTransform(1, 0, 0, 1, 0, 0); a.fillStyle = css(o.col ?? '#888'); a.fillRect(0, 0, w, h); a.restore();
    if (o.marks) { this._marks = a; o.marks(a); this._marks = null; }
    const G = a.getImageData(0, 0, w, h), g = G.data, round = o.round ?? 1, warm = C(L.warm), shd = C(L.shade), rim = C(L.rim), rimA = (o.rim ?? 1) * L.rimA;
    const lx = L.to[0], ly = L.to[1], drop = o.drop ?? 0.18;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, j = Math.min(hh - 1, y >> 1) * hw + Math.min(hw - 1, x >> 1), p = i * 4;
      let l = -(gx[j] * lx + gy[j] * ly) * 1.15 * round;
      l += (0.5 - y / h) * drop * round;
      const e = -(gx[j] * -lx * 1.15 + gy[j] * -ly * 0.55), rm = e > 0.42 ? Math.min(1, (e - 0.42) * 2.4) * rimA : 0;
      let r = g[p], gg = g[p + 1], b = g[p + 2];
      if (l < 0) { const t = Math.min(0.72, -l * 0.86); r = lerp(r, r * 0.3 + shd[0] * 0.42, t); gg = lerp(gg, gg * 0.28 + shd[1] * 0.42, t); b = lerp(b, b * 0.34 + shd[2] * 0.46, t); }
      else { const lum = (r * 0.3 + gg * 0.59 + b * 0.11) / 255, t = Math.min(0.6, l * 0.58) * lerp(0.42, 1, clamp(lum * 2.6)); r = lerp(r, r * 0.55 + warm[0] * 0.5, t); gg = lerp(gg, gg * 0.55 + warm[1] * 0.5, t); b = lerp(b, b * 0.55 + warm[2] * 0.48, t); }
      if (rm) { r = lerp(r, rim[0], rm); gg = lerp(gg, rim[1], rm); b = lerp(b, rim[2], rm); }
      g[p] = r; g[p + 1] = gg; g[p + 2] = b; g[p + 3] = 255 * M[i] * (F ? F[i] : 1);
    }
    const cx = this.cx;
    // the shadow this part throws on whatever is already painted under it
    const sh = o.shadow ?? 0.4;
    if (sh) { cx.save(); cx.globalCompositeOperation = 'source-atop'; const [sc, s] = mk(); s.fillStyle = css(mix(L.shade, '#1a1018', 0.4), 1); s.fill(shape.path); if (F) { const d = s.getImageData(0, 0, w, h); for (let i = 0; i < F.length; i++) d.data[i * 4 + 3] *= F[i]; s.putImageData(d, 0, 0); } cx.setTransform(1, 0, 0, 1, 0, 0); cx.beginPath(); cx.rect(x0 - 24 * S, y0 - 24 * S, w + 48 * S, h + 48 * S); cx.clip(); cx.globalAlpha = sh; cx.filter = `blur(${(o.shadowBlur ?? 5) * S * Math.min(1.4, k)}px)`; cx.drawImage(sc, x0 - L.to[0] * 5 * S * k, y0 - L.to[1] * 5 * S * k); cx.restore(); }
    const [gc, gg] = mk(); gg.putImageData(G, 0, 0);
    cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = o.alpha ?? 1; cx.drawImage(gc, x0, y0); cx.restore();
    // ink first under fur so that hairs break it, over the top for smooth things
    const inkW = o.ink ?? 1.5;
    if (inkW) this._edge(M, F, w, h, x0, y0, inkW * Math.min(1.3, Math.max(0.6, k)), gx, gy, hw, hh, o);
    if (fur) this._fur(g, M, F, w, h, x0, y0, shape, fur, o);
    if (o.over) o.over(cx);
    return this;
  }
  _edge(M, F, w, h, x0, y0, wd, gx, gy, hw, hh, o) {
    const S = this.S, r = Math.max(1, wd * S * 0.5), b = blur(M, w, h, r * 0.62), cv = canvas(w, h), c = cv.getContext('2d'), im = c.createImageData(w, h), d = im.data;
    const L = this.light.to, col = C(o.inkCol ?? INK), q = this.rnd() * 99, A = o.inkA ?? 0.9;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, v = b[i]; if (v < 0.03 || v > 0.97) continue;
      const j = Math.min(hh - 1, y >> 1) * hw + Math.min(hw - 1, x >> 1), l = -(gx[j] * L[0] + gy[j] * L[1]);
      const n = fbm((x + x0) / S / 17 + q, (y + y0) / S / 17, 2), press = clamp(0.42 + n * 0.75 - l * 0.55, 0.12, 1.15);
      const t = Math.abs(v - 0.52) * 2, al = sstep(press, press * 0.35, t) * clamp(press * 1.5) * A * (F ? F[i] * F[i] : 1);
      if (al <= 0) continue; const p = i * 4; d[p] = col[0]; d[p + 1] = col[1]; d[p + 2] = col[2]; d[p + 3] = al * 255;
    }
    c.putImageData(im, 0, 0); const cx = this.cx; cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(cv, x0, y0); cx.restore();
  }
  _flow(shape, f) {
    const fl = f.flow ?? shape;
    if (typeof fl === 'number') { const T = this.T, a = rad(fl), x = Math.cos(a), y = Math.sin(a), d = Math.atan2(T[1] * x + T[3] * y, T[0] * x + T[2] * y), c = Math.cos(d), s = Math.sin(d); return (px, py) => [d, px * c + py * s, 0]; }
    if (typeof fl === 'function') return fl;
    const sp = fl.spine ?? shape.spine; if (!sp) return () => [0, 0, 0];
    const flare = f.flare ?? 0.45, sg = f.back ? -1 : 1;
    return (px, py) => {
      let bi = 0, bd = 1e12; for (let i = 0; i < sp.length; i++) { const q = sp[i], d = ((q.x - px) ** 2 + (q.y - py) ** 2) - q.r * q.r * 0.6; if (d < bd) { bd = d; bi = i; } }
      const q = sp[bi], v = clamp(((px - q.x) * -q.ty + (py - q.y) * q.tx) / q.r, -1.2, 1.2);
      return [Math.atan2(q.ty * sg + flare * v * q.tx, q.tx * sg - flare * v * q.ty), (bi / sp.length) * 1000 * sg, v];
    };
  }
  _fur(g, M, F, w, h, x0, y0, shape, f, o) {
    const S = this.S, k = this.k, r = this.rnd, cx = this.cx, gap = Math.max(1.1, (f.gap ?? 2.6) * k), len = (f.len ?? 8) * k, wd = (f.w ?? 1.5) * k;
    const flow = this._flow(shape, f), vary = f.vary ?? 0.1, wild = f.wild ?? 0.22, list = [], seedN = r() * 50;
    for (let y = 0; y < h / S; y += gap) for (let x = 0; x < w / S; x += gap) {
      const px = x + (r() - 0.5) * gap * 1.5, py = y + (r() - 0.5) * gap * 1.5, ix = Math.round(px * S), iy = Math.round(py * S);
      if (ix < 0 || iy < 0 || ix >= w || iy >= h || M[iy * w + ix] < 0.6) continue;
      if (F && r() > F[iy * w + ix]) continue;
      const X = px + x0 / S, Y = py + y0 / S, [a, u] = flow(X, Y);
      list.push([X, Y, a, u + r() * (f.shuffle ?? 60), (iy * w + ix) * 4]);
    }
    list.sort((p, q) => q[3] - p[3]);
    const lf = typeof f.lenAt === 'function' ? f.lenAt : null;
    for (const [X, Y, a0, , p] of list) {
      const a = a0 + (r() - 0.5) * 2 * wild + (fbm(X / 26 + seedN, Y / 26, 2) - 0.5) * (f.swirl ?? 0.7), q = r(); let l = len * (0.65 + r() * 0.7) * (lf ? lf(X, Y) : 1);
      if (f.neat) { const ex = Math.round((X + Math.cos(a) * l * f.neat) * S - x0), ey = Math.round((Y + Math.sin(a) * l * f.neat) * S - y0); if (ex < 0 || ey < 0 || ex >= w || ey >= h || M[ey * w + ex] < 0.5) l *= 0.38; }
      const v = 1 + (r() - 0.5) * 2 * vary + (q > 0.94 ? vary * 1.6 : q < 0.05 ? -vary * 1.8 : 0);
      const c = Math.cos(a), s = Math.sin(a), hw = wd * (0.7 + r() * 0.6) * 0.5, bend = (r() - 0.5) * l * 0.25;
      const rr = clamp(g[p] * v, 0, 255) | 0, gg = clamp(g[p + 1] * v, 0, 255) | 0, bb = clamp(g[p + 2] * v * (2 - v) , 0, 255) | 0;
      cx.fillStyle = `rgba(${rr},${gg},${bb},${f.alpha ?? 0.9})`;
      const bx = X - c * l * 0.3, by = Y - s * l * 0.3, tx = X + c * l * 0.7 - s * bend, ty = Y + s * l * 0.7 + c * bend, mx = X + c * l * 0.1, my = Y + s * l * 0.1;
      cx.beginPath(); cx.moveTo(bx, by);
      if (f.tip === 'round') { cx.quadraticCurveTo(mx - s * hw * 2, my + c * hw * 2, tx - s * hw * 0.7, ty + c * hw * 0.7); cx.quadraticCurveTo(tx + c * hw, ty + s * hw, tx + s * hw * 0.7, ty - c * hw * 0.7); cx.quadraticCurveTo(mx + s * hw * 2, my - c * hw * 2, bx, by); }
      else { cx.quadraticCurveTo(mx - s * hw * 2, my + c * hw * 2, tx, ty); cx.quadraticCurveTo(mx + s * hw * 2, my - c * hw * 2, bx, by); }
      cx.fill();
      if (f.tick && r() < f.tick) { cx.strokeStyle = css(mix([rr, gg, bb], f.tickCol ?? INK, 0.6), 0.6); cx.lineWidth = 0.7 * k; cx.beginPath(); cx.moveTo(tx - s * hw, ty + c * hw); cx.lineTo(tx + s * hw, ty - c * hw); cx.stroke(); }
    }
  }

  snapshot() { const c = canvas(this.cv.width, this.cv.height); c.getContext('2d').drawImage(this.cv, 0, 0); return c; }
  sample(x, y, cv = this.cv) { const [X, Y] = this.pt([x, y]), d = cv.getContext('2d', { willReadFrequently: true }).getImageData(clamp(X * this.S, 0, cv.width - 1), clamp(Y * this.S, 0, cv.height - 1), 1, 1).data; return [d[0], d[1], d[2]]; }
  /** Grows strokes of an earlier state of the picture back over what was painted since: tucks a wing under breast feathers. */
  regrow(snap, shape, fur, flowShape) {
    const S = this.S, x0 = Math.max(0, Math.floor(shape.box[0] * S)), y0 = Math.max(0, Math.floor(shape.box[1] * S)), w = Math.min(this.cv.width, Math.ceil(shape.box[2] * S)) - x0, h = Math.min(this.cv.height, Math.ceil(shape.box[3] * S)) - y0; if (w < 2 || h < 2) return;
    const g = snap.getContext('2d', { willReadFrequently: true }).getImageData(x0, y0, w, h).data, m = canvas(w, h).getContext('2d'); m.setTransform(S, 0, 0, S, -x0, -y0); m.fill(shape.path); const md = m.getImageData(0, 0, w, h).data, M = new Float32Array(w * h); for (let i = 0; i < M.length; i++) M[i] = (md[i * 4 + 3] / 255) * (g[i * 4 + 3] > 250 ? 1 : 0);
    this._fur(g, M, null, w, h, x0, y0, flowShape, { ...fur, flow: flowShape, neat: 0 }, {});
  }

  /** Brushes over what is there with small feather strokes, so a crisp marking sits in the down instead of on it. */
  ruffle(shape, flowShape, fur = {}) { this.regrow(this.snapshot(), shape, { len: 8, w: 2.8, gap: 2.4, tip: 'round', vary: 0.05, wild: 0.2, flare: 0.3, alpha: 0.9, ...fur }, flowShape); }

  // ----- markings: call inside part({ marks }) or on the finished layer -----
  get mc() { return this._marks ?? this.cx; }
  /** A soft-edged dab. */
  dab(x, y, rx, ry, col, { rot = 0, soft = 0.35, a = 1 } = {}) { return this.fill(this.ell(x, y, rx, ry, rot), col, { soft: soft * Math.min(rx, ry), a }); }
  fill(shape, col, { soft = 0, a = 1 } = {}) {
    const c = this.mc; c.save(); const bl = soft * this.k * this.S * 0.5; if (bl > 1.1) { const q = (bl * 3 + 2) / this.S, [x0, y0, x1, y1] = shape.box; c.beginPath(); c.rect(x0 - q, y0 - q, x1 - x0 + 2 * q, y1 - y0 + 2 * q); c.clip(); c.filter = `blur(${bl}px)`; } c.globalAlpha = a; c.fillStyle = css(col); c.fill(shape.path); c.restore(); return this;
  }
  blobFill(pts, col, o) { return this.fill(this.blob(pts), col, o); }
  /** A brushed band along a curve; width can swell: w or [w0, w1, w2...]. */
  band(pts, w, col, { soft = 0, a = 1 } = {}) { const ws = Array.isArray(w) ? w : [w]; const c = this.chain(pts.map((p, i) => [p[0], p[1], ws[Math.min(ws.length - 1, Math.round((i / (pts.length - 1 || 1)) * (ws.length - 1)))] / 2]), 8); return this.fill(c, col, { soft, a }); }
  /** Scattered flecks inside a box or shape: for speckles, spots and grain in a marking. */
  flecks(n, where, col, { r = [0.6, 1.4], a = 0.8, long = 1, rot = 0 } = {}) { const c = this.mc; c.save(); c.fillStyle = css(col, a); for (let i = 0; i < n; i++) { const p = where(this.rnd, i); if (!p) continue; const q = this.ell(p[0], p[1], this.rnd.in(...r) * long, this.rnd.in(...r), p[2] ?? rot); c.fill(q.path); } c.restore(); return this; }

  // ----- pen -----
  /** A pen line with pressure: thin, thick, thin. */
  ink(pts, w = 1.5, { col = INK, a = 0.9, ends = [0.15, 0.1], smooth = true, wob = 0.25 } = {}) {
    const q = (smooth && pts.length > 2 ? curve(pts, false, 9) : pts).map((p) => this.pt(p)), n = q.length, L = [], Rr = [], sd = this.rnd() * 99, W = w * this.k * 0.5;
    for (let i = 0; i < n; i++) {
      const p = q[Math.max(0, i - 1)], o = q[Math.min(n - 1, i + 1)], l = Math.hypot(o[0] - p[0], o[1] - p[1]) || 1, nx = -(o[1] - p[1]) / l, ny = (o[0] - p[0]) / l, t = i / (n - 1 || 1);
      const e = Math.min(1, lerp(ends[0], 1, clamp(t / 0.3)), lerp(ends[1], 1, clamp((1 - t) / 0.3))), v = W * e * (0.8 + 0.45 * noise(i * 0.31 + sd, 3)), j = (noise(i * 0.22 + sd, 8) - 0.5) * Math.min(wob * this.k, W * 0.9);
      L.push([q[i][0] + nx * (v + j), q[i][1] + ny * (v + j)]); Rr.push([q[i][0] - nx * (v - j), q[i][1] - ny * (v - j)]);
    }
    const c = this.mc; c.fillStyle = css(col, a); c.beginPath(); L.concat(Rr.reverse()).forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); return this;
  }
  /** Traces a shape's outline in pen, with broken pressure. */
  trace(shape, w = 1.3, o = {}) { const T = this.T, k = this.k; this.T = [1, 0, 0, 1, 0, 0]; const p = shape.poly, step = Math.max(1, Math.floor(p.length / 60)), pts = p.filter((_, i) => i % step === 0); pts.push(pts[0]); this.ink(pts, w, { smooth: false, ends: [1, 1], ...o }); this.T = T; this.k = k; return this; }
  /** A flat gouache shape with a pen edge: for small crisp things (feathers, toes, petals). */
  flat(shape, col, { w = 1.1, inkA = 0.85, light = 0.25, a = 1, inkCol = INK } = {}) {
    const c = this.cx, [x0, y0, x1, y1] = shape.box, g = c.createLinearGradient(x0, y0, x1 * 0.4 + x0 * 0.6, y1); g.addColorStop(0, css(pale(col, light))); g.addColorStop(0.5, css(col)); g.addColorStop(1, css(mix(col, this.light.shade, light * 1.1)));
    c.save(); c.globalAlpha = a; c.fillStyle = g; c.fill(shape.path); c.restore(); if (w && shape.poly) this.trace(shape, w, { a: inkA, col: inkCol }); return this;
  }

  /** An eye with life in it: iris, pupil, rim and the hour's catch-light. */
  eye(x, y, r, { iris = '#1b1210', pupil = 0.62, ring, slit = 0, lid = 0, look = [0, 0], glow = 1, sq = 1, rot = 0, rw = 1.42 } = {}) {
    const c = this.cx; if (ring) this.fill(this.ell(x, y, r * rw, r * rw * sq, rot), ring, { soft: r * 0.18 });
    this.fill(this.ell(x, y, r * 1.12, r * 1.12 * sq, rot), '#120b0c');
    const e = this.ell(x, y, r * 0.96, r * 0.96 * sq, rot); c.save(); c.clip(e.path);
    this.fill(this.ell(x, y, r * 1.1, r * 1.1), iris);
    this.fill(this.ell(x, y + r * 0.75, r * 0.95, r * 0.6), pale(iris, 0.42), { soft: r * 0.5, a: 0.75 * glow });
    this.fill(this.ell(x, y - r * 0.95, r * 1.2, r * 0.6), '#0c0708', { soft: r * 0.5, a: 0.7 });
    if (slit) this.fill(this.ell(x + look[0], y + look[1], slit === 1 ? r * 0.24 : r * 0.72, slit === 1 ? r * 0.85 : r * 0.34, rot), '#080506');
    else this.fill(this.ell(x + look[0] * r, y + look[1] * r, r * pupil, r * pupil), '#080506');
    if (lid) this.fill(this.ell(x, y - r * (2.1 - lid * 1.6), r * 1.6, r * 1.3), '#1a1010', { a: 0.95 });
    c.restore();
    const T = this.T, [X, Y] = this.pt([x, y]), kk = this.k; c.fillStyle = 'rgba(255,253,244,0.97)'; c.beginPath(); c.arc(X - r * kk * 0.3, Y - r * kk * 0.36, r * kk * 0.23, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,250,235,0.5)'; c.beginPath(); c.arc(X + r * kk * 0.36, Y + r * kk * 0.38, r * kk * 0.12, 0, TAU); c.fill(); this.T = T; return this;
  }
}

// ---------- paper, wash and finish ----------
export const PAPER = '#f3e8d0';
const SKY = {
  dawn: [['#c98f9c', '#eab6a0', '#f7dcb2', '#e9cfa6'], ['#a99bb8', '#dcb3b4', '#f6d3b0', '#d9c79c'], ['#d9a08c', '#f0c79c', '#f6e2b8', '#c9cfa4']],
  day: [['#86b4c4', '#b9d3cb', '#dfe2bf', '#c9cf9c'], ['#9cc3b4', '#c4d9b8', '#e4e4b4', '#b3c488'], ['#8fb9d2', '#c6dcdc', '#ece6c8', '#d3cf9f']],
  dusk: [['#5f4663', '#b0605a', '#e8a25a', '#9c6444'], ['#4d4a74', '#8f5c74', '#dc935e', '#a8744a'], ['#7a4650', '#cf7a48', '#eeb660', '#866243']],
};
/** Paper with a loose wash of the hour's light, its brushy edge stopping short of the paper's. */
export function wash(p, { hour = 'day', seed = 'a', glow = [0.5, 0.42, 0.5], bare = 1, tint, tintA = 0.35, sky } = {}) {
  const { cv, S } = p, w = cv.width, h = cv.height, c = p.cx, im = c.createImageData(w, h), d = im.data, r = rng(seed + 'wash'), st = (Array.isArray(sky) ? sky : SKY[hour][sky ?? Math.floor(r() * 3)]).map(C), pap = C(PAPER), q = r() * 90, warm = C({ dawn: '#fff0d6', day: '#fbf8e0', dusk: '#ffd58c' }[hour]), tn = tint && C(tint), ang = r.in(-0.18, 0.18), E = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x / S, Y = y / S, u = x / w, v = y / h, i = (y * w + x) * 4;
    const gr = fbm(X / 2.2, Y / 2.2, 2) - 0.5, pig = fbm(X / 70 + q, Y / 70, 4) - 0.5, sx = X * Math.cos(ang) + Y * Math.sin(ang), sy = Y * Math.cos(ang) - X * Math.sin(ang), str = fbm(sx / 90 + q, sy / 5.5, 3) - 0.5;
    let t = clamp(v + pig * 0.45 + str * 0.1) * (st.length - 1), k = Math.min(st.length - 2, Math.floor(t)); t = sstep(0, 1, t - k);
    let R = lerp(st[k][0], st[k + 1][0], t), G = lerp(st[k][1], st[k + 1][1], t), B = lerp(st[k][2], st[k + 1][2], t);
    if (tn) { const z = tintA * sstep(0.35, 1, v + pig * 0.3); R = lerp(R, tn[0], z); G = lerp(G, tn[1], z); B = lerp(B, tn[2], z); }
    const gd = Math.hypot((u - glow[0]) * 1.0, (v - glow[1]) * 1.15) / glow[2], gl = Math.exp(-gd * gd * 2.4) * 0.72; R = lerp(R, warm[0], gl); G = lerp(G, warm[1], gl); B = lerp(B, warm[2], gl);
    const m = 1 + str * 0.13 + pig * 0.1; R *= m; G *= m; B *= m;
    // the brushed edge
    const ex = Math.min(X, p.w - X), ey = Math.min(Y, p.h - Y), e = Math.min(ex - fbm(X / 160 + q, Y / 15 + 7, 3) * 15, ey - fbm(X / 60 + 9, Y / 40 + q, 3) * 13) + 1;
    const al = bare ? sstep(0, 1.8, e + str * 5 * (1 - sstep(4, 16, e))) : 1, pool = al * (1 - sstep(2, 9, e)) * 0.12 * bare; E[y * w + x] = 1 - al; R *= 1 - pool; G *= 1 - pool; B *= 1 - pool;
    const pg = 1 + gr * 0.05; d[i] = lerp(pap[0], R, al) * pg; d[i + 1] = lerp(pap[1], G, al) * pg; d[i + 2] = lerp(pap[2], B, al) * pg; d[i + 3] = 255;
  }
  c.putImageData(im, 0, 0);
  // the bare paper margin, kept so that the setting can be cut to the same brushed edge
  if (bare) { p.margin = document.createElement('canvas'); p.margin.width = w; p.margin.height = h; const m = c.createImageData(w, h); for (let i = 0; i < E.length; i++) { m.data[i * 4 + 3] = 255 * E[i]; } p.margin.getContext('2d').putImageData(m, 0, 0); p.paper = document.createElement('canvas'); p.paper.width = w; p.paper.height = h; const z = c.createImageData(w, h); for (let i = 0; i < E.length; i++) { const g = 1 + (fbm(((i % w) / S) / 2.2, (Math.floor(i / w) / S) / 2.2, 2) - 0.5) * 0.05; for (let k = 0; k < 3; k++) z.data[i * 4 + k] = pap[k] * g; z.data[i * 4 + 3] = 255 * E[i]; } p.paper.getContext('2d').putImageData(z, 0, 0); }
}
/** Lays grain and a breath of pigment over a finished picture, and bends its edges by a hair. */
export function finish(cv, S, { grain = 0.05, sat = 1.04 } = {}) {
  const w = cv.width, h = cv.height, c = cv.getContext('2d', { willReadFrequently: true }), a = c.getImageData(0, 0, w, h), o = c.createImageData(w, h), s = a.data, d = o.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x / S, Y = y / S, dx = (noise(X / 7, Y / 7 + 40) - 0.5) * 1.5 * S, dy = (noise(X / 7 + 80, Y / 7) - 0.5) * 1.5 * S;
    const j = (clamp(Math.round(y + dy), 0, h - 1) * w + clamp(Math.round(x + dx), 0, w - 1)) * 4, i = (y * w + x) * 4, g = 1 + (noise(X / 1.7, Y / 1.7) - 0.5) * grain + (fbm(X / 19, Y / 19, 3) - 0.5) * grain * 1.3;
    const l = s[j] * 0.3 + s[j + 1] * 0.59 + s[j + 2] * 0.11;
    for (let k = 0; k < 3; k++) d[i + k] = clamp((l + (s[j + k] - l) * sat) * g, 0, 255); d[i + 3] = s[j + 3];
  }
  c.putImageData(o, 0, 0);
}
