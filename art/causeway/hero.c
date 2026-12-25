// The menu picture: a small train crossing an arched causeway over a Texas bay at dusk, a ferry beyond.
//   hero <out.raw> <width> <height> <samples per side>
// A ray-marched scene of our own: distance shapes for the bridge, train, ferry, light and far shore, a
// painted sky, rippled water that mirrors all of it, and steam as soft lit puffs.
#include "../lib.h"
#include <omp.h>

static const V3 CAM = { 0, 8.6f, -6 };
static V3 SUN;
enum { STONE = 1, DARK, PAINT, COACH, ROOF, BRASS, HULL, WHITE, LAND, TOWER, LAMP };

static inline float box(V3 p, V3 b, float r) { V3 q = v3(fabsf(p.x) - b.x + r, fabsf(p.y) - b.y + r, fabsf(p.z) - b.z + r); return len(v3(fmaxf(q.x, 0), fmaxf(q.y, 0), fmaxf(q.z, 0))) + fminf(fmaxf(q.x, fmaxf(q.y, q.z)), 0) - r; }
static inline float cylx(V3 p, float h, float r) { float a = hypotf(p.y, p.z) - r, b = fabsf(p.x) - h; return fminf(fmaxf(a, b), 0) + hypotf(fmaxf(a, 0), fmaxf(b, 0)); }
static inline float cyly(V3 p, float h, float r) { float a = hypotf(p.x, p.z) - r, b = fabsf(p.y) - h; return fminf(fmaxf(a, b), 0) + hypotf(fmaxf(a, 0), fmaxf(b, 0)); }
static inline float cylz(V3 p, float h, float r) { float a = hypotf(p.x, p.y) - r, b = fabsf(p.z) - h; return fminf(fmaxf(a, b), 0) + hypotf(fmaxf(a, 0), fmaxf(b, 0)); }
#define PUT(e, m) do { float q_ = (e); if (q_ < d) { d = q_; *mat = m; } } while (0)

// the causeway's own frame: u along it, v across (away from us)
static const float OX = -27, OZ = 15, DXu = 0.82f, DZu = 0.5724f;
static inline V3 local(V3 p) { float x = p.x - OX, z = p.z - OZ; return v3(x * DXu + z * DZu, p.y, -x * DZu + z * DXu); }
static const float DECK = 4.5f, NOSE = 21.5f;

static float train(V3 q, int *mat) {
  float d = 1e9f, x = q.x - NOSE; V3 p = v3(x, q.y - DECK - 0.2f, q.z); // x grows toward the back
  PUT(box(sub(p, v3(3.6f, 0.62f, 0)), v3(3.5f, 0.16f, 0.95f), 0.05f), DARK);
  PUT(cylx(sub(p, v3(2.7f, 1.75f, 0)), 2.2f, 0.82f), DARK); PUT(cylx(sub(p, v3(0.55f, 1.75f, 0)), 0.2f, 0.88f), BRASS);
  PUT(cyly(sub(p, v3(1.05f, 3.0f, 0)), 0.75f, 0.24f), DARK); PUT(cyly(sub(p, v3(1.05f, 3.7f, 0)), 0.14f, 0.36f), DARK);
  { V3 c = sub(p, v3(2.6f, 2.5f, 0)); PUT(len(v3(c.x, c.y * 0.9f, c.z)) - 0.42f, BRASS); c = sub(p, v3(3.8f, 2.5f, 0)); PUT(len(c) - 0.34f, DARK); }
  PUT(box(sub(p, v3(5.9f, 2.0f, 0)), v3(1.05f, 1.3f, 1.05f), 0.08f), PAINT); PUT(box(sub(p, v3(5.9f, 3.42f, 0)), v3(1.35f, 0.12f, 1.25f), 0.06f), DARK);
  { V3 c = sub(p, v3(0.25f, 0.65f, 0)); c.x += c.y * 0.7f; PUT(box(c, v3(0.35f, 0.5f, 0.9f), 0.05f) * 0.8f, PAINT); }
  PUT(len(sub(p, v3(0.42f, 2.75f, 0))) - 0.27f, LAMP);
  for (int i = 0; i < 4; i++) PUT(cylz(sub(p, v3(1.3f + i * 1.35f, 0.55f, 0)), 0.98f, i ? 0.62f : 0.42f), DARK);
  PUT(box(sub(p, v3(9.3f, 1.5f, 0)), v3(1.7f, 0.85f, 1.0f), 0.08f), PAINT); // tender
  for (int i = 0; i < 4; i++) {
    float c0 = 15.4f + i * 8.5f; if (fabsf(p.x - c0) > 7) continue; V3 c = sub(p, v3(c0, 1.95f, 0));
    PUT(box(c, v3(3.95f, 1.25f, 1.12f), 0.12f), COACH); PUT(box(sub(c, v3(0, 1.35f, 0)), v3(4.1f, 0.24f, 1.22f), 0.2f), ROOF); PUT(box(sub(c, v3(0, 1.72f, 0)), v3(3.2f, 0.2f, 0.5f), 0.1f), ROOF);
    PUT(cylz(sub(c, v3(-2.6f, -1.45f, 0)), 0.95f, 0.44f), DARK); PUT(cylz(sub(c, v3(2.6f, -1.45f, 0)), 0.95f, 0.44f), DARK); PUT(box(sub(c, v3(0, -1.2f, 0)), v3(3.8f, 0.14f, 0.8f), 0.02f), DARK);
  }
  return d;
}
static const V3 BOAT = { -66, 0, 112 };
static float boat(V3 w, int *mat) {
  float d = 1e9f, a = 0.35f; V3 r = sub(w, BOAT), p = v3(r.x * cosf(a) + r.z * sinf(a), r.y, -r.x * sinf(a) + r.z * cosf(a));
  float bow = sat((fabsf(p.x) - 5) / 6), wid = 2.5f * (1 - bow * bow * 0.9f); PUT(box(sub(p, v3(0, 0.9f, 0)), v3(10.5f, 1.2f, wid), 0.1f) * 0.75f, HULL);
  PUT(box(sub(p, v3(-0.2f, 3.0f, 0)), v3(7.6f, 1.0f, 2.1f), 0.1f), WHITE); PUT(box(sub(p, v3(-0.4f, 4.15f, 0)), v3(8.1f, 0.12f, 2.4f), 0.05f), ROOF); PUT(box(sub(p, v3(-0.2f, 5.1f, 0)), v3(5.3f, 0.85f, 1.7f), 0.1f), WHITE);
  PUT(box(sub(p, v3(-0.2f, 6.05f, 0)), v3(5.8f, 0.11f, 2.0f), 0.05f), ROOF); PUT(box(sub(p, v3(-3.6f, 6.9f, 0)), v3(1.0f, 0.75f, 1.0f), 0.1f), WHITE);
  PUT(cyly(sub(p, v3(1.4f, 7.9f, 0)), 1.9f, 0.62f), PAINT); PUT(cyly(sub(p, v3(1.4f, 9.6f, 0)), 0.3f, 0.7f), DARK); PUT(cyly(sub(p, v3(-6.4f, 6.8f, 0)), 3.0f, 0.09f), DARK);
  return d;
}
static float map(V3 p, int *mat) {
  float d = 1e9f; int keep = 0; V3 q = local(p);
  // the bridge: a long stone wall cut by arches, with a parapet and piers that run down into the bay
  if (q.x > -14 && q.x < 230) {
    float outer = box(v3(0, q.y - DECK * 0.5f + 0.4f, q.z), v3(1e3f, DECK * 0.5f + 0.4f, 1.55f), 0.05f), bay = 5.6f, c = q.x - bay * roundf(q.x / bay), arch = hypotf(c, fmaxf(q.y - 1.35f, 0)) - 2.25f;
    if (outer < 12) {
      outer = fmaxf(outer, -arch); outer = fminf(outer, box(v3(0, q.y - DECK + 0.10f, q.z), v3(1e3f, 0.20f, 1.85f), 0.04f)); outer = fminf(outer, box(v3(0, q.y - DECK - 0.3f, fabsf(q.z) - 1.7f), v3(1e3f, 0.22f, 0.09f), 0.02f));
      float k = q.x - bay * (floorf(q.x / bay) + 0.5f); outer = fminf(outer, box(v3(k, q.y - 0.2f, q.z), v3(0.75f, 1.3f, 2.05f), 0.08f));
      PUT(outer * 0.92f, STONE);
      // telegraph poles down the far side
      float t = q.x - 3.5f - 14 * roundf((q.x - 3.5f) / 14); PUT(fminf(cyly(v3(t, q.y - DECK - 2.6f, q.z - 1.75f), 2.7f, 0.07f), fminf(box(v3(t, q.y - DECK - 4.95f, q.z - 1.75f), v3(0.5f, 0.05f, 0.5f), 0.02f), box(v3(t, q.y - DECK - 4.45f, q.z - 1.75f), v3(0.5f, 0.05f, 0.5f), 0.02f))), DARK);
      if (q.x > NOSE - 6 && q.x < NOSE + 52) { int m = 0; float e = train(q, &m); if (e < d) { d = e; keep = m; *mat = m; } }
    } else PUT(outer - 6, STONE);
  } else PUT(fmaxf(fabsf(q.z) - 3, 1.0f), STONE);
  (void)keep;
  float far = len(sub(p, BOAT)) - 14; if (far < d) { if (far > 2) d = fminf(d, far); else { int m = 0; float e = boat(p, &m); if (e < d) { d = e; *mat = m; } } }
  // the far shore, low and wooded, with a light on its point
  if (p.z > 150) { float ridge = 2.2f + 2.6f * fbm3(v3(p.x * 0.014f, 3, 1), 4, 7) + 1.1f * fabsf(noise3(v3(p.x * 0.17f, 1, 2), 8)) + 6.5f * sstep(40, 190, p.x) * (0.6f + 0.4f * noise3(v3(p.x * 0.02f, 5, 5), 9)); float open = sstep(-150, -100, p.x) * sstep(-20, -64, p.x); ridge -= 9 * open; float e = fmaxf(p.y - ridge, 300 - p.z) * 0.55f; PUT(e, LAND); }
  else d = fminf(d, fmaxf(2, (296 - p.z) * 0.6f));
  V3 l = sub(p, v3(95, 0, 262)); PUT(fmaxf(hypotf(l.x, l.z) - 2.1f + l.y * 0.045f, l.y - 21), TOWER); PUT(cyly(sub(l, v3(0, 22.4f, 0)), 1.3f, 1.25f), LAMP); PUT(cyly(sub(l, v3(0, 24.4f, 0)), 0.6f, 1.7f), DARK);
  return d;
}

// ---------- light ----------
static V3 sky(V3 d, int clouds) {
  float e = fmaxf(d.y, 0), az = sat(dot(norm(v3(d.x, 0, d.z)), norm(v3(SUN.x, 0, SUN.z)))), near = powf(az, 5);
  V3 low = mix3(hexc(0xd98a78), hexc(0xff9440), near), mid = mix3(hexc(0x8a7fa6), hexc(0xe08d74), near * 0.8f), up = hexc(0x4a6594), top = hexc(0x24385f);
  V3 c = mix3(low, mid, sstep(0.0f, 0.13f, e)); c = mix3(c, up, sstep(0.09f, 0.30f, e)); c = mix3(c, top, sstep(0.26f, 0.62f, e));
  float s = dot(d, SUN); c = add(c, mul(hexc(0xffa850), 0.50f * powf(sat(s), 40) + 0.8f * powf(sat(s), 420))); if (clouds) c = mix3(c, mul(hexc(0xffe2a0), 1.7f), sstep(0.99925f, 0.99945f, s));
  if (clouds && d.y > 0.004f) {
    float k = 1 / (d.y + 0.10f), x = d.x * k, z = d.z * k; float n = fbm3(v3(x * 0.9f + 3, z * 2.3f, 1), 6, 21) + 0.35f * fbm3(v3(x * 0.25f, z * 0.6f, 4), 3, 22), m = sstep(0.06f, 0.42f, n) * sstep(0.006f, 0.06f, d.y);
    float n2 = fbm3(v3(x * 0.9f + 3 + SUN.x * 0.12f, z * 2.3f - 0.16f, 1), 6, 21) + 0.35f * fbm3(v3(x * 0.25f, z * 0.6f, 4), 3, 22), rim = sat(0.5f + (n - n2) * 2.6f);
    V3 lit = mix3(hexc(0xe98a72), hexc(0xffc27a), near), dim = mix3(hexc(0x5a5f8a), hexc(0x9a6a7a), near); V3 cc = mix3(dim, lit, rim * (0.45f + 0.55f * sstep(0.5f, 0.05f, e))); c = mix3(c, cc, m * 0.82f);
  }
  if (clouds && e > 0.22f) { V3 g = mul(d, 260); int a = (int)floorf(g.x), b = (int)floorf(g.y), q = (int)floorf(g.z); if (h3(a, b, q, 5) > 0.9975f) { float r = len(sub(g, v3(a + 0.5f, b + 0.5f, q + 0.5f))); c = add(c, mul(v3(1, 0.95f, 0.85f), sstep(0.45f, 0.1f, r) * sstep(0.22f, 0.45f, e) * 0.8f)); } }
  return c;
}
typedef struct { V3 c; float r, a; } Puff;
static Puff puff[64]; static int npuff;
static void trail(V3 at, V3 step, int n, float r0, float grow, float a, uint32_t seed) {
  Rng g = { seed }; for (int i = 0; i < n; i++) { float t = i / (float)(n - 1); V3 c = add(at, mul(step, powf(t, 1.05f))); c.y += (1 - (1 - t) * (1 - t)) * step.y * 0.35f; c = add(c, mul(v3(rf(&g, -1, 1), rf(&g, -0.7f, 0.7f), rf(&g, -1, 1)), 0.55f * (r0 + grow * t))); puff[npuff++] = (Puff){ c, r0 + grow * t, a * (1 - 0.85f * powf(t, 0.8f)) }; }
}
static V3 steam(V3 o, V3 d, float tmax, V3 c) {
  for (int i = npuff - 1; i >= 0; i--) {
    V3 q = sub(puff[i].c, o); float t = dot(q, d); if (t < 0 || t > tmax) continue; float h = len(sub(q, mul(d, t))) / puff[i].r; if (h >= 1) continue;
    V3 p = mad(o, d, t); float n = 0.65f + 0.7f * fbm3(mul(p, 1.5f / puff[i].r + 0.25f), 4, 31), a = sat(1.6f * puff[i].a * (1 - h * h) * n);
    V3 up = mul(sub(p, puff[i].c), 1 / puff[i].r); float lit = sat(0.45f + 0.6f * dot(up, norm(v3(SUN.x, 0.35f, 0.2f)))); c = mix3(c, mix3(hexc(0x7d7894), hexc(0xffdcae), lit), a);
  }
  return c;
}
static float march(V3 o, V3 d, float tmax, int *mat) {
  float t = 0.05f; for (int i = 0; i < 220 && t < tmax; i++) { int m = 0; float h = map(mad(o, d, t), &m); if (h < 0.0009f * t + 0.002f) { *mat = m; return t; } t += h; } return -1;
}
static V3 surface(V3 p, V3 d, float t, int mat) {
  float e = 0.0012f * t + 0.004f; int k = 0; V3 n = norm(v3(map(v3(p.x + e, p.y, p.z), &k) - map(v3(p.x - e, p.y, p.z), &k), map(v3(p.x, p.y + e, p.z), &k) - map(v3(p.x, p.y - e, p.z), &k), map(v3(p.x, p.y, p.z + e), &k) - map(v3(p.x, p.y, p.z - e), &k)));
  V3 a = v3(0.3f, 0.3f, 0.3f), em = v3(0, 0, 0), q = local(p); float shine = 0;
  switch (mat) {
    case STONE: { float row = floorf(p.y / 0.42f), jo = fminf(fabsf(p.y / 0.42f - row - 0.5f), fabsf(fmodf(fabsf(q.x) / 0.95f + 0.5f * ((int)row & 1), 1) - 0.5f)); a = mix3(hexc(0xb79f86), hexc(0x8a7468), sat(0.5f + 0.8f * fbm3(mul(p, 0.9f), 4, 41))); a = mul(a, 0.86f + 0.2f * h3((int)row, (int)floorf(q.x / 0.95f + 0.5f * ((int)row & 1)), 1, 3)); if (jo > 0.44f && t < 60) a = mul(a, 0.8f); a = mix3(a, hexc(0x4a5546), sstep(1.5f, 0.2f, p.y + 0.4f * noise3(p, 6)) * 0.75f); } break;
    case DARK: a = hexc(0x23252b); shine = 0.5f; break;
    case PAINT: a = hexc(0xa8352a); shine = 0.35f; break;
    case ROOF: a = hexc(0x4d4a52); break;
    case BRASS: a = hexc(0xd9a441); shine = 0.8f; break;
    case HULL: a = p.y > 1.55f ? hexc(0xe9dcc4) : hexc(0x2a4a5a); break;
    case WHITE: { a = hexc(0xe9dcc4); V3 r = sub(p, BOAT); float x = r.x * cosf(0.35f) + r.z * sinf(0.35f), lvl = p.y > 4.2f ? 5.15f : 3.05f; if (p.y < 6.1f && fabsf(p.y - lvl) < 0.42f && fabsf(fmodf(x + 60, 1.5f) - 0.75f) < 0.45f) em = mul(hexc(0xffc061), 2.4f); } break;
    case COACH: { a = p.y - DECK > 2.05f ? hexc(0xe6d2a6) : hexc(0x2f6a58); float x = fmodf(q.x - NOSE - 15.4f + 4.25f + 85, 8.5f) - 4.25f, w = fmodf(x + 12, 1.05f) - 0.525f; if (fabsf(x) < 3.5f && fabsf(p.y - DECK - 2.55f) < 0.40f && fabsf(w) < 0.36f && fabsf(n.y) < 0.5f) em = mul(hexc(0xffb84f), 3.0f); } break;
    case LAND: a = mul(hexc(0x3a4a48), 1); if (p.y < 5.5f) { int c = (int)floorf(p.x / 2.6f); float dx = p.x - (c + 0.5f) * 2.6f; float y0 = 0.7f + 1.3f * h3(c, 2, 2, 9); if (h3(c, 1, 1, 9) > 0.62f && hypotf(dx, p.y - y0) < 0.42f) em = mul(hexc(0xffc877), 3.0f); } break;
    case TOWER: a = fmodf(p.y, 9) > 4.5f ? hexc(0xc04a38) : hexc(0xf1e4cc); break;
    case LAMP: em = mul(hexc(0xfff0b8), 6); break;
  }
  int m2 = 0; float sh = march(mad(p, n, 0.03f + t * 0.002f), SUN, 60, &m2) > 0 ? 0 : 1, nl = sat(dot(n, SUN)), up = 0.5f + 0.5f * n.y;
  V3 amb = mix3(mul(hexc(0x9a6f62), 0.42f), mul(hexc(0x8f9fd0), 0.62f), up), back = mul(sky(norm(v3(n.x, fabsf(n.y) * 0.5f + 0.1f, n.z)), 0), 0.34f);
  V3 c = mulv(a, add(add(amb, back), mul(hexc(0xffa45a), 2.3f * nl * sh)));
  if (shine > 0) c = add(c, mul(sky(norm(v3(reflectv(d, n).x, fabsf(reflectv(d, n).y), reflectv(d, n).z)), 0), shine * (0.12f + 0.6f * powf(1 - sat(-dot(d, n)), 4))));
  return add(c, em);
}
static V3 shade(V3 o, V3 d, int depth);
static V3 haze(V3 c, V3 d, float t) { float k = 1 - expf(-powf(t / 330, 1.4f)); return mix3(c, sky(norm(v3(d.x, 0.012f, d.z)), 0), k); }
static V3 water(V3 o, V3 d, float t, int depth) {
  V3 p = mad(o, d, t); float amp = 0.085f / (1 + t * 0.012f);
  V3 a = v3(p.x * 0.32f, p.z * 0.95f, 0), b = v3(p.x * 1.1f + 4, p.z * 2.9f, 3); float e = 0.05f, h = fbm3(a, 4, 51) + 0.35f * fbm3(b, 3, 52);
  float hx = fbm3(v3(a.x + e, a.y, 0), 4, 51) + 0.35f * fbm3(v3(b.x + e * 3.4f, b.y, 3), 3, 52), hz = fbm3(v3(a.x, a.y + e, 0), 4, 51) + 0.35f * fbm3(v3(b.x, b.y + e * 3.0f, 3), 3, 52);
  V3 n = norm(v3(-(hx - h) / e * amp * 0.32f, 1, -(hz - h) / e * amp * 0.95f)), r = reflectv(d, n); r.y = fmaxf(r.y, 0.004f); r = norm(r);
  float fr = 0.05f + 0.95f * powf(1 - sat(-dot(d, n)), 4.2f); V3 deep = mix3(hexc(0x0f3a44), hexc(0x1c5a62), sat(0.5f + h));
  V3 rc = depth > 0 ? shade(mad(p, v3(0, 1, 0), 0.02f), r, depth - 1) : sky(r, 0);
  return mix3(mul(deep, 0.75f), rc, fr);
}
static V3 shade(V3 o, V3 d, int depth) {
  int mat = 0; float tw = d.y < -1e-4f ? -o.y / d.y : 1e9f, lim = fminf(tw, 420), t = march(o, d, lim, &mat); V3 c;
  if (t > 0) c = haze(surface(mad(o, d, t), d, t, mat), d, mat == LAMP ? 0 : t); else if (tw < 2600) { t = tw; c = haze(water(o, d, tw, depth), d, tw * 0.55f); } else { t = 1e9f; c = sky(d, 1); }
  c = steam(o, d, t, c);
  // glow round the headlamp and the lighthouse
  V3 hl = v3(OX + (NOSE + 0.1f) * DXu + 0.0f, DECK + 2.95f, OZ + (NOSE + 0.1f) * DZu), li = v3(95, 22.4f, 262); V3 q = sub(hl, o); float s = dot(q, d); if (s > 0 && s < t + 1) { float r = len(sub(q, mul(d, s))); c = add(c, mul(hexc(0xffd48a), 0.9f * expf(-r * 1.25f) + 0.10f * expf(-r * 0.32f))); }
  q = sub(li, o); s = dot(q, d); if (s > 0 && s < t + 4) { float r = len(sub(q, mul(d, s))); c = add(c, mul(hexc(0xffe6a8), 0.8f * expf(-r * 0.34f))); }
  return c;
}
/** Pelicans, as flat shapes on the picture: a body, a bill and two bent wings. */
static float bird(float x, float y, float s, float flap) {
  x /= s; y /= s; float ax = fabsf(x), w = 0.16f + flap * (ax < 0.5f ? ax : 0.5f - (ax - 0.5f) * 0.55f), wing = fabsf(y + w - 0.14f) - 0.075f * sat(1.05f - ax); float d = ax < 1.05f ? wing : 1; d = fminf(d, hypotf(x * 0.42f, y) - 0.085f); return d * s;
}

int main(int argc, char **argv) {
  if (argc < 5) return 1;
  int W = atoi(argv[2]), H = atoi(argv[3]), ss = atoi(argv[4]); Img m = img(W, H); SUN = norm(v3(-0.30f, 0.016f, 1));
  V3 along = v3(DXu, 0, DZu), chim = add(v3(OX, DECK + 4.4f, OZ), mul(along, NOSE + 1.05f));
  trail(chim, v3(DXu * 30, 7.5f, DZu * 30), 30, 0.62f, 2.7f, 0.95f, 5); trail(add(BOAT, v3(1.2f, 10.5f, 0.5f)), v3(15, 4.5f, 3), 14, 0.7f, 2.3f, 0.45f, 9);
  float half = tanf(0.40f), asp = (float)W / H; const float HOR = 0.425f;
  #pragma omp parallel for schedule(dynamic, 4)
  for (int y = 0; y < H; y++) for (int x = 0; x < W; x++) {
    V3 c = { 0, 0, 0 };
    for (int j = 0; j < ss; j++) for (int i = 0; i < ss; i++) {
      float fx = (x + (i + 0.5f) / ss) / W, fy = (y + (j + 0.5f) / ss) / H; V3 d = norm(v3((fx - 0.5f) * 2 * half * asp, (HOR - fy) * 2 * half, 1)), k = shade(CAM, d, 2);
      static const float B[][4] = { { 0.665f, 0.150f, 0.030f, 0.42f }, { 0.735f, 0.185f, 0.025f, 0.10f }, { 0.790f, 0.150f, 0.021f, 0.50f }, { 0.838f, 0.190f, 0.018f, 0.25f }, { 0.880f, 0.165f, 0.015f, 0.45f } };
      for (int b = 0; b < 5; b++) { float q = bird((fx - B[b][0]) * asp, fy - B[b][1], B[b][2], B[b][3]); k = mix3(k, hexc(0x2a2f4a), sstep(0.0012f, -0.0006f, q) * 0.9f); }
      float r = hypotf((fx - 0.5f) * 1.1f, fy - 0.45f); k = mul(k, 1 - 0.32f * sstep(0.35f, 0.85f, r)); k = tone(mul(k, 0.80f)); c = add(c, k);
    }
    float *p = PX(m, x, y); float g = (h3(x, y, 1, 77) - 0.5f) * 0.012f; p[0] = c.x / (ss * ss) + g; p[1] = c.y / (ss * ss) + g; p[2] = c.z / (ss * ss) + g; p[3] = 1;
  }
  save(m, argv[1]); return 0;
}
