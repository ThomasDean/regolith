// Renders each map's planet as a lit globe, barren and living, in the board's own coordinates: the
// map's ocean areas sit in real basins and its volcanic areas on real shields.
//   planet <map.txt> <seed> <cap: n|s|-> <living 0|1|2: 2 floods the basins too, for key art> <size> <out>
// map.txt: one line per feature, "o x y r" (ocean hex) or "v x y r" (volcano), in disc units (-1..1, y down).
//   moon <kind> <seed> <size> <out>   renders a small world for the colonies panel
#include "lib.h"
#include <omp.h>

typedef struct { float x, y, r; } Spot;
typedef struct { V3 c; float r, d; } Crater;
static Spot oc[40], vo[12]; static int no, nv;

static float basin(float x, float y, uint32_t s) {
  float wx = x + 0.10f * fbm3(v3(x * 7, y * 7, 1), 5, s), wy = y + 0.10f * fbm3(v3(x * 7, y * 7, 9), 5, s), v = 0;
  for (int i = 0; i < no; i++) { float d = hypotf(wx - oc[i].x, wy - oc[i].y) / oc[i].r; v = 1 - (1 - v) * (1 - sstep(1.35f, 0.55f, d)); }
  return v;
}

int main(int argc, char **argv) {
  if (argc < 6) return 1;
  int moon = !strcmp(argv[1], "moon");
  uint32_t seed; char cap = '-'; int living = 0, size; const char *out; const char *kind = "";
  if (moon) { kind = argv[2]; seed = atoi(argv[3]); size = atoi(argv[4]); out = argv[5]; }
  else {
    FILE *f = fopen(argv[1], "r"); char t; float x, y, r;
    if (!f) { perror(argv[1]); return 1; }
    while (fscanf(f, " %c %f %f %f", &t, &x, &y, &r) == 4) { Spot s = { x, y, r }; if (t == 'o' && no < 40) oc[no++] = s; else if (t == 'v' && nv < 12) vo[nv++] = s; }
    fclose(f);
    seed = atoi(argv[2]); cap = argv[3][0]; living = atoi(argv[4]); size = atoi(argv[5]); out = argv[6];
  }
  // surface kinds for the small worlds: base, dark and bright colours, crater density, banding
  V3 cA = hexc(0xb5623a), cB = hexc(0x6e3324), cC = hexc(0xe0a873), glow = hexc(0xff9d6a); float cr = 1, bands = 0, cracks = 0, haze = 0, rough = 1;
  if (moon) {
    struct { const char *n; uint32_t a, b, c, g; float cr, bands, cracks, haze, rough; } K[] = {
      { "callisto", 0x6b5f57, 0x3a332f, 0xb9aa9a, 0x9a8f88, 1.6f, 0, 0, 0, 1 }, { "ceres", 0x77736e, 0x4a4744, 0xd8dcdc, 0x9a9a9a, 1.4f, 0, 0, 0, 1 },
      { "enceladus", 0xdfe9ee, 0x9fbecb, 0xffffff, 0xbfe6ff, 0.3f, 0, 1, 0.1f, 0.5f }, { "europa", 0xd9cdb8, 0x9a6a4a, 0xf2ece0, 0xe8dcc8, 0.1f, 0, 1.3f, 0, 0.35f },
      { "ganymede", 0x8d8272, 0x4f463d, 0xc9c0b0, 0xa8a090, 1, 0, 0.5f, 0, 0.9f }, { "io", 0xe3c65a, 0xa8602a, 0xf4ecb8, 0xffd070, 0.2f, 0, 0, 0.15f, 0.8f },
      { "luna", 0x9a9890, 0x5c5a58, 0xd6d3c8, 0xc8c8c8, 1.7f, 0, 0, 0, 1 }, { "miranda", 0xa7adb2, 0x5d6468, 0xdfe6ea, 0xb0c0cc, 0.8f, 0, 0.9f, 0, 1.4f },
      { "pluto", 0xc49a76, 0x5a3a2c, 0xf0e2cc, 0xa8c8ff, 0.5f, 0, 0.1f, 0.25f, 0.8f }, { "titan", 0xd69a3c, 0x9a6420, 0xf0c878, 0xffb060, 0, 0.15f, 0, 1, 0.1f },
      { "triton", 0xd9c3bd, 0x8a7a80, 0xf6eee6, 0xb8d8ff, 0.2f, 0, 0.5f, 0.2f, 0.7f }, { "venus", 0xe0b873, 0xb07a3c, 0xf6e2b4, 0xffe0a0, 0, 0.8f, 0, 1, 0.1f },
      { "jupiter", 0xd8a878, 0x9a5a38, 0xf0dcc0, 0xffd0a0, 0, 1.6f, 0, 0.6f, 0.05f }, { "earth", 0x2f6db0, 0x1d4a80, 0x5f8f4a, 0x9fd0ff, 0, 0, 0, 1, 0.3f } };
    for (size_t i = 0; i < sizeof K / sizeof *K; i++) if (!strcmp(K[i].n, kind)) { cA = hexc(K[i].a); cB = hexc(K[i].b); cC = hexc(K[i].c); glow = hexc(K[i].g); cr = K[i].cr; bands = K[i].bands; cracks = K[i].cracks; haze = K[i].haze; rough = K[i].rough; }
  }
  int S = size * 2; float PAD = moon ? 1.12f : 1.10f; // disc radius 1 fills size/PAD
  Img m = img(S, S);
  float *H = malloc((size_t)S * S * sizeof(float)), *W = calloc((size_t)S * S, sizeof(float));
  Rng rg = { seed * 7919U + 5 };
  int NC = moon ? (int)(170 * cr) : 620; Crater *C = malloc(sizeof(Crater) * (NC + 1));
  for (int i = 0; i < NC; i++) {
    float z = rf(&rg, -0.1f, 1), a = rf(&rg, 0, 6.2832f), q = sqrtf(fmaxf(0, 1 - z * z)); C[i].c = v3(cosf(a) * q, sinf(a) * q, z);
    float u = rnd(&rg); C[i].r = moon ? 0.022f + 0.2f * powf(u, 7) : 0.007f + 0.085f * powf(u, 9); C[i].d = rf(&rg, 0.35f, 1);
  }
  #pragma omp parallel for schedule(dynamic, 8)
  for (int y = 0; y < S; y++) for (int x = 0; x < S; x++) {
    float u = ((x + 0.5f) / S * 2 - 1) * PAD, v = ((y + 0.5f) / S * 2 - 1) * PAD, r2 = u * u + v * v;
    float h = 0;
    if (r2 < 1.02f) {
      V3 p = v3(u, -v, sqrtf(fmaxf(0, 1 - r2)));
      V3 q = add(mul(p, 2.2f), v3(seed * 1.7f, seed * 0.9f, 0));
      V3 w = add(q, mul(v3(fbm3(q, 4, seed), fbm3(add(q, v3(5, 2, 8)), 4, seed), 0), 0.5f));
      h = 0.030f * fbm3(w, 7, seed) + 0.020f * (ridged3(mul(w, 1.7f), 6, seed + 3) - 0.4f) + 0.004f * fbm3(mul(q, 14), 4, seed + 8);
      h *= rough;
      float b = moon ? 0 : basin(u, v, seed);
      if (b > 0) h = mixf(h, -0.030f + 0.35f * h, b);
      if (!moon) {
        // a long rift valley winding across the lowlands
        float cx = v - 0.12f * sinf(u * 3.1f + seed) - 0.05f * fbm3(v3(u * 4, v * 4, 3), 4, seed + 4) - (seed % 3 ? 0.04f : -0.3f);
        h -= 0.026f * sstep(0.03f, 0.0f, fabsf(cx) - 0.012f) * sstep(0.62f, 0.3f, fabsf(u + 0.05f)) * (0.6f + 0.4f * noise3(v3(u * 30, v * 30, 1), seed));
      }
      for (int i = 0; i < NC; i++) {
        float d = dot(p, C[i].c); if (d < 1 - C[i].r * C[i].r * 1.8f) continue;
        float t = sqrtf(fmaxf(0, 2 - 2 * d)) / C[i].r, dep = C[i].r * 0.17f * C[i].d * (1 - 0.75f * b);
        h += t < 1 ? dep * (t * t * 1.35f - 1.0f) + (t > 0.72f ? dep * 0.9f * sstep(0.72f, 1, t) : 0) : dep * 1.2f * expf(-(t - 1) * 5) ;
      }
      for (int i = 0; i < nv; i++) {
        float dx = u - vo[i].x, dy = v - vo[i].y, a = atan2f(dy, dx), d = hypotf(dx, dy) / (vo[i].r * (1 + 0.10f * noise3(v3(cosf(a) * 2.5f, sinf(a) * 2.5f, i), seed)));
        if (d < 1.5f) { float cone = powf(sat(1 - d / 1.25f), 1.35f) * vo[i].r * 0.62f; float cal = 0.20f; if (d < cal) cone = powf(1 - cal / 1.25f, 1.35f) * vo[i].r * 0.62f - vo[i].r * 0.10f * sstep(cal, cal * 0.7f, d); h = mixf(h, cone + h * 0.25f + 0.0025f * fbm3(v3(u * 40, v * 40, 2), 4, seed), sstep(1.5f, 1.0f, d)); }
      }
      W[(size_t)y * S + x] = b;
    }
    H[(size_t)y * S + x] = h;
  }
  V3 L = norm(moon ? v3(-0.62f, 0.5f, 0.6f) : v3(-0.52f, 0.60f, 0.72f));
  #pragma omp parallel for schedule(dynamic, 8)
  for (int y = 0; y < S; y++) for (int x = 0; x < S; x++) {
    float u = ((x + 0.5f) / S * 2 - 1) * PAD, v = ((y + 0.5f) / S * 2 - 1) * PAD, r = hypotf(u, v);
    float *px = PX(m, x, y);
    float e = 2 * PAD / S;
    float sky = r > 1 ? expf(-(r - 1) * (moon ? 30 : 26)) : 0;
    float sunside = 0.35f + 0.65f * sat(0.5f + 0.7f * (-u * 0.55f - v * 0.6f));
    V3 atm = moon ? glow : mix3(hexc(0xf0a070), hexc(0x8fc4f0), living ? 0.85f : 0.25f);
    if (r >= 1.0f + e) { float a = sky * sunside * (moon ? 0.55f * haze : 0.75f) * sstep(PAD, PAD - 0.05f, r); px[0] = atm.x; px[1] = atm.y; px[2] = atm.z; px[3] = a; continue; }
    float z = sqrtf(fmaxf(0, 1 - r * r)); V3 n0 = v3(u, -v, z);
    int xl = x > 0 ? x - 1 : 0, xr = x < S - 1 ? x + 1 : x, yu = y > 0 ? y - 1 : 0, yd = y < S - 1 ? y + 1 : y;
    float h = H[(size_t)y * S + x], b = W[(size_t)y * S + x];
    float dx = (H[(size_t)y * S + xr] - H[(size_t)y * S + xl]) / ((xr - xl) * e), dy = (H[(size_t)yd * S + x] - H[(size_t)yu * S + x]) / ((yd - yu) * e);
    float relief = moon ? 1.0f : 1.15f;
    V3 n = norm(add(n0, v3(-dx * relief, dy * relief, 0)));
    // short shadow march across the height buffer
    float sh = 1;
    for (int k = 1; k < 26; k++) { float t = k * 1.6f; int sx = (int)(x + L.x * t * 1.5f), sy = (int)(y - L.y * t * 1.5f); if (sx < 0 || sy < 0 || sx >= S || sy >= S) break; float need = h + t * 1.5f * e * 0.62f; float dh = H[(size_t)sy * S + sx] - need; if (dh > 0) sh = fminf(sh, 1 - sat(dh * 260)); }
    V3 q = v3(u * 2.1f + seed, -v * 2.1f, z * 2.1f);
    float n1 = fbm3(q, 6, seed + 21), n2 = fbm3(mul(q, 3.1f), 5, seed + 22), n3 = fbm3(mul(q, 11), 4, seed + 23);
    V3 col = mix3(cA, cB, sstep(-0.05f, 0.38f, n1 + 0.25f * n2));
    col = mix3(col, cC, sstep(0.0f, 0.42f, -n1 * 0.7f + n2 * 0.45f + h * 9) * 0.75f);
    col = mul(col, 1 + 0.28f * n3 + h * 5.5f);
    float wet = 0, green = 0, spec = 0;
    if (moon) {
      if (bands > 0) { float bb = sinf((-v + 0.05f * fbm3(v3(u * 3, v * 8, seed), 4, seed)) * 17) * 0.5f + 0.5f + 0.35f * fbm3(v3(u * 2.5f, v * 22, 2), 4, seed + 9); col = mix3(col, mix3(cB, cC, sat(bb)), sat(bands * 0.6f)); if (!strcmp(kind, "jupiter")) { float dd = hypotf((u - 0.3f) / 0.2f, (v - 0.33f) / 0.1f); col = mix3(col, hexc(0xb04a2a), sstep(1.1f, 0.7f, dd) * 0.85f); } }
      if (cracks > 0) { float k = 1 - fabsf(noise3(add(mul(q, 2.2f), mul(v3(n1, n2, 0), 0.8f)), seed + 40)); float k2 = 1 - fabsf(noise3(add(mul(q, 4.1f), v3(n2, n1, 3)), seed + 41)); col = mix3(col, cB, sat(cracks * (sstep(0.93f, 0.995f, k) + 0.7f * sstep(0.95f, 1, k2)) * 0.8f)); }
      if (!strcmp(kind, "io")) col = mix3(col, hexc(0x3a1c10), sstep(0.62f, 0.8f, noise3(mul(q, 4.5f), seed + 50)));
      if (!strcmp(kind, "pluto")) col = mix3(col, hexc(0xf4ead8), sstep(0.42f, 0.30f, hypotf(u - 0.18f, (v - 0.2f) * 0.85f) + 0.06f * n2));
      if (!strcmp(kind, "ceres")) col = mix3(col, hexc(0xffffff), sstep(0.05f, 0.02f, hypotf(u + 0.2f, v + 0.15f)));
      if (!strcmp(kind, "earth")) { float land = sstep(0.02f, 0.08f, n1 + 0.4f * n2); col = mix3(mix3(hexc(0x1c4f92), hexc(0x2f7fb8), sat(n2 + 0.5f)), mix3(hexc(0x4f7f3a), hexc(0xb59a62), sat(n2 * 1.5f + 0.4f)), land); spec = 1 - land; float cl = sstep(0.05f, 0.4f, fbm3(v3(u * 3 + n2, v * 5, z * 2 + 7), 6, seed + 60)); col = mix3(col, v3(0.95f, 0.96f, 1), cl * 0.9f); }
    } else {
      // barren basins hold old, dark, faintly blue sediment and frost
      col = mix3(col, mix3(hexc(0x4a3f4a), hexc(0x6b5a5c), sat(n2 + 0.5f)), b * 0.72f);
      if (living) {
        wet = living == 2 ? sstep(0.42f, 0.62f, b + 0.25f * n2 + 0.1f * n3) : 0; // in play, water only shows where an ocean tile lies
        if (living == 1) col = mix3(col, hexc(0x3d5560), sstep(0.3f, 0.75f, b) * 0.6f);
        float shore = sstep(0.0f, 0.55f, b);
        green = sat(0.62f + 0.9f * n1 + 0.5f * n2 + 0.5f * shore - fmaxf(0, h) * 9) * (1 - wet);
        V3 g = mix3(hexc(0x46652c), hexc(0x7e8f3f), sat(n2 * 1.3f + 0.5f)); g = mix3(g, hexc(0x2f4d26), sat(n3 + 0.2f) * 0.6f);
        col = mix3(col, mul(g, 1 + 0.3f * n3), green * 0.9f);
        V3 sea = mix3(hexc(0x14507c), hexc(0x2f8fa8), sstep(0.95f, 0.45f, b)); col = mix3(col, sea, wet); spec = wet;
      }
      if (cap != '-') { float pole = cap == 's' ? v : -v; float at = seed % 10 == 5 ? 0.58f : 0.84f; float ic = sstep(at, at + 0.10f, pole + 0.07f * n2 + 0.05f * n1 + 0.03f * n3); col = mix3(col, hexc(0xeaf1f4), ic * (living ? 0.8f : 0.94f)); wet *= 1 - ic; }
      for (int i = 0; i < nv; i++) { float d = hypotf(u - vo[i].x, v - vo[i].y) / vo[i].r; col = mix3(col, hexc(0x5c2a1c), sstep(1.1f, 0.2f, d) * 0.5f); col = mix3(col, hexc(0x2c100c), sstep(0.17f, 0.10f, d) * 0.85f); }
    }
    if (wet > 0.01f) { V3 wn = norm(add(n0, v3(0.02f * noise3(v3(u * 90, v * 90, 1), 4), 0.02f * noise3(v3(u * 90, v * 90, 5), 4), 0))); n = norm(mix3(n, wn, wet)); }
    float nl = dot(n, L), dif = sat(nl * 0.86f + 0.14f) * mixf(0.42f, 1, sh), lim = powf(1 - z, 3);
    float ao = 1 - sat(-h * 6) * 0.25f;
    V3 c = add(mulv(col, mul(v3(1.0f, 0.93f, 0.83f), dif * 2.5f)), mulv(col, mul(v3(0.42f, 0.40f, 0.52f), 0.40f * ao)));
    if (spec > 0) { V3 hv = norm(add(L, v3(0, 0, 1))); float sp = powf(sat(dot(n, hv)), 60) * spec; c = add(c, mul(v3(1, 0.95f, 0.85f), sp * 1.1f)); }
    if (living) {
      float cl = sstep(0.10f, 0.52f, fbm3(v3(u * 2.4f + 0.7f * n1 + seed, v * 4.2f + 0.4f * n2, 4), 6, seed + 70)) * (0.25f + 0.75f * sstep(0.35f, 0.95f, r)); // clouds gather toward the limb so the map stays readable
      c = mix3(c, mul(v3(1, 0.99f, 0.97f), 0.25f + 1.5f * sat(dot(n0, L) * 0.8f + 0.2f)), cl * 0.6f);
    }
    float term = moon ? sat(dot(n0, L) * 1.5f + 0.25f) : 0.18f + 0.82f * sat(dot(n0, L) * 0.85f + 0.60f);
    c = mul(c, term);
    c = mix3(c, mul(atm, 1.5f * sunside), sat(lim * (moon ? 0.85f * haze + 0.05f : 0.72f)));
    if (moon && haze >= 1) c = mix3(c, mul(cC, term * 0.9f), 0.15f);
    c = tone(mul(c, moon ? 0.62f : 0.58f)); { float g = c.x * 0.3f + c.y * 0.59f + c.z * 0.11f; c = mix3(v3(g, g, g), c, moon ? 0.8f : 0.76f); }
    float a = sstep(1.0f + e, 1.0f - e, r);
    px[0] = c.x; px[1] = c.y; px[2] = c.z; px[3] = fmaxf(a, r > 1 ? sky * sunside * 0.75f : 0);
  }
  save(halve(m), out);
  return 0;
}
