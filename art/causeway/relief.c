// Paints Causeway's relief map of Texas: plains, canyons, mountains, limestone hills, pine woods and the
// Gulf, lit from the top left in golden light, with an engraver's lines over the paint.
//   relief <fields.bin> <piers.txt> <out.raw> <map w> <map h> <px per unit> <supersample>
// fields.bin comes from build.py, which places everything from the game's own map data: coarse grids of
// distances, terrain weights and landform strengths (the order is the enum below). This file only adds
// detail and colour, so moving a town or a river needs no change here.
#include "../lib.h"
#include <omp.h>

enum { LAND, STATE, RAIL, TOWN, RIVER, PRAIRIE, PINES, DESERT, HILLS, COAST, PEAK, RED, SCARP, CANYON, FARM, FERRY, NF };
static int gw, gh; static float gr, gm; static float *F[NF];
typedef struct { float x, y; } P2;
static P2 pier[64][2]; static int np;

// ---------- noise in the plane ----------
static inline float n2(float x, float y, uint32_t s) {
  int ix = (int)floorf(x), iy = (int)floorf(y); float fx = x - ix, fy = y - iy;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  return mixf(mixf(h3(ix, iy, 0, s), h3(ix + 1, iy, 0, s), fx), mixf(h3(ix, iy + 1, 0, s), h3(ix + 1, iy + 1, 0, s), fx), fy) * 2 - 1;
}
static inline float fb(float x, float y, int o, uint32_t s) {
  float v = 0, a = 0.5f, n = 0;
  for (int i = 0; i < o; i++) { v += a * n2(x, y, s + i * 17); n += a; a *= 0.5f; float t = x * 1.62f - y * 1.21f + 7.3f; y = x * 1.21f + y * 1.62f + 3.1f; x = t; }
  return v / n;
}
static inline float ridge(float x, float y, int o, uint32_t s) {
  float v = 0, a = 0.5f, n = 0, w = 1;
  for (int i = 0; i < o; i++) { float k = 1 - fabsf(n2(x, y, s + i * 31)); k *= k; v += a * k * w; n += a; w = sat(k * 1.5f); a *= 0.5f; float t = x * 1.65f - y * 1.18f + 5.1f; y = x * 1.18f + y * 1.65f + 9.2f; x = t; }
  return v / n;
}
static inline float smax(float a, float b, float k) { float h = sat(0.5f + 0.5f * (a - b) / k); return mixf(b, a, h) + k * h * (1 - h); }
static inline V3 rgb(uint32_t h) { return v3(((h >> 16) & 255) / 255.f, ((h >> 8) & 255) / 255.f, (h & 255) / 255.f); }
static inline float at(int f, float x, float y) {
  float u = clampf((x + gm) * gr - 0.5f, 0, gw - 1.001f), v = clampf((y + gm) * gr - 0.5f, 0, gh - 1.001f);
  int i = (int)u, j = (int)v; float a = u - i, b = v - j; const float *q = F[f] + (size_t)j * gw + i;
  return mixf(mixf(q[0], q[1], a), mixf(q[gw], q[gw + 1], a), b);
}
static inline float line(float v, float grad, float half) { return sstep(half + 0.75f, fmaxf(0, half - 0.75f), fabsf(v) / fmaxf(grad, 1e-6f)); } // half width in pixels
static inline float segd(P2 a, P2 b, float x, float y) { float dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l > 0 ? sat(((x - a.x) * dx + (y - a.y) * dy) / l) : 0; return hypotf(x - a.x - dx * t, y - a.y - dy * t); }

// ---------- shapes ----------
/** Distance inland from the drawn shore: the data's coast, roughened a little; towns and rails stay dry. */
static float shore(float x, float y) {
  float s = at(LAND, x, y); if (fabsf(s) > 4) return s;
  s += 0.34f * fb(x * 0.8f, y * 0.8f + 5, 4, 12) + 0.07f * fb(x * 4.2f, y * 4.2f, 3, 13);
  s = smax(s, 1.0f - at(TOWN, x, y) + 0.2f * n2(x * 1.7f, y * 1.7f, 15), 0.35f);
  return smax(s, 0.62f - at(RAIL, x, y), 0.25f);
}
static inline float bend(float x, float y) { return 0.26f * n2(x * 0.9f, y * 0.9f, 18) + 0.12f * n2(x * 2.6f, y * 2.6f, 19); }
/** Distance to the water of the nearest river; below zero is in it */
static float river(float x, float y) { float r = at(RIVER, x, y); return r > 3 ? r : at(RIVER, x + bend(x, y), y + bend(x + 40, y)); }

typedef struct { float w[5], red, plate, can, peak, farm, scarpDist; } Land;
static Land landAt(float x, float y) {
  Land l; float sum = 0;
  for (int k = 0; k < 5; k++) { float v = at(PRAIRIE + k, x, y); v = fmaxf(0, v + 0.16f * v * 4 * (1 - v) * fb(x * 0.55f + 20 * k, y * 0.55f, 4, 60 + k)); v = v * v * v; l.w[k] = v; sum += v; }
  for (int k = 0; k < 5; k++) l.w[k] /= sum + 1e-6f;
  float wob = 0.62f * fb(x * 0.42f, y * 0.42f, 3, 25) + 0.42f * fb(x * 1.25f, y * 1.25f, 4, 26) + 0.12f * fb(x * 4, y * 4, 3, 27);
  l.scarpDist = at(SCARP, x, y) + wob * 1.5f; l.plate = sstep(-0.16f, 0.20f, l.scarpDist);
  l.can = at(CANYON, x, y) + 0.75f * wob + 1.6f * sstep(3.2f, 1.2f, at(TOWN, x, y)) - 0.25f; l.red = sat(at(RED, x, y) + 0.25f * wob); l.peak = at(PEAK, x, y); l.farm = at(FARM, x, y);
  return l;
}
static inline float steps(float v, float n) { float q = v * n, f = floorf(q); return (f + sstep(0.55f, 0.95f, q - f)) / n; } // ledges
/** Height of the open ground, before trees and houses */
static float ground(float x, float y, float s, float r, const Land *l) {
  if (s <= 0) return 0;
  float dR = at(RAIL, x, y), t = at(TOWN, x, y), open = (0.30f + 0.70f * sstep(0.35f, 2.2f, dR)) * (0.25f + 0.75f * sstep(0.8f, 2.8f, t));
  float wx = x + 0.7f * fb(x * 0.3f, y * 0.3f, 3, 31), wy = y + 0.7f * fb(x * 0.3f + 8, y * 0.3f, 3, 32), inl = sstep(0.1f, 3, s);
  float roll = fb(wx * 0.33f, wy * 0.33f, 4, 34), h = 0.10f * sstep(0, 1.2f, s) + inl * 0.13f * (roll + 0.5f) * open;
  // high plains above the Caprock, cut by canyons with ledges
  float up = l->plate * 0.78f, cut = sstep(1.05f, 0.12f, l->can) * l->plate; up = mixf(up, 0.10f, cut); h += steps(up / 0.78f, 4) * 0.78f * inl;
  // breaks: the broken red ground under the rim
  float brk = sstep(-3.2f, -0.2f, l->scarpDist) * (1 - l->plate); h += open * brk * 0.55f * powf(ridge(wx * 0.62f, wy * 0.62f, 4, 36), 2);
  // desert mountains
  float m = ridge(wx * 0.62f + 2, wy * 0.62f, 6, 33); h += open * l->peak * (0.30f + 1.55f * m * m) * inl;
  h += open * l->w[2] * 0.16f * ridge(wx * 0.5f, wy * 0.5f, 4, 37);
  // limestone hills in low steps
  float k = ridge(wx * 0.60f + 9, wy * 0.60f, 4, 38); h += open * l->w[3] * inl * (0.08f + 0.60f * mixf(k * k, steps(k * k, 6), 0.55f));
  h += l->w[1] * 0.16f * roll * open;
  h -= (0.10f + 0.16f * l->w[3] + 0.3f * l->plate) * expf(-r * r * 1.6f) * sstep(-0.1f, 0.4f, s);
  h = (fmaxf(h, 0.02f) + 0.012f * fb(x * 3, y * 3, 3, 35) * inl);
  return h * mixf(0.10f, 1, sstep(-9.0f, -0.3f, at(STATE, x, y))); // the country beyond the line lies almost flat
}

// ---------- what stands on it ----------
static float crown(float x, float y, float cell, uint32_t s, float cover, int pine, float *tint) {
  int ix = (int)floorf(x / cell), iy = (int)floorf(y / cell); float best = 0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    int a = ix + i, b = iy + j; if (h3(a, b, 1, s) > cover) continue;
    float cx = (a + 0.5f + 0.7f * (h3(a, b, 2, s) - 0.5f)) * cell, cy = (b + 0.5f + 0.7f * (h3(a, b, 3, s) - 0.5f)) * cell, r = cell * (0.40f + 0.28f * h3(a, b, 4, s));
    float d = hypotf(x - cx, y - cy) / r; if (d < 1) { float k = (pine ? 1.25f * (1 - d) + 0.1f : sqrtf(1 - d * d)) * (0.75f + 0.5f * h3(a, b, 5, s)); if (k > best) { best = k; *tint = h3(a, b, 6, s); } }
  }
  return best;
}
static float house(float x, float y, float dens, float *tint) {
  const float cell = 0.40f; int ix = (int)floorf(x / cell), iy = (int)floorf(y / cell);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    int a = ix + i, b = iy + j; if (h3(a, b, 11, 5) > dens) continue;
    float cx = (a + 0.5f + 0.25f * (h3(a, b, 12, 5) - 0.5f)) * cell, cy = (b + 0.5f + 0.25f * (h3(a, b, 13, 5) - 0.5f)) * cell;
    float an = 0.4f * n2(cx * 0.2f, cy * 0.2f, 71) + (h3(a, b, 14, 5) > 0.5f ? 1.5708f : 0), c = cosf(an), s = sinf(an);
    float u = (x - cx) * c + (y - cy) * s, v = -(x - cx) * s + (y - cy) * c, L = 0.115f + 0.06f * h3(a, b, 15, 5), W = 0.075f + 0.025f * h3(a, b, 16, 5);
    if (fabsf(u) < L && fabsf(v) < W) { *tint = h3(a, b, 17, 5); return 0.10f + 0.08f * (1 - fabsf(v) / W); }
  }
  return 0;
}
static float patch(float x, float y, float cell, float jit, uint32_t s, int *id) {
  x /= cell; y /= cell; int ix = (int)floorf(x), iy = (int)floorf(y); float a = 9, b = 9;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    int p = ix + i, q = iy + j; float dx = fabsf(x - p - 0.5f - jit * (h3(p, q, 1, s) - 0.5f)), dy = fabsf(y - q - 0.5f - jit * (h3(p, q, 2, s) - 0.5f)), d = fmaxf(dx, dy) * 0.8f + (dx + dy) * 0.2f;
    if (d < a) { b = a; a = d; *id = (int)(hash32((uint32_t)p * 7919U + (uint32_t)q * 104729U + s) & 0xffff); } else if (d < b) b = d;
  }
  return (b - a) * cell;
}
static inline void frame(float x, float y, float *u, float *v) { float a = -0.12f + 0.25f * fb(x * 0.05f, y * 0.05f, 2, 81), wx = x + 0.12f * n2(x * 0.5f, y * 0.5f, 82), wy = y + 0.12f * n2(x * 0.5f + 9, y * 0.5f, 83); *u = wx * cosf(a) + wy * sinf(a); *v = -wx * sinf(a) + wy * cosf(a); }

typedef struct { float field, pine, oak, scrub, rock, beach, marsh; } Cover;
static Cover coverAt(float x, float y, float s, float r, float slope, const Land *l) {
  Cover c = { 0 }; float dR = at(RAIL, x, y), t = at(TOWN, x, y), g = fb(x * 0.4f, y * 0.4f, 4, 61), e = fb(x * 1.6f, y * 1.6f, 3, 62);
  float clear = sstep(0.32f, 0.62f, dR + 0.15f * e) * sstep(1.0f, 1.7f, t + 0.3f * e) * sstep(0.02f, 0.2f, r);
  c.rock = sstep(0.85f, 1.7f, slope + 0.3f * e);
  c.beach = sstep(0.42f, 0.12f, s + 0.16f * e); c.marsh = l->w[4] * sstep(3.4f, 0.8f, s + 1.1f * g) * (1 - c.beach) * sstep(0.8f, 1.8f, t);
  c.field = sat(l->farm + 0.5f * g) * (l->w[0] * 1.2f + l->w[4] * 0.45f + l->w[1] * 0.10f) * sstep(0.7f, 0.35f, slope) * (1 - c.beach) * (1 - c.marsh) * sstep(0.12f, 0.4f, r); c.field = sstep(0.34f, 0.44f, c.field);
  c.pine = l->w[1] * sstep(-0.42f, -0.12f, g) * clear * (1 - c.rock);
  float bank = expf(-r * r * 2.2f) * (0.7f - 0.25f * l->w[2]);
  c.oak = (l->w[3] * (0.16f + 0.55f * sstep(-0.05f, 0.35f, g + 0.3f * e)) + l->w[0] * (0.34f * sstep(0.12f, 0.4f, g) * (1 - c.field) * (1 - 0.8f * l->plate)) + l->w[4] * 0.18f * sstep(0.1f, 0.4f, g) + bank) * clear * (1 - c.rock) * (1 - c.beach) * (1 - c.marsh);
  c.scrub = (l->w[2] * 0.42f + l->red * 0.22f * (1 - l->plate) * l->w[0]) * (0.5f + 0.5f * e + 0.3f) * sstep(0.2f, 0.4f, dR) * sstep(0.9f, 1.5f, t) * (1 - c.beach);
  return c;
}

static V3 deep(float d) {
  static const float a[] = { 0, 0.35f, 1.1f, 2.6f, 5.5f, 11, 22 }; static const uint32_t c[] = { 0xe0e2bb, 0xc0dcbf, 0x97cbb9, 0x6fb4ae, 0x539ea3, 0x438a97, 0x3a7a8b };
  for (int i = 1; i < 7; i++) if (d < a[i]) return mix3(rgb(c[i - 1]), rgb(c[i]), sat((d - a[i - 1]) / (a[i] - a[i - 1])));
  return rgb(c[6]);
}

int main(int argc, char **argv) {
  if (argc < 8) return 1;
  FILE *f = fopen(argv[1], "rb"); if (!f) { perror(argv[1]); return 1; }
  int32_t hd[2]; float gp[2]; if (fread(hd, 4, 2, f) != 2 || fread(gp, 4, 2, f) != 2) return 2; gw = hd[0]; gh = hd[1]; gr = gp[0]; gm = gp[1];
  for (int k = 0; k < NF; k++) { F[k] = malloc(sizeof(float) * gw * gh); if (fread(F[k], 4, (size_t)gw * gh, f) != (size_t)gw * gh) return 2; }
  fclose(f);
  if ((f = fopen(argv[2], "r"))) { while (np < 64 && fscanf(f, "%f %f %f %f", &pier[np][0].x, &pier[np][0].y, &pier[np][1].x, &pier[np][1].y) == 4) np++; fclose(f); }
  float mw = atof(argv[4]), mh = atof(argv[5]); int ppu = atoi(argv[6]), ss = atoi(argv[7]), K = ppu * ss, W = (int)(mw * K), H = (int)(mh * K), w = (int)(mw * ppu), h = (int)(mh * ppu);
  float px = 1.f / K, lw = ss * ppu / 32.f; size_t N = (size_t)W * H;
  float *S = malloc(N * 4), *G = malloc(N * 4), *Z = malloc(N * 4), *R = malloc(N * 4);
  #pragma omp parallel for schedule(dynamic, 16)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    size_t o = (size_t)j * W + i; float x = (i + 0.5f) * px, y = (j + 0.5f) * px, s = shore(x, y), r = river(x, y); Land l = landAt(x, y);
    S[o] = s; R[o] = r; G[o] = ground(x, y, s, r, &l);
  }
  #define DX(g) ((g[(size_t)j * W + b] - g[(size_t)j * W + a]) / (b - a))
  #define DY(g) ((g[(size_t)d * W + i] - g[(size_t)c * W + i]) / (d - c))
  #define NEAR int a = i > 0 ? i - 1 : 0, b = i < W - 1 ? i + 1 : i, c = j > 0 ? j - 1 : 0, d = j < H - 1 ? j + 1 : j
  #pragma omp parallel for schedule(dynamic, 16)
  for (int j = 0; j < H; j++) for (int i = 0; i < W; i++) {
    size_t o = (size_t)j * W + i; float x = (i + 0.5f) * px, y = (j + 0.5f) * px, s = S[o], z = G[o];
    if (s > 0 && at(STATE, x, y) > -1.5f) {
      NEAR; Land l = landAt(x, y); Cover cv = coverAt(x, y, s, R[o], hypotf(DX(G), DY(G)) * K, &l); float q, t = at(TOWN, x, y), hs = 0, k;
      if (t < 2.7f && s > 0.2f && R[o] > 0.05f && at(RAIL, x, y) > 0.30f) hs = house(x, y, 0.88f * sstep(2.7f, 0.9f, t), &q);
      if (hs > 0) z += hs;
      else {
        if (cv.pine > 0.02f) z += 0.20f * crown(x, y, 0.25f, 7, cv.pine * 1.15f, 1, &q);
        if (cv.oak > 0.02f && (k = crown(x, y, 0.21f, 8, cv.oak, 0, &q)) > 0) z += 0.10f * k;
        if (cv.scrub > 0.02f && (k = crown(x, y, 0.17f, 9, cv.scrub, 0, &q)) > 0) z += 0.035f * k;
        z += cv.rock * 0.09f * ridge(x * 2.3f, y * 2.3f, 3, 66);
      }
    }
    for (int p = 0; p < np; p++) if (segd(pier[p][0], pier[p][1], x, y) < 0.10f) z = fmaxf(z, 0.16f);
    Z[o] = z;
  }
  uint8_t *out = malloc((size_t)w * h * 4);
  V3 Lt = norm(v3(-0.66f, -0.50f, 0.56f)), ink = rgb(0x33302c), sepia = rgb(0x5b3f28);
  #pragma omp parallel for schedule(dynamic, 4)
  for (int oy = 0; oy < h; oy++) for (int ox = 0; ox < w; ox++) {
    V3 acc = { 0, 0, 0 };
    for (int sj = 0; sj < ss; sj++) for (int si = 0; si < ss; si++) {
      int i = ox * ss + si, j = oy * ss + sj; size_t o = (size_t)j * W + i; float x = (i + 0.5f) * px, y = (j + 0.5f) * px; NEAR;
      float s = S[o], z = Z[o], r = R[o], ds = hypotf(DX(S), DY(S)), st = at(STATE, x, y) + 0.05f * n2(x * 2, y * 2, 17);
      V3 n = norm(v3(-DX(Z) * K * 0.80f, -DY(Z) * K * 0.80f, 1)); float dif = dot(n, Lt), sh = 1;
      for (int k = 1; k < 34; k++) { float q = k * 0.036f * (1 + k * 0.04f); int xx = (int)(i + Lt.x * q * K), yy = (int)(j + Lt.y * q * K); if (xx < 0 || yy < 0 || xx >= W || yy >= H) break; float over = Z[(size_t)yy * W + xx] - z - q * 0.66f; if (over > 0) sh = fminf(sh, 1 - sat(over * 10)); }
      V3 light = add(mul(v3(1.02f, 0.97f, 0.86f), 1.12f * sat(dif) * mixf(0.30f, 1, sh)), v3(0.37f, 0.385f, 0.43f)); // gold sun, cool sky
      float grain = fb(x * 5.5f, y * 5.5f, 3, 91), wash = fb(x * 0.35f, y * 0.35f, 4, 92), fine = n2(x * 23, y * 23, 93), wide = fb(x * 0.09f, y * 0.09f, 3, 90);
      V3 col;
      if (s > 0) {
        Land l = landAt(x, y); float g = G[o], sl = hypotf(DX(G), DY(G)) * K; Cover cv = coverAt(x, y, s, r, sl, &l); float t = at(TOWN, x, y), dR = at(RAIL, x, y), q = 0, v01 = sat(0.5f + 0.9f * wash);
        V3 pr = mix3(rgb(0xc9bd78), rgb(0xb2b56c), sat(0.5f + 1.1f * wash)); pr = mix3(pr, rgb(0xd9c68b), l.plate * 0.75f); pr = mix3(pr, rgb(0xc4875d), l.red * (1 - l.plate) * 0.72f);
        V3 pi = mix3(rgb(0x7f9558), rgb(0x99a463), v01), de = mix3(rgb(0xdab984), rgb(0xcf9f73), sat(0.5f + 1.2f * wash)), hi = mix3(rgb(0xc6c18e), rgb(0xadb473), sat(0.45f + 1.1f * wash)), co = mix3(rgb(0xb9bd7c), rgb(0xcbc48c), v01);
        col = add(add(mul(pr, l.w[0]), mul(pi, l.w[1])), add(mul(de, l.w[2]), add(mul(hi, l.w[3]), mul(co, l.w[4]))));
        col = mix3(col, rgb(0xb98f72), sstep(0.5f, 1.8f, g) * l.peak * 0.65f);
        float gorge = sstep(1.15f, 0.55f, l.can) * l.plate, cap = sstep(-2.6f, -0.1f, l.scarpDist) * (1 - l.plate) * sat(l.red * 1.3f); // red earth in the canyons and under the rim
        col = mix3(col, mix3(rgb(0xc56a43), rgb(0xd98e5c), v01), fmaxf(gorge * 0.92f, cap * 0.55f)); cv.field *= 1 - gorge; cv.rock *= 0.55f + 0.45f * sat(l.peak + l.red + l.w[3] + l.plate);
        // grass, brushed one way
        float bl = n2(x * 5 + 2 * n2(x * 0.7f, y * 0.7f, 101), y * 15, 102); col = mul(col, 1 + 0.045f * bl * (1 - cv.pine));
        if (cv.field > 0.01f) {
          float u, v; int id; frame(x, y, &u, &v); float big = l.plate > 0.5f ? 1.9f : 1.15f, e = patch(u, v, big, l.plate > 0.5f ? 0.45f : 0.62f, 84, &id);
          static const uint32_t fa[] = { 0xd5c37c, 0xa9b066, 0x8f7a5c, 0xc6b56e, 0xb9bd74, 0x9aa862, 0xa58d66, 0xdccb8c }, fp[] = { 0xe0cd90, 0xd1c284, 0xbdbd7a, 0xd9bf86, 0xe3d49c, 0xcab581, 0xb3b877, 0xd6c78d };
          V3 fc = rgb((l.plate > 0.5f ? fp : fa)[id & 7]); float run = (id >> 4 & 1) ? u : v; if (id >> 5 & 1) fc = mul(fc, 1 + 0.05f * sinf(run * 6.2832f * 6));
          fc = mix3(fc, rgb(l.plate > 0.5f ? 0xb79f68 : 0x71804a), sstep(0.060f, 0.022f, e) * 0.65f); col = mix3(col, fc, cv.field * 0.92f);
        }
        if (cv.rock > 0) { // ledges of red or pale stone
          float band = sinf((g * 34 + 1.4f * grain)) * 0.5f + 0.5f; V3 red = mix3(rgb(0xb84f30), rgb(0xe79a62), band), pale = mix3(rgb(0xb7ab8a), rgb(0xe3d9b8), band), tan = mix3(rgb(0x9d7a62), rgb(0xcfa988), band);
          V3 rk = mix3(mix3(tan, pale, sat(l.w[3] * 1.5f)), red, sat(fmaxf(l.red * 1.5f, gorge))); col = mix3(col, rk, cv.rock * 0.92f); light = add(light, mul(v3(0.24f, 0.10f, 0.04f), cv.rock * sat(l.red * 1.5f)));
        }
        if (cv.marsh > 0) {
          V3 m = mix3(rgb(0xa9ad68), rgb(0xbfae72), sat(0.5f + 1.3f * fb(x * 0.9f, y * 0.9f, 3, 95))); float wx = x + 0.4f * n2(x * 1.2f, y * 1.2f, 96), wy = y + 0.4f * n2(x * 1.2f + 7, y * 1.2f, 97);
          float cr = fmaxf(sstep(0.86f, 0.94f, 1 - fabsf(n2(wx * 1.5f, wy * 1.5f, 98))), sstep(0.38f, 0.46f, fb(x * 1.1f + 30, y * 1.1f, 3, 99))); m = mix3(m, rgb(0x8fc2b4), cr * 0.9f); col = mix3(col, m, cv.marsh);
        }
        col = mix3(col, mix3(rgb(0xf1e2b4), rgb(0xe2ca92), sat(0.5f + grain)), cv.beach);
        col = mix3(col, rgb(0x97a45e), 0.45f * expf(-r * r * 2.4f) * (1 - cv.beach) * (1 - 0.35f * l.w[2])); // green along the rivers
        float k;
        if (cv.pine > 0.02f) { col = mix3(col, rgb(0x5b7044), sat(cv.pine) * 0.8f); if ((k = crown(x, y, 0.25f, 7, cv.pine * 1.15f, 1, &q)) > 0) col = mix3(rgb(0x5a7a4a), rgb(0x8ba05c), q * 0.75f + 0.25f * k); }
        if (cv.oak > 0.02f && crown(x, y, 0.21f, 8, cv.oak, 0, &q) > 0) col = mix3(rgb(0x7b8c52), rgb(0xa0a363), q);
        if (cv.scrub > 0.02f && crown(x, y, 0.17f, 9, cv.scrub, 0, &q) > 0) col = mix3(rgb(0x8c8a58), rgb(0xa79a62), q);
        if (t < 2.7f) {
          col = mix3(col, rgb(0xd9c7a0), sstep(2.0f, 0.5f, t + 0.35f * grain) * 0.75f);
          if (s > 0.2f && r > 0.05f && dR > 0.30f && house(x, y, 0.88f * sstep(2.7f, 0.9f, t), &q) > 0) { static const uint32_t rc[] = { 0xb9694c, 0x8a8c90, 0xc98a62, 0x9a7562, 0xd8c8a8 }; col = rgb(rc[(int)(q * 4.99f)]); }
        }
        if (r < 0) { // river water
          V3 rv = mix3(rgb(0x79b3a9), rgb(0x4f979c), sstep(0, -0.16f, r)); rv = mix3(rv, rgb(0xc0906a), l.red * 0.35f); col = mix3(rv, col, sstep(-0.02f, 0.0f, r)); light = mix3(light, v3(1, 1, 1), 0.8f);
        }
        col = mulv(col, light); col = mul(col, 1 + 0.045f * grain + 0.03f * fine + 0.05f * wide);
        col = mix3(col, sepia, line(r, hypotf(DX(R), DY(R)), 0.45f * lw) * 0.55f);
        // quiet contour lines, then ink
        float ct = g / 0.30f, cf = ct - floorf(ct + 0.5f), cg = hypotf(DX(G), DY(G)) / 0.30f; if (g > 0.25f && cv.pine < 0.3f) col = mix3(col, sepia, line(cf, cg, 0.32f * lw) * 0.15f * sstep(0.015f, 0.08f, cg / lw) * sstep(1.2f, 2.4f, t));
        // beyond the state line the paint gives way to chart paper
        float off = sstep(0.05f, -2.6f, st + 0.5f * fb(x * 0.7f, y * 0.7f, 3, 103)); float lum = sat(dif) * mixf(0.5f, 1, sh); V3 paper = mul(rgb(0xeadfc3), 0.80f + 0.26f * lum); paper = mix3(paper, mulv(col, rgb(0xf4e8cc)), 0.16f); if (r < 0) paper = mix3(paper, rgb(0x9cbcb2), 0.7f);
        col = mix3(col, paper, off * 0.93f);
        if (st < 0.62f && st > -0.6f) { float band = sstep(0.62f, 0.42f, st) * sstep(-0.02f, 0.03f, st); col = mix3(col, mulv(col, rgb(0xe9a184)), band * 0.42f); // the state line: a tinted edge and a ruled dash
          float dash = sstep(-0.2f, 0.1f, sinf((x * 0.83f - y * 0.97f) * 9 + 3 * n2(x * 0.3f, y * 0.3f, 104))); col = mix3(col, ink, sstep(0.055f, 0.030f, fabsf(st)) * dash * 0.72f); }
        col = mix3(col, ink, line(s, ds, 0.85f * lw) * 0.85f);
      } else {
        float off = -s, sw = fb(x * 0.7f + y * 0.35f, y * 1.9f - x * 0.6f, 4, 114); col = deep(off + 0.55f * fb(x * 0.45f, y * 0.45f, 3, 115) * sstep(0.3f, 2, off) + 0.25f * wash * off * 0.4f);
        col = mul(col, 1 + 0.035f * sw * sstep(0.5f, 3, off) + 0.018f * grain);
        // the sun lies across the Gulf in long soft bars
        float gl = sstep(-0.10f, 0.95f, n2(x * 0.8f + y * 0.4f, y * 4.5f - x * 1.4f, 116) + 0.45f * n2(x * 2.6f, y * 11 - x * 3.4f, 117)); float glade = expf(-powf((x * 0.80f + y * 0.60f - mw * 1.18f) / 11.0f, 2)); col = mix3(col, rgb(0xf5e6bd), glade * (0.15f + 0.17f * gl) * sstep(0.8f, 3, off)); col = mix3(col, rgb(0xd9ecdc), gl * 0.05f * sstep(1, 3, off));
        float fe = at(FERRY, x, y); col = mix3(col, rgb(0xdff0e2), 0.18f * sstep(0.95f, 0.25f, fe) * sstep(0.2f, 1, off));
        col = mul(col, mixf(0.80f, 1, sh)); col = mix3(col, rgb(0xfbf4da), sstep(0.13f, 0.05f, off) * 0.65f);
        static const float w0[] = { 0.24f, 0.50f, 0.82f, 1.20f, 1.66f, 2.20f }; for (int k = 0; k < 6; k++) col = mix3(col, rgb(0x2f5f66), line(off - w0[k], ds, (0.62f - 0.05f * k) * lw) * (0.46f - 0.065f * k));
        col = mix3(col, ink, line(s, ds, 0.85f * lw) * 0.85f);
      }
      for (int p = 0; p < np; p++) { float pd = segd(pier[p][0], pier[p][1], x, y); if (pd < 0.12f) col = pd > 0.082f ? ink : mul(rgb(0xd2bf97), 1 + 0.06f * grain); else if (s <= 0 && segd(pier[p][0], pier[p][1], x - 0.06f, y - 0.06f) < 0.12f) col = mul(col, 0.78f); }
      col = mulv(mul(col, 1 + 0.016f * fine + 0.012f * n2(x * 2.2f, y * 38, 121)), v3(1.0f, 0.988f, 0.955f)); // paper
      acc.x += sat(col.x); acc.y += sat(col.y); acc.z += sat(col.z);
    }
    uint8_t *p = out + ((size_t)oy * w + ox) * 4; float k = 255.f / (ss * ss); p[0] = (uint8_t)(acc.x * k + 0.5f); p[1] = (uint8_t)(acc.y * k + 0.5f); p[2] = (uint8_t)(acc.z * k + 0.5f); p[3] = 255;
  }
  f = fopen(argv[3], "wb"); if (!f) { perror(argv[3]); return 1; }
  int32_t oh[2] = { w, h }; fwrite(oh, 4, 2, f); fwrite(out, 1, (size_t)w * h * 4, f); fclose(f);
  return 0;
}
