// Leadlight's furniture, as small 3D models (signed distance fields) lit by a cool night lamp from the
// upper left and by fire: the kilns and the offcuts trays.   props <name> <width> <height> <out>
//   kiln-lit, kiln-cold    a low brick arch, all mouth, with room for six shards in front of the fire
//   bin-3, bin-6           a sorting tray with six pockets, three by two or six in a row
#include "../lib.h"

enum { BRICK, CLAY, STONE, INSIDE, COAL, IRON, WOOD, FELT, BRASS };
typedef struct { float d; int m; } Hit;
static int kiln, lit, cols, rows;
static inline Hit un(Hit a, float d, int m) { if (d < a.d) { a.d = d; a.m = m; } return a; }
static inline float box(V3 p, float a, float b, float c, float r) { V3 q = v3(fabsf(p.x) - a + r, fabsf(p.y) - b + r, fabsf(p.z) - c + r); return len(v3(fmaxf(q.x, 0), fmaxf(q.y, 0), fmaxf(q.z, 0))) + fminf(fmaxf(q.x, fmaxf(q.y, q.z)), 0) - r; }
static inline float ext(float d, float z, float h, float r) { float a = d + r, b = fabsf(z) - h + r; return fminf(fmaxf(a, b), 0) + hypotf(fmaxf(a, 0), fmaxf(b, 0)) - r; }
#define SPRING 0.56f
static inline float arch(float x, float y, float w, float r) { // upright sides to the spring line, then half an ellipse
  if (y < SPRING) return fmaxf(fabsf(x) - w, -y); float a = x / w, b = (y - SPRING) / r, k = hypotf(a, b), g = hypotf(a / w, b / r); return g > 1e-5f ? k * (k - 1) / g : -r; }
static inline float along(float x, float y) { return y > SPRING ? 100 + atan2f((y - SPRING) / 0.70f, x / 1.08f) / 0.17453f : 50 + (y - SPRING) / 0.14f + (x > 0 ? 20 : 0); } // counts bricks round the arch
static inline float mortar(float x, float y) { float s = along(x, y), f = s - floorf(s); return sstep(0.02f, 0.13f, fminf(f, 1 - f)); }

static Hit map(V3 p) {
  Hit h = { 1e9f, 0 };
  if (kiln) {
    float mouth = arch(p.x, p.y, 1.00f, 0.64f), body = arch(p.x, p.y + 0.1f, 1.155f, 0.90f), id = floorf(along(p.x, p.y)), g = mortar(p.x, p.y);
    h = un(h, fmaxf(ext(body, p.z + 0.45f, 0.42f, 0.10f) + 0.014f * fbm3(mul(p, 5), 3, 3), -fmaxf(mouth, -(p.z + 0.78f))), CLAY);
    float ring = fmaxf(arch(p.x, p.y, 1.135f, 0.785f), -mouth); h = un(h, (ext(ring + 0.02f * (1 - g), p.z + 0.02f, 0.10f + 0.026f * h3((int)id, 1, 1, 5), 0.022f) + 0.011f * (1 - g) + 0.008f * noise3(mul(p, 13), 4)) * 0.8f, BRICK);
    h = un(h, fmaxf(fabsf(p.z + 0.80f) - 0.03f, arch(p.x, p.y + 0.1f, 1.06f, 0.80f)), INSIDE);
    h = un(h, box(sub(p, v3(0, -0.095f, 0.10f)), 1.165f, 0.095f, 0.40f, 0.03f) + 0.010f * fbm3(mul(p, 6), 3, 9), STONE);
    float bed = box(sub(p, v3(0, 0.10f, -0.50f)), 1.05f, 0.16f, 0.30f, 0); if (bed > 0.12f) h = un(h, bed, COAL);
    else for (int i = 0; i < 46; i++) { // a bed of coals along the back
      float cx = -0.98f + 1.96f * (i + 0.5f * h3(i, 1, 1, 7)) / 46, cz = -0.66f + 0.34f * h3(i, 2, 1, 7), r = 0.055f + 0.040f * h3(i, 3, 1, 7), a = i * 2.1f; V3 q = sub(p, v3(cx, r * 0.6f + 0.07f * (cz < -0.52f), cz)); if (len(q) > r * 3 && h.d < r) continue;
      q = v3(cosf(a) * q.x + sinf(a) * q.y, -sinf(a) * q.x + cosf(a) * q.y, q.z); h = un(h, box(q, r, r * 0.8f, r * 0.9f, r * 0.45f) + 0.008f * noise3(mul(p, 26), 5), COAL); }
  } else {
    float W = cols * 0.5f, H = rows * 0.5f, ex = (cols - 1) / 2.f, ey = (rows - 1) / 2.f, cx = clampf(roundf(p.x + ex) - ex, -ex, ex), cy = clampf(roundf(p.y + ey) - ey, -ey, ey);
    float out = box(p, W + 0.12f, H + 0.12f, 0.17f, 0.035f), cut = box(sub(p, v3(cx, cy, 0.16f)), 0.46f, 0.46f, 0.24f, 0.05f);
    h = un(h, fmaxf(out, -cut) + 0.006f * noise3(v3(p.x * 2.2f, p.y * 15, p.z * 15), 4), WOOD); h = un(h, box(sub(p, v3(0, 0, -0.10f)), W, H, 0.03f, 0.01f), FELT);
    V3 c = v3(fabsf(p.x) - W - 0.09f, fabsf(p.y) - H - 0.09f, p.z - 0.02f); h = un(h, fmaxf(box(c, 0.20f, 0.20f, 0.165f, 0.02f), -box(sub(c, v3(-0.15f, -0.15f, 0)), 0.20f, 0.20f, 0.4f, 0.02f)), IRON); h = un(h, len(sub(c, v3(0.0f, 0.0f, 0.165f))) - 0.030f, BRASS);
  }
  return h;
}
static V3 nrm(V3 p) { const float e = 0.004f; float a = map(v3(p.x + e, p.y - e, p.z - e)).d, b = map(v3(p.x - e, p.y - e, p.z + e)).d, c = map(v3(p.x - e, p.y + e, p.z - e)).d, d = map(v3(p.x + e, p.y + e, p.z + e)).d; return norm(v3(a - b - c + d, -a - b + c + d, -a + b - c + d)); }
static float shade(V3 o, V3 d, float far) { float s = 1, t = 0.03f; for (int i = 0; i < 40 && t < far; i++) { float q = map(mad(o, d, t)).d; s = fminf(s, 8 * q / t); if (s < 0.01f) return 0; t += clampf(q, 0.015f, 0.15f); } return sat(s); }

int main(int argc, char **argv) {
  if (argc < 5) return 2; const char *name = argv[1]; int W = atoi(argv[2]), H = atoi(argv[3]); kiln = !strncmp(name, "kiln", 4); lit = !strcmp(name, "kiln-lit"); cols = !strcmp(name, "bin-3") ? 3 : 6; rows = 6 / cols;
  float half = kiln ? 1.20f : cols * 0.5f + 0.18f, cy = kiln ? 0.645f : 0, pitch = kiln ? 0.20f : 0.10f;
  V3 D = v3(0, -sinf(pitch), -cosf(pitch)), U = v3(0, cosf(pitch), -sinf(pitch)), V = mul(D, -1), L = norm(v3(-0.50f, 0.72f, 0.62f)), F = kiln ? v3(0, 0.38f, -0.05f) : v3(0.5f, -2.4f, 1.6f); const int SS = 4; Img m = img(W * SS, H * SS);
  #pragma omp parallel for schedule(dynamic, 4)
  for (int j = 0; j < m.h; j++) for (int i = 0; i < m.w; i++) {
    float x = ((i + 0.5f) / m.w * 2 - 1) * half, y = cy + (1 - (j + 0.5f) / m.h * 2) * half * H / W, t = 1.5f, *px = PX(m, i, j); V3 o = mad(add(v3(x, 0, 0), mul(U, y)), D, -4); Hit h; int ok = 0;
    for (int q = 0; q < 220 && t < 8; q++) { h = map(mad(o, D, t)); if (h.d < 0.0010f) { ok = 1; break; } t += h.d * 0.8f; }
    if (!ok) continue;
    V3 p = mad(o, D, t), n = nrm(p), c = v3(0.2f, 0.2f, 0.2f), em = v3(0, 0, 0); float sp = 0, gl = 20, n1 = fbm3(mul(p, 6), 3, 11), nn = noise3(mul(p, 21), 12);
    switch (h.m) {
      case BRICK: { float b = h3((int)floorf(along(p.x, p.y)), 2, 2, 6), g = mortar(p.x, p.y); c = mix3(v3(0.070f, 0.034f, 0.024f), v3(0.165f, 0.070f, 0.040f), b); c = mul(c, 1 + 0.5f * n1 + 0.25f * nn); c = mix3(v3(0.040f, 0.038f, 0.036f), c, 0.25f + 0.75f * g); c = mix3(c, v3(0.012f, 0.012f, 0.013f), 0.62f * sstep(0.85f, 1.35f, p.y + 0.18f * n1)); break; } // soot above the mouth
      case CLAY: c = mul(v3(0.028f, 0.031f, 0.032f), 1 + 0.6f * n1); break;
      case STONE: c = mul(v3(0.044f, 0.051f, 0.054f), 1 + 0.45f * n1 + 0.2f * nn); break;
      case INSIDE: c = v3(0.02f, 0.015f, 0.012f); break;
      case COAL: c = v3(0.012f, 0.011f, 0.011f); break;
      case IRON: c = mul(v3(0.055f, 0.064f, 0.070f), 1 + 0.4f * n1); sp = 0.35f; gl = 26; break;
      case BRASS: c = mul(v3(0.30f, 0.20f, 0.10f), 1 + 0.3f * n1); sp = 0.6f; gl = 30; break;
      case WOOD: c = mul(v3(0.046f, 0.025f, 0.013f), 1 + 0.45f * noise3(v3(p.x * 1.6f, p.y * 17, p.z * 17), 13) + 0.25f * n1); break;
      case FELT: c = mul(v3(0.0085f, 0.0125f, 0.0145f), 1 + 0.35f * nn); break; }
    float ao = 1; for (int q = 1; q <= 4; q++) { float k = 0.06f * q; ao -= (k - map(mad(p, n, k)).d) * (0.8f / q); } ao = clampf(ao, 0.12f, 1);
    float s = shade(mad(p, n, 0.01f), L, 3); V3 col = mulv(c, add(mul(v3(0.86f, 0.98f, 1.10f), 1.9f * sat(dot(n, L)) * s), mul(v3(0.36f, 0.48f, 0.56f), 0.85f * ao * (0.6f + 0.4f * n.y)))); col = add(col, mul(v3(0.85f, 0.95f, 1), sp * s * powf(sat(dot(n, norm(add(L, V)))), gl)));
    V3 to = sub(F, p), fire = v3(1.0f, 0.36f, 0.07f); float fl = sat(dot(n, norm(to)));
    if (!kiln) col = add(col, mulv(c, mul(fire, 1.6f * fl * ao))); // the fires' glow from in front and below
    else if (!(p.z < -0.02f && arch(p.x, p.y, 1.02f, 0.66f) < 0)) { float dx = fmaxf(0, fabsf(p.x) - 0.65f); col = add(col, mulv(c, mul(fire, (lit ? 2.7f : 0.12f) * fl * ao / (0.12f + dx * dx + to.y * to.y + to.z * to.z)))); } // firelight on the arch and the hearthstone
    else { // the mouth: hot low down and at the back, sooty red above, so glass in front stands clear
      float up = sat((p.y - 0.02f) / 1.15f), core = powf(1 - up, 1.8f) * (1 - 0.25f * p.x * p.x), fk = 0.78f + 0.5f * noise3(v3(p.x * 2.6f, p.y * 1.7f, 1), 15);
      em = mul(mix3(v3(0.050f, 0.008f, 0.004f), v3(0.90f, 0.17f, 0.018f), sat(core * fk)), lit ? 0.37f : 0.006f);
      if (h.m == COAL) { float cr = sat(0.52f + 0.9f * noise3(mul(p, 11), 16) - 0.45f * sat(n.y)); em = lit ? mul(mix3(v3(0.55f, 0.045f, 0.006f), v3(1.0f, 0.46f, 0.09f), cr), 0.18f + 0.72f * cr) : mul(v3(0.60f, 0.06f, 0.01f), 0.26f * powf(cr, 3)); }
      col = mul(col, 0.4f);
    }
    col = tone(mul(add(col, em), 0.95f)); px[0] = col.x; px[1] = col.y; px[2] = col.z; px[3] = 1;
  }
  save(halve(halve(m)), argv[4]); return 0;
}
