// Shared maths, noise and image output for Regolith's artwork renderers. All artwork is original.
#pragma once
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct { float x, y, z; } V3;
static inline V3 v3(float x, float y, float z) { V3 r = { x, y, z }; return r; }
static inline V3 add(V3 a, V3 b) { return v3(a.x + b.x, a.y + b.y, a.z + b.z); }
static inline V3 sub(V3 a, V3 b) { return v3(a.x - b.x, a.y - b.y, a.z - b.z); }
static inline V3 mul(V3 a, float s) { return v3(a.x * s, a.y * s, a.z * s); }
static inline V3 mulv(V3 a, V3 b) { return v3(a.x * b.x, a.y * b.y, a.z * b.z); }
static inline V3 mad(V3 a, V3 d, float t) { return v3(a.x + d.x * t, a.y + d.y * t, a.z + d.z * t); }
static inline float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static inline V3 cross(V3 a, V3 b) { return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
static inline float len(V3 a) { return sqrtf(dot(a, a)); }
static inline V3 norm(V3 a) { float l = len(a); return l > 1e-9f ? mul(a, 1 / l) : v3(0, 1, 0); }
static inline float clampf(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float sat(float x) { return clampf(x, 0, 1); }
static inline float mixf(float a, float b, float t) { return a + (b - a) * t; }
static inline V3 mix3(V3 a, V3 b, float t) { return v3(mixf(a.x, b.x, t), mixf(a.y, b.y, t), mixf(a.z, b.z, t)); }
static inline float sstep(float a, float b, float x) { float t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); }
static inline V3 reflectv(V3 d, V3 n) { return sub(d, mul(n, 2 * dot(d, n))); }
static inline float lin1(float c) { return c <= 0.04045f ? c / 12.92f : powf((c + 0.055f) / 1.055f, 2.4f); }
/** sRGB hex to linear colour */
static inline V3 hexc(uint32_t h) { return v3(lin1(((h >> 16) & 255) / 255.f), lin1(((h >> 8) & 255) / 255.f), lin1((h & 255) / 255.f)); }
static inline float enc1(float c) { c = sat(c); return c <= 0.0031308f ? c * 12.92f : 1.055f * powf(c, 1 / 2.4f) - 0.055f; }

// ---------- randomness ----------
static inline uint32_t hash32(uint32_t x) { x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
static inline float h3(int x, int y, int z, uint32_t s) { return (hash32((uint32_t)x * 374761393U + (uint32_t)y * 668265263U + (uint32_t)z * 2147483647U + s * 1274126177U) >> 8) * (1.f / 16777216.f); }
typedef struct { uint32_t s; } Rng;
static inline float rnd(Rng *r) { r->s += 0x9e3779b9U; return (hash32(r->s) >> 8) * (1.f / 16777216.f); }
static inline float rf(Rng *r, float a, float b) { return a + rnd(r) * (b - a); }
static inline int ri(Rng *r, int a, int b) { return a + (int)(rnd(r) * (b - a + 1)); }
static inline uint32_t hstr(const char *t) { uint32_t h = 2166136261U; for (; *t; t++) { h ^= (uint8_t)*t; h *= 16777619U; } return h; }

static inline float noise3(V3 p, uint32_t s) {
  int ix = (int)floorf(p.x), iy = (int)floorf(p.y), iz = (int)floorf(p.z);
  float fx = p.x - ix, fy = p.y - iy, fz = p.z - iz;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10); fz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  float a = mixf(mixf(h3(ix, iy, iz, s), h3(ix + 1, iy, iz, s), fx), mixf(h3(ix, iy + 1, iz, s), h3(ix + 1, iy + 1, iz, s), fx), fy);
  float b = mixf(mixf(h3(ix, iy, iz + 1, s), h3(ix + 1, iy, iz + 1, s), fx), mixf(h3(ix, iy + 1, iz + 1, s), h3(ix + 1, iy + 1, iz + 1, s), fx), fy);
  return mixf(a, b, fz) * 2 - 1;
}
static inline float fbm3(V3 p, int oct, uint32_t s) {
  float v = 0, a = 0.5f, n = 0;
  for (int i = 0; i < oct; i++) { v += a * noise3(p, s + i * 17); n += a; a *= 0.5f; p = v3(p.x * 2.03f + 11.3f, p.y * 2.01f + 3.7f, p.z * 2.02f + 7.9f); }
  return v / n;
}
static inline float ridged3(V3 p, int oct, uint32_t s) {
  float v = 0, a = 0.5f, n = 0, w = 1;
  for (int i = 0; i < oct; i++) { float k = 1 - fabsf(noise3(p, s + i * 31)); k *= k; v += a * k * w; n += a; w = sat(k * 1.6f); a *= 0.5f; p = v3(p.x * 2.07f + 5.1f, p.y * 2.05f + 9.2f, p.z * 2.03f + 1.3f); }
  return v / n;
}

// ---------- images: linear float RGBA ----------
typedef struct { int w, h; float *px; } Img;
static Img img(int w, int h) { Img m = { w, h, calloc((size_t)w * h * 4, sizeof(float)) }; return m; }
#define PX(m, x, y) ((m).px + ((size_t)(y) * (m).w + (x)) * 4)

/** Filmic curve with a gentle shoulder */
static inline V3 tone(V3 c) {
  float *f = &c.x;
  for (int i = 0; i < 3; i++) { float x = fmaxf(0, f[i]); f[i] = sat((x * (2.51f * x + 0.03f)) / (x * (2.43f * x + 0.59f) + 0.14f)); }
  return c;
}
/** Halve the size (premultiplied box filter) */
static Img halve(Img a) {
  Img b = img(a.w / 2, a.h / 2);
  for (int y = 0; y < b.h; y++) for (int x = 0; x < b.w; x++) {
    float s[4] = { 0 };
    for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) { float *p = PX(a, x * 2 + i, y * 2 + j); s[0] += p[0] * p[3]; s[1] += p[1] * p[3]; s[2] += p[2] * p[3]; s[3] += p[3]; }
    float *q = PX(b, x, y); q[3] = s[3] / 4;
    for (int k = 0; k < 3; k++) q[k] = s[3] > 0 ? s[k] / s[3] : 0;
  }
  return b;
}
/** Separable gaussian on RGB */
static Img blur(Img a, float sig) {
  int r = (int)ceilf(sig * 2.5f); float *k = malloc((2 * r + 1) * sizeof(float)), t = 0;
  for (int i = -r; i <= r; i++) t += k[i + r] = expf(-i * i / (2 * sig * sig));
  Img b = img(a.w, a.h), c = img(a.w, a.h);
  for (int pass = 0; pass < 2; pass++) {
    Img s = pass ? b : a, d = pass ? c : b;
    #pragma omp parallel for
    for (int y = 0; y < a.h; y++) for (int x = 0; x < a.w; x++) {
      float v[4] = { 0 };
      for (int i = -r; i <= r; i++) { int xx = pass ? x : (int)clampf(x + i, 0, a.w - 1), yy = pass ? (int)clampf(y + i, 0, a.h - 1) : y; float *p = PX(s, xx, yy); for (int q = 0; q < 4; q++) v[q] += p[q] * k[i + r]; }
      for (int q = 0; q < 4; q++) PX(d, x, y)[q] = v[q] / t;
    }
  }
  free(b.px); free(k); return c;
}
/** Writes raw 8-bit RGBA with a small header; art/build.py turns these into WebP. */
static void save(Img m, const char *path) {
  FILE *f = fopen(path, "wb"); if (!f) { perror(path); exit(1); }
  int32_t hd[2] = { m.w, m.h }; fwrite(hd, 4, 2, f);
  uint8_t *b = malloc((size_t)m.w * m.h * 4);
  for (size_t i = 0; i < (size_t)m.w * m.h; i++) {
    float d = (h3((int)i, 7, 3, 99) - 0.5f) / 255.f;
    for (int k = 0; k < 3; k++) b[i * 4 + k] = (uint8_t)clampf((enc1(m.px[i * 4 + k]) + d) * 255.f + 0.5f, 0, 255);
    b[i * 4 + 3] = (uint8_t)clampf(m.px[i * 4 + 3] * 255.f + 0.5f, 0, 255);
  }
  fwrite(b, 1, (size_t)m.w * m.h * 4, f); fclose(f); free(b);
}
