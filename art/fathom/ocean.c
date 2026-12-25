// Paints Fathom's ocean: one tall picture behind the three dive sites. Kelp forest on the left,
// coral reef in the middle, open water on the right; bright at the surface, black at the bottom.
// Also paints the wide menu picture. Everything is original and built from noise and simple shapes.
//   ocean board|hero <seed> <width> <height> <out.raw>
#include "../lib.h"
static int W, HH, HERO; static uint32_t SD; static Img I;
static float AS; // height / width
#define C(h) hexc(h)
static float n2(float x, float y, int o, int s) { return fbm3(v3(x, y, s * 7.3f), o, SD + s); }

/** water colour at depth d (0 surface, 1 bottom) */
static V3 water(float d, float x) {
  static const uint32_t K[] = { 0x8fe6e0, 0x35b3bf, 0x1c86a0, 0x155f86, 0x0f416a, 0x0a2849, 0x06152c, 0x030918 }; float t = sat(d) * 7; int i = (int)t; if (i > 6) i = 6; V3 c = mix3(C(K[i]), C(K[i + 1]), t - i);
  V3 green = v3(c.x * 0.75f, c.y * 0.92f, c.z * 0.62f), blue = v3(c.x * 0.72f, c.y * 0.88f, c.z * 1.22f); float g = sstep(0.42f, 0.05f, x) * (1 - 0.6f * d), b = sstep(0.60f, 0.95f, x) * (1 - 0.5f * d); return mix3(mix3(c, green, g * 0.75f), blue, b * 0.85f);
}
static void put(int x, int y, V3 c, float a) { if (x < 0 || y < 0 || x >= W || y >= HH || a <= 0) return; float *p = PX(I, x, y); a = sat(a); for (int k = 0; k < 3; k++) p[k] = mixf(p[k], (&c.x)[k], a); }
static void addl(int x, int y, V3 c) { if (x < 0 || y < 0 || x >= W || y >= HH) return; float *p = PX(I, x, y); p[0] += c.x; p[1] += c.y; p[2] += c.z; }
static float light(float d) { return HERO ? 0.98f * expf(-d * 0.45f) : expf(-d * 2.7f); } // how much sun is left
/** a colour seen through the water: further back and deeper means closer to the water's own colour */
static V3 through(V3 c, float d, float far, float x) { float l = 0.10f + 1.05f * light(d); V3 k = v3(c.x * l * (1 - 0.55f * sat(d * 1.6f)), c.y * l, c.z * l * 1.05f); return mix3(k, water(d + 0.02f, x), sat(far)); }

static void blob(float cx, float cy, float rx, float ry, V3 c, V3 hi, float far, float rough, int sd, int tex) { // a lit lump, for rock and coral
  int x0 = (int)(cx - rx * 1.3f), x1 = (int)(cx + rx * 1.3f), y0 = (int)(cy - ry * 1.3f), y1 = (int)(cy + ry * 1.3f);
  #pragma omp parallel for
  for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
    float u = (x - cx) / rx, v = (y - cy) / ry, a = atan2f(v, u), r = hypotf(u, v) * (1 + rough * fbm3(v3(cosf(a) * 1.7f + sd, sinf(a) * 1.7f, sd * 0.7f), 4, SD)); float al = 1 - sstep(1 - 2.2f / fminf(rx, ry), 1, r); if (al <= 0) continue;
    float nz = sqrtf(fmaxf(0, 1 - r * r)); float l = sat(-v * 0.62f - u * 0.22f + nz * 0.45f); float t = 1;
    if (tex == 1) t = 0.72f + 0.5f * powf(fabsf(noise3(v3(x * 26.f / W + 9 * n2(x * 6.f / W, y * 6.f / W, 2, 3), y * 26.f / W, sd), SD)), 0.6f); // brain coral
    if (tex == 2) { float k = noise3(v3(x * 60.f / W, y * 60.f / W, sd), SD + 5); t = 0.80f + 0.42f * k; }
    if (tex == 3) t = 0.78f + 0.5f * fbm3(v3(x * 22.f / W, y * 22.f / W, sd), 5, SD + 8);
    V3 k = mul(mix3(c, hi, l), t * (0.42f + 0.95f * l)); put(x, y, through(k, (float)y / HH, far, (float)x / W), al);
  }
}
static void stroke(float x0, float y0, float x1, float y1, float r0, float r1, V3 c, float far, float lit) {
  float r = fmaxf(r0, r1) + 1; int a = (int)(fminf(x0, x1) - r), b = (int)(fmaxf(x0, x1) + r), e = (int)(fminf(y0, y1) - r), f = (int)(fmaxf(y0, y1) + r); float dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy + 1e-6f;
  for (int y = e; y <= f; y++) for (int x = a; x <= b; x++) { float t = sat(((x - x0) * dx + (y - y0) * dy) / L2), rr = mixf(r0, r1, t), qx = x - x0 - dx * t, qy = y - y0 - dy * t, d = hypotf(qx, qy); float al = sat(rr - d + 0.5f); if (al <= 0) continue; float l = 0.62f + 0.42f * sat(-(qx * 0.4f + qy * 0.9f) / fmaxf(rr, 0.5f)) * lit + 0.12f * lit; put(x, y, through(mul(c, l), (float)y / HH, far, (float)x / W), al); }
}
static void branch(Rng *r, float x, float y, float ang, float len, float rad, int depth, V3 c, V3 tip, float far) {
  float nx = x + cosf(ang) * len, ny = y - sinf(ang) * len; stroke(x, y, nx, ny, rad, rad * 0.78f, mix3(tip, c, depth / 4.f), far, 1); if (!depth) { stroke(nx, ny, nx + 0.1f, ny, rad * 0.85f, rad * 0.85f, tip, far, 1); return; } int n = 2 + (rnd(r) < 0.35f); for (int i = 0; i < n; i++) branch(r, nx, ny, ang + rf(r, -0.62f, 0.62f), len * rf(r, 0.66f, 0.90f), rad * 0.76f, depth - 1, c, tip, far);
}
static void seafan(Rng *r, float x, float y, float s, V3 c, float far) { for (int i = 0; i < 26; i++) { float a = 1.5708f + (i / 25.f - 0.5f) * 2.3f + rf(r, -0.04f, 0.04f), px = x, py = y, L = s * (0.72f + 0.28f * sinf((i / 25.f) * 3.14159f)) * rf(r, 0.86f, 1.06f); for (int k = 0; k < 9; k++) { float b = a + 0.13f * sinf(k * 1.4f + i); float nx = px + cosf(b) * L / 9, ny = py - sinf(b) * L / 9; stroke(px, py, nx, ny, s * 0.016f * (1 - k * 0.07f), s * 0.014f * (1 - k * 0.08f), c, far, 0.8f); if (k > 1 && k % 2) stroke(nx, ny, nx + cosf(b + 1.0f) * s * 0.07f, ny - sinf(b + 1.0f) * s * 0.07f, s * 0.010f, s * 0.006f, c, far, 0.6f); px = nx; py = ny; } } }
static void sponge(Rng *r, float x, float y, float s, V3 c, float far) { int n = ri(r, 2, 4); for (int i = 0; i < n; i++) { float h = s * rf(r, 0.6f, 1.1f), xx = x + (i - n / 2.f) * s * 0.42f, lean = rf(r, -0.12f, 0.12f) * h, w = s * rf(r, 0.17f, 0.23f); stroke(xx, y, xx + lean, y - h, w * 0.8f, w, c, far, 1); float ex = xx + lean, ey = y - h - w * 0.55f; blob(ex, ey, w * 0.92f, w * 0.40f, mul(c, 0.12f), mul(c, 0.25f), far, 0, 1, 0); } }
static void kelp(Rng *r, float x, float y0, float y1, float s, V3 c, float far) { // one plant: a stalk with blades and little floats
  float px = x, py = y0, ph = rnd(r) * 6.28f, am = s * rf(r, 0.8f, 1.7f); int n = (int)((y0 - y1) / (s * 0.42f)); if (n < 6) n = 6;
  for (int i = 1; i <= n; i++) { float t = (float)i / n, ny = mixf(y0, y1, t), nx = x + am * sinf(ph + t * 5.2f) * (0.3f + t) + am * 1.4f * t * t; stroke(px, py, nx, ny, s * 0.055f, s * 0.05f, mul(c, 0.8f), far, 0.8f);
    if (i % 1 == 0) { int sd = i & 1 ? 1 : -1; float L = s * rf(r, 1.05f, 1.7f), a = rf(r, 0.10f, 0.75f), bx = nx, by = ny, w = s * rf(r, 0.15f, 0.22f); V3 k = mix3(c, C(0xe0d060), rnd(r) * 0.45f); blob(nx + sd * s * 0.10f, ny, s * 0.09f, s * 0.12f, mul(k, 0.8f), k, far, 0, 1, 0); for (int q = 0; q < 9; q++) { float tt = q / 8.f, aa = a + 0.55f * sinf(tt * 4.5f + i * 1.3f) - tt * 0.5f; float ex = bx + sd * cosf(aa) * L / 9, ey = by - sinf(aa) * L / 9; float ww = w * sinf(3.14159f * powf(sat(tt * 0.86f + 0.10f), 0.62f)); stroke(bx, by, ex, ey, ww, ww * 0.95f, mul(k, 0.80f + 0.30f * sinf(tt * 7 + i)), far, 0.7f); bx = ex; by = ey; } }
    px = nx; py = ny; }
}
static void shelf(float x0, float x1, float y, float th, float far, V3 c, int sd, float weedy) { // a ledge of rock reaching across, with a rough underside
  int a = (int)(x0 * W), b = (int)(x1 * W);
  #pragma omp parallel for
  for (int x = a; x < b; x++) { if (x < 0 || x >= W) continue; float u = (float)x / W, e = sstep(x0, x0 + 0.07f, u) * (1 - sstep(x1 - 0.07f, x1, u)); if (x0 < 0) e = 1 - sstep(x1 - 0.07f, x1, u); if (x1 > 1) e = sstep(x0, x0 + 0.07f, u); float top = (y + 0.012f * n2(u * 7, sd, 4, sd) + 0.02f * (1 - e)) * HH, bot = top + th * HH * e * (0.65f + 0.7f * (0.5f + n2(u * 9, sd + 3, 4, sd + 1))); for (int yy = (int)top; yy <= (int)bot; yy++) { if (yy < 0 || yy >= HH) continue; float v = (yy - top) / fmaxf(1, bot - top), l = expf(-v * 4.5f), r = fbm3(v3(u * 34, (float)yy / W * 40, sd), 5, SD), cr = ridged3(v3(u * 16, (float)yy / W * 22, sd), 4, SD + 2); V3 k = mul(mix3(c, C(0x9a8f7a), l * 0.5f), (0.20f + 0.85f * l) * (1 + 0.55f * r) * (0.62f + 0.6f * cr)); if (weedy > 0) k = mix3(k, mul(C(0x7aa04a), 0.4f + l), weedy * l * sat(0.5f + r * 2)); put(x, yy, through(k, (float)yy / HH, far, u), sat(yy - top) * sat(bot - yy)); } }
}
static void wall(int side, float reach, float far, V3 c, int sd, float from) { // a rock wall down one side of a site
  #pragma omp parallel for
  for (int y = 0; y < HH; y++) { float d = (float)y / HH; if (d < from) continue; float k = sstep(from, from + 0.12f, d), edge = reach * k * (0.55f + 0.9f * (0.5f + n2(d * 7 * AS * 0.7f, sd, 5, sd))); int n = (int)(edge * W); for (int i = 0; i < n; i++) { int x = side < 0 ? i : W - 1 - i; float u = (float)i / fmaxf(1, n), r = fbm3(v3(x * 30.f / W, y * 30.f / W, sd), 5, SD), cr = ridged3(v3(x * 13.f / W, y * 13.f / W, sd), 5, SD + 1); V3 q = mul(c, (0.35f + 0.8f * cr) * (0.45f + 0.75f * sstep(0.2f, 1, u)) * (1 + 0.5f * r)); put(x, y, through(q, d, far, (float)x / W), sat((n - i) * 0.6f)); } }
}

static const uint32_t CORAL[] = { 0xf0705a, 0xf4a23c, 0xe85a9a, 0xb06ae0, 0xf6d05a, 0x58c8b0, 0xf08a6a, 0x8a6af0 };
static void spire(float cx, float half, float from, float to, float far, V3 c, int sd) { // the reef's own rock, a crag rising through the middle of the picture
  #pragma omp parallel for
  for (int y = 0; y < HH; y++) { float d = (float)y / HH; if (d < from || d > to) continue; float k = powf(sstep(from - 0.02f, from + 0.13f, d), 0.55f) * (1 - 0.35f * sstep(to - 0.25f, to, d)); float a = cx - half * k * (0.62f + 0.75f * (0.5f + n2(d * 9, sd, 5, sd))), b = cx + half * k * (0.62f + 0.75f * (0.5f + n2(d * 9, sd + 9, 5, sd + 1))); for (int x = (int)(a * W); x <= (int)(b * W); x++) { if (x < 0 || x >= W) continue; float u = ((float)x / W - a) / fmaxf(1e-4f, b - a), r = fbm3(v3(x * 26.f / W, y * 26.f / W, sd), 5, SD), cr = ridged3(v3(x * 12.f / W, y * 15.f / W, sd), 5, SD + 1); V3 q = mix3(mul(c, 0.7f), C(0xb58a7a), sat(r + 0.2f) * 0.5f); q = mix3(q, C(CORAL[(int)(sat(0.5f + 0.9f * noise3(v3(x * 17.f / W, y * 17.f / W, 9), SD)) * 7.99f)]), 0.34f * sstep(0.10f, 0.40f, fbm3(v3(x * 60.f / W, y * 60.f / W, 4), 3, SD + 4))); q = mul(q, (0.30f + 0.95f * cr) * (0.55f + 0.7f * sinf(3.14159f * powf(sat(u), 0.8f))) * (1 + 0.5f * r)); put(x, y, through(q, d, far, (float)x / W), sat(((float)x - a * W) * 0.6f) * sat((b * W - x) * 0.6f)); } }
}
static void sea(void) {
  #pragma omp parallel for
  for (int y = 0; y < HH; y++) for (int x = 0; x < W; x++) {
    float u = (float)x / W, d = (float)y / HH, *p = PX(I, x, y); p[3] = 1; V3 c = water(d + 0.05f * n2(u * 2.2f, d * 3.2f * AS, 4, 1), u); c = mul(c, 0.85f + 0.28f * n2(u * 3, d * 9 * AS * 0.7f, 5, 2) + 0.05f);
    // sunbeams lean in from the upper left and die with depth
    float sl = u + d * AS * 0.30f, ray = 0; for (int i = 0; i < 3; i++) ray += powf(sat(0.5f + 0.62f * noise3(v3(sl * (4.5f + i * 5) + i * 3, d * 0.5f, 5 + i), SD)), 4) / (1 + i * 0.5f); c = add(c, mul(v3(0.62f, 0.95f, 0.86f), ray * 0.55f * expf(-d * (HERO ? 2.6f : 5.5f))));
    float sf = expf(-d * HH / (W * 0.045f)); float ca = powf(1 - fabsf(noise3(v3(u * 15 + n2(u * 8, d * 30, 2, 9), d * AS * 46, 2), SD)), 7); c = add(c, mul(v3(0.9f, 1, 0.95f), sf * (0.16f + 0.75f * ca))); p[0] = c.x; p[1] = c.y; p[2] = c.z;
  }
}
static void snow(Rng *r, int n, float from) { for (int i = 0; i < n; i++) { float x = rnd(r) * W, y = (from + (1 - from) * rnd(r)) * HH, s = W * rf(r, 0.0006f, 0.0022f), a = rf(r, 0.05f, 0.30f); int R = (int)ceilf(s * 2.5f); for (int j = -R; j <= R; j++) for (int k = -R; k <= R; k++) addl((int)x + k, (int)y + j, mul(v3(0.45f, 0.75f, 0.85f), a * expf(-(j * j + k * k) / (s * s + 0.3f)))); } }
static void bubbles(Rng *r, float x, float y, float s, int n) { for (int i = 0; i < n; i++) { float cx = x + rf(r, -1, 1) * s * 2, cy = y - i * s * rf(r, 1.2f, 2.4f), q = s * rf(r, 0.16f, 0.48f); int R = (int)ceilf(q + 1); for (int j = -R; j <= R; j++) for (int k = -R; k <= R; k++) { float d = hypotf(j, k) / q; if (d > 1.1f) continue; float e = expf(-powf((d - 0.88f) * 7, 2)) * 0.5f + 0.9f * expf(-(powf(k / q + 0.35f, 2) + powf(j / q + 0.35f, 2)) * 26) + 0.05f; addl((int)cx + k, (int)cy + j, mul(v3(0.75f, 0.95f, 1), e * 0.75f)); } } }
static void glowdot(float x, float y, float s, V3 c, float k) { int R = (int)(s * 5); for (int j = -R; j <= R; j++) for (int i = -R; i <= R; i++) { float d = (i * i + j * j) / (s * s); addl((int)x + i, (int)y + j, mul(c, k * (expf(-d * 1.6f) + 0.20f * expf(-d * 0.22f)))); } }
static void jelly(Rng *r, float x, float y, float s, V3 c, float k) { int R = (int)(s * 1.2f); for (int j = -R; j <= R / 3; j++) for (int i = -R; i <= R; i++) { float u = i / s, v = j / (s * 0.8f), d = hypotf(u, v); if (d > 1) continue; float rim = powf(d, 5), rib = 0.6f + 0.4f * cosf(atan2f(u, 1.3f - v) * 22); addl((int)x + i, (int)y + j, mul(c, k * (0.10f + 0.85f * rim * rib) * sstep(0.30f, 0.0f, v))); } for (int q = 0; q < 9; q++) { float px = x + (q - 4) * s * 0.19f, py = y + s * 0.12f, ph = rnd(r) * 6; int n = 26; for (int z = 0; z < n; z++) { float nx = px + sinf(ph + z * 0.38f) * s * 0.05f, ny = py + s * 0.10f; for (int w = 0; w < 8; w++) addl((int)mixf(px, nx, w / 8.f), (int)mixf(py, ny, w / 8.f), mul(c, k * 0.35f * (1 - (float)z / n))); px = nx; py = ny; } } }
static void silh(Rng *r, float x, float y, float s, int n, V3 c, float a) { for (int i = 0; i < n; i++) { float X = x + rf(r, -1, 1) * s * 7, Y = y + rf(r, -1, 1) * s * 2.6f + 0.1f * (X - x), q = s * rf(r, 0.5f, 0.9f); int R = (int)(q * 1.5f); for (int j = -R; j <= R; j++) for (int k = -R; k <= R; k++) { float u = k / q, v = j / q, b = 0.34f * sqrtf(fmaxf(0, 1 - powf(fabsf(u + 0.1f), 2.2f))), in = sat((b - fabsf(v)) * q); float tl = u > 0.75f && u < 1.25f ? sat((fabsf(u - 0.72f) * 0.75f - fabsf(v)) * q) : 0; put((int)X + k, (int)Y + j, c, a * fmaxf(in, tl)); } } }

static Img paint(Img a, int r, float k) { // flat dabs with crisp edges (Kuwahara), so it reads as gouache
  Img b = img(a.w, a.h);
  #pragma omp parallel for schedule(dynamic, 8)
  for (int y = 0; y < a.h; y++) for (int x = 0; x < a.w; x++) { float bv = 1e9f; V3 bc = v3(0, 0, 0); for (int s = 0; s < 8; s++) { float g = s * 0.7854f, cx = cosf(g) * r * 0.75f, cy = sinf(g) * r * 0.75f, m[3] = { 0 }, m2 = 0, l = 0; int n = 0; for (int j = -r / 2; j <= r / 2; j++) for (int i = -r / 2; i <= r / 2; i++) { float *z = PX(a, (int)clampf(x + cx + i, 0, a.w - 1), (int)clampf(y + cy + j, 0, a.h - 1)); float L = z[0] * 0.3f + z[1] * 0.59f + z[2] * 0.11f; m[0] += z[0]; m[1] += z[1]; m[2] += z[2]; l += L; m2 += L * L; n++; } l /= n; float v = m2 / n - l * l; if (v < bv) { bv = v; bc = v3(m[0] / n, m[1] / n, m[2] / n); } } float *p = PX(a, x, y), *q = PX(b, x, y); q[0] = mixf(p[0], bc.x, k); q[1] = mixf(p[1], bc.y, k); q[2] = mixf(p[2], bc.z, k); q[3] = 1; }
  return b;
}

static void reef(Rng *r, float x0, float x1, float y, float s, float far, int n) { for (int i = 0; i < n; i++) { float x = mixf(x0, x1, (i + rf(r, 0.1f, 0.9f)) / n) * W, yy = y * HH + rf(r, -0.1f, 0.35f) * s; V3 c = C(CORAL[ri(r, 0, 7)]), hi = mix3(c, v3(1, 0.95f, 0.8f), 0.35f); int k = ri(r, 0, 6); float q = s * rf(r, 0.65f, 1.25f);
  if (k == 0) blob(x, yy, q * 0.62f, q * 0.46f, c, hi, far, 0.10f, i, 1); else if (k == 1 || k == 2) { for (int b = 0; b < 4; b++) branch(r, x, yy + q * 0.2f, 1.5708f + (b - 1.5f) * 0.42f + rf(r, -0.1f, 0.1f), q * 0.27f, q * 0.062f, 3, c, hi, far); } else if (k == 3) seafan(r, x, yy + q * 0.2f, q * 1.15f, c, far); else if (k == 4) sponge(r, x, yy + q * 0.25f, q * 0.85f, c, far); else if (k == 5) { for (int b = 0; b < 3; b++) blob(x + (b - 1) * q * 0.32f, yy - b % 2 * q * 0.16f, q * 0.36f, q * 0.13f, c, hi, far, 0.10f, i + b, 2); } else blob(x, yy, q * 0.44f, q * 0.40f, c, hi, far, 0.16f, i, 2); } }

int main(int argc, char **argv) {
  HERO = !strcmp(argv[1], "hero"); SD = (uint32_t)atoi(argv[2]); int w = atoi(argv[3]), h = atoi(argv[4]); W = w * 3 / 2; HH = h * 3 / 2; AS = (float)HH / W; I = img(W, HH); Rng r = { SD }; sea(); float u = W / 100.f;
  if (!HERO) {
    // far layer
    for (int i = 0; i < 6; i++) kelp(&r, (0.01f + 0.055f * i + rf(&r, -0.01f, 0.01f)) * W, 0.56f * HH, rf(&r, -0.03f, 0.05f) * HH, u * 2.4f, C(0x4a7a3a), 0.72f);
    silh(&r, 0.86f * W, 0.10f * HH, u * 1.5f, 26, water(0.34f, 0.9f), 0.45f); silh(&r, 0.52f * W, 0.22f * HH, u * 1.1f, 18, water(0.42f, 0.5f), 0.4f); silh(&r, 0.80f * W, 0.36f * HH, u * 1.3f, 14, water(0.62f, 0.8f), 0.4f);
    wall(-1, 0.10f, 0.45f, C(0x5f6a58), 11, 0.10f);
    // the reef: ledges stepping down through the middle, each with its own growth
    spire(0.50f, 0.135f, 0.095f, 0.985f, 0.52f, C(0x7a665e), 25);
    static const float LY[] = { 0.158f, 0.318f, 0.488f, 0.655f, 0.822f }; for (int i = 0; i < 5; i++) { float s = i % 2 ? 0.012f : -0.012f, f = 0.16f + 0.075f * i; shelf(0.340f + s, 0.660f + s, LY[i], 0.042f, f, mix3(C(0x9a7f6c), C(0x4f4a66), i / 4.f), 21 + i, i < 2 ? 0.3f : 0); reef(&r, 0.360f + s, 0.645f + s, LY[i] - 0.004f, u * (6.0f - 0.55f * i), f * 0.8f, 11 - i); reef(&r, 0.375f + s, 0.630f + s, LY[i] + 0.007f, u * (3.8f - 0.3f * i), f * 0.5f, 8 - i); }
    // the kelp forest, nearest plants last
    shelf(-0.1f, 0.30f, 0.330f, 0.05f, 0.30f, C(0x6f6a4a), 31, 0.7f); shelf(-0.1f, 0.24f, 0.662f, 0.05f, 0.45f, C(0x4a5a5a), 32, 0); 
    for (int i = 0; i < 6; i++) kelp(&r, (0.022f + 0.052f * i + rf(&r, -0.008f, 0.008f)) * W, (0.335f + rf(&r, 0, 0.30f) * (i % 2)) * HH, rf(&r, -0.05f, 0.03f) * HH, u * 2.9f, i % 2 ? C(0x8a9a2e) : C(0xa8892a), 0.24f + 0.05f * (i % 3));
    // the floor of the world
    shelf(-0.1f, 1.1f, 0.955f, 0.09f, 0.25f, C(0x4a5468), 41, 0); for (int i = 0; i < 9; i++) blob(rf(&r, 0, 1) * W, (0.962f + rf(&r, 0, 0.02f)) * HH, u * rf(&r, 1, 3), u * rf(&r, 0.7f, 1.6f), C(0x3f4a60), C(0x7a8aa8), 0.35f, 0.25f, i, 3);
    // light that isn't the sun's
    for (int i = 0; i < 46; i++) { static const uint32_t LIVE[] = { 0x5ff0ff, 0x6fa8ff, 0x8affc8, 0xb088ff }; V3 c = C(LIVE[ri(&r, 0, 3)]); float d = rf(&r, 0.70f, 0.97f); glowdot(rf(&r, 0.02f, 0.98f) * W, d * HH, u * rf(&r, 0.08f, 0.26f), c, rf(&r, 0.25f, 0.9f) * sstep(0.66f, 0.8f, d)); }
    jelly(&r, 0.90f * W, 0.575f * HH, u * 3.0f, C(0x7fb8ff), 0.35f); jelly(&r, 0.13f * W, 0.80f * HH, u * 2.2f, C(0x6ff0e0), 0.30f); jelly(&r, 0.71f * W, 0.845f * HH, u * 1.7f, C(0xb088ff), 0.32f);
    bubbles(&r, 0.31f * W, 0.20f * HH, u * 1.0f, 9); bubbles(&r, 0.95f * W, 0.28f * HH, u * 0.9f, 8); snow(&r, 520, 0.38f);
  } else { // the menu picture: a reef slope falling away into blue, room for fish and a title
    silh(&r, 0.66f * W, 0.26f * HH, u * 0.9f, 60, water(0.40f, 0.7f), 0.5f); silh(&r, 0.40f * W, 0.40f * HH, u * 0.7f, 30, water(0.5f, 0.5f), 0.4f);
    for (int i = 0; i < 7; i++) kelp(&r, (0.0f + 0.035f * i) * W, 0.95f * HH, rf(&r, -0.05f, 0.1f) * HH, u * 1.9f, C(0x5a8a3a), 0.60f);
    shelf(0.10f, 0.66f, 0.80f, 0.30f, 0.50f, C(0x7a7a6a), 51, 0.4f); reef(&r, 0.14f, 0.62f, 0.80f, u * 4.6f, 0.40f, 18); shelf(-0.1f, 0.50f, 0.885f, 0.30f, 0.18f, C(0x8a6f62), 52, 0.3f); reef(&r, 0.0f, 0.47f, 0.885f, u * 6.8f, 0.05f, 13); reef(&r, 0.02f, 0.46f, 0.945f, u * 6.0f, 0.0f, 11);
    for (int i = 0; i < 4; i++) kelp(&r, (0.01f + 0.03f * i) * W, 1.02f * HH, rf(&r, -0.08f, 0.0f) * HH, u * 2.6f, i % 2 ? C(0x8a9a2e) : C(0xa8892a), 0.10f);
    bubbles(&r, 0.52f * W, 0.62f * HH, u * 0.7f, 12); bubbles(&r, 0.22f * W, 0.55f * HH, u * 0.6f, 8); snow(&r, 300, 0.5f);
  }
  Img p = paint(I, 5, 0.75f); // down to size, graded
  Img o = img(w, h);
  #pragma omp parallel for
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { float s[3] = { 0 }, ww = 0; float cx = (x + 0.5f) * 1.5f, cy = (y + 0.5f) * 1.5f; for (int j = (int)(cy - 1.5f); j <= (int)(cy + 1.5f); j++) for (int i = (int)(cx - 1.5f); i <= (int)(cx + 1.5f); i++) { if (i < 0 || j < 0 || i >= W || j >= HH) continue; float g = expf(-(powf(i + 0.5f - cx, 2) + powf(j + 0.5f - cy, 2)) * 1.1f); float *z = PX(p, i, j); s[0] += z[0] * g; s[1] += z[1] * g; s[2] += z[2] * g; ww += g; } V3 c = v3(s[0] / ww, s[1] / ww, s[2] / ww); c = tone(mul(c, 0.92f)); float *q = PX(o, x, y); q[0] = c.x; q[1] = c.y; q[2] = c.z; q[3] = 1; }
  save(o, argv[5]); return 0;
}
