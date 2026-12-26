// Leadlight's glass: what a small sheet of hand-made glass looks like with light behind it.
// Colour comes from absorption (thick streaks go deep, thin ones go pale), texture from a relief that
// bends and focuses the light, and each colour is a different kind of sheet, so the texture tells
// them apart as well as the hue. Lengths are in pane radii (centre to corner = 1). All original.
#pragma once
#include "../lib.h"

enum { AMBER, ROSE, COBALT, MOSS, VIOLET, CLEAR, KINDS };
static const char *KIND[KINDS] = { "amber", "rose", "cobalt", "moss", "violet", "clear" };
typedef struct { float x, y, a, b, c, s; } Seed;
typedef struct { int kind; uint32_t s; float c, si, ox, oy; int n; Seed sd[72]; } Sheet;

static inline float n2(float x, float y, float z, uint32_t s) { return noise3(v3(x, y, z), s); }
/** layered noise, each layer turned from the last so no grid shows */
static inline float f2(float x, float y, float z, int o, uint32_t s) { float v = 0, a = 0.5f, n = 0; for (int i = 0; i < o; i++) { v += a * n2(x, y, z, s + i * 17); n += a; a *= 0.5f; float q = 1.62f * x - 1.21f * y + 11.3f; y = 1.21f * x + 1.62f * y + 3.7f; x = q; z += 7.9f; } return v / n; }
static inline float bell(float x, float w) { x /= w; return expf(-x * x); }
static inline float lum(V3 c) { return c.x * 0.2126f + c.y * 0.7152f + c.z * 0.0722f; }

static Sheet sheet(int kind, uint32_t seed) {
  Sheet g = { .kind = kind, .s = seed * 7919 + kind * 131 };
  Rng r = { g.s }; float a = rf(&r, -0.5f, 0.5f) + (seed % 3) * 1.1f + (kind == COBALT ? 0.2f : 0.9f);
  g.c = cosf(a); g.si = sinf(a); g.ox = rf(&r, -0.35f, 0.35f); g.oy = rf(&r, -0.35f, 0.35f);
  g.n = kind == MOSS ? 46 : kind == CLEAR ? 9 : kind == VIOLET ? 7 : 16;
  for (int i = 0; i < g.n; i++) { // seeds: bubbles pulled long as the sheet was drawn
    float big = powf(rnd(&r), 3), w = 0.011f + 0.034f * big * (kind == MOSS ? 1.25f : 0.9f), st = rf(&r, 1.1f, kind == MOSS ? 1.7f : 2.8f), q = a + rf(&r, -0.2f, 0.2f);
    g.sd[i] = (Seed){ rf(&r, -0.88f, 0.88f), rf(&r, -0.98f, 0.98f), w * st, w, cosf(q), sinf(q) };
  }
  return g;
}

/** Surface relief, about -1..1 */
static float relief(const Sheet *g, float x, float y) {
  float u = g->c * x + g->si * y, v = -g->si * x + g->c * y; uint32_t s = g->s;
  switch (g->kind) {
    case AMBER: { float w = f2(u * 1.1f, v * 1.4f, 2, 3, s); return 0.75f * n2(u * 0.9f + w, v * 4.6f + 2.2f * w, 1, s) + 0.32f * n2(u * 1.7f, v * 11 + 4 * w, 4, s + 3); }
    case ROSE: { float a = f2(u * 1.3f, v * 1.3f, 1, 3, s), b = f2(u * 1.3f + 5, v * 1.3f, 7, 3, s + 1); return 0.95f * n2(u * 1.6f + 2.6f * a, v * 1.6f + 2.6f * b, 3, s) + 0.25f * n2(u * 4 + 5 * a, v * 4 + 5 * b, 5, s); }
    case COBALT: { float w = f2(u * 1.2f, v * 1.0f, 2, 3, s); return 0.72f * sinf((v * 2.35f + 0.95f * w + 0.20f * sinf(u * 3.4f + s)) * 6.2832f) * (0.7f + 0.5f * n2(u * 1.3f, v * 1.8f, 9, s)) + 0.25f * n2(u * 2.4f, v * 6, 4, s); }
    case MOSS: { float a = n2(u * 2.1f, v * 2.1f, 1, s), b = n2(u * 2.1f, v * 2.1f, 8, s); return 0.55f * n2(u * 3.1f + 1.3f * a, v * 3.1f + 1.3f * b, 2, s) + 0.32f * n2(u * 6.3f + 2 * b, v * 5.2f + 2 * a, 6, s); }
    case VIOLET: { // hammered: a soft dimple under every blow
      float gx = u * 3.3f, gy = v * 3.3f, q = 0; int ix = (int)floorf(gx), iy = (int)floorf(gy);
      for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { float dx = ix + i + 0.12f + 0.76f * h3(ix + i, iy + j, 1, s) - gx, dy = iy + j + 0.12f + 0.76f * h3(ix + i, iy + j, 2, s) - gy; q += (0.7f + 0.5f * h3(ix + i, iy + j, 3, s)) * expf(-(dx * dx + dy * dy) * 4.6f); }
      return 1.35f * q - 0.6f + 0.22f * n2(u * 1.4f, v * 7.5f + 2 * n2(u * 2, v * 2, 5, s), 3, s); }
    default: { // clear: crown glass, spun rings round an off-centre bullion
      float dx = x - g->ox * 0.9f, dy = y - g->oy * 0.9f, d = hypotf(dx, dy) * (1 + 0.05f * n2(x * 2, y * 2, 3, s)); 
      return 0.62f * sinf(d * 21 + 1.6f * n2(d * 3, 0, 1, s)) * sstep(0.10f, 0.3f, d) * (0.55f + 0.45f * n2(d * 5, 2, 4, s)) + 1.2f * bell(d, 0.13f) - 0.5f * bell(d - 0.2f, 0.05f); }
  }
}
/** How much glass the light crosses, about 0.35..1.8 */
static float thickness(const Sheet *g, float x, float y) {
  float u = g->c * x + g->si * y, v = -g->si * x + g->c * y; uint32_t s = g->s + 77;
  float w = f2(u * 1.0f, v * 1.0f, 3, 3, s), big = f2(x * 0.9f + 4, y * 0.9f, 8, 2, s);
  switch (g->kind) {
    case AMBER: return 1.12f + 0.85f * n2(u * 0.7f + w, v * 2.6f + 2.4f * w, 2, s) + 0.5f * big;
    case ROSE: { float a = f2(u * 1.1f, v * 1.1f, 1, 3, s); return 1.10f + 0.75f * n2(u * 1.2f + 2.4f * a, v * 1.5f - 2.0f * a, 5, s) + 0.45f * big; }
    case COBALT: return 1.16f + 0.55f * n2(u * 0.8f, v * 2.2f + 1.2f * w, 5, s) + 0.45f * big;
    case MOSS: return 1.36f + 0.65f * f2(u * 1.6f + w, v * 2.4f, 5, 3, s) + 0.55f * big;
    case VIOLET: return 1.14f + 0.55f * n2(u * 1.0f + w, v * 1.6f, 5, s) + 0.4f * big;
    default: return 0.8f + 0.5f * big;
  }
}
static V3 body(int k) { // light left after one unit of glass
  switch (k) {
    case AMBER: return v3(1.00f, 0.330f, 0.010f); case ROSE: return v3(0.92f, 0.036f, 0.105f); case COBALT: return v3(0.016f, 0.125f, 0.90f);
    case MOSS: return v3(0.150f, 0.40f, 0.030f); case VIOLET: return v3(0.205f, 0.036f, 0.46f); default: return v3(0.46f, 0.86f, 0.80f);
  }
}
static float gain(int k) { static const float g[KINDS] = { 1.12f, 1.22f, 1.45f, 0.98f, 1.34f, 0.50f }; return g[k]; }

/** The light leaving the front of the sheet at x,y. `lamp` is how strongly it is lit from behind. */
static V3 glassAt(const Sheet *g, float x, float y, float lamp) {
  const float e = 0.012f; float h = relief(g, x, y), hl = relief(g, x - e, y), hr = relief(g, x + e, y), hd = relief(g, x, y - e), hu = relief(g, x, y + e);
  float hx = (hr - hl) / (2 * e), hy = (hu - hd) / (2 * e), lap = (hl + hr + hd + hu - 4 * h) / (e * e);
  float T = thickness(g, x, y) + 0.10f * h, glint = 0, dim = 1, bx = x + 0.035f * hx, by = y + 0.035f * hy;
  for (int i = 0; i < g->n; i++) { // each bubble is a tiny lens: bright heart, dark rim
    const Seed *o = g->sd + i; float dx = x - o->x, dy = y - o->y; if (fabsf(dx) > 0.12f || fabsf(dy) > 0.12f) continue;
    float u = (o->c * dx + o->s * dy) / o->a, v = (-o->s * dx + o->c * dy) / o->b, r = sqrtf(u * u + v * v); if (r > 1.35f) continue;
    float in = sstep(1.0f, 0.8f, r); T -= 0.45f * in; dim *= 1 - 0.55f * bell(r - 0.92f, 0.20f); glint += in * (0.55f * bell(r, 0.42f) + 0.8f * bell(hypotf(u + 0.42f, v - 0.35f), 0.22f));
    bx -= dx * 1.6f * in; by -= dy * 1.6f * in;
  }
  float back = 0.78f + 0.62f * bell(hypotf(bx - g->ox, by - g->oy), 0.62f) + 0.30f * n2(bx * 1.8f, by * 1.5f, 2, g->s + 5) + 0.16f * n2(bx * 4.5f, by * 3.6f, 4, g->s + 6); // the blurred world outside
  static const float FOCUS[KINDS] = { 0.0012f, 0.0024f, 0.0014f, 0.0024f, 0.0042f, 0.0013f };
  float f = clampf(-lap * FOCUS[g->kind], -0.45f, 0.85f); T = clampf(T - 0.16f * f, 0.34f, 2.4f);
  V3 b = body(g->kind), c = v3(powf(b.x, T), powf(b.y, T), powf(b.z, T));
  c = mul(c, back * (1 + f) * dim * lamp * gain(g->kind));
  float wisp = sat(0.80f - T) * 0.45f; c = add(c, mul(mix3(c, v3(1, 0.97f, 0.9f), 0.25f), wisp * wisp * lamp)); // thin places carry a little white light
  c = add(c, mul(mix3(c, v3(1, 1, 1), 0.45f), glint * 0.8f * lamp));
  V3 n = norm(v3(-hx * 0.11f, -hy * 0.11f, 1)), H = norm(v3(-0.42f, 0.56f, 1.0f)); // the workshop lamp on the near face
  c = add(c, mul(v3(1.0f, 0.86f, 0.66f), 0.16f * powf(sat(dot(n, H)), 46)));
  return c;
}
