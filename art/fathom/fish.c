// Paints Fathom's fish as cut-outs on transparent. Each species is described by its anatomy (spine,
// body profile, fins, jaw, markings, light organs) in fish.py; this file only knows how to paint one.
// Everything is original. The body is a tube along a spine: every pixel finds its place on it
// (u: snout to tail, v: belly to back), which gives it a surface to light and mark.
//   fish <spec file> <outdir> <width> <height>
#include "../lib.h"

enum { BARS, LINES, SPOTS, RINGS, MOTT, NET, PATCH, WORM, SCUTE };
typedef struct { int t; V3 c; float a, p[8]; } Pat;
typedef struct { int side; float u0, u1, h[5], rake, curl, cut, a, band, edge; int rays; V3 c1, c2, ce; } Fin;
typedef struct { float u, v, dir, spread, len, mid, up, lo, pw, a, band, cut; int rays, front; V3 c1, c2; } Fan;
typedef struct { float u0, v0, u1, v1; int n; float r, bloom; V3 c; } Photo;
typedef struct { float u, x1, y1, x2, y2, r, er; V3 c1, c2; int on; } Ham;
typedef struct { float u, v, r, x1, y1, x2, y2, bulb; V3 c, cb; int front; } Whip;
typedef struct {
  char id[48]; float sx[24], sy[24]; int ns; float tu[24], tr[24], bu[24], br[24]; int nt, nb; float nose;
  V3 back, side, belly; float p1, p2; float metal, scale, scaleA, wet, flat, rim, hue; V3 rimc;
  Pat pat[14]; int np; Fin fin[8]; int nf; Fan fan[10]; int nfan; Photo ph[6]; int nph; Whip wh[8]; int nw;
  float eu, ev, er, epup; V3 ei, eo; int eyes; float eglow;
  float mu, mv, mt, gape, lip; V3 mc; int teeth; float tl; int fangs;
  float gill; int slits; Ham ham; float bump, disc, dome, belly2; V3 domec; int rayview;
} Fish;
static Fish F;
#define SN 360
static float SX[SN], SY[SN], TX[SN], TY[SN], SL;
static float U2X, OX, OY; // pixels per unit, offset

static float interp(const float *x, const float *y, int n, float u) { // monotone-ish cubic
  if (u <= x[0]) return y[0]; if (u >= x[n - 1]) return y[n - 1];
  int i = 0; while (u > x[i + 1]) i++;
  float h = x[i + 1] - x[i], t = (u - x[i]) / h, d = (y[i + 1] - y[i]) / h;
  float m0 = i ? ((y[i] - y[i - 1]) / (x[i] - x[i - 1]) + d) / 2 : d, m1 = i + 2 < n ? ((y[i + 2] - y[i + 1]) / (x[i + 2] - x[i + 1]) + d) / 2 : d;
  if (d == 0) m0 = m1 = 0; else { float a = m0 / d, b = m1 / d; if (a < 0) m0 = 0; if (b < 0) m1 = 0; if (a > 3) m0 = 3 * d; if (b > 3) m1 = 3 * d; }
  float t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h * m1;
}
static float nosef(float u) { if (F.nose <= 0 || u >= F.nose) return 1; float k = 1 - u / F.nose; return sqrtf(fmaxf(0, 1 - k * k)); }
static float Rt(float u) { return interp(F.tu, F.tr, F.nt, u) * nosef(u); }
static float Rb(float u) { return interp(F.bu, F.br, F.nb, u) * nosef(u); }

static void spine(void) { // Catmull-Rom through the spine points, resampled by arc length
  static float px[4000], py[4000], al[4000]; int n = 0;
  for (int i = 0; i < F.ns - 1; i++) for (int k = 0; k < 120; k++) {
    float t = k / 120.f; int a = i ? i - 1 : i, b = i, c = i + 1, d = i + 2 < F.ns ? i + 2 : i + 1; float t2 = t * t, t3 = t2 * t;
    #define CR(v) (0.5f * (2 * v[b] + (v[c] - v[a]) * t + (2 * v[a] - 5 * v[b] + 4 * v[c] - v[d]) * t2 + (3 * v[b] - v[a] - 3 * v[c] + v[d]) * t3))
    px[n] = CR(F.sx); py[n++] = CR(F.sy);
  }
  px[n] = F.sx[F.ns - 1]; py[n++] = F.sy[F.ns - 1]; al[0] = 0; for (int i = 1; i < n; i++) al[i] = al[i - 1] + hypotf(px[i] - px[i - 1], py[i] - py[i - 1]); SL = al[n - 1];
  for (int i = 0, j = 0; i < SN; i++) { float s = SL * i / (SN - 1); while (j < n - 2 && al[j + 1] < s) j++; float t = sat((s - al[j]) / fmaxf(1e-6f, al[j + 1] - al[j])); SX[i] = mixf(px[j], px[j + 1], t); SY[i] = mixf(py[j], py[j + 1], t); }
  for (int i = 0; i < SN; i++) { int a = i > 2 ? i - 3 : 0, b = i < SN - 3 ? i + 3 : SN - 1; float x = SX[b] - SX[a], y = SY[b] - SY[a], l = hypotf(x, y); TX[i] = x / l; TY[i] = y / l; }
}
/** where a point (units, y up) sits: u along the spine, s signed height above it, e distance past the ends */
static void locate(float x, float y, float *u, float *s, float *e, int *ix) {
  float bd = 1e9f; int bi = 0; for (int i = 0; i < SN; i += 6) { float d = (x - SX[i]) * (x - SX[i]) + (y - SY[i]) * (y - SY[i]); if (d < bd) { bd = d; bi = i; } }
  int lo = bi - 6 < 0 ? 0 : bi - 6, hi = bi + 6 > SN - 1 ? SN - 1 : bi + 6; for (int i = lo; i <= hi; i++) { float d = (x - SX[i]) * (x - SX[i]) + (y - SY[i]) * (y - SY[i]); if (d < bd) { bd = d; bi = i; } }
  float dx = x - SX[bi], dy = y - SY[bi], a = dx * TX[bi] + dy * TY[bi]; *s = -dx * TY[bi] + dy * TX[bi]; float uu = (float)bi / (SN - 1) + a / SL; *e = uu < 0 ? uu * SL : uu > 1 ? (uu - 1) * SL : 0; *u = sat(uu); *ix = bi;
}
static void frame(float u, float *x, float *y, float *tx, float *ty) { int i = (int)(sat(u) * (SN - 1) + 0.5f); *x = SX[i]; *y = SY[i]; *tx = TX[i]; *ty = TY[i]; }
static void onbody(float u, float v, float *x, float *y) { float a, b, tx, ty; frame(u, &a, &b, &tx, &ty); float r = v > 0 ? Rt(u) * v : Rb(u) * v; *x = a - ty * r; *y = b + tx * r; }

static float cellspot(float x, float y, float r, float jit, uint32_t sd, float *edge) {
  int ix = (int)floorf(x), iy = (int)floorf(y); float d1 = 9, d2 = 9, rr = r;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { float cx = ix + i + 0.5f + jit * (h3(ix + i, iy + j, 1, sd) - 0.5f), cy = iy + j + 0.5f + jit * (h3(ix + i, iy + j, 2, sd) - 0.5f); float d = hypotf(x - cx, y - cy); if (d < d1) { d2 = d1; d1 = d; rr = r * (0.7f + 0.6f * h3(ix + i, iy + j, 3, sd)); } else if (d < d2) d2 = d; }
  if (edge) *edge = d2 - d1; return d1 / rr;
}
static V3 marks(V3 c, float u, float v, float len, float R, uint32_t sd) { // len, R in units: keeps markings round
  float X = u * len, Y = v * R;
  for (int i = 0; i < F.np; i++) {
    Pat *q = &F.pat[i]; float *p = q->p, k = 0; float wob = fbm3(v3(X * 0.09f, Y * 0.09f, i * 3.f), 3, sd + i);
    switch (q->t) {
      case BARS: { int n = (int)p[0]; float uu = u + p[5] * v + p[4] * wob; for (int j = 0; j < n; j++) { float c0 = n > 1 ? mixf(p[1], p[2], (float)j / (n - 1)) : p[1]; float w = p[3] * (1 + 0.25f * v); k = fmaxf(k, 1 - sstep(w * 0.42f, w * 0.62f, fabsf(uu - c0))); } k *= sstep(p[6] - 0.12f, p[6] + 0.12f, v); break; }
      case LINES: { int n = (int)p[0]; float vv = v + p[4] * wob; for (int j = 0; j < n; j++) { float c0 = n > 1 ? mixf(p[1], p[2], (float)j / (n - 1)) : p[1]; k = fmaxf(k, 1 - sstep(p[3] * 0.4f, p[3] * 0.65f, fabsf(vv - c0))); } k *= sstep(p[5] - 0.02f, p[5] + 0.03f, u) * (1 - sstep(p[6] - 0.02f, p[6] + 0.03f, u)); break; }
      case SPOTS: k = 1 - sstep(0.75f, 1.1f, cellspot(X * p[0], Y * p[0], p[1], p[2], sd + i, 0)); k *= sstep(p[3] - 0.1f, p[3] + 0.1f, v) * (1 - sstep(p[4] - 0.1f, p[4] + 0.1f, v)) * sstep(p[5] - 0.03f, p[5] + 0.03f, u) * (1 - sstep(p[6] - 0.03f, p[6] + 0.03f, u)); break;
      case RINGS: { float d = cellspot(X * p[0], Y * p[0], p[1], p[2], sd + i, 0); k = sstep(0.55f, 0.75f, d) * (1 - sstep(1.0f, 1.2f, d)); k *= sstep(p[3] - 0.1f, p[3] + 0.1f, v) * (1 - sstep(p[4] - 0.1f, p[4] + 0.1f, v)); break; }
      case MOTT: k = sstep(p[1] - p[2], p[1] + p[2], fbm3(v3(X * p[0], Y * p[0], i * 5.f), 5, sd + 9 * i)) * sstep(p[3] - 0.2f, p[3] + 0.2f, v); break;
      case NET: { float e; cellspot(X * p[0], Y * p[0], 1, 0.9f, sd + i, &e); k = 1 - sstep(p[1] * 0.5f, p[1], e); k *= sstep(p[2] - 0.15f, p[2] + 0.15f, v); break; }
      case PATCH: { float a = (u - p[0]) / p[2], b = (v - p[1]) / p[3]; float d = sqrtf(a * a + b * b) + p[5] * wob; k = 1 - sstep(1 - p[4], 1 + p[4], d); break; }
      case WORM: { float n = fabsf(noise3(v3(X * p[0], Y * p[0] * p[2], i * 2.f), sd + i)) ; k = (1 - sstep(p[1] * 0.6f, p[1], n)) * sstep(p[3] - 0.15f, p[3] + 0.15f, v); break; }
      case SCUTE: { float a = u * p[0]; a -= floorf(a); k = (1 - sstep(0.05f, 0.22f, fminf(a, 1 - a))) ; break; }
    }
    c = mix3(c, q->c, sat(k * q->a));
  }
  return c;
}
static inline void over(float *px, V3 c, float a) { a = sat(a); float na = a + px[3] * (1 - a); if (na < 1e-5f) return; for (int k = 0; k < 3; k++) px[k] = ((&c.x)[k] * a + px[k] * px[3] * (1 - a)) / na; px[3] = na; }

static float finh(const Fin *f, float t) { t = sat(t) * 4; int i = (int)t; if (i > 3) i = 3; float k = t - i; k = k * k * (3 - 2 * k); return mixf(f->h[i], f->h[i + 1], k); }
static void drawfin(float *px, const Fin *f, float x, float y, float aa) {
  // walk back down the leaning ray to its root: a couple of fixed-point steps settle it
  float u, s, e; int ix; locate(x, y, &u, &s, &e, &ix); s *= f->side; float raw = u * SL + e, h = 0, b = raw;
  for (int i = 0; i < 5; i++) { float r = f->side > 0 ? Rt(sat(b / SL)) : Rb(sat(b / SL)); h = s - r * 0.80f; b = raw - f->rake * fmaxf(0, h) - f->curl * h * h * 0.02f * (h > 0); }
  float t = (b / SL - f->u0) / (f->u1 - f->u0); if (t < -0.02f || t > 1.02f || h < 0) return; float H = finh(f, t); if (H <= 0.05f) return;
  float ph = t * f->rays, fr = fabsf(ph - floorf(ph) - 0.5f) * 2; // 1 at a ray, 0 between
  float cut = 1 - f->cut * powf(1 - fr, 0.8f) * (f->cut > 0.5f ? 1 : 0.6f); float k = h / (H * cut); float w = aa / fmaxf(0.3f, H);
  float al = (1 - sstep(1 - w, 1 + w, k)) * sstep(-0.02f, 0.01f, t) * (1 - sstep(0.99f, 1.02f, t)); if (al <= 0) return;
  V3 c = mix3(f->c1, f->c2, sstep(0.1f, 0.95f, k + 0.12f * noise3(v3(b * 0.5f, h * 0.5f, 3), 5))); if (f->band > 0) c = mix3(c, f->c2, sstep(0.35f, 0.65f, 0.5f + 0.5f * sinf(h * f->band * 6.283f + 0.6f * noise3(v3(b * 0.4f, h, 1), 7))));
  if (f->edge > 0) c = mix3(c, f->ce, sstep(1 - f->edge - 0.06f, 1 - f->edge + 0.04f, k));
  float ray = f->cut <= 0.031f ? 0.55f : sstep(0.55f, 1, fr); c = mul(c, 0.72f + 0.55f * ray + 0.18f * k); c = add(c, mul(v3(0.5f, 0.6f, 0.6f), 0.10f * ray * k)); float a = f->a + (1 - f->a) * ray * 0.55f; a = mixf(a, 1, sat(1 - h / 1.6f) * 0.6f);
  over(px, mul(c, 0.66f + 0.26f * (f->side > 0)), al * a);
}
static void drawfan(float *px, const Fan *f, float x, float y, float aa) {
  float bx, by, tx, ty; onbody(f->u, f->v, &bx, &by); int ix = (int)(sat(f->u) * (SN - 1)); tx = TX[ix]; ty = TY[ix]; float ca = cosf(f->dir), sa = sinf(f->dir); float dx = tx * ca - ty * sa, dy = ty * ca + tx * sa; // direction of the fan
  float X = x - bx, Y = y - by, a = X * dx + Y * dy, b = -X * dy + Y * dx; float r = hypotf(a, b), th = atan2f(b, a) / f->spread; if (fabsf(th) > 1.25f || r > f->len * 1.4f) return;
  float at = fabsf(th), E = (th > 0 ? f->up : f->lo), R = f->len * mixf(f->mid, E, powf(sat(at), f->pw)); float ph = (th * 0.5f + 0.5f) * f->rays, fr = fabsf(ph - floorf(ph) - 0.5f) * 2;
  R *= 1 - f->cut * powf(1 - fr, 0.8f); float round = sqrtf(fmaxf(0, 1 - powf(sat((at - 0.80f) / 0.20f), 2))); float w = aa * 1.2f; float al = (1 - sstep(R * mixf(0.86f, 1, round) - w, R * mixf(0.86f, 1, round) + w, r)) * (1 - sstep(1 - w / fmaxf(1, r * f->spread), 1 + w / fmaxf(1, r * f->spread), at)); if (al <= 0) return;
  float k = r / fmaxf(0.1f, R); V3 c = mul(mix3(f->c1, f->c2, sstep(0.15f, 1, k)), 0.86f); if (f->band > 0) c = mix3(c, f->c2, sstep(0.35f, 0.65f, 0.5f + 0.5f * sinf(r * f->band * 6.283f))); float ray = f->cut <= 0.031f ? 0.55f : sstep(0.5f, 1, fr);
  float lit = 0.62f + 0.45f * ray + 0.16f * k + 0.16f * (dy * a + dx * b > 0); c = mul(c, lit); float alp = f->a + (1 - f->a) * ray * 0.5f; alp = mixf(alp, 1, sat(1 - r / (0.32f * f->len)) * 0.7f); over(px, c, al * alp);
}
static float seg(float x, float y, float ax, float ay, float bx, float by, float *t) { float dx = bx - ax, dy = by - ay; *t = sat(((x - ax) * dx + (y - ay) * dy) / fmaxf(1e-6f, dx * dx + dy * dy)); return hypotf(x - ax - dx * *t, y - ay - dy * *t); }
static void drawwhip(float *px, float *gl, const Whip *w, float x, float y, float aa) {
  float bx, by; onbody(w->u, w->v, &bx, &by); float cx = bx + w->x1, cy = by + w->y1, ex = bx + w->x2, ey = by + w->y2, best = 9e9f, bt = 0, qx = bx, qy = by;
  for (int i = 1; i <= 14; i++) { float t = i / 14.f, X = (1 - t) * (1 - t) * bx + 2 * t * (1 - t) * cx + t * t * ex, Y = (1 - t) * (1 - t) * by + 2 * t * (1 - t) * cy + t * t * ey, k, d = seg(x, y, qx, qy, X, Y, &k); if (d < best) { best = d; bt = t; } qx = X; qy = Y; }
  float r = w->r * (1 - 0.6f * bt); over(px, mul(w->c, 0.8f + 0.5f * (1 - best / fmaxf(r, 0.01f))), 1 - sstep(r - aa, r + aa, best));
  if (w->bulb > 0) { float d = hypotf(x - ex, y - ey) / w->bulb; over(px, add(mul(w->cb, 1.5f), mul(v3(1, 1, 1), 0.9f * expf(-d * d * 3))), 1 - sstep(0.85f, 1.1f, d)); float g = expf(-d * d * 0.16f) * 0.85f; for (int k = 0; k < 3; k++) gl[k] += (&w->cb.x)[k] * g; }
}

static void drawham(float *px, const Ham *h, float x, float y, float aa) {
  float bx, by; onbody(h->u, 0, &bx, &by); float t, ax = bx + h->x1, ay = by + h->y1, cx = bx + h->x2, cy = by + h->y2, d = seg(x, y, ax, ay, cx, cy, &t), k = fabsf(t - 0.5f) * 2, r = h->r * (1.0f - 0.16f * k * k);
  float al = 1 - sstep(r - aa, r + aa, d); if (al > 0) { float nx = (x - mixf(ax, cx, t)) / r, ny = (y - mixf(ay, cy, t)) / r, nz = sqrtf(fmaxf(0, 1 - nx * nx - ny * ny)); float l = sat(-0.40f * nx + 0.55f * ny + 0.6f * nz) + 0.16f * (y > by); V3 c = mul(mix3(h->c2, h->c1, sstep(-0.6f, 0.5f, ny * 0.6f + (y - by) / 12)), 0.30f + 0.95f * l); c = mul(c, 1 - 0.5f * sstep(r - 0.5f, r, d)); over(px, c, al); }
  for (int q = 0; q < 2; q++) { float ex = (q ? cx : ax), ey = (q ? cy : ay), dd = hypotf(x - ex, y - ey) / h->er; over(px, hexc(0xd8c890), 1 - sstep(1.0f, 1.0f + aa / h->er * 1.5f, dd)); over(px, v3(0.008f, 0.01f, 0.012f), 1 - sstep(0.62f, 0.62f + aa / h->er * 1.5f, dd)); float hd = hypotf((x - ex) / h->er + 0.25f, (y - ey) / h->er - 0.3f); over(px, v3(1, 1, 1), 0.9f * (1 - sstep(0.14f, 0.26f, hd))); }
}
static void render(Img im, float aa, uint32_t sd, int quick) {
  Img G = img(im.w, im.h); float body_len = SL; float rmax = 0; for (int i = 0; i < 40; i++) rmax = fmaxf(rmax, fmaxf(Rt(i / 39.f), Rb(i / 39.f)));
  float ex = 0, ey = 0, eR = F.er; if (F.er > 0) onbody(F.eu, F.ev, &ex, &ey);
  V3 L = norm(v3(-0.42f, 0.80f, 0.52f)), H2 = norm(add(L, v3(0, 0, 1)));
  float mcx = 0, mcy = 0, mtx = 0, mty = 0, etx, ety; { onbody(F.mu, F.mv, &mcx, &mcy); onbody(0.004f, F.mt, &mtx, &mty); frame(0.02f, &(float){0}, &(float){0}, &etx, &ety); }
  #pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < im.h; j++) for (int i = 0; i < im.w; i++) {
    float x = (i + 0.5f) / U2X + OX, y = OY - (j + 0.5f) / U2X; float *px = PX(im, i, j), *gl = PX(G, i, j);
    for (int k = 0; k < F.nw; k++) if (!F.wh[k].front) drawwhip(px, gl, &F.wh[k], x, y, aa);
    for (int k = 0; k < F.nfan; k++) if (!F.fan[k].front) drawfan(px, &F.fan[k], x, y, aa);
    for (int k = 0; k < F.nf; k++) drawfin(px, &F.fin[k], x, y, aa);
    float u, s, e; int ix; locate(x, y, &u, &s, &e, &ix); float rt = Rt(u), rb = Rb(u), R = s > 0 ? rt : rb, v = R > 1e-4f ? s / R : 9; float du = 0.012f, slope = ((s > 0 ? Rt(sat(u + du)) - Rt(sat(u - du)) : Rb(sat(u + du)) - Rb(sat(u - du)))) / (2 * du * SL);
    float dist = (fabsf(s) - R) / sqrtf(1 + slope * slope) + fabsf(e) * 1.5f, al = 1 - sstep(-aa, aa, dist);
    // the open mouth bites a wedge out of the head
    float inm = 0, upj = 0, loj = 0; if (F.gape > 0) { float ax = mcx, ay = mcy, vx = mtx - ax, vy = mty - ay, ml = hypotf(vx, vy); vx /= ml; vy /= ml; float X = (x - ax) * vx + (y - ay) * vy, Y = -(x - ax) * vy + (y - ay) * vx; Y = -Y; /* up positive, facing left */ float a1 = X * tanf(F.gape * 0.45f) , a2 = -X * tanf(F.gape * 0.55f); if (X > 0) { inm = sstep(-aa, aa, a1 - Y) * sstep(-aa, aa, Y - a2) * (X > 0); upj = Y - a1; loj = a2 - Y; float cutx = ml * 0.80f; float gone = sstep(cutx - 2.f, cutx + 0.6f, X + 0.10f * Y * Y); al *= 1 - inm * gone; } }
    if (al > 0.002f && !quick) {
      float vv = clampf(v, -1, 1), nz = sqrtf(fmaxf(0.0f, 1 - vv * vv)); if (F.flat > 0) nz = mixf(nz, 1, F.flat * (1 - powf(fabsf(vv), 6)));
      float tx = TX[ix], ty = TY[ix], X = u * body_len, Y = s; float bn = F.bump * fbm3(v3(X * 0.55f, Y * 0.55f, 4), 4, sd + 40), bn2 = F.bump * fbm3(v3(X * 0.55f + 0.2f, Y * 0.55f, 4), 4, sd + 40), bn3 = F.bump * fbm3(v3(X * 0.55f, Y * 0.55f + 0.2f, 4), 4, sd + 40);
      float ns = vv, nu = -slope * (0.5f + 0.5f * fabsf(vv)) ; float head = 1 - sstep(F.gill - 0.02f, F.gill + 0.02f, u); // scales
      float sc = 0, scs = 0; if (F.scale > 0) { float a = X * F.scale, b = Y * F.scale * 1.15f; int row = (int)floorf(b); a += (row & 1) * 0.5f; float fa = a - floorf(a) - 0.5f, fb = b - row - 0.5f; float d = sqrtf((fa + 0.35f) * (fa + 0.35f) * 1.2f + fb * fb); sc = sstep(0.62f, 0.86f, d); scs = fa; nu += (fa * 0.7f) * F.scaleA * (1 - head) * nz; ns += fb * 0.5f * F.scaleA * (1 - head) * nz; }
      nu += (bn2 - bn) * -2.3f; ns += (bn3 - bn) * -2.3f;
      V3 n = norm(v3(nu * tx - ns * ty, nu * ty + ns * tx, nz + 0.10f)); V3 c;
      { float w = vv + 0.10f * fbm3(v3(X * 0.12f, 0, 2), 3, sd); c = mix3(F.belly, F.side, sstep(F.p2 - 0.28f, F.p2 + 0.28f, w)); c = mix3(c, F.back, sstep(F.p1 - 0.32f, F.p1 + 0.32f, w)); }
      c = marks(c, u, vv, body_len, rmax, sd);
      if (F.hue > 0) { float h = 3.0f * nz + 2 * vv + 0.8f * fbm3(v3(X * 0.2f, Y * 0.2f, 8), 3, sd); V3 ir = v3(0.5f + 0.5f * sinf(h), 0.5f + 0.5f * sinf(h + 2.1f), 0.5f + 0.5f * sinf(h + 4.2f)); c = mix3(c, mulv(add(c, v3(0.08f, 0.08f, 0.08f)), mul(ir, 1.7f)), F.hue); }
      float strk = fbm3(v3(X * 0.16f, Y * 0.95f, 6), 4, sd + 3); c = mul(c, 1 + 0.20f * strk + 0.10f * noise3(v3(X * 0.8f, Y * 0.8f, 1), sd)); if (F.scale > 0) c = mul(c, 1 - 0.34f * sc * F.scaleA * (1 - head)); (void)scs;
      float dl = dot(n, L), dif = sat(dl * 0.75f + 0.25f), sky = 0.5f + 0.5f * n.y; V3 lit = add(mul(v3(1.14f, 1.06f, 0.90f), powf(dif, 1.35f) * 0.98f), mix3(v3(0.05f, 0.11f, 0.17f), v3(0.20f, 0.30f, 0.36f), sky));
      V3 r = mulv(c, lit); float mk = F.metal * (1 - 0.72f * sstep(F.p1 - 0.25f, F.p1 + 0.25f, vv)); if (F.metal > 0) { float env = 0.35f + 0.65f * sstep(-0.2f, 0.75f, n.y) - 0.55f * expf(-powf((n.y - 0.10f) * 5.5f, 2)) + 0.45f * expf(-powf((n.y + 0.62f) * 4, 2)); env *= 1 + 0.35f * noise3(v3(X * 0.35f, Y * 2.4f, 3), sd); r = mix3(r, mul(mix3(c, v3(0.70f, 0.82f, 0.90f), 0.35f), 0.95f * fmaxf(0.05f, env)), mk); }
      float sp = powf(sat(dot(n, H2)), 34) * F.wet, sp2 = powf(sat(dot(n, H2)), 9) * F.wet * 0.18f; r = add(r, mul(v3(1, 0.98f, 0.92f), sp * 0.60f + sp2));
      float rim = powf(1 - sat(n.z), 2.4f); r = add(r, mul(F.rimc, F.rim * rim * (0.35f + 0.65f * sstep(-0.3f, 0.6f, n.y)))); r = mul(r, 1 - 0.38f * sstep(-0.35f, -1.0f, vv) * (F.rayview ? 0 : 1));
      // gill cover or slits, jaw line
      if (F.gill > 0 && !F.slits && !F.rayview) { float g = u - F.gill - 0.055f * (1 - 1.5f * (vv + 0.12f) * (vv + 0.12f)) + 0.03f; float in = sstep(-0.95f, -0.7f, vv) * (1 - sstep(0.30f, 0.62f, vv)); r = mul(r, 1 - 0.50f * expf(-powf(g * SL / 0.42f, 2)) * in); r = mul(r, 1 + 0.30f * expf(-powf((g * SL + 0.75f) / 0.5f, 2)) * in); }
      if (F.slits) for (int q = 0; q < F.slits; q++) { float g = (u - F.gill - q * 0.018f - 0.012f * vv * vv) * SL; r = mul(r, 1 - 0.55f * expf(-powf(g / 0.17f, 2)) * (1 - sstep(0.22f, 0.42f, fabsf(vv + 0.12f)))); }
      if (F.disc > 0) { float q = sat(1 - fabsf((u - F.disc) / 0.12f)); if (q > 0 && vv > 0.35f) r = mul(r, 0.6f + 0.5f * (sinf(u * SL * 5.5f) > 0)); }
      if (F.gape <= 0 && F.mu > 0) { float t, d = seg(x, y, mcx, mcy, mtx, mty, &t); d += 0.25f * sinf(t * 3.14159f) * 0.6f; float w = 0.17f + 0.05f * F.lip; r = mul(r, 1 - 0.80f * (1 - sstep(w * 0.5f, w * 1.6f, d))); if (F.lip > 0) r = mix3(r, mul(F.mc, 0.9f), 0.8f * (sstep(w, w * 1.8f, d) - sstep(w * 1.8f + F.lip * 0.4f, w * 2 + F.lip * 0.7f, d))); }
      if (F.gape > 0 && inm > 0) { float X2 = hypotf(x - mcx, y - mcy) / fmaxf(1, hypotf(mtx - mcx, mty - mcy)); r = mix3(r, mix3(mul(F.mc, 0.05f), mul(F.mc, 0.75f), sstep(0.35f, 1.0f, X2) * 0.6f), inm); }
      if (F.gape > 0) { r = mix3(r, mul(r, 1.7f), (upj > 0 && upj < 0.45f) || (loj > 0 && loj < 0.45f) ? 0.5f : 0); }
      if (F.dome > 0) { float a = (u - F.dome) / 0.15f, b = (vv - 0.50f) / 0.62f, d = a * a + b * b; float k = 1 - sstep(0.8f, 1.1f, d); r = mix3(r, add(mul(F.domec, 0.42f + 0.7f * powf(sat(d), 3)), mul(v3(1, 1, 1), 0.7f * expf(-(powf(a + 0.35f, 2) + powf(b - 0.45f, 2)) * 16))), k * 0.88f); }
      r = mul(r, 1 - 0.55f * sstep(-0.42f, 0.0f, dist)); over(px, r, al);
    } else if (quick) over(px, v3(1, 1, 1), al);
    for (int k = 0; k < F.nph && !quick; k++) { Photo *q = &F.ph[k]; for (int m = 0; m < q->n; m++) { float t = q->n > 1 ? (float)m / (q->n - 1) : 0, X, Y; onbody(mixf(q->u0, q->u1, t), mixf(q->v0, q->v1, t), &X, &Y); float d = hypotf(x - X, y - Y) / q->r; if (d > 14) continue; over(px, add(mul(q->c, 1.3f), mul(v3(1, 1, 1), 0.8f * expf(-d * d * 4))), (1 - sstep(0.7f, 1.15f, d))); float g = expf(-d * d * 0.11f) * q->bloom; for (int z = 0; z < 3; z++) gl[z] += (&q->c.x)[z] * g; } }
    if (F.teeth && !quick) { float vx = mtx - mcx, vy = mty - mcy, ml = hypotf(vx, vy); vx /= ml; vy /= ml; float X = (x - mcx) * vx + (y - mcy) * vy, Y = (x - mcx) * vy - (y - mcy) * vx; float g = F.gape > 0 ? F.gape : 0.02f; for (int q = 0; q < 2; q++) { float ang = q ? -g * 0.55f : g * 0.45f, reach = ml * (F.gape > 0 ? 0.90f : 0.95f); for (int m = 0; m < F.teeth; m++) { float t = (m + (q ? 0.8f : 0.45f)) / F.teeth; float bx = cosf(ang) * reach * t, by = sinf(ang) * reach * t; float tl = F.tl * (0.45f + 0.75f * h3(m, q, 1, sd)) * (F.fangs && m >= F.teeth - 2 ? 2.1f : 1) * (0.5f + 0.5f * t), tw = 0.085f * F.tl + 0.10f; float dy = q ? Y - by : by - Y, dx = X - bx - 0.12f * dy; if (dy > -0.1f && dy < tl) { float w = tw * powf(1 - dy / tl, 0.8f); over(px, mul(v3(0.93f, 0.90f, 0.78f), 0.75f + 0.3f * (dx > 0)), 1 - sstep(w - aa * 0.7f, w + aa * 0.7f, fabsf(dx))); } } } }
    if (F.er > 0) for (int q = 0; q < F.eyes; q++) { float X = x - ex - q * 0.0f, Y = y - ey; if (q) { float a, b; onbody(F.eu, -F.ev, &a, &b); X = x - a; Y = y - b; } float d = hypotf(X, Y) / eR; if (d > 1.7f) { if (F.eglow > 0) { float g = expf(-d * d * 0.18f) * F.eglow; for (int z = 0; z < 3; z++) gl[z] += (&F.ei.x)[z] * g; } continue; }
      over(px, mul(F.eo, 0.55f + 0.5f * (Y > 0)), (1 - sstep(1.12f, 1.12f + aa / eR * 1.6f, d)) * (quick ? 1 : 0.9f)); V3 ic = mix3(mul(F.ei, 1.25f), mul(F.ei, 0.55f), sstep(0.5f, 1, d)); ic = mul(ic, 0.8f + 0.35f * noise3(v3(atan2f(Y, X) * 5, d * 2, 1), 3) + 0.25f * (Y < 0)); over(px, ic, 1 - sstep(0.94f, 0.94f + aa / eR * 1.6f, d)); over(px, v3(0.006f, 0.008f, 0.012f), 1 - sstep(F.epup, F.epup + aa / eR * 1.8f, d)); float hd = hypotf(X / eR + 0.30f, Y / eR - 0.34f); over(px, v3(1, 1, 1), 0.95f * (1 - sstep(0.15f, 0.27f, hd))); hd = hypotf(X / eR - 0.34f, Y / eR + 0.36f); over(px, v3(0.5f, 0.75f, 0.85f), 0.35f * (1 - sstep(0.05f, 0.24f, hd))); }
    if (F.ham.on) drawham(px, &F.ham, x, y, aa);
    for (int k = 0; k < F.nfan; k++) if (F.fan[k].front) drawfan(px, &F.fan[k], x, y, aa);
    for (int k = 0; k < F.nw; k++) if (F.wh[k].front) drawwhip(px, gl, &F.wh[k], x, y, aa);
  }
  if (!quick) { // light organs shine past the outline
    #pragma omp parallel for
    for (int j = 0; j < im.h; j++) for (int i = 0; i < im.w; i++) { float *g = PX(G, i, j), *p = PX(im, i, j); float m = fmaxf(g[0], fmaxf(g[1], g[2])); if (m < 0.004f) continue; float a = sat(m), na = a + p[3] * (1 - a); for (int k = 0; k < 3; k++) p[k] = (g[k] / m * a * 1.0f * (1 - p[3] * 0.4f) + p[k] * p[3] * (1 - a * 0.55f)) / fmaxf(1e-4f, a * (1 - p[3] * 0.4f) + p[3] * (1 - a * 0.55f)); p[3] = na; }
  }
  free(G.px);
}
/** Kuwahara-style smoothing: flat dabs of colour with crisp edges, like gouache. Keeps alpha. */
static Img brush(Img a, int r, float k) {
  Img b = img(a.w, a.h);
  #pragma omp parallel for schedule(dynamic, 8)
  for (int y = 0; y < a.h; y++) for (int x = 0; x < a.w; x++) {
    float *p = PX(a, x, y), *q = PX(b, x, y); q[3] = p[3]; if (p[3] < 0.02f) { q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; continue; } float bv = 1e9f; V3 bc = v3(p[0], p[1], p[2]);
    for (int s = 0; s < 8; s++) { float ang = s * 0.7854f, cx = cosf(ang) * r * 0.7f, cy = sinf(ang) * r * 0.7f; float m[3] = { 0 }, m2 = 0, w = 0, l = 0; for (int j = -r / 2; j <= r / 2; j++) for (int i = -r / 2; i <= r / 2; i++) { int X = (int)clampf(x + cx + i, 0, a.w - 1), Y = (int)clampf(y + cy + j, 0, a.h - 1); float *z = PX(a, X, Y); float g = z[3]; float L = z[0] * 0.3f + z[1] * 0.59f + z[2] * 0.11f; m[0] += z[0] * g; m[1] += z[1] * g; m[2] += z[2] * g; l += L * g; m2 += L * L * g; w += g; } if (w < 0.5f) continue; l /= w; float var = m2 / w - l * l + 1e-6f; if (var < bv) { bv = var; bc = v3(m[0] / w, m[1] / w, m[2] / w); } }
    q[0] = mixf(p[0], bc.x, k); q[1] = mixf(p[1], bc.y, k); q[2] = mixf(p[2], bc.z, k);
  }
  return b;
}

static V3 rgb(const char *h) { return hexc((uint32_t)strtoul(h[0] == '#' ? h + 1 : h, 0, 16)); }
static void reset(void) { memset(&F, 0, sizeof F); F.nose = 0.08f; F.p1 = 0.35f; F.p2 = -0.35f; F.wet = 0.8f; F.rim = 0.35f; F.rimc = hexc(0xbfe8f0); F.eyes = 1; F.epup = 0.5f; F.gill = 0.24f; F.scaleA = 0.5f; F.bump = 0.05f; F.eo = hexc(0x11161a); F.ei = hexc(0xd9b44a); F.mc = hexc(0x8a4a44); }
int main(int argc, char **argv) {
  if (argc < 5) return 1; FILE *f = fopen(argv[1], "r"); if (!f) { perror(argv[1]); return 1; } int W = atoi(argv[3]) * 2, Hh = atoi(argv[4]) * 2; char line[4096]; reset();
  while (fgets(line, sizeof line, f)) {
    char *tk[80]; int n = 0; for (char *t = strtok(line, " \t\n"); t && n < 80; t = strtok(0, " \t\n")) tk[n++] = t; if (!n) continue; 
    #define N(i) ((i) < n ? strtof(tk[i], 0) : 0)
    #define IS(s) (!strcmp(tk[0], s))
    if (IS("fish")) { reset(); strncpy(F.id, tk[1], 47); }
    else if (IS("spine")) { F.ns = 0; for (int i = 1; i + 1 < n; i += 2) { F.sx[F.ns] = N(i); F.sy[F.ns++] = N(i + 1); } }
    else if (IS("top")) { F.nt = 0; for (int i = 1; i + 1 < n; i += 2) { F.tu[F.nt] = N(i); F.tr[F.nt++] = N(i + 1); } }
    else if (IS("bot")) { F.nb = 0; for (int i = 1; i + 1 < n; i += 2) { F.bu[F.nb] = N(i); F.br[F.nb++] = N(i + 1); } }
    else if (IS("nose")) F.nose = N(1);
    else if (IS("col")) { F.back = rgb(tk[1]); F.side = rgb(tk[2]); F.belly = rgb(tk[3]); F.p1 = N(4); F.p2 = N(5); }
    else if (IS("surf")) { F.metal = N(1); F.scale = N(2); F.scaleA = N(3); F.wet = N(4); F.flat = N(5); F.bump = N(6); F.hue = N(7); }
    else if (IS("rim")) { F.rimc = rgb(tk[1]); F.rim = N(2); }
    else if (IS("eye")) { F.eu = N(1); F.ev = N(2); F.er = N(3); F.ei = rgb(tk[4]); F.eo = rgb(tk[5]); F.epup = N(6); F.eyes = n > 7 ? (int)N(7) : 1; F.eglow = N(8); }
    else if (IS("mouth")) { F.mu = N(1); F.mv = N(2); F.mt = N(3); F.gape = N(4); F.lip = N(5); F.mc = rgb(tk[6]); F.teeth = (int)N(7); F.tl = N(8); F.fangs = (int)N(9); }
    else if (IS("gill")) { F.gill = N(1); F.slits = (int)N(2); }
    else if (IS("hammer")) { Ham *q = &F.ham; q->on = 1; q->u = N(1); q->x1 = N(2); q->y1 = N(3); q->x2 = N(4); q->y2 = N(5); q->r = N(6); q->er = N(7); q->c1 = rgb(tk[8]); q->c2 = rgb(tk[9]); }
    else if (IS("disc")) F.disc = N(1); else if (IS("dome")) { F.dome = N(1); F.domec = rgb(tk[2]); } else if (IS("rayview")) F.rayview = 1;
    else if (IS("pat")) { const char *nm[] = { "bars", "lines", "spots", "rings", "mott", "net", "patch", "worm", "scute" }; Pat *p = &F.pat[F.np++]; for (int i = 0; i < 9; i++) if (!strcmp(tk[1], nm[i])) p->t = i; p->c = rgb(tk[2]); p->a = N(3); for (int i = 0; i < 8; i++) p->p[i] = N(4 + i); }
    else if (IS("fin")) { Fin *q = &F.fin[F.nf++]; q->side = (int)N(1); q->u0 = N(2); q->u1 = N(3); for (int i = 0; i < 5; i++) q->h[i] = N(4 + i); q->rake = N(9); q->curl = N(10); q->rays = (int)N(11); q->cut = N(12); q->a = N(13); q->c1 = rgb(tk[14]); q->c2 = rgb(tk[15]); q->band = N(16); q->edge = N(17); q->ce = n > 18 ? rgb(tk[18]) : q->c2; }
    else if (IS("fan")) { Fan *q = &F.fan[F.nfan++]; q->u = N(1); q->v = N(2); q->dir = N(3); q->spread = N(4); q->len = N(5); q->mid = N(6); q->up = N(7); q->lo = N(8); q->pw = N(9); q->rays = (int)N(10); q->cut = N(11); q->a = N(12); q->c1 = rgb(tk[13]); q->c2 = rgb(tk[14]); q->band = N(15); q->front = (int)N(16); }
    else if (IS("glow")) { Photo *q = &F.ph[F.nph++]; q->u0 = N(1); q->v0 = N(2); q->u1 = N(3); q->v1 = N(4); q->n = (int)N(5); q->r = N(6); q->bloom = N(7); q->c = rgb(tk[8]); }
    else if (IS("whip")) { Whip *q = &F.wh[F.nw++]; q->u = N(1); q->v = N(2); q->r = N(3); q->x1 = N(4); q->y1 = N(5); q->x2 = N(6); q->y2 = N(7); q->c = rgb(tk[8]); q->bulb = N(9); q->cb = n > 10 ? rgb(tk[10]) : q->c; q->front = (int)N(11); }
    else if (IS("end")) {
      spine(); uint32_t sd = hstr(F.id) % 9973; // a quick silhouette first, to fill the frame
      Img q = img(300, 300); U2X = 300 / 240.f; OX = -120; OY = 120; render(q, 0.8f, sd, 1); int x0 = 999, x1 = -1, y0 = 999, y1 = -1; for (int y = 0; y < 300; y++) for (int x = 0; x < 300; x++) if (PX(q, x, y)[3] > 0.3f) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } free(q.px);
      float ux0 = x0 * 0.8f - 120, ux1 = (x1 + 1) * 0.8f - 120, uy1 = 120 - y0 * 0.8f, uy0 = 120 - (y1 + 1) * 0.8f, m = F.nph || F.eglow > 0 || F.nw ? 0.90f : 0.955f; U2X = fminf(W * m / (ux1 - ux0), Hh * m / (uy1 - uy0)); OX = (ux0 + ux1) / 2 - W / 2.f / U2X; OY = (uy0 + uy1) / 2 + Hh / 2.f / U2X;
      Img im = img(W, Hh); render(im, 0.75f / U2X, sd, 0); Img br = brush(im, 5, 0.62f); free(im.px); Img h = halve(br); free(br.px); for (size_t i = 0; i < (size_t)h.w * h.h; i++) { V3 *c = (V3 *)(h.px + i * 4); float l = dot(*c, v3(0.3f, 0.59f, 0.11f)); *c = tone(mul(mix3(v3(l, l, l), *c, 1.13f), 0.82f)); }
      char path[512]; snprintf(path, 512, "%s/%s.raw", argv[2], F.id); save(h, path); printf("%s %.0fx%.0f units\n", F.id, ux1 - ux0, uy1 - uy0); free(h.px);
    }
    else { fprintf(stderr, "%s: unknown line '%s'\n", F.id, tk[0]); return 1; }
  }
  return 0;
}
