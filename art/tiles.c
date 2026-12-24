// Renders the board's hex tiles and the resource tokens as small 3D models (signed distance fields),
// seen in an oblique projection: the ground plane is undistorted, so tiles still fit the hex grid, and
// anything tall leans up the screen.   tiles <name> <seed> <width> <out>
#include "lib.h"

enum { BASE, SOIL, LEAF, TRUNK, WATER, ICE, CONC, GLASSY, WINDOWS, METAL, DARK, GLOW, HOT, GOLD, ROCK, GRASS, WHITE, RED, STEEL, TITAN, COPPER, CELL, CYAN };
typedef struct { float d; int m; } Hit;
static uint32_t S; static const char *NAME; static int token = 0;
typedef struct { float x, y, r, h; int k; } Item; static Item it[80]; static int ni;

static inline Hit un(Hit a, float d, int m) { if (d < a.d) { a.d = d; a.m = m; } return a; }
static inline float smin(float a, float b, float k) { float h = sat(0.5f + 0.5f * (b - a) / k); return mixf(b, a, h) - k * h * (1 - h); }
static inline float box(V3 p, float a, float b, float c, float r) { V3 q = v3(fabsf(p.x) - a + r, fabsf(p.y) - b + r, fabsf(p.z) - c + r); return len(v3(fmaxf(q.x, 0), fmaxf(q.y, 0), fmaxf(q.z, 0))) + fminf(fmaxf(q.x, fmaxf(q.y, q.z)), 0) - r; }
static inline float cylz(V3 p, float r, float h) { float a = hypotf(p.x, p.y) - r, b = fabsf(p.z) - h; return fminf(fmaxf(a, b), 0) + hypotf(fmaxf(a, 0), fmaxf(b, 0)); }
static inline float conez(V3 p, float r1, float r2, float h) { float t = sat(p.z / h), r = mixf(r1, r2, t), d = (hypotf(p.x, p.y) - r) * 0.8f; return fmaxf(d, fmaxf(-p.z, p.z - h)); }
static inline float ell(V3 p, float a, float b, float c) { V3 q = v3(p.x / a, p.y / b, p.z / c); float k = len(q); return (k - 1) * fminf(a, fminf(b, c)); }
static inline float torz(V3 p, float R, float r) { return hypotf(hypotf(p.x, p.y) - R, p.z) - r; }
static inline float hexd(float x, float y, float r) { // pointy-top hex, r = apothem
  x = fabsf(x); y = fabsf(y); return fmaxf(x, x * 0.5f + y * 0.8660254f) - r; }
static inline float hexprism(V3 p, float r, float h, float rd) { float a = hexd(p.x, p.y, r - rd), b = fabsf(p.z) - h + rd; return fminf(fmaxf(a, b), 0) + hypotf(fmaxf(a, 0), fmaxf(b, 0)) - rd; }
static inline V3 rotz(V3 p, float a) { float c = cosf(a), s = sinf(a); return v3(c * p.x + s * p.y, -s * p.x + c * p.y, p.z); }
static inline V3 rotx(V3 p, float a) { float c = cosf(a), s = sinf(a); return v3(p.x, c * p.y + s * p.z, -s * p.y + c * p.z); }
static inline V3 roty(V3 p, float a) { float c = cosf(a), s = sinf(a); return v3(c * p.x - s * p.z, p.y, s * p.x + c * p.z); }
#define IS(n) (!strncmp(NAME, n, strlen(n)))
static const float AP = 0.8660254f * 0.955f, TOP = 0.12f; // tile apothem and thickness (hex radius = 1)
static int kind;
enum { K_OCEAN, K_GREEN, K_CITY, K_CAPITAL, K_MINE, K_NUKE, K_LAVA, K_PRESERVE, K_RESTRICT, K_COMMERCE, K_INDUSTRY, K_ECO, K_MOHOLE, K_DEIMOS, K_SPECIAL, T_MC, T_STEEL, T_TITAN, T_PLANT, T_ENERGY, T_HEAT };

static float ground(float x, float y) { // height of the tile's top surface
  V3 q = v3(x * 2.2f, y * 2.2f, 0.5f); float in = sstep(0, 0.16f, -hexd(x, y, AP));
  switch (kind) {
    case K_GREEN: case K_ECO: case K_PRESERVE: return TOP + in * (0.03f + 0.07f * fbm3(q, 4, S));
    case K_LAVA: { float d = hypotf(x, y), c = 0.62f * powf(sat(1 - d / 0.84f), 1.25f); if (d < 0.16f) c = 0.62f * powf(1 - 0.16f / 0.84f, 1.25f) - 0.12f; return TOP + c + in * 0.05f * fbm3(mul(q, 2.2f), 4, S); }
    case K_MOHOLE: { float d = hypotf(x, y) / 0.52f; float st = floorf((1 - sat(d)) * 5) / 5; return TOP + in * 0.03f * fbm3(q, 4, S) - 0.75f * st; }
    case K_MINE: { float d = hypotf(x + 0.18f, (y + 0.06f) * 1.15f) / 0.52f; float st = floorf((1 - sat(d)) * 4) / 4; return TOP + in * 0.06f * fbm3(mul(q, 1.6f), 4, S) - 0.34f * st; }
    case K_NUKE: { float d = hypotf(x, y); return TOP + in * (0.05f * fbm3(mul(q, 1.8f), 4, S) - 0.16f * sstep(0.5f, 0.05f, d) + 0.05f * expf(-powf((d - 0.5f) * 9, 2))); }
    case K_DEIMOS: { float d = hypotf(x, y); return TOP + in * (0.05f * fbm3(mul(q, 1.8f), 4, S) - 0.24f * sstep(0.6f, 0.1f, d) + 0.10f * expf(-powf((d - 0.58f) * 8, 2))); }
    default: return TOP + in * 0.015f * fbm3(mul(q, 1.5f), 3, S);
  }
}
static Hit map(V3 p) {
  Hit h = { 1e9f, 0 };
  if (token) {
    if (kind == T_MC) { V3 q = rotx(p, 0.35f); q = roty(q, -0.25f); float c = cylz(q, 0.62f, 0.10f) - 0.03f; float rim = torz(v3(q.x, q.y, fabsf(q.z) - 0.12f), 0.52f, 0.035f); h = un(h, fminf(c, rim), GOLD);
      V3 a = v3(q.x, q.y, fabsf(q.z) - 0.13f); float hx = fabsf(hexd(a.x, a.y, 0.27f)) - 0.035f; h = un(h, fmaxf(hx, fabsf(a.z) - 0.035f) * 0.8f, GOLD); h = un(h, len(v3(a.x, a.y, a.z * 1.6f)) - 0.10f, GOLD);
      V3 e = sub(p, v3(-0.16f, -0.18f, -0.40f)); e = rotx(e, 0.35f); e = roty(e, -0.25f); h = un(h, cylz(e, 0.62f, 0.10f) - 0.03f, COPPER); }
    if (kind == T_STEEL) { V3 q = rotz(p, 0.5f); for (int i = 0; i < 3; i++) { V3 c = i == 2 ? v3(0, 0, 0.30f) : v3(0, i ? 0.27f : -0.27f, -0.08f); V3 a = sub(q, c); float t = (a.z + 0.17f) / 0.34f; a.y /= mixf(1.1f, 0.74f, sat(t)); a.x /= mixf(1.04f, 0.92f, sat(t)); h = un(h, box(a, 0.60f, 0.23f, 0.165f, 0.035f) * 0.75f, STEEL); } }
    if (kind == T_TITAN) { p = mul(add(p, v3(0, 0, -0.08f)), 0.72f); for (int i = 0; i < 5; i++) { static const float c[5][5] = { { 0, 0.02f, 0, 0, 0.60f }, { -0.30f, -0.14f, 0.45f, 0.4f, 0.36f }, { 0.31f, -0.10f, -0.42f, 0.35f, 0.40f }, { 0.08f, -0.32f, 0.1f, 0.6f, 0.28f }, { -0.12f, 0.25f, 0.2f, -0.45f, 0.34f } };
        V3 a = sub(p, v3(c[i][0], c[i][1], -0.35f)); a = roty(a, c[i][2]); a = rotx(a, -c[i][3]); a = rotz(a, i * 0.7f); float H = c[i][4] * 1.75f, r = c[i][4] * 0.33f; float d = fmaxf(hexd(a.x, a.y, r), -a.z); d = fmaxf(d, (hexd(a.x, a.y, r) + (a.z - H * 0.68f) * 0.62f) * 0.84f); h = un(h, d * 0.85f, TITAN); } }
    if (kind == T_PLANT) { V3 s = sub(p, v3(0, -0.05f, -0.42f)); h = un(h, ell(s, 0.52f, 0.44f, 0.22f) + 0.03f * noise3(mul(p, 9), 5), SOIL);
      for (int i = 0; i < 3; i++) { float sd = i == 1 ? -1 : 1, up = i == 2 ? 1.25f : 1; V3 a = sub(p, v3(0, 0.0f, -0.28f)); float t = sat(a.z / (0.55f * up)); a.x -= sd * (i == 2 ? 0.04f : 0.10f) * t * t; h = un(h, hypotf(a.x, a.y) - 0.035f + fmaxf(0, fabsf(a.z - 0.27f * up) - 0.27f * up), LEAF);
        V3 l = sub(p, v3(sd * (i == 2 ? 0.05f : 0.33f), i == 2 ? 0.05f : -0.02f, i == 2 ? 0.52f : 0.22f + 0.06f * i)); l = roty(l, sd * (i == 2 ? 0.25f : 0.85f)); l = rotx(l, i == 2 ? 0.3f : -0.35f); float e = ell(l, 0.17f, 0.07f, 0.34f * (i == 2 ? 0.95f : 1.0f)); h = un(h, e * 0.8f, LEAF); } }
    if (kind == T_ENERGY) { V3 q = roty(p, 0.32f); h = un(h, cylz(q, 0.30f, 0.44f) - 0.02f, CELL); h = un(h, cylz(v3(q.x, q.y, fabsf(q.z) - 0.50f), 0.36f, 0.075f) - 0.03f, METAL); h = un(h, cylz(sub(q, v3(0, 0, 0.64f)), 0.14f, 0.07f) - 0.02f, COPPER);
      for (int i = 0; i < 4; i++) { float a = i * 1.5708f + 0.5f; h = un(h, cylz(sub(q, v3(cosf(a) * 0.335f, sinf(a) * 0.335f, 0)), 0.032f, 0.45f), COPPER); } }
    if (kind == T_HEAT) { // three tongues of flame in a small iron dish
      static const float F[3][4] = { { 0, 0, 1, 0 }, { -0.27f, -0.10f, 0.60f, 1.7f }, { 0.26f, -0.12f, 0.70f, 3.6f } };
      for (int i = 0; i < 3; i++) { float k = F[i][2]; V3 a = v3((p.x - F[i][0]) / k, (p.y - F[i][1]) / k, (p.z + 0.46f) / (1.34f * k)); float t = sat(a.z); a.x -= 0.17f * sinf(t * 4.4f + F[i][3]) * t; a.y -= 0.06f * sinf(t * 5 + F[i][3]) * t; float rr = 0.92f * powf(t, 0.55f) * powf(1 - t, 0.95f); float d = (hypotf(a.x, a.y) - rr) * 0.42f; d = fmaxf(d, fmaxf(-a.z, a.z - 1) * 0.9f); h = un(h, d * k, HOT); }
      V3 q = sub(p, v3(0, -0.04f, -0.46f)); h = un(h, fmaxf(fabsf(ell(q, 0.54f, 0.54f, 0.26f)) - 0.03f, q.z) * 0.8f, DARK); h = un(h, torz(q, 0.53f, 0.04f), COPPER); }
    return h;
  }
  float g = ground(p.x, p.y), hx = hexd(p.x, p.y, AP);
  float slab = fmaxf(hx, p.z - g); float edge = hypotf(fmaxf(hx + 0.03f, 0), fmaxf(p.z - TOP + 0.03f, 0)) - 0.03f;
  float deep = kind == K_MINE || kind == K_MOHOLE || kind == K_NUKE || kind == K_DEIMOS ? 1.1f * sstep(0.04f, 0.14f, -hx) : 0; if (kind != K_OCEAN) h = un(h, fmaxf(fmaxf(slab, edge - 0.02f), -p.z - deep) * 0.62f, kind == K_GREEN || kind == K_ECO || kind == K_PRESERVE ? GRASS : kind == K_CITY || kind == K_CAPITAL || kind == K_COMMERCE || kind == K_INDUSTRY || kind == K_RESTRICT ? CONC : ROCK);
  if (kind == K_OCEAN) {
    float w = 0.010f * noise3(v3(p.x * 9 + 0.6f * noise3(v3(p.x * 4, p.y * 4, 1), S), p.y * 13, S), 1) + 0.012f * noise3(v3(p.x * 4, p.y * 6, 3), S);
    h = un(h, fmaxf(fmaxf(hx + 0.03f, p.z - TOP + 0.03f - w), -p.z) * 0.7f, WATER); float rim = fmaxf(fmaxf(fabsf(hx + 0.015f) - 0.028f, p.z - TOP - 0.006f - 0.01f * noise3(mul(p, 7), S)), -p.z); h = un(h, rim, ROCK);
  }
  for (int i = 0; i < ni; i++) {
    Item *o = it + i; V3 q = v3(p.x - o->x, p.y - o->y, p.z); float bd = hypotf(q.x, q.y) - o->r * 1.9f; if (bd > 0.25f && bd > h.d) continue; if (bd > 0.25f) { h.d = fminf(h.d, bd); continue; }
    float gz = kind == K_OCEAN ? TOP - 0.03f : ground(o->x, o->y); q.z -= gz; float r = o->r, H = o->h;
    switch (o->k) {
      case 0: { h = un(h, fmaxf(hypotf(q.x, q.y) - 0.022f, fabsf(q.z) - 0.1f), TRUNK); for (int j = 0; j < 3; j++) { V3 c = sub(q, v3(0, 0, 0.05f + j * H * 0.27f)); h = un(h, conez(c, r * (1 - j * 0.23f), 0.004f, H * 0.46f) + 0.012f * noise3(mul(p, 26), S), LEAF); } break; }
      case 1: h = un(h, fmaxf(hypotf(q.x, q.y) - 0.03f, fabsf(q.z) - H), TRUNK); h = un(h, (len(sub(q, v3(0, 0, H + r * 0.5f))) - r + 0.035f * noise3(mul(p, 17), S) + 0.016f * noise3(mul(p, 38), S)) * 0.8f, LEAF); break;
      case 2: { float d = box(sub(q, v3(0, 0, H * 0.5f)), r, r * 0.85f, H * 0.5f, 0.012f); h = un(h, d, WINDOWS); h = un(h, box(sub(q, v3(0, 0, H + 0.02f)), r * 0.55f, r * 0.45f, 0.025f, 0.005f), METAL); break; }
      case 3: h = un(h, cylz(sub(q, v3(0, 0, H * 0.5f)), r, H * 0.5f) - 0.008f, WINDOWS); h = un(h, conez(sub(q, v3(0, 0, H)), r * 0.9f, 0.01f, r * 0.9f), METAL); break;
      case 4: { float d = len(q) - r; h = un(h, fmaxf(fabsf(d) - 0.012f, -q.z), GLASSY); h = un(h, fmaxf(torz(q, r, 0.03f), -q.z), COPPER); break; }
      case 5: { V3 a = q; h = un(h, (len(v3(a.x, a.y, a.z * 1.5f)) - r + 0.05f * fbm3(mul(p, 6), 3, S)) * 0.65f, ROCK); break; }
      case 6: { V3 a = q; h = un(h, fmaxf((len(v3(a.x * 0.7f, a.y, a.z * 2.6f)) - r + 0.06f * noise3(mul(p, 5), S + i)) * 0.4f, a.z - 0.05f), ICE); break; }
      case 7: h = un(h, cylz(sub(q, v3(0, 0, H * 0.5f)), r, H * 0.5f) - 0.01f, METAL); h = un(h, cylz(sub(q, v3(0, 0, H * 0.86f)), r + 0.012f, 0.03f), RED); break;
      case 8: { float t = sat(q.z / H), rr = r * (1 - 0.45f * sstep(0, 0.75f, t) + 0.12f * sstep(0.75f, 1, t)); float d = fmaxf(hypotf(q.x, q.y) - rr, fmaxf(q.z - H, -q.z)); d = fmaxf(d, -(fmaxf(hypotf(q.x, q.y) - rr * 0.8f, H * 0.7f - q.z))); h = un(h, d * 0.7f, WHITE); break; }
      case 9: h = un(h, box(sub(q, v3(0, 0, H * 0.5f)), r, r * 0.6f, H * 0.5f, 0.02f), CONC); h = un(h, box(sub(q, v3(0, 0, H + 0.015f)), r * 0.7f, r * 0.35f, 0.02f, 0.01f), DARK); break;
      case 10: { V3 a = rotz(q, 0.5f); h = un(h, box(sub(a, v3(0, 0, 0.09f)), 0.13f, 0.08f, 0.05f, 0.01f), GOLD); h = un(h, box(sub(a, v3(-0.03f, 0, 0.17f)), 0.05f, 0.06f, 0.04f, 0.01f), DARK); V3 b = roty(sub(a, v3(0.12f, 0, 0.16f)), -0.7f); h = un(h, box(b, 0.13f, 0.02f, 0.02f, 0.005f), GOLD); break; }
      case 11: { float f = fabsf(hypotf(q.x, q.y) - r) - 0.012f; h = un(h, fmaxf(f, fabsf(q.z - H * 0.5f) - H * 0.5f), METAL); break; }
      case 12: h = un(h, len(sub(q, v3(0, 0, H))) - r, CYAN); h = un(h, fmaxf(hypotf(q.x, q.y) - 0.02f, q.z - H), METAL); break;
      case 13: { V3 a = v3(q.x, q.y, q.z - H); h = un(h, box(a, r, r * 0.12f, r * 0.7f, 0.01f), GLOW); h = un(h, fmaxf(hypotf(q.x, q.y) - 0.018f, q.z - H), METAL); break; }
      case 14: { V3 a = v3(q.x, q.y, q.z - r); h = un(h, ell(a, r * 1.25f, r * 0.62f, r * 0.62f), TRUNK); h = un(h, len(sub(a, v3(r * 1.3f, 0, r * 0.7f))) - r * 0.36f, TRUNK); break; }
      case 15: { float d = hexprism(sub(q, v3(0, 0, H * 0.5f)), r, H * 0.5f, 0.02f); h = un(h, d, GOLD); break; }
      case 16: { float d = len(q) - r; h = un(h, fmaxf(d, -q.z), CONC); h = un(h, fmaxf(torz(sub(q, v3(0, 0, 0)), r, 0.02f), -q.z), COPPER); break; }
    }
  }
  return h;
}
static V3 nrm(V3 p, float e) { float a = map(v3(p.x + e, p.y - e, p.z - e)).d, b = map(v3(p.x - e, p.y - e, p.z + e)).d, c = map(v3(p.x - e, p.y + e, p.z - e)).d, d = map(v3(p.x + e, p.y + e, p.z + e)).d; return norm(v3(a - b - c + d, -a - b + c + d, -a + b - c + d)); }
static float march(V3 o, V3 d, float t, float tm, int n, Hit *h) { for (int i = 0; i < n; i++) { *h = map(mad(o, d, t)); if (h->d < 0.0012f) return t; t += h->d * 0.9f; if (t > tm) break; } return -1; }
static void put(float x, float y, float r, float h, int k) { if (ni < 80) { Item a = { x, y, r, h, k }; it[ni++] = a; } }

static void compose(Rng *r) {
  struct { const char *n; int k; } N[] = { { "ocean", K_OCEAN }, { "greenery", K_GREEN }, { "capital", K_CAPITAL }, { "city", K_CITY }, { "mine", K_MINE }, { "nuclear", K_NUKE }, { "lava", K_LAVA }, { "preserve", K_PRESERVE }, { "restricted", K_RESTRICT }, { "commercial", K_COMMERCE }, { "industrial", K_INDUSTRY }, { "ecological", K_ECO }, { "mohole", K_MOHOLE }, { "deimos", K_DEIMOS }, { "special", K_SPECIAL }, { "mc", T_MC }, { "steel", T_STEEL }, { "titanium", T_TITAN }, { "plants", T_PLANT }, { "energy", T_ENERGY }, { "heat", T_HEAT } };
  for (size_t i = 0; i < sizeof N / sizeof *N; i++) if (IS(N[i].n)) { kind = N[i].k; break; }
  token = kind >= T_MC;
  if (kind == K_OCEAN) { int n = ri(r, 0, 2); for (int i = 0; i < n; i++) put(rf(r, -0.5f, 0.5f), rf(r, -0.4f, 0.6f), rf(r, 0.08f, 0.15f), 0, 6); if (S % 2) put(rf(r, -0.3f, 0.3f), rf(r, -0.5f, 0), 0.11f, 0, 5); }
  if (kind == K_GREEN || kind == K_ECO || kind == K_PRESERVE) {
    int want = kind == K_GREEN ? 30 : 13;
    for (int t = 0; t < 900 && ni < want; t++) { float x = rf(r, -0.8f, 0.8f), y = rf(r, -0.92f, 0.92f); int con = noise3(v3(x * 2, y * 2, 4), S) > 0.0f; float rr = con ? rf(r, 0.10f, 0.16f) : rf(r, 0.10f, 0.18f); if (hexd(x, y, AP) > -rr * 0.9f) continue; if (kind != K_GREEN && hypotf(x, y + 0.05f) < 0.44f) continue; int ok = 1; for (int i = 0; i < ni; i++) if (hypotf(it[i].x - x, it[i].y - y) < (it[i].r + rr) * 0.74f) ok = 0; if (ok) put(x, y, rr, con ? rf(r, 0.34f, 0.52f) : rf(r, 0.06f, 0.14f), con ? 0 : 1); }
    if (kind == K_PRESERVE) { put(0, -0.05f, 0.40f, 0, 4); put(-0.12f, 0, 0.12f, 0.08f, 1); put(0.13f, -0.08f, 0.10f, 0.28f, 0); put(0, -0.2f, 0.09f, 0.05f, 1); }
    if (kind == K_ECO) { put(-0.16f, 0.06f, 0.085f, 0, 14); put(0.14f, -0.05f, 0.07f, 0, 14); put(0.02f, -0.24f, 0.06f, 0, 14); }
  }
  if (kind == K_CITY || kind == K_CAPITAL) {
    int cap = kind == K_CAPITAL; if (cap) { put(0, 0.05f, 0.15f, 0.92f, 3); put(-0.38f, -0.02f, 0.13f, 0.60f, 3); put(0.38f, -0.02f, 0.13f, 0.60f, 3); }
    float dx = cap ? 0 : (S % 2 ? 0.26f : -0.26f), dy = cap ? -0.46f : -0.30f, dr = cap ? 0.28f : 0.36f; put(dx, dy, dr, 0, 4); put(dx - 0.07f, dy, 0.05f, 0.14f, 2); put(dx + 0.08f, dy - 0.04f, 0.045f, 0.10f, 2); put(dx + 0.02f, dy + 0.1f, 0.05f, 0.18f, 2);
    for (int t = 0; t < 900 && ni < (cap ? 13 : 14); t++) { float x = rf(r, -0.68f, 0.68f), y = rf(r, -0.70f, 0.72f), rr = rf(r, 0.10f, 0.155f); if (hexd(x, y, AP) > -rr * 1.5f || hypotf(x - dx, y - dy) < dr + rr * 1.15f) continue; int ok = 1; for (int i = 0; i < ni; i++) if (it[i].k != 4 && fmaxf(fabsf(it[i].x - x), fabsf(it[i].y - y)) < (it[i].r + rr) * 1.08f) ok = 0; if (ok) put(x, y, rr, rf(r, 0.28f, 0.86f) * (0.6f + 0.5f * sstep(-0.6f, 0.5f, y)), rnd(r) < 0.18f ? 3 : 2); }
  }
  if (kind == K_MINE) { put(0.44f, 0.32f, 0.13f, 0.20f, 9); put(0.46f, 0.02f, 0.06f, 0.34f, 7); put(0.32f, -0.42f, 0.1f, 0, 10); put(-0.52f, 0.42f, 0.1f, 0, 5); put(-0.38f, 0.55f, 0.07f, 0, 5); put(0.05f, 0.62f, 0.09f, 0, 5); }
  if (kind == K_NUKE) { put(0, 0, 0.14f, 0, 5); for (int i = 0; i < 6; i++) { float a = i * 1.047f + 0.3f; put(cosf(a) * 0.66f, sinf(a) * 0.62f, 0.035f, 0.15f, 7); } }
  if (kind == K_RESTRICT) { put(0, 0, 0.62f, 0.09f, 11); put(0, 0.04f, 0.30f, 0, 16); put(0, 0.04f, 0.05f, 0.46f, 12); for (int i = 0; i < 4; i++) put(i % 2 ? 0.44f : -0.44f, i / 2 ? 0.34f : -0.34f, 0.05f, 0.24f, 7); }
  if (kind == K_COMMERCE) { put(0, 0.10f, 0.20f, 0.62f, 15); put(-0.38f, 0.22f, 0.12f, 0.40f, 2); put(0.38f, 0.24f, 0.12f, 0.48f, 2); put(-0.34f, -0.18f, 0.13f, 0.20f, 2); put(0.34f, -0.16f, 0.13f, 0.24f, 2); put(0, -0.42f, 0.13f, 0.22f, 13); put(-0.05f, 0.56f, 0.1f, 0.34f, 2); }
  if (kind == K_INDUSTRY) { put(-0.20f, 0.18f, 0.26f, 0.24f, 9); put(0.26f, 0.0f, 0.24f, 0.18f, 9); put(-0.34f, 0.44f, 0.05f, 0.62f, 7); put(-0.14f, 0.48f, 0.05f, 0.72f, 7); put(0.40f, 0.38f, 0.17f, 0.42f, 8); put(-0.30f, -0.36f, 0.14f, 0.16f, 7); put(0.04f, -0.42f, 0.14f, 0.16f, 7); put(0.38f, -0.38f, 0.10f, 0.13f, 7); }
  if (kind == K_MOHOLE) { put(0.60f, 0.22f, 0.09f, 0.20f, 9); put(-0.58f, 0.24f, 0.05f, 0.40f, 7); put(-0.56f, -0.24f, 0.09f, 0.14f, 9); put(0.58f, -0.26f, 0.1f, 0, 10); }
  if (kind == K_DEIMOS) { put(0.02f, 0.02f, 0.17f, 0, 5); put(-0.4f, 0.45f, 0.08f, 0, 5); put(0.52f, -0.2f, 0.07f, 0, 5); }
  if (kind == K_SPECIAL) { put(0, 0.05f, 0.34f, 0, 16); put(0, 0.05f, 0.05f, 0.52f, 12); put(-0.46f, -0.2f, 0.12f, 0.18f, 9); put(0.46f, -0.18f, 0.12f, 0.2f, 9); }
}

int main(int argc, char **argv) {
  if (argc < 5) return 1;
  NAME = argv[1]; S = hstr(argv[1]) + atoi(argv[2]) * 101U; int W = atoi(argv[3]); Rng r = { S }; compose(&r);
  // canvas in hex radii: x -1..1, y from +1.5 (top) to -1.05 for tiles; tokens are square
  float x0 = -1.0f, x1 = 1.0f, y1 = token ? 1.0f : 1.5f, y0 = token ? -1.0f : -1.06f; int SS = 4, w = W * SS, h = (int)(W * (y1 - y0) / (x1 - x0) + 0.5f) * SS; Img m = img(w, h);
  V3 D = norm(v3(0, token ? 0.75f : 0.62f, -1)), L = norm(v3(-0.55f, 0.42f, 0.78f)), V = mul(D, -1);
  #pragma omp parallel for schedule(dynamic, 4)
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
    float gx = mixf(x0, x1, (x + 0.5f) / w), gy = mixf(y1, y0, (y + 0.5f) / h); if (token) { gx *= 1.02f; gy *= 1.25f; gy += 0.02f; }
    V3 o = mad(v3(gx, gy, token ? 0 : TOP), D, -2.2f); Hit hit; float t = march(o, D, 0, 5, 150, &hit); if (!token && t > 0 && o.z + D.z * t < -0.002f && hexd(gx, gy, AP) > -0.01f) t = -1; // under the tile, not down a pit
    float *px = PX(m, x, y);
    if (t < 0) { if (!token) { // contact shadow around the tile
        float d = hexd(gx - 0.02f, gy + 0.05f, AP); px[3] = 0.5f * sstep(0.09f, -0.02f, d); px[0] = px[1] = px[2] = 0.004f; } continue; }
    V3 p = mad(o, D, t), n = nrm(p, 0.004f), c = v3(0.5f, 0.5f, 0.5f), em = v3(0, 0, 0); float sp = 0.1f, gl = 20, met = 0;
    float n1 = fbm3(mul(p, 5), 4, S), n2 = noise3(mul(p, 24), S);
    switch (hit.m) {
      case SOIL: c = mul(hexc(0x5a3a26), 1 + 0.5f * n2); break;
      case GRASS: c = mix3(hexc(0x4f7a30), hexc(0x8aa548), sat(n1 * 1.4f + 0.5f)); c = mul(c, 1 + 0.25f * n2); if (hexd(p.x, p.y, AP) > -0.045f || p.z < TOP * 0.6f) c = hexc(0x6a4228); break;
      case LEAF: c = token ? mix3(hexc(0x3f8a35), hexc(0x9ccf55), sat(0.5f + p.z * 0.9f)) : mix3(hexc(0x2c5a2a), hexc(0x7fa83e), sat(0.45f + 0.8f * noise3(v3(p.x * 2.6f, p.y * 2.6f, 5), S) + 0.5f * n1)); c = mul(c, 1 + 0.2f * n2); sp = token ? 0.35f : 0.05f; gl = 30; break;
      case TRUNK: c = hexc(kind == K_ECO ? 0x8a5a34 : 0x4a2f1e); break;
      case WATER: { float dp = sat(0.6f + 0.6f * noise3(v3(p.x * 1.6f, p.y * 1.6f, 2), S)); c = mix3(hexc(0x0a3658), hexc(0x186890), dp); c = mix3(c, hexc(0x9fd6dc), sstep(-0.13f, -0.04f, hexd(p.x, p.y, AP)) * 0.32f); sp = 0.7f; gl = 110; break; }
      case ICE: c = mix3(hexc(0xbfe0ec), hexc(0xffffff), sat(n.z)); sp = 0.6f; gl = 40; break;
      case CONC: c = mul(hexc(kind == K_CITY || kind == K_CAPITAL ? 0x6a5a52 : 0x8a7a6e), 1 + 0.12f * n1 + 0.08f * n2); if (p.z < TOP + 0.02f && hexd(p.x, p.y, AP) < -0.06f) { float gx2 = fabsf(fmodf(fabsf(p.x * 3.6f + 20), 1) - 0.5f), gy2 = fabsf(fmodf(fabsf(p.y * 3.6f + 20), 1) - 0.5f); if (gx2 > 0.46f || gy2 > 0.46f) c = mul(c, 0.55f); } break;
      case GLASSY: { float a = atan2f(p.y, p.x); (void)a; c = hexc(0x8fd0e6); sp = 1.4f; gl = 90; break; }
      case WINDOWS: { c = mix3(hexc(0x74809a), hexc(0xdcd0c0), h3((int)floorf(p.x * 5 + 9), (int)floorf(p.y * 5 + 9), 3, S)); if (fabsf(n.z) < 0.5f) { float u = (fabsf(n.x) > fabsf(n.y) ? p.y : p.x) * 13, v = p.z * 12.5f; float fu = u - floorf(u), fv = v - floorf(v); if (fu > 0.24f && fu < 0.80f && fv > 0.3f && fv < 0.78f) { int lit = h3((int)floorf(u), (int)floorf(v), (int)(n.x * 3), S) > 0.42f; c = lit ? hexc(0x3a2c18) : hexc(0x1c2430); if (lit) em = mul(hexc(0xffc46a), 0.95f); } } sp = 0.4f; break; }
      case METAL: c = hexc(0xa7a4a2); met = 0.6f; sp = 0.8f; break; case DARK: c = hexc(0x35302f); sp = 0.5f; break;
      case GLOW: c = hexc(0x402010); em = mul(mix3(hexc(0xffb84a), hexc(0xff6a3a), sat(p.x * 4 + 0.5f)), 1.6f); break; case CYAN: c = hexc(0x103038); em = mul(hexc(0x7fe8f0), 1.8f); break;
      case HOT: { float t = sat((p.z + 0.46f) / 1.3f), f = sat(dot(n, V)); V3 a = mix3(hexc(0xffe08a), hexc(0xff8a20), sstep(0.05f, 0.5f, t)); a = mix3(a, hexc(0xe23c10), sstep(0.45f, 0.95f, t)); a = mix3(hexc(0xd83a0c), a, sstep(0.05f, 0.75f, f)); c = mul(a, 0.2f); em = mul(a, 1.15f); sp = 0; break; }
      case GOLD: c = hexc(token ? 0xe2a63a : 0xe0a030); met = token ? 0.85f : 0.3f; sp = 1.2f; gl = 36; break; case COPPER: c = hexc(0xc2703c); met = 0.8f; sp = 1.1f; gl = 30; break;
      case ROCK: { c = mix3(hexc(0x8a4a2c), hexc(0xc98a58), sat(0.45f + n1)); if (kind == K_LAVA) { float d = hypotf(p.x, p.y); c = mix3(hexc(0x4a2620), hexc(0x7a3c28), sat(0.5f + n1)); float a = atan2f(p.y, p.x) + 0.35f * noise3(v3(d * 7, 0, 3), S); float str = sstep(0.90f, 1.0f, 1 - fabsf(noise3(v3(cosf(a) * 2.3f, sinf(a) * 2.3f, 1), S))) * sstep(0.80f, 0.55f, d); float hh = fmaxf(str * (1.1f - d * 0.8f), sstep(0.16f, 0.12f, d)); em = mul(mix3(hexc(0xff3a0c), hexc(0xffc850), sat(hh)), hh * 2.4f); }
        if (kind == K_NUKE) { float d = hypotf(p.x, p.y); c = mix3(c, hexc(0x4c5440), sstep(0.62f, 0.2f, d)); em = mul(hexc(0xa8e84a), 0.75f * sstep(0.34f, 0.0f, d) * sat(0.6f + n1)); }
        if (kind == K_MOHOLE || kind == K_MINE) { float dz = TOP - p.z; c = mix3(c, hexc(0x5a2c1c), sat(dz * 1.6f)); if (kind == K_MOHOLE) em = mul(hexc(0xff6a24), sstep(0.35f, 0.72f, dz) * 1.5f); else if (n2 > 0.55f && dz > 0.03f) { c = hexc(0xd8d6da); sp = 1; } }
        if (kind == K_OCEAN) c = hexc(0x9a6a48); break; }
      case WHITE: c = hexc(0xd9d0c4); break; case RED: c = hexc(0xb8432c); break;
      case STEEL: c = mul(hexc(0x9a8a80), 1 + 0.06f * noise3(v3(p.x * 60, p.y * 4, p.z * 4), 3)); met = 0.8f; sp = 1.0f; gl = 26; break;
      case TITAN: c = mix3(hexc(0x9fb6d0), hexc(0xf0f4fa), sat(0.5f + 0.5f * p.z + n1)); met = 0.35f; sp = 1.5f; gl = 60; em = mul(hexc(0x6f9fd8), 0.10f); break;
      case CELL: { float a = atan2f(p.y, p.x); float arc = sstep(0.86f, 0.99f, 1 - fabsf(noise3(v3(a * 1.6f, p.z * 3.5f, 2), 31))); c = hexc(0x4a2f90); em = add(mul(hexc(0x9a6cff), 0.95f), mul(hexc(0xf0e4ff), arc * 1.8f)); sp = 1.4f; gl = 80; break; }
    }
    Hit sh; float s = 1; { V3 q = mad(p, n, 0.01f); float tt = 0.02f; for (int i = 0; i < 46 && tt < 2.2f; i++) { float d = map(mad(q, L, tt)).d; s = fminf(s, 9 * d / tt); if (s < 0.01f) break; tt += clampf(d, 0.012f, 0.12f); } s = sat(s); } (void)sh;
    float ao = 1; for (int i = 1; i <= 4; i++) { float q = 0.05f * i; ao -= (q - map(mad(p, n, q)).d) * (0.85f / i); } ao = clampf(ao, 0.2f, 1);
    float nl = sat(dot(n, L)); V3 hv = norm(add(L, V)); float spec = powf(sat(dot(n, hv)), gl) * sp * s;
    V3 rf_ = reflectv(D, n); float env = sstep(-0.2f, 0.9f, rf_.z) * 0.8f + 0.35f * sstep(0.35f, 0.6f, rf_.x * -0.6f + rf_.z * 0.5f); V3 envc = mix3(hexc(0x4a2f28), hexc(0xfbe6cc), sat(env));
    V3 col = add(mulv(c, mul(v3(1.0f, 0.92f, 0.80f), nl * s * 2.5f)), mulv(c, mul(mix3(hexc(0x9a6a5a), hexc(0xa8b4d8), n.z * 0.5f + 0.5f), 1.15f * ao)));
    if (met > 0) col = mix3(col, mul(mulv(c, envc), 2.1f * (0.4f + 0.6f * s) * ao), met);
    if (hit.m == WATER) { float fr = 0.03f + 0.35f * powf(1 - sat(dot(n, V)), 3); col = mix3(col, hexc(0xd8c4b8), fr); }
    if (hit.m == GLASSY) { // see through the dome: march on from just inside
      float fr = 0.10f + 0.85f * powf(1 - sat(fabsf(dot(n, V))), 2.2f); V3 q = mad(p, D, 0.05f); Hit h2; int keep = ni; (void)keep; float t2 = -1; float tt = 0; for (int i = 0; i < 90; i++) { h2 = map(mad(q, D, tt)); if (h2.m == GLASSY && h2.d < 0.02f) { tt += 0.03f; continue; } if (h2.d < 0.002f) { t2 = tt; break; } tt += h2.d * 0.9f; if (tt > 3) break; }
      V3 in = hexc(0x6a7a78); if (t2 >= 0) { V3 p2 = mad(q, D, t2), nn = nrm(p2, 0.005f); V3 c2 = h2.m == LEAF ? mix3(hexc(0x3f7a34), hexc(0x9cc355), sat(0.5f + noise3(mul(p2, 6), S))) : h2.m == WINDOWS ? hexc(0xc8b8a0) : h2.m == GRASS ? hexc(0x6f9a40) : hexc(0x9a8c80); in = mul(c2, 0.55f + 1.6f * sat(dot(nn, L))); if (h2.m == WINDOWS && fabsf(nn.z) < 0.5f && noise3(mul(p2, 40), 2) > 0.1f) in = mul(hexc(0xffc870), 1.4f); }
      float la = fabsf(fmodf(fabsf(p.x * 6.5f + p.y * 3.75f + 40), 1) - 0.5f), lb = fabsf(fmodf(fabsf(p.x * 6.5f - p.y * 3.75f + 40), 1) - 0.5f); float rib = fmaxf(sstep(0.44f, 0.48f, la), sstep(0.44f, 0.48f, lb));
      col = mix3(in, hexc(0xc8ecf6), fr); col = mix3(col, hexc(0xe8f4f4), rib * 0.35f); }
    col = add(col, mul(v3(1, 0.96f, 0.88f), spec)); col = add(col, em); col = tone(mul(col, 0.72f)); { float g = col.x * 0.3f + col.y * 0.59f + col.z * 0.11f; col = mix3(v3(g, g, g), col, 0.88f); }
    px[0] = col.x; px[1] = col.y; px[2] = col.z; px[3] = 1;
  }
  save(halve(halve(m)), argv[4]); return 0;
}
