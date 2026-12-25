// Leadlight's big pictures.   scene <name> <width> <height> <out>
//   hero       the menu: moonlight through a glazed rose window into a workshop at night, kiln burning
//   backdrop   the table, portrait: a slate bench with a window half drawn on it in chalk
//   backdrop-wide   the same bench for a landscape screen
// The hero is ray marched. The window's own picture is used three ways: seen, cast along the
// moonlight onto the room, and scattered by the dust in the air, so every shaft has its pane's colour.
#include "glass.h"

static const float R3 = 1.7320508f;
static inline float hexd(float x, float y) { x = fabsf(x); y = fabsf(y); return fmaxf(y, y * 0.5f + x * 0.8660254f) - 0.8660254f; }
static inline float box(V3 p, float a, float b, float c, float r) { V3 q = v3(fabsf(p.x) - a + r, fabsf(p.y) - b + r, fabsf(p.z) - c + r); return len(v3(fmaxf(q.x, 0), fmaxf(q.y, 0), fmaxf(q.z, 0))) + fminf(fmaxf(q.x, fmaxf(q.y, q.z)), 0) - r; }
static inline float caps(V3 p, V3 a, V3 b, float r) { V3 pa = sub(p, a), ba = sub(b, a); float t = sat(dot(pa, ba) / dot(ba, ba)); return len(sub(pa, mul(ba, t))) - r; }
static inline float cyly(V3 p, float r, float h) { float a = hypotf(p.x, p.z) - r, b = fabsf(p.y) - h; return fminf(fmaxf(a, b), 0) + hypotf(fmaxf(a, 0), fmaxf(b, 0)); }
static inline V3 ry(V3 p, float a) { float c = cosf(a), s = sinf(a); return v3(c * p.x - s * p.z, p.y, s * p.x + c * p.z); }
static inline V3 rx(V3 p, float a) { float c = cosf(a), s = sinf(a); return v3(p.x, c * p.y + s * p.z, -s * p.y + c * p.z); }
static inline V3 rz(V3 p, float a) { float c = cosf(a), s = sinf(a); return v3(c * p.x + s * p.y, -s * p.x + c * p.y, p.z); }

// ---------- the window: warm at the heart, cooling to the rim ----------
static float CX[19], CY[19]; static int CK[19]; static Sheet SH[19], EDGE;
static void glaze(void) {
  static const int RINGK[6] = { AMBER, ROSE, AMBER, ROSE, AMBER, ROSE }, RIMK[12] = { VIOLET, COBALT, MOSS, COBALT, VIOLET, COBALT, MOSS, COBALT, VIOLET, COBALT, MOSS, COBALT }; int n = 0;
  for (int q = -2; q <= 2; q++) for (int r = -2; r <= 2; r++) if (abs(q + r) <= 2) {
    CX[n] = 1.5f * q; CY[n] = -R3 * (r + q / 2.f); float d = hypotf(CX[n], CY[n]), a = atan2f(CX[n], CY[n]) / 6.2831853f; if (a < -0.001f) a += 1;
    CK[n] = d < 0.1f ? AMBER : d < 2 ? RINGK[(int)roundf(a * 6) % 6] : RIMK[(int)roundf(a * 12) % 12]; SH[n] = sheet(CK[n], 21 + n); n++; }
  EDGE = sheet(CLEAR, 40);
}
/** light coming through at x, y (pane radii from the middle), 0 on lead; `lampy` seen directly, plain when it only lights the room */
static V3 through(float x, float y, int seen) {
  float r = hypotf(x, y); if (r > 4.44f) return v3(0, 0, 0); int c = 0; float dc = 1e9f; for (int i = 0; i < 19; i++) { float d = hexd(x - CX[i], y - CY[i]); if (d < dc) { dc = d; c = i; } }
  float lead = sstep(0.055f, 0.085f, fabsf(dc)) * sstep(4.44f, 4.40f, r);
  if (dc > 0) { float a = atan2f(y, x), s = 1.0471976f, k = fabsf(a - s * floorf(a / s + 0.5f)); if (r > 3.9f) lead *= sstep(0.035f, 0.06f, sinf(k) * r); V3 g = mulv(glassAt(&EDGE, x * 0.6f, y * 0.6f, 0.75f), v3(0.22f, 0.70f, 0.95f)); return mul(g, lead * 0.16f); }
  float lamp = 0.95f + 0.45f * bell(hypotf(x - 0.8f, y - 1.6f), 2.6f); if (seen) return mul(glassAt(&SH[c], x - CX[c], y - CY[c], lamp), lead * (0.55f + 0.45f * sstep(0.05f, 0.22f, fabsf(dc))));
  V3 b = body(CK[c]); return mul(v3(powf(b.x, 0.9f), powf(b.y, 0.9f), powf(b.z, 0.9f)), gain(CK[c]) * lead * lamp);
}
#define MN 256
static Img MIP[4];
static void mips(void) { Img a = img(MN, MN); for (int y = 0; y < MN; y++) for (int x = 0; x < MN; x++) { V3 c = through(((x + 0.5f) / MN * 2 - 1) * 5.2f, (1 - (y + 0.5f) / MN * 2) * 5.2f, 0); float *p = PX(a, x, y); p[0] = c.x; p[1] = c.y; p[2] = c.z; p[3] = 1; } MIP[0] = blur(a, 1.0f); MIP[1] = blur(a, 2.6f); MIP[2] = blur(a, 5.5f); MIP[3] = blur(a, 11.0f); }
static V3 cast(float x, float y, float soft) { // the window's light, softer the further it has come
  float fx = (x / 5.2f * 0.5f + 0.5f) * MN - 0.5f, fy = (0.5f - y / 5.2f * 0.5f) * MN - 0.5f; if (fx < 0 || fy < 0 || fx >= MN - 1 || fy >= MN - 1) return v3(0, 0, 0); soft = clampf(soft, 0, 2.999f); int m = (int)soft, ix = (int)fx, iy = (int)fy; float k = soft - m, u = fx - ix, v = fy - iy; V3 o[2];
  for (int q = 0; q < 2; q++) { float *a = PX(MIP[m + q], ix, iy), *b = PX(MIP[m + q], ix + 1, iy), *c = PX(MIP[m + q], ix, iy + 1), *d = PX(MIP[m + q], ix + 1, iy + 1); float w[3]; for (int i = 0; i < 3; i++) w[i] = mixf(mixf(a[i], b[i], u), mixf(c[i], d[i], u), v); o[q] = v3(w[0], w[1], w[2]); }
  return mix3(o[0], o[1], k);
}

// ---------- the workshop ----------
enum { WALL, SURROUND, FLOOR, WOOD, BEAM, KBRICK, MOUTH, IRON, SHEETS, LEADC, POT, FLAME, WAX, PIECES };
typedef struct { float d; int m; } Hit;
static inline Hit un(Hit a, float d, int m) { if (d < a.d) { a.d = d; a.m = m; } return a; }
#define WX -1.15f
#define WY 3.32f
#define WR 1.95f              /* the opening's radius */
#define SC (WR / 4.42f)       /* room lengths to a pane radius */
#define WZ 5.95f
static const V3 KC = { 3.55f, 0, 4.75f }; // the kiln
static const float TOPY = 1.12f;          // the bench top
static V3 MOON;                           // the way the moonlight travels

static float leaning(V3 p, int *k) { // glass sheets stacked in a rack against the left wall
  float d = 1e9f; for (int i = 0; i < 6; i++) { V3 q = sub(p, v3(-5.05f + 0.34f * i, 1.16f + 0.10f * ((i * 5) % 4), 4.95f - 0.11f * i)); q = ry(q, 0.42f - 0.05f * i); q = rx(q, -0.17f); float b = box(q, 0.52f + 0.06f * ((i * 3) % 4), 0.72f + 0.11f * ((i * 5) % 4), 0.018f, 0.008f); if (b < d) { d = b; *k = i; } } return d; }
static Hit map(V3 p) {
  Hit h = { 1e9f, 0 }; float r = hypotf(p.x - WX, p.y - WY);
  float splay = WR + 0.22f * sat((WZ - p.z) / 0.5f); h = un(h, fmaxf(5.45f - p.z, splay - r), WALL); h = un(h, fmaxf(fabsf(r - 2.42f) - 0.19f, fabsf(p.z - 5.45f) - 0.09f), SURROUND);
  h = un(h, p.y, FLOOR); h = un(h, 6.9f - p.x, WALL); h = un(h, p.x + 6.3f, WALL);
  { V3 q = v3(p.x, p.y - 6.05f, p.z); h = un(h, 0.35f - q.y, BEAM); float z = p.z - 1.9f * roundf((p.z - 0.9f) / 1.9f) - 0.9f; h = un(h, box(v3(0, q.y, z), 9, 0.24f, 0.17f, 0.03f), BEAM); h = un(h, caps(p, v3(5.6f, 3.4f, 5.2f), v3(4.2f, 6.0f, 5.2f), 0.13f), BEAM); h = un(h, box(sub(p, v3(5.6f, 3, 5.25f)), 0.16f, 3, 0.16f, 0.03f), BEAM); h = un(h, box(sub(p, v3(-5.75f, 3, 5.25f)), 0.16f, 3, 0.16f, 0.03f), BEAM); }
  { V3 q = sub(p, v3(-0.35f, TOPY - 0.07f, 3.15f)); h = un(h, box(q, 2.35f, 0.07f, 0.78f, 0.02f), WOOD); V3 l = v3(fabsf(q.x) - 2.12f, q.y + 0.56f, fabsf(q.z) - 0.62f); h = un(h, box(l, 0.09f, 0.52f, 0.09f, 0.01f), WOOD); h = un(h, box(sub(q, v3(0, -0.72f, 0)), 2.1f, 0.03f, 0.55f, 0.01f), WOOD); }
  { V3 q = sub(p, KC); float dome = q.y > 1.25f ? len(v3(q.x, (q.y - 1.25f) * 1.05f, q.z)) - 1.12f : hypotf(q.x, q.z) - 1.12f; float my = q.y - 0.62f, mx = q.x + 0.30f * 0, m = my > 0.42f ? hypotf(mx, my - 0.42f) - 0.44f : fmaxf(fabsf(mx) - 0.44f, -my); float hole = fmaxf(m, q.z + 0.25f);
    h = un(h, fmaxf(dome, -hole) * 0.9f, KBRICK); h = un(h, fmaxf(fmaxf(m - 0.17f, -(m)), fabsf(q.z + 1.04f) - 0.16f), KBRICK); h = un(h, fmaxf(dome + 0.55f, fabsf(mx) - 0.7f), MOUTH); h = un(h, box(sub(q, v3(0, 0.55f, -1.18f)), 0.72f, 0.07f, 0.26f, 0.02f), SURROUND); h = un(h, cyly(sub(q, v3(0, 4.0f, 0.05f)), 0.23f, 2.0f), IRON); h = un(h, cyly(sub(q, v3(0, 2.36f, 0.05f)), 0.30f, 0.06f), IRON); }
  { int k; h = un(h, leaning(p, &k) * 0.9f, SHEETS); h = un(h, box(sub(p, v3(-4.05f, 0.27f, 4.5f)), 1.25f, 0.09f, 0.42f, 0.02f), WOOD); h = un(h, caps(p, v3(-5.2f, 1.95f, 4.55f), v3(-3.0f, 1.95f, 4.0f), 0.045f), WOOD); h = un(h, caps(p, v3(-3.0f, 0.1f, 4.0f), v3(-3.0f, 2.05f, 4.0f), 0.055f), WOOD); }
  V3 b = sub(p, v3(0, TOPY, 0)); if (b.y < 1.2f && b.y > -0.2f) { // on the bench: a window being leaded, loose glass, a pot of brushes, a candle
    float w = hypotf(b.x - 0.42f, b.z - 3.12f); h = un(h, fmaxf(fabsf(w - 0.60f) - 0.035f, fabsf(b.y - 0.02f) - 0.035f), LEADC); h = un(h, fmaxf(w - 0.6f, fabsf(b.y - 0.012f) - 0.012f), PIECES);
    for (int i = 0; i < 9; i++) { float x = -0.62f - 0.23f * (i % 4) + 0.09f * (i / 4), z = 2.72f + 0.27f * (i / 4) + 0.06f * (i % 3); V3 q = ry(sub(b, v3(x, 0.018f, z)), i * 1.7f); h = un(h, box(q, 0.095f, 0.016f, 0.07f, 0.006f), PIECES); }
    V3 pot = sub(b, v3(1.62f, 0.17f, 3.35f)); h = un(h, fmaxf(cyly(pot, 0.125f, 0.17f) - 0.01f, -cyly(sub(pot, v3(0, 0.08f, 0)), 0.10f, 0.17f)), POT); for (int i = 0; i < 5; i++) { float a = i * 1.3f; h = un(h, caps(pot, v3(0, -0.1f, 0), v3(0.15f * cosf(a), 0.42f + 0.05f * (i % 3), 0.15f * sinf(a)), 0.013f), WOOD); }
    V3 cd = sub(b, v3(-2.18f, 0.13f, 3.25f)); h = un(h, cyly(cd, 0.055f, 0.13f), WAX); h = un(h, cyly(sub(cd, v3(0, -0.12f, 0)), 0.15f, 0.012f), IRON); V3 f = sub(cd, v3(0, 0.215f, 0)); h = un(h, (len(v3(f.x, f.y * 0.42f - 0.004f, f.z)) - 0.026f) * 0.7f, FLAME);
    for (int i = 0; i < 4; i++) { V3 c = sub(b, v3(1.12f, 0.025f + 0.028f * i, 2.72f)); float ro = 0.17f - 0.014f * i; h = un(h, hypotf(hypotf(c.x, c.z) - ro, c.y) - 0.015f, LEADC); }
  }
  for (int i = 0; i < 5; i++) { float x = 1.55f + 0.17f * i; if (i == 2) x += 0.03f; h = un(h, caps(p, v3(x, 3.05f, 5.40f), v3(x, 2.28f + 0.17f * ((i * 3) % 4), 5.38f), 0.020f), LEADC); } h = un(h, box(sub(p, v3(1.9f, 3.10f, 5.40f)), 0.55f, 0.04f, 0.05f, 0.01f), WOOD); // strips of came on a peg rail
  return h;
}
static V3 nrm(V3 p, float e) { float a = map(v3(p.x + e, p.y - e, p.z - e)).d, b = map(v3(p.x - e, p.y - e, p.z + e)).d, c = map(v3(p.x - e, p.y + e, p.z - e)).d, d = map(v3(p.x + e, p.y + e, p.z + e)).d; return norm(v3(a - b - c + d, -a - b + c + d, -a + b - c + d)); }
static float clear_(V3 o, V3 d, float far, float k) { float s = 1, t = 0.04f; for (int i = 0; i < 34 && t < far; i++) { Hit h = map(mad(o, d, t)); if (h.m == FLAME || h.m == SHEETS) { t += 0.08f; continue; } s = fminf(s, k * h.d / t); if (s < 0.01f) return 0; t += clampf(h.d, 0.03f, 0.4f); } return sat(s); }
/** moonlight reaching p through the window, before shadows */
static V3 moonAt(V3 p, float *far) { float t = (WZ - p.z) / -MOON.z; *far = t; if (t < 0) return v3(0, 0, 0); return cast((p.x - MOON.x * t - WX) / SC, (p.y - MOON.y * t - WY) / SC, 0.20f + t * 0.24f); }

static V3 shadeAt(V3 p, V3 D, Hit h) {
  V3 n = nrm(p, 0.004f), c = v3(0.1f, 0.1f, 0.1f), em = v3(0, 0, 0); float sp = 0, n1 = fbm3(mul(p, 3), 4, 11), nn = noise3(mul(p, 14), 12), bump = 0;
  switch (h.m) {
    case WALL: { float x = fabsf(n.x) > 0.7f ? p.z : p.x, row = floorf(p.y / 0.44f), fx = x / 0.86f + 0.5f * fmodf(row, 2) + 0.12f * h3((int)row, 1, 1, 9), col = floorf(fx), u = fx - col, v = p.y / 0.44f - row; float g = sstep(0.0f, 0.035f, fminf(u, 1 - u)) * sstep(0, 0.06f, fminf(v, 1 - v)); c = mul(v3(0.075f, 0.082f, 0.086f), (0.72f + 0.5f * h3((int)col, (int)row, 3, 10)) * (1 + 0.55f * n1 + 0.2f * nn) * (0.42f + 0.58f * g)); bump = 0.18f; break; }
    case SURROUND: { float a = atan2f(p.y - WY, p.x - WX) / 0.3307f, f = a - floorf(a); c = mul(v3(0.105f, 0.110f, 0.110f), (0.8f + 0.35f * h3((int)floorf(a), 5, 1, 9)) * (1 + 0.4f * n1 + 0.2f * nn) * (0.4f + 0.6f * sstep(0, 0.06f, fminf(f, 1 - f)))); bump = 0.12f; break; }
    case FLOOR: { float fx = p.x / 0.62f, col = floorf(fx), u = fx - col; c = mul(v3(0.070f, 0.050f, 0.036f), (0.7f + 0.6f * h3((int)col, 1, 4, 10)) * (1 + 0.5f * noise3(v3(p.x * 16, 0, p.z * 1.4f), 13)) * (0.35f + 0.65f * sstep(0, 0.04f, fminf(u, 1 - u)))); sp = 0.25f; bump = 0.05f; break; }
    case WOOD: c = mul(v3(0.135f, 0.082f, 0.047f), 1 + 0.42f * noise3(v3(p.x * 1.6f, p.y * 18, p.z * 18), 14) + 0.3f * n1); sp = 0.22f; bump = 0.04f; break;
    case BEAM: c = mul(v3(0.052f, 0.036f, 0.026f), 1 + 0.5f * noise3(v3(p.x * 1.3f, p.y * 14, p.z * 14), 15) + 0.3f * n1); break;
    case KBRICK: { V3 q = sub(p, KC); float a = atan2f(q.x, -q.z), row = floorf(p.y / 0.135f), fx = a * 4.2f + 0.5f * fmodf(row, 2), u = fx - floorf(fx), v = p.y / 0.135f - row, g = sstep(0, 0.05f, fminf(u, 1 - u)) * sstep(0, 0.12f, fminf(v, 1 - v)); c = mul(mix3(v3(0.120f, 0.056f, 0.036f), v3(0.185f, 0.085f, 0.050f), h3((int)floorf(fx), (int)row, 2, 6)), (0.45f + 0.55f * g) * (1 + 0.45f * n1 + 0.2f * nn)); bump = 0.10f; break; }
    case MOUTH: { float t = sat((p.y - 0.62f) / 0.85f), f = 0.8f + 0.5f * noise3(v3(p.x * 7, p.y * 4, 2), 16); em = mul(mix3(v3(3.4f, 1.55f, 0.42f), v3(1.5f, 0.24f, 0.02f), sat(t * 1.15f)), f * 1.25f); break; }
    case IRON: c = mul(v3(0.040f, 0.045f, 0.050f), 1 + 0.4f * n1); sp = 0.4f; break; case LEADC: c = v3(0.115f, 0.130f, 0.140f); sp = 0.6f; break; case POT: c = v3(0.20f, 0.17f, 0.13f); sp = 0.3f; break; case WAX: c = v3(0.55f, 0.48f, 0.36f); em = mul(v3(1, 0.45f, 0.12f), 0.35f); break; case FLAME: return v3(6.0f, 3.6f, 1.3f);
    case SHEETS: { static const int K[6] = { COBALT, MOSS, AMBER, VIOLET, ROSE, AMBER }; int k = 0; leaning(p, &k); Sheet g = sheet(K[k], 60 + k); V3 b = body(K[k]); c = mul(b, 0.25f); em = mul(glassAt(&g, p.x * 1.6f + k, p.y * 1.6f, 1.0f), 0.10f + 0.10f * sstep(0.3f, 1.9f, p.y) + 0.35f * sstep(0.7f, 0.2f, fabsf(n.z))); sp = 1.2f; break; }
    case PIECES: { float w = hypotf(p.x - 0.42f, p.z - 3.12f); int k; if (w < 0.62f) { float x = (p.x - 0.42f) / 0.135f, y = (p.z - 3.12f) / 0.135f, dc = 1e9f; int ci = 0; for (int i = 0; i < 19; i++) { float d = hexd(x - CX[i], y - CY[i]); if (d < dc) { dc = d; ci = i; } } k = CK[ci]; if (fabsf(dc) < 0.10f) { c = v3(0.10f, 0.115f, 0.125f); sp = 0.6f; break; } if (dc > 0 || h3(ci, 3, 3, 44) < 0.42f) { c = v3(0.10f, 0.095f, 0.085f); break; } } else k = (int)(h3((int)floorf(p.x * 4.3f), (int)floorf(p.z * 3.7f), 1, 45) * 4.999f); V3 b = body(k); c = add(mul(b, 0.55f), v3(0.04f, 0.04f, 0.04f)); em = mul(b, 0.10f); sp = 1.2f; break; }
  }
  if (bump > 0) { const float e = 0.03f; V3 q = v3(p.x * 5.1f + p.y * 3.3f, p.y * 5.1f - p.x * 3.3f, p.z * 6); float a0 = fbm3(q, 3, 18), ax = fbm3(v3(q.x + e * 6, q.y, q.z), 3, 18) - a0, ay = fbm3(v3(q.x, q.y + e * 6, q.z), 3, 18) - a0, az = fbm3(v3(q.x, q.y, q.z + e * 6), 3, 18) - a0; n = norm(sub(n, mul(v3(ax, ay, az), bump / e * 0.22f))); }
  float ao = 1; for (int q = 1; q <= 4; q++) { float k = 0.09f * q; ao -= (k - map(mad(p, n, k)).d) * (0.55f / q); } ao = clampf(ao, 0.10f, 1);
  V3 o = mad(p, n, 0.02f), V = mul(D, -1), col = v3(0, 0, 0); float far; V3 m = moonAt(p, &far), L = mul(MOON, -1);
  col = add(col, mulv(c, mul(v3(0.20f, 0.28f, 0.38f), 0.42f * ao * (0.7f + 0.3f * n.y)))); // night
  if (lum(m) > 0.0005f) { float s = clear_(o, L, far - 0.62f, 14), nl = sat(dot(n, L)); if (s > 0) { V3 hv = norm(add(L, V)); col = add(col, mul(mulv(c, m), 17.0f * nl * s)); col = add(col, mul(m, sp * s * 1.5f * powf(sat(dot(n, hv)), 24))); } }
  { V3 to = sub(v3(WX, WY, 5.4f), p); float d2 = dot(to, to); V3 l = norm(to); col = add(col, mulv(c, mul(v3(0.95f, 0.72f, 1.0f), 5.2f * ao * sat(0.35f + 0.65f * dot(n, l)) / (1.4f + d2)))); col = add(col, mul(v3(0.75f, 0.6f, 0.9f), sp * 0.20f * powf(sat(dot(n, norm(add(l, V)))), 30))); } // the whole window glowing
  { V3 to = sub(v3(KC.x, 0.92f, KC.z - 1.30f), p); float d2 = dot(to, to), l = sqrtf(d2); V3 u = mul(to, 1 / l); float s = clear_(o, u, l - 0.3f, 9), nl = sat(0.12f + dot(n, u)) * (0.25f + 0.75f * sat(0.35f + p.z * 0 - (p.z - KC.z + 1.0f) * 0.8f)); V3 f = v3(1.0f, 0.40f, 0.10f); col = add(col, mulv(c, mul(f, 15.0f * nl * s * ao / (0.5f + d2)))); col = add(col, mul(f, sp * 0.7f * s * powf(sat(dot(n, norm(add(u, V)))), 26) / (0.6f + 0.5f * d2))); } // the kiln
  { V3 to = sub(v3(-2.18f, TOPY + 0.37f, 3.25f), p); float d2 = dot(to, to), l = sqrtf(d2); V3 u = mul(to, 1 / l); float s = l > 0.12f ? clear_(o, u, l - 0.06f, 7) : 1; col = add(col, mulv(c, mul(v3(1.0f, 0.52f, 0.17f), 1.9f * sat(dot(n, u)) * s / (0.05f + d2)))); } // the candle
  return add(col, em);
}

static void hero(int W, int H, const char *out) {
  const int SS = 2; Img m = img(W * SS, H * SS); glaze(); mips(); MOON = norm(v3(0.42f, -0.98f, -1.0f));
  V3 eye = v3(0.55f, 2.05f, -3.3f), at = v3(0.30f, 2.30f, 5.5f), f = norm(sub(at, eye)), r = norm(cross(v3(0, 1, 0), f)), u = cross(f, r); const float FV = 0.352f;
  #pragma omp parallel for schedule(dynamic, 4)
  for (int j = 0; j < m.h; j++) for (int i = 0; i < m.w; i++) {
    float sx = ((i + 0.5f) / m.w * 2 - 1) * FV * W / H, sy = (1 - (j + 0.5f) / m.h * 2) * FV; V3 D = norm(add(f, add(mul(r, sx), mul(u, sy)))); float t = 2.0f; Hit h = { 0, 0 }; int ok = 0;
    float tw = (WZ - eye.z) / D.z; // the glass itself is a flat plane; nothing in the room is behind it
    for (int q = 0; q < 200 && t < tw; q++) { h = map(mad(eye, D, t)); if (h.d < 0.0009f * t) { ok = 1; break; } t += h.d * 0.86f; }
    V3 c; if (ok && t < tw) c = shadeAt(mad(eye, D, t), D, h); else { t = tw; V3 p = mad(eye, D, tw); float x = (p.x - WX) / SC, y = (p.y - WY) / SC; c = add(mul(through(x, y, 1), 1.22f), v3(0.006f, 0.008f, 0.010f)); }
    float jit = h3(i, j, 1, 50), st = (t - 3.0f) / 64; V3 fog = v3(0, 0, 0); // dust in the air, lit pane by pane
    if (st > 0) for (int q = 0; q < 64; q++) { V3 p = mad(eye, D, 3.0f + (q + jit) * st); if (p.z > 5.9f) break; float far; V3 g = moonAt(p, &far); if (lum(g) < 0.0004f || p.y < TOPY - 0.1f) continue; float den = 0.72f + 0.55f * noise3(v3(p.x * 1.1f, p.y * 1.1f, p.z * 0.9f), 51); fog = add(fog, mul(g, st * den * expf(-far * 0.13f))); }
    c = add(c, mul(fog, 0.225f)); { V3 k = sub(v3(KC.x, 1.0f, KC.z - 1.2f), eye); float b = len(sub(k, mul(D, dot(k, D)))); c = add(c, mul(v3(1, 0.33f, 0.06f), 0.050f / (0.22f + b * b))); k = sub(v3(-2.18f, TOPY + 0.36f, 3.25f), eye); b = len(sub(k, mul(D, dot(k, D)))); c = add(c, mul(v3(1, 0.5f, 0.16f), 0.0085f / (0.012f + b * b))); }
    float *px = PX(m, i, j); px[0] = c.x; px[1] = c.y; px[2] = c.z; px[3] = 1;
  }
  Img a = halve(m), hot = img(a.w, a.h); for (int i = 0; i < a.w * a.h; i++) for (int k = 0; k < 3; k++) hot.px[i * 4 + k] = fminf(3, fmaxf(0, a.px[i * 4 + k] - 0.42f)); for (int i = 0; i < a.w * a.h; i++) hot.px[i * 4 + 3] = 1;
  Img b1 = blur(hot, 5), b2 = blur(hot, 26);
  for (int y = 0; y < a.h; y++) for (int x = 0; x < a.w; x++) { float *p = PX(a, x, y), *q = PX(b1, x, y), *s = PX(b2, x, y), vx = (float)x / a.w * 2 - 1, vy = (float)y / a.h * 2 - 1, vg = 1 - 0.34f * sat(vx * vx * 0.8f + vy * vy * 0.5f); V3 c = tone(mul(v3(p[0] + 0.22f * q[0] + 0.26f * s[0], p[1] + 0.22f * q[1] + 0.26f * s[1], p[2] + 0.22f * q[2] + 0.26f * s[2]), 0.80f * vg)); p[0] = c.x; p[1] = c.y; p[2] = c.z; }
  save(a, out);
}

// ---------- the bench ----------
static float chalk(float d, float w, float x, float y) { return sstep(w, w * 0.35f, fabsf(d)) * sat(0.62f + 0.75f * n2(x * 34, y * 34, 1, 70) + 0.35f * n2(x * 6, y * 6, 2, 71)); }
static void bench(int W, int H, const char *out) {
  const int SS = 2; Img m = img(W * SS, H * SS); float k = 1.f / (W < H ? W : H * 0.62f), cx = 0.5f * W * k, cy = W < H ? 0.40f * H * k : 0.46f * H * k; // lengths in bench widths
  #pragma omp parallel for schedule(dynamic, 8)
  for (int j = 0; j < m.h; j++) for (int i = 0; i < m.w; i++) {
    float x = (i + 0.5f) / SS * k, y = (j + 0.5f) / SS * k, hh = H * k, u = x - cx, v = y - cy, r = hypotf(u, v); // y runs down
    float cleft = ridged3(v3(x * 1.5f + 0.3f * n2(x * 2, y * 2, 1, 72), y * 3.1f, 3), 4, 73), gr = f2(x * 26, y * 26, 4, 3, 74), big = f2(x * 1.7f, y * 1.7f, 5, 4, 75), sm = f2(x * 3.1f + 2 * big, y * 2.1f, 6, 4, 76);
    float hx = f2(x * 7 + 0.05f, y * 10, 1, 3, 77) - f2(x * 7 - 0.05f, y * 10, 1, 3, 77), hy = f2(x * 7, y * 10 + 0.05f, 1, 3, 77) - f2(x * 7, y * 10 - 0.05f, 1, 3, 77);
    V3 c = mul(v3(0.0098f, 0.0162f, 0.0190f), 1 + 0.30f * gr + 0.55f * big + 0.35f * (cleft - 0.5f)); c = add(c, mul(v3(0.010f, 0.0135f, 0.0145f), 0.6f * sat(sm))); // slate, and the ghost of old chalk
    float seam = 1e9f; for (int q = -1; q <= 6; q++) { float s = 0.02f + q * 0.62f + (q % 2) * 0.05f; seam = fminf(seam, fabsf(y - s - 0.004f * n2(x * 3, q, 1, 78))); } c = mul(c, 1 - 0.42f * sstep(0.0040f, 0.0010f, seam)); c = add(c, mul(v3(0.004f, 0.0055f, 0.006f), bell(seam - 0.0055f, 0.0022f)));
    float a = 0, R = 0.105f; // the plan of a window: circles, twelve rays and a few of its panes, mostly rubbed out
    a += 0.9f * chalk(r - R * 4.42f, 0.0021f, x, y); a += 0.55f * chalk(r - R * 4.74f, 0.0016f, x, y); a += 0.35f * chalk(r - R * 6.1f, 0.0014f, x, y); { float th = atan2f(u, -v), s = 0.5235988f, b = th - s * roundf(th / s); if (r > R * 0.5f && r < R * 6.6f) a += 0.42f * chalk(sinf(b) * r, 0.0012f, x, y); }
    { float dc = 1e9f; for (int q = -2; q <= 2; q++) for (int p = -2; p <= 2; p++) if (abs(q + p) <= 2) dc = fminf(dc, fabsf(hexd(u / R - 1.5f * q, v / R - R3 * (p + q / 2.f)))); a += 0.55f * chalk(dc * R, 0.0015f, x, y); }
    a *= sat(0.35f + 1.3f * n2(x * 2.6f, y * 2.6f, 1, 79)) + 0.18f; c = add(c, mul(v3(0.055f, 0.068f, 0.070f), 0.62f * sat(a)));
    float warm = powf(sat(y / hh), 2.2f), cool = powf(sat(1 - y / hh), 1.6f); V3 n = norm(v3(-hx * 1.6f, hy * 1.6f, 1)); // fire below, night above
    V3 l = add(add(v3(0.62f, 0.66f, 0.68f), mul(v3(0.42f, 0.66f, 0.86f), 0.75f * cool * (0.5f + 0.5f * n.y))), mul(v3(1.5f, 0.62f, 0.20f), 1.15f * warm * (0.55f - 0.6f * n.y))); c = mulv(c, l);
    c = add(c, mul(v3(0.030f, 0.0085f, 0.0018f), 0.75f * powf(sat(y / hh), 6) * (0.6f + 0.4f * cosf((x - cx) * 2.2f))));
    if (h3((int)(x * 230), (int)(y * 230), 1, 80) > 0.9965f) c = mul(c, 1.35f + 0.8f * h3((int)(x * 230), (int)(y * 230), 2, 80)); // glass dust
    float ex = fminf(x, W * k - x) / (W * k), vg = 0.60f + 0.40f * sstep(0, 0.28f, ex); c = mul(c, vg); c = mul(c, 1.0f - 0.25f * bell(r, 0.40f));
    float *p = PX(m, i, j); p[0] = c.x * 1.06f; p[1] = c.y * 1.06f; p[2] = c.z * 1.06f; p[3] = 1;
  }
  save(halve(m), out);
}

int main(int c, char **v) {
  if (c < 5) return 2; int W = atoi(v[2]), H = atoi(v[3]);
  if (!strcmp(v[1], "hero")) hero(W, H, v[4]); else bench(W, H, v[4]);
  return 0;
}
