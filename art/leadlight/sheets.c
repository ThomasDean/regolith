// Leadlight's flat glasswork, seen face on: panes, shards, joints, the empty window and seals.
//   sheets pane <colour> <variant> <out>        one glazed pane (flat-topped hexagon)
//   sheets shard <colour> <variant> <points> <out>   a broken piece, cut to the outline "x,y x,y ..."
//   sheets joint <ember|prism|dull> <out>       what lights up where three panes meet
//   sheets window <out>                         the empty window: slate, lead cames and iron ring
//   sheets seal <lit 0|1> <out>                 a cast lead badge, blank (the emblem is drawn over it)
// Lengths are in pane radii. y points up in here.
#include "glass.h"

#define SS 4
static const float R3 = 1.7320508f, AP = 0.8660254f;
static inline float hexd(float x, float y) { x = fabsf(x); y = fabsf(y); return fmaxf(y, y * 0.5f + x * AP) - AP; } // flat-topped, corner radius 1
static int kindOf(const char *n) { for (int i = 0; i < KINDS; i++) if (!strcmp(n, KIND[i])) return i; fprintf(stderr, "no colour %s\n", n); exit(2); }
static inline void put(float *p, V3 c, float a) { p[0] = c.x; p[1] = c.y; p[2] = c.z; p[3] = sat(a); }
/** paints c with cover a over a premultiplied-free pixel */
static inline void over(float *p, V3 c, float a) { a = sat(a); float na = a + p[3] * (1 - a); if (na <= 0) return; float k = a / na; p[0] = mixf(p[0], c.x, k); p[1] = mixf(p[1], c.y, k); p[2] = mixf(p[2], c.z, k); p[3] = na; }

/** Clear glass shows what is behind it: pale and see-through, with light caught on its rings and rim. */
static float clearAlpha(V3 c) { return clampf(0.26f + 3.4f * lum(c) * lum(c), 0.26f, 0.95f); }

static void pane(int k, int v, const char *out) {
  const int W = 276, H = 240; const float U = 1.8f / H; Sheet g = sheet(k, v); Img m = img(W * SS, H * SS);
  #pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < m.h; j++) for (int i = 0; i < m.w; i++) {
    float x = ((i + 0.5f) / SS - W / 2.f) * U, y = (H / 2.f - (j + 0.5f) / SS) * U, d = -hexd(x, y) - 0.050f, a = sstep(0, 0.012f, d); if (a <= 0) continue;
    V3 c = glassAt(&g, x, y, 1.0f);
    c = mul(c, 1 - 0.62f * bell(d, 0.040f) - 0.16f * bell(d, 0.17f)); c = mul(c, 1 + 0.28f * bell(d - 0.062f, 0.016f)); // grozed edge under the lead, and the bright line where it turns
    if (k == CLEAR) a *= clearAlpha(c);
    put(PX(m, i, j), tone(mul(c, 0.86f)), a);
  }
  save(halve(halve(m)), out);
}

// ---------- shards ----------
static int np; static float P[64][2];
static void outline(const char *s) { for (np = 0; *s && np < 64; np++) { char *e; float x = strtof(s, &e); s = e + 1; float y = strtof(s, &e); s = *e ? e + 1 : e; P[np][0] = x / 50 - 1; P[np][1] = 1 - y / 50; } }
/** signed distance to the outline (negative inside), with the outward normal of the nearest edge and where along the outline it is */
static float shardd(float x, float y, float *nx, float *ny, float *at) {
  float best = 1e9f, run = 0; int in = 0;
  for (int i = 0, j = np - 1; i < np; j = i++) {
    float ax = P[j][0], ay = P[j][1], bx = P[i][0], by = P[i][1], ex = bx - ax, ey = by - ay, l = hypotf(ex, ey), t = sat(((x - ax) * ex + (y - ay) * ey) / (l * l)), dx = x - ax - ex * t, dy = y - ay - ey * t, d = hypotf(dx, dy);
    if (d < best) { best = d; *nx = ey / l; *ny = -ex / l; *at = run + l * t; } run += l;
    if ((ay > y) != (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) in = !in;
  }
  return in ? -best : best;
}
static void shard(int k, int v, const char *pts, const char *out) {
  const int W = 168; Sheet g = sheet(k, 10 + v); Img m = img(W * SS, W * SS); outline(pts);
  float area = 0; for (int i = 0, j = np - 1; i < np; j = i++) area += P[j][0] * P[i][1] - P[i][0] * P[j][1]; float w = area > 0 ? 1 : -1;
  #pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < m.h; j++) for (int i = 0; i < m.w; i++) {
    float x = ((i + 0.5f) / SS / W * 2 - 1) * 1.03f, y = (1 - (j + 0.5f) / SS / W * 2) * 1.03f, nx, ny, at, *p = PX(m, i, j);
    float jag = 0.012f * n2(x * 9, y * 9, 1, g.s) + 0.006f * n2(x * 25, y * 25, 2, g.s), d = shardd(x, y, &nx, &ny, &at) + 0.028f + jag; nx *= w; ny *= w;
    over(p, v3(0.004f, 0.006f, 0.008f), 0.72f * sstep(0.045f, -0.005f, d)); // a hairline of shadow, so pieces part in a pile
    float a = sstep(0.006f, -0.006f, d); if (a <= 0) continue; float in = -d;
    float band = 0.135f + 0.045f * n2(at * 2.3f, 0, 5, g.s), bev = sstep(band, band - 0.03f, in); // the broken edge: a bevel of shell-shaped chips
    float chip = n2(at * 7, in * 9, 2, g.s) * 0.5f + 0.5f * sinf(at * 21 + 3 * n2(at * 3, 1, 1, g.s)), lit = nx * -0.55f + ny * 0.83f;
    float glow = 0.92f + 0.42f * sstep(-0.9f, 1.0f, x * 0.5f - y * 0.86f); // light gathers on the far side
    V3 c = glassAt(&g, x * 0.92f + bev * nx * 0.16f, y * 0.92f + bev * ny * 0.16f, glow);
    if (k == CLEAR) c = mul(c, 0.42f + 0.9f * sat(lum(c) - 0.42f)); // see-through, so its symbol stands out
    V3 e = mul(c, 0.46f + 0.16f * chip); e = add(e, mul(mix3(c, v3(1, 0.95f, 0.86f), 0.55f), sat(lit) * (0.62f + 0.35f * chip))); e = add(e, mul(c, 0.75f * sat(-lit) * (0.8f + 0.4f * chip)));
    c = mix3(c, e, bev * 0.92f); c = add(c, mul(mix3(c, v3(1, 0.96f, 0.9f), 0.5f), 0.55f * bell(in - band, 0.014f) * (0.4f + 0.6f * sat(0.5f + 0.5f * lit)))); c = add(c, mul(v3(1, 0.93f, 0.8f), 0.75f * sat(lit) * bell(in - 0.012f, 0.012f)));
    if (k == CLEAR) a *= clampf(clearAlpha(c) + 0.45f * bev, 0, 0.97f);
    over(p, tone(mul(c, 0.92f)), a);
  }
  save(halve(halve(m)), out);
}

// ---------- joints ----------
static V3 spectrum(float t) { // 0 red .. 1 violet, as light
  static const float K[7][3] = { { 1, 0.05f, 0.03f }, { 1, 0.36f, 0.02f }, { 1, 0.88f, 0.10f }, { 0.12f, 0.95f, 0.22f }, { 0.05f, 0.75f, 1 }, { 0.10f, 0.20f, 1 }, { 0.55f, 0.08f, 0.95f } };
  t = sat(t) * 5.999f; int i = (int)t; float f = t - i; return v3(mixf(K[i][0], K[i + 1][0], f), mixf(K[i][1], K[i + 1][1], f), mixf(K[i][2], K[i + 1][2], f));
}
static float trid(float x, float y, float r) { x = fabsf(x); return fmaxf(x * AP + y * 0.5f, -y) - r * 0.5f; } // point up
static V3 dome(float nx, float ny, V3 base, float shine) { // small cast metal lit by a cool lamp above and the fire below
  float nz = sqrtf(fmaxf(0.02f, 1 - nx * nx - ny * ny)); V3 n = v3(nx, ny, nz), L = norm(v3(-0.45f, 0.65f, 0.75f)), F = norm(v3(0.35f, -0.8f, 0.35f)), H = norm(add(L, v3(0, 0, 1)));
  V3 c = mul(base, 0.30f + 1.1f * sat(dot(n, L))); c = add(c, mul(mulv(base, v3(1, 0.45f, 0.16f)), 1.1f * sat(dot(n, F)))); return add(c, mul(v3(0.9f, 0.95f, 1), shine * powf(sat(dot(n, H)), 30)));
}
static void joint(const char *n, const char *out) {
  const int W = 132; Img m = img(W * SS, W * SS); int kind = n[0] == 'e' ? 0 : n[0] == 'p' ? 1 : 2;
  #pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < m.h; j++) for (int i = 0; i < m.w; i++) {
    float x = (i + 0.5f) / SS / W * 2 - 1, y = 1 - (j + 0.5f) / SS / W * 2, r = hypotf(x, y), th = atan2f(y, x), *p = PX(m, i, j), edge = sstep(1.0f, 0.72f, r);
    if (kind == 0) { // ember: a bead of molten gold throwing six short flames
      float six = powf(fabsf(cosf(th * 3 + 1.5708f)), 5), tw = powf(fabsf(cosf(th * 6)), 9), reach = 0.40f + 0.44f * six + 0.12f * tw, f = sstep(reach, reach * 0.35f, r);
      over(p, v3(0.10f, 0.012f, 0.002f), 0.80f * sstep(reach + 0.20f, reach * 0.55f, r) * edge); over(p, v3(1, 0.17f, 0.010f), 0.70f * bell(r, 0.42f) * edge); // scorched lead behind, so it shows on amber too
      over(p, v3(1, 0.50f, 0.06f), 0.98f * f); over(p, v3(1, 0.86f, 0.42f), sstep(reach * 0.72f, reach * 0.36f, r));
      float b = sstep(0.31f, 0.29f, r); if (b > 0) { float q = r / 0.31f; V3 c = mix3(v3(1, 0.97f, 0.80f), v3(1, 0.62f, 0.12f), sstep(0.45f, 1.0f, q)); over(p, c, b); }
      for (int s = 0; s < 9; s++) { float a = s * 2.4f + 0.4f, d = 0.60f + 0.27f * h3(s, 2, 1, 5); over(p, v3(1, 0.72f, 0.2f), bell(hypotf(x - cosf(a) * d, y - sinf(a) * d), 0.018f + 0.016f * h3(s, 1, 1, 5))); }
    } else if (kind == 1) { // prism: a cut glass triangle inside a ring of spectrum
      float t = (0.86f - r) / 0.42f, a = sstep(0, 0.16f, t) * sstep(1, 0.80f, t); over(p, v3(0.75f, 0.85f, 1), 0.34f * bell(r, 0.55f) * edge); over(p, mul(spectrum(t), 1.0f), a * sat(0.62f + 0.55f * cosf(th * 3 - 1.5708f)));
      float d = trid(x, y + 0.03f, 0.44f); over(p, v3(0.01f, 0.02f, 0.05f), 0.75f * sstep(0.055f, 0.0f, d)); float in = sstep(0.008f, -0.008f, d);
      if (in > 0) { float s = th + 1.5708f; s = s < 0 ? s + 6.2832f : s; int side = (int)floorf(s / 2.0944f); static const float SH[3] = { 0.95f, 0.62f, 1.0f }; V3 c = mul(side == 0 ? v3(0.72f, 0.90f, 1.0f) : side == 1 ? v3(1.0f, 0.97f, 0.88f) : v3(0.86f, 0.80f, 1.0f), SH[side]); c = add(c, mul(v3(1, 1, 1), 0.5f * bell(d + 0.02f, 0.02f))); over(p, mul(c, 1.05f), in); }
    } else { // dull: a cold bead of solder with a dent in it
      float w = r * (1 + 0.05f * sinf(th * 3 + 1)), rr = 0.40f; over(p, v3(0.003f, 0.005f, 0.007f), 0.8f * sstep(rr + 0.14f, rr - 0.02f, hypotf(x - 0.02f, y + 0.05f)));
      float a = sstep(rr + 0.01f, rr - 0.01f, w); if (a > 0) { float q = w / rr, k = powf(q, 3) * 0.92f - 0.55f * sinf(sat(q / 0.62f) * 3.1416f) * (q < 0.62f); V3 c = dome(cosf(th) * k, sinf(th) * k, mul(v3(0.10f, 0.122f, 0.138f), 1 + 0.25f * n2(x * 13, y * 13, 1, 3)), 0.22f); over(p, c, a); }
    }
  }
  for (int i = 0; i < m.w * m.h; i++) { float *p = m.px + i * 4; for (int q = 0; q < 3; q++) p[q] = sat(p[q]); }
  save(halve(halve(m)), out);
}

// ---------- the empty window ----------
static float CX[19], CY[19];
static void cells(void) { int n = 0; for (int q = -2; q <= 2; q++) for (int r = -2; r <= 2; r++) if (abs(q + r) <= 2) { CX[n] = 1.5f * q; CY[n++] = -R3 * (r + q / 2.f); } }
#define RING0 4.42f
#define RING1 4.72f
/** height of the leadwork (0 = none) and, through *g, how far to the nearest lead from open glass or slate */
static float lead(float x, float y, float *g, int *cell) {
  float r = hypotf(x, y), dc = 1e9f; *cell = -1; for (int i = 0; i < 19; i++) { float d = hexd(x - CX[i], y - CY[i]); if (d < dc) { dc = d; *cell = i; } }
  float edge = fabsf(dc), hw = 0.068f; if (dc > 0) *cell = -1;
  if (dc > 0) { float a = atan2f(y, x), s = 1.0471976f, k = fabsf(a - s * floorf(a / s + 0.5f)), bar = sinf(k) * r; if (r > 3.9f) edge = fminf(edge, bar); }
  float joinr = 0; { // solder pools where the cames meet: every corner of every pane
    float jd = 1e9f; for (int i = 0; i < 19; i++) if (fabsf(x - CX[i]) < 1.3f && fabsf(y - CY[i]) < 1.3f) for (int q = 0; q < 6; q++) jd = fminf(jd, hypotf(x - CX[i] - cosf(q * 1.0471976f), y - CY[i] - sinf(q * 1.0471976f))); joinr = jd; }
  float w = 0.006f * n2(x * 5, y * 5, 1, 8), h = 0, t = edge / (hw + w); if (t < 1) h = sqrtf(1 - t * t) * 0.055f;
  float so = joinr / (0.125f + 0.012f * n2(x * 6, y * 6, 4, 9)); if (so < 1) h = fmaxf(h, 0.072f * powf(1 - so * so, 0.6f));
  *g = fminf(edge - hw, joinr - 0.125f); *g = fminf(*g, RING0 - r); if (r > RING0) h = 0;
  return h;
}
static float ironwork(float x, float y) { // the ring that holds it all: a flat bar, a raised bead, twelve studs for the hours
  float r = hypotf(x, y), h = 0; if (r < RING0 - 0.02f || r > RING1 + 0.02f) return 0; float in = fminf(r - RING0, RING1 - r) + 0.02f; h = 0.075f * sstep(0, 0.05f, in);
  h += 0.030f * sqrtf(fmaxf(0, 1 - powf((r - RING0 - 0.055f) / 0.035f, 2))); float a = atan2f(x, y), s = 0.5235988f; int k = (int)roundf(a / s); float b = a - k * s, u = sinf(b) * r, v = r - 0.5f * (RING0 + RING1) - 0.028f; int big = k % 3 == 0;
  float d = big ? (fabsf(u) * 0.82f + fabsf(v)) / 0.105f : hypotf(u, v) / 0.052f; if (d < 1) h += big ? 0.075f * (1 - d) + 0.02f : 0.05f * sqrtf(1 - d * d); else if (d < 1.35f) h -= 0.012f;
  return h;
}
static void window_(const char *out) {
  const int W = 1152; const float X = 4.86f; Img m = img(W * 3, W * 3); Sheet g = sheet(CLEAR, 4); cells();
  #pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < m.h; j++) for (int i = 0; i < m.w; i++) {
    float x = ((i + 0.5f) / m.w * 2 - 1) * X, y = (1 - (j + 0.5f) / m.h * 2) * X, r = hypotf(x, y), *p = PX(m, i, j); int cell, c2; float e = 0.008f, gap, g2;
    if (r > RING1) { put(p, v3(0, 0, 0), 0.62f * sstep(X, RING1 - 0.02f, hypotf(x, y + 0.03f))); if (r > RING1 + 0.012f) continue; }
    float h = lead(x, y, &gap, &cell), iron = ironwork(x, y); V3 c;
    if (iron > 0 || h > 0.002f) {
      int I = iron > 0; float hx, hy; if (I) { hx = ironwork(x + e, y) - ironwork(x - e, y); hy = ironwork(x, y + e) - ironwork(x, y - e); } else { hx = lead(x + e, y, &g2, &c2) - lead(x - e, y, &g2, &c2); hy = lead(x, y + e, &g2, &c2) - lead(x, y - e, &g2, &c2); }
      float gr = 0.10f * n2(x * 23, y * 23, 3, 21) + 0.07f * n2(x * 9, y * 9, 5, 22); V3 n = norm(v3(-hx / (2 * e) + gr, -hy / (2 * e) + gr * 0.7f, 1));
      V3 base = I ? mul(v3(0.030f, 0.036f, 0.041f), 1 + 0.45f * f2(x * 3, y * 3, 1, 3, 31)) : mul(v3(0.036f, 0.045f, 0.052f), 1 + 0.35f * f2(x * 4, y * 4, 1, 3, 30));
      c = dome(n.x, n.y, base, I ? 0.10f : 0.34f);
    } else if (cell >= 0) { // slate, rubbed with chalk: nothing is glazed here yet
      float gr = f2(x * 5.5f, y * 5.5f, 1, 4, 40), sm = f2(x * 1.3f + CX[cell], y * 2.1f, cell, 3, 41); c = mul(v3(0.0185f, 0.0300f, 0.0345f), 1 + 0.50f * gr + 0.75f * sat(sm)); c = mul(c, 1 + 0.35f * sstep(0.9f, -0.5f, hypotf(x - CX[cell] - 0.12f, y - CY[cell] + 0.12f)));
      float sh = lead(x - 0.05f, y + 0.07f, &g2, &c2); c = mul(c, (1 - 0.55f * sat(sh * 26)) * (0.55f + 0.45f * sstep(0, 0.16f, gap)));
    } else { // border lights: a rim of smoky glass, never glazed
      c = mulv(glassAt(&g, x * 0.55f, y * 0.55f, 0.20f), v3(0.20f, 0.46f, 0.52f)); c = mul(c, 0.35f + 0.65f * sstep(0, 0.07f, gap));
    }
    float a = r > RING1 ? sstep(RING1 + 0.012f, RING1, r) : 1; over(p, tone(mul(c, 0.95f)), a);
  }
  Img o = img(W, W); // box down by three
  for (int y = 0; y < W; y++) for (int x = 0; x < W; x++) { float s[4] = { 0 }; for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) { float *p = PX(m, x * 3 + i, y * 3 + j); for (int q = 0; q < 3; q++) s[q] += p[q] * p[3]; s[3] += p[3]; } float *q = PX(o, x, y); q[3] = s[3] / 9; for (int k = 0; k < 3; k++) q[k] = s[3] > 0 ? s[k] / s[3] : 0; }
  save(o, out);
}

// ---------- seals ----------
static float sealh(float x, float y) { // a poured lead badge: uneven rim, a rope border, a flat field
  float a = atan2f(y, x), r = hypotf(x, y), R = 0.90f + 0.016f * n2(cosf(a) * 1.7f, sinf(a) * 1.7f, 1, 61) + 0.008f * n2(cosf(a) * 5, sinf(a) * 5, 1, 62), in = R - r; if (in < 0) return 0;
  float h = 0.16f * sqrtf(1 - powf(1 - sat(in / 0.12f), 2)); h -= 0.085f * sstep(0.15f, 0.21f, in); float rope = fabsf(in - 0.105f); if (rope < 0.05f) h += 0.030f * sqrtf(1 - powf(rope / 0.05f, 2)) * (0.65f + 0.35f * sinf(a * 40 + in * 60)); return h + 0.004f * n2(x * 8, y * 8, 1, 63);
}
static void seal(int lit, const char *out) {
  const int W = lit ? 220 : 168; Img m = img(W * SS, W * SS);
  #pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < m.h; j++) for (int i = 0; i < m.w; i++) {
    float z = lit ? 1.32f : 1, x = ((i + 0.5f) / m.w * 2 - 1) * z, y = (1 - (j + 0.5f) / m.h * 2) * z, r = hypotf(x, y), e = 0.006f, *p = PX(m, i, j); if (lit) over(p, v3(1, 0.42f, 0.06f), 0.75f * bell(fmaxf(0, r - 0.84f), 0.20f) * sstep(1.31f, 1.12f, r)); // its own glow
    over(p, v3(0, 0, 0), (lit ? 0.35f : 0.6f) * sstep(0.99f, 0.86f, hypotf(x, y + 0.03f)));
    float h = sealh(x, y); if (h <= 0) continue; float hx = (sealh(x + e, y) - sealh(x - e, y)) / (2 * e), hy = (sealh(x, y + e) - sealh(x, y - e)) / (2 * e), gr = 0.09f * n2(x * 17, y * 17, 1, 64); V3 n = norm(v3(-hx + gr, -hy + gr, 1)), c;
    V3 base = mul(lit ? v3(0.34f, 0.235f, 0.105f) : v3(0.115f, 0.140f, 0.155f), 1 + 0.4f * f2(x * 3, y * 3, 1, 3, 65)); c = dome(n.x, n.y, base, lit ? 0.6f : 0.30f);
    if (r < 0.70f) c = mul(c, lit ? 0.30f : 0.50f + 0.25f * (y * 0.5f + 0.5f)); if (lit) c = add(c, mul(v3(1, 0.34f, 0.04f), 0.34f * bell(r, 0.50f)));
    over(p, tone(mul(c, 1.0f)), sstep(0, 0.02f, h));
  }
  save(halve(halve(m)), out);
}

int main(int c, char **v) {
  if (c < 3) return 2; const char *t = v[1], *out = v[c - 1];
  if (!strcmp(t, "pane")) pane(kindOf(v[2]), atoi(v[3]), out);
  else if (!strcmp(t, "shard")) shard(kindOf(v[2]), atoi(v[3]), v[4], out);
  else if (!strcmp(t, "joint")) joint(v[2], out);
  else if (!strcmp(t, "window")) window_(out);
  else if (!strcmp(t, "seal")) seal(atoi(v[2]), out);
  else return 2;
  return 0;
}
