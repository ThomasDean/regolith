#!/usr/bin/env python3
"""Renders Causeway's pictures into public/art/causeway. Everything is original and generated here.

    python3 art/causeway/build.py              everything (3 minutes on two free cores)
    python3 art/causeway/build.py chart        the relief map, from src/causeway/engine/map.ts
    python3 art/causeway/build.py hero         the menu picture
    options: --letters  with chart: only move the lettering and town names, no painting (seconds)
             --draft    quick and small, into $ART_TMP only    --map file.json  another map

Run `chart` again whenever the map's outline, rivers, towns or links move: it also rewrites
src/causeway/ui/art/spots.ts (tile list, and where the lettering, compass and title sit).
Needs gcc with OpenMP, and Python with numpy, scipy and Pillow.
"""
import json, os, re, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'public', 'art', 'causeway')
TMP = os.environ.get('ART_TMP') or tempfile.mkdtemp(prefix='causeway-art-')
DRAFT = '--draft' in sys.argv


def run(*cmd): subprocess.run([str(c) for c in cmd], check=True, cwd=ROOT)
def tmp(name): return os.path.join(TMP, name)
def exe(name):
    run('gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', os.path.join(HERE, name + '.c'), '-o', tmp(name), '-lm')
    return tmp(name)
def raw(path):
    b = open(path, 'rb').read()
    w, h = np.frombuffer(b[:8], '<i4')
    return Image.fromarray(np.frombuffer(b[8:], 'u1').reshape(h, w, 4), 'RGBA').convert('RGB')
def save(im, name, quality, limit=160):
    """Saves a WebP, easing the quality down until it fits the limit (kB)."""
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + '.webp')
    while True:
        im.save(path + '.part', 'WEBP', quality=quality, method=6)
        kb = os.path.getsize(path + '.part') / 1000
        if kb <= limit or quality < 30: break
        quality -= 4
    os.replace(path + '.part', path)  # so a page loading meanwhile never sees half a picture
    print(f'  {name}.webp {im.width}x{im.height} q{quality} {kb:.0f} kB')
    return kb


# ---------------------------------------------------------------- where things are, by longitude and latitude
G = lambda *p: list(zip(p[::2], p[1::2]))
# The high plains (their edge is the Caprock), canyons, mountains, and what grows where.
LLANO = [G(-107, 35.1, -102.5, 35.25, -101.8, 35.25, -101.2, 34.95, -101.05, 34.5, -101.0, 34.0, -101.1, 33.5, -101.05, 33.0, -101.4, 32.55, -101.8, 32.15, -102.6, 31.95, -103.6, 32.1, -107, 33),
         G(-107, 39, -99.4, 39, -100.35, 36.25, -101.2, 36.0, -102.2, 35.85, -103.4, 35.75, -107, 35.6)]
CANYONS = [G(-101.5, 34.86, -101.4, 34.68, -101.0, 34.5), G(-101.65, 34.4, -101.3, 34.35, -101.0, 34.15), G(-101.6, 33.62, -101.2, 33.45, -100.9, 33.35), G(-101.75, 32.75, -101.3, 32.75, -101.0, 32.8), G(-102.4, 36.1, -102.1, 35.8), G(-101.0, 36.2, -100.8, 35.9)]
PEAKS = [(-104.85, 31.85, .42, 1.0), (-104.95, 31.3, .36, .7), (-103.98, 30.72, .46, .95), (-104.5, 30.0, .32, .7), (-103.3, 29.3, .34, 1.0), (-103.1, 30.05, .32, .5), (-106.45, 32.0, .16, .5), (-105.9, 31.65, .26, .5), (-105.35, 31.05, .3, .65), (-104.1, 29.75, .3, .55), (-103.7, 29.6, .3, .5), (-102.7, 29.9, .3, .35)]
REDS = [(-101.0, 34.9, .7), (-100.7, 34.2, .8), (-100.5, 33.4, .8), (-100.6, 32.8, .6), (-100.4, 35.4, .6), (-101.5, 35.6, .5), (-102.6, 35.5, .4), (-99.8, 34.3, .5), (-99.7, 33.6, .5)]
GROWS = {
    'prairie': G(-102.4, 36, -101, 36, -101.8, 34.5, -102.4, 33.4, -101.5, 33, -100.5, 35, -100.2, 34, -100.3, 33, -99, 33.6, -99.2, 32.7, -98.2, 33.3, -98.2, 32.3, -97.2, 33.2, -97, 32.4, -96.2, 33, -96.4, 32, -97, 31.3, -96.4, 31, -97.2, 30.6, -96.6, 30, -97.6, 29.7, -97.8, 28.9, -98.8, 28.8, -98.6, 27.8, -98.4, 27),
    'pines': G(-94.4, 33.2, -94.9, 32.7, -94.3, 32.2, -95, 32.1, -94.5, 31.5, -94.1, 31, -95, 31.2, -94.7, 30.6, -95.3, 30.6, -94.1, 30.4),
    'desert': G(-106.3, 31.6, -105.3, 31.6, -104.8, 30.9, -104.2, 31.6, -103.4, 31.6, -103.5, 30.6, -104.2, 30, -103.2, 29.4, -102.6, 30.4, -102.2, 31.2, -102.8, 32, -101.9, 30.2, -101.7, 31.8, -100.2, 28.4, -99.7, 27.8),
    'hills': G(-101, 30.8, -100.6, 30, -100, 30.6, -99.6, 29.9, -99.2, 30.6, -98.6, 30.1, -98.4, 30.8, -99, 31.2, -100, 31.2, -98.3, 31.5, -98, 30.4),
}
FARMS = [(-96.6, 33.2, .8), (-96.8, 32.3, .7), (-97.2, 31.4, .6), (-97.5, 30.5, .5), (-97.9, 29.6, .6), (-101.9, 33.7, .9), (-102.2, 34.6, .8), (-101.6, 36.2, .8), (-96, 29.4, .7), (-98.1, 26.3, .5), (-97.9, 27.9, .5), (-98.8, 33.9, .6), (-99.8, 32.8, .5), (-95.6, 33.4, .6)]


# ---------------------------------------------------------------- the map's data
def load_map():
    path = sys.argv[sys.argv.index('--map') + 1] if '--map' in sys.argv else None
    if not path: path = tmp('map.json'); run('npx', 'tsx', os.path.join(HERE, 'export.ts'), path)
    return json.load(open(path))
def pts(v):
    if isinstance(v, dict): v = next(v[k] for k in ('path', 'points', 'course', 'line', 'outline') if k in v)
    return np.array(v, float)
def smooth(p, step=0.4, closed=False):
    """A curve through the points, evenly sampled."""
    p = np.array(p, float); n = len(p); out = []
    for i in range(n if closed else n - 1):
        a, b, c, d = (p[(i + k) % n] if closed else p[min(max(i + k, 0), n - 1)] for k in (-1, 0, 1, 2))
        m = max(2, int(np.hypot(*(c - b)) / step))
        for t in np.arange(m) / m:
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    if not closed: out.append(p[-1])
    return np.array(out)
def sampled(p, step=0.4):
    """A closed outline, evenly sampled with its corners kept."""
    q = np.r_[p, p[:1]]; at = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; t = np.arange(0, at[-1], step)
    return np.c_[np.interp(t, at, q[:, 0]), np.interp(t, at, q[:, 1])]
def curve(link, towns, n=48):
    a, b = towns[link['a']], towns[link['b']]
    p = [np.array(q, float) for q in ((a['x'], a['y']), *link['path'], (b['x'], b['y']))]
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t ** 2 * p[2] + t ** 3 * p[3]


class Geo:
    """Longitude and latitude to chart units, from the square corners of the Panhandle."""
    def __init__(self, outline):
        o = np.array(outline); top = o[np.isclose(o[:, 1], o[:, 1].min(), atol=.2)]; w, e = top[:, 0].min(), top[:, 0].max(); n = top[0, 1]
        s = max(y for x, y in o if abs(x - w) < .6 and y < n + (e - w) * 2.4)  # down to the thirty-second parallel
        self.sx, self.sy = (e - w) / 3.04, (s - n) / 4.5; self.x, self.y = w + 103.04 * self.sx, n + 36.5 * self.sy
    def __call__(self, ll): a = np.array(ll, float); return np.c_[self.x + a[:, 0] * self.sx, self.y - a[:, 1] * self.sy]


class Grid:
    """Coarse fields over the chart and a margin round it."""
    R, M = 8, 8
    def __init__(self, w, h):
        self.gw, self.gh = int((w + 2 * self.M) * self.R), int((h + 2 * self.M) * self.R)
        self.x, self.y = np.meshgrid((np.arange(self.gw) + .5) / self.R - self.M, (np.arange(self.gh) + .5) / self.R - self.M)
    def px(self, p): return [((x + self.M) * self.R - .5, (y + self.M) * self.R - .5) for x, y in p]
    def fill(self, polys):
        im = Image.new('L', (self.gw, self.gh))
        for p in polys: ImageDraw.Draw(im).polygon(self.px(p), fill=1)
        return np.array(im, bool)
    def signed(self, mask): return (nd.distance_transform_edt(mask) - nd.distance_transform_edt(~mask)) / self.R
    def near(self, lines, dots=()):
        im = Image.new('L', (self.gw, self.gh), 1); d = ImageDraw.Draw(im)
        for p in lines: d.line(self.px(p), fill=0)
        for p in dots: d.point(self.px([p]), fill=0)
        a = np.array(im, bool)
        return nd.distance_transform_edt(a) / self.R if not a.all() else np.full(a.shape, 99.)


def chart():
    m = load_map(); w, h = m.get('w') or 100, m.get('h') or 108
    towns = {t['id']: t for t in m['towns']}; geo, g = Geo(m['outline']), Grid(w, h)
    outline = sampled(pts(m['outline'])); lines = [(l, curve(l, towns)) for l in m['links']]
    at = lambda p, f: f[int(np.clip((p[1] + g.M) * g.R, 0, g.gh - 1)), int(np.clip((p[0] + g.M) * g.R, 0, g.gw - 1))]

    # the Gulf, carried past the edges of the paper, with its barrier islands
    q = pts(m['gulf']); far = [[w + 40, h + 60]]
    water = g.fill([np.r_[[[w + 40, q[0][1]]], q[:-1], [[q[-2][0], h + 60]], far]])
    isles = g.fill([smooth(pts(b), closed=True) for b in m['barriers']]); land = nd.gaussian_filter(g.signed(~water | isles), 1.4)
    ferry = g.near([c for l, c in lines if l['kind'] == 'ferry'])

    # keep rails dry, except where a trestle is meant to cross the water
    dry = g.near([c for l, c in lines if l['kind'] == 'rail']); town = g.near([], [(t['x'], t['y']) for t in m['towns']])
    river = np.full(land.shape, 99.)
    near = lambda lo, la: int(np.argmin(np.hypot(*(outline - geo([(lo, la)])[0]).T)))
    ring = lambda a, b: outline[a:b + 1] if a <= b else np.r_[outline[a:], outline[:b + 1]]
    # three rivers are the state line itself: the Red, the Sabine and the Rio Grande
    edges = [ring(near(-100, 34.56), near(-94.04, 33.55)), ring(near(-94.04, 32), near(-93.8, 29.75)), ring(near(-97.15, 25.95), near(-106.6, 31.9))[::-1]]
    for p in [smooth(pts(r)) for r in m['rivers']] + edges:
        n = len(p)
        for k in range(4): river = np.minimum(river, g.near([p[n * k // 4: n * (k + 1) // 4 + 1]]) - (.085 + .035 * k))
    state = nd.gaussian_filter(g.signed(g.fill([outline]) | nd.binary_dilation(isles, iterations=12)), 2.0)

    # what grows where: nearest anchors, bent so the ground under every link matches its suit
    names = ['prairie', 'pines', 'desert', 'hills', 'coast']; wt = {}
    for k in names[:4]: wt[k] = sum(np.exp(-(((g.x - x) / (.62 * geo.sx)) ** 2 + ((g.y - y) / (.62 * geo.sy)) ** 2)) for x, y in geo(GROWS[k])) + 1e-4
    wt['coast'] = 2.2 * np.exp(-(np.maximum(0, nd.gaussian_filter(g.signed(~water), 3)) / 3.4) ** 2)
    total = sum(wt.values()); wt = {k: v / total for k, v in wt.items()}
    for k in names:
        c = [q[5:-5] for l, q in lines if l['terrain'] == k and l['kind'] != 'ferry']
        if c: wt[k] = wt[k] + 2.4 * np.exp(-(g.near(c) / 2.1) ** 2)
    wt = {k: nd.gaussian_filter(v, 6) for k, v in wt.items()}; total = sum(wt.values()); wt = {k: v / total for k, v in wt.items()}

    blob = lambda items: np.clip(sum(a * np.exp(-(((g.x - x) / (r * geo.sx)) ** 2 + ((g.y - y) / (r * geo.sy)) ** 2)) for (x, y), r, a in items), 0, 1)
    peak = blob([(geo([p[:2]])[0], p[2], p[3]) for p in PEAKS]); red = blob([(geo([p[:2]])[0], p[2], .75) for p in REDS]); farm = blob([(geo([p[:2]])[0], p[2], .8) for p in FARMS])
    scarp = nd.gaussian_filter(np.maximum.reduce([g.signed(g.fill([smooth(geo(p), closed=True)])) for p in LLANO]), 3)
    canyon = g.near([smooth(geo(c)) for c in CANYONS])
    fields = [land, state, dry, town, river, *(wt[k] for k in names), peak, red, scarp, canyon, farm, ferry]
    with open(tmp('fields.bin'), 'wb') as f:
        f.write(np.array([g.gw, g.gh], '<i4').tobytes() + np.array([g.R, g.M], '<f4').tobytes())
        for a in fields: f.write(a.astype('<f4').tobytes())
    # a pier beside each ferry's way out of town
    with open(tmp('piers.txt'), 'w') as f:
        done = []
        for l, c in lines:
            if l['kind'] != 'ferry': continue
            for p in (c, c[::-1]):
                wet = next((k for k in range(1, len(p)) if at(p[k], land) < 0), None)
                if wet is None: continue
                d = p[wet] - p[wet - 1]; d /= np.hypot(*d); side = np.array([-d[1], d[0]]); q = p[wet] + side * .62
                if any(np.hypot(*(q - o)) < 1.8 for o in done): continue
                done.append(q); a, b = q - d * .7, q + d * 1.0 - side * .2; f.write(f'{a[0]:.3f} {a[1]:.3f} {b[0]:.3f} {b[1]:.3f}\n')

    ppu, paint = 12 if DRAFT else 32, '--letters' not in sys.argv
    if '--ppu' in sys.argv: ppu = int(sys.argv[sys.argv.index('--ppu') + 1])
    if paint: run(exe('relief'), tmp('fields.bin'), tmp('piers.txt'), tmp('chart.raw'), w, h, ppu, 1 if DRAFT else 2)
    im = raw(tmp('chart.raw')) if paint else None; iw, ih = int(w * ppu), int(h * ppu)
    if DRAFT: im.save(tmp('chart.png')); return
    labels = label_towns(m, g, lines); letters = place(m, g, lines, state, land, geo)
    # an overview for the whole map, and sharp tiles that overlap by a few pixels so no seam shows
    kb = save(im.resize((1200, round(1200 * h / w)), Image.LANCZOS), 'chart', 76) if paint else 0; tiles, cols, rows, lap = [], 4, 4, 4
    for r in range(rows):
        for c in range(cols):
            x0, y0, x1, y1 = iw * c // cols, ih * r // rows, min(iw, iw * (c + 1) // cols + lap), min(ih, ih * (r + 1) // rows + lap)
            if paint: kb += save(im.crop((x0, y0, x1, y1)), f'chart-{r}{c}', 84, 158)
            tiles.append(dict(src=f'chart-{r}{c}', x=x0 / ppu, y=y0 / ppu, w=(x1 - x0) / ppu, h=(y1 - y0) / ppu, pw=x1 - x0, ph=y1 - y0))
    print(f'  chart: {kb / 1000:.2f} MB')
    row = lambda d: '{ ' + ', '.join(f"{k}: {json.dumps(round(v, 3) if isinstance(v, float) else v, ensure_ascii=False)}" for k, v in d.items()) + ' }'
    with open(os.path.join(ROOT, 'src', 'causeway', 'ui', 'art', 'spots.ts'), 'w') as f:
        f.write('// Written by art/causeway/build.py: the map\'s pictures, and clear places for its lettering. Do not edit.\n')
        f.write(f"export const CHART = {{\n  overview: {row(dict(src='chart', w=1200, h=round(1200 * h / w)))},\n  tiles: [\n" + ''.join(f'    {row(t)},\n' for t in tiles))
        f.write(f"  ],\n  compass: {row(letters['compass'])},\n  title: {row(letters['title'])},\n  names: [\n" + ''.join(f'    {row(n)},\n' for n in letters['names']) + '  ],\n  labels: {\n' + ''.join(f'    {k}: {row(v)},\n' for k, v in labels.items()) + '  },\n};\n')


TOWN_R = 1.6  # as in the engine's map.ts


# letter widths of the map's face (Cabin Condensed 600), in hundredths of the type size
WIDTHS = {c: v / 100 for v, cs in {16: "'", 19: ' .', 21: 'ij', 23: 'l', 24: 'IJ', 29: 'fr', 30: 't', 35: '-', 37: 's', 38: 'c', 40: 'z', 42: 'kx', 43: 'agL', 44: 'ev', 45: 'F', 47: 'uy', 48: 'hnoTZ', 49: 'bdpqE', 50: 'S', 51: 'P', 52: 'CY', 53: 'K', 54: 'AR', 55: 'BX', 57: 'GV', 61: 'N', 62: 'wDU', 64: 'H', 65: 'OQ', 72: 'M', 75: 'm', 82: 'W'}.items() for c in cs}
def width(text, size=3.1): return sum(WIDTHS.get(c, .5) for c in text) * size + .7  # and its halo


def label_towns(m, g, lines):
    """Moves each town's name to where it hides the least track, fewest badges and no other town or name."""
    cost = np.zeros_like(g.x)
    for l, c in lines:
        cost += (g.near([c]) < (1.5 if l['slots'] == 2 else .95)) * 1.0
        at = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]; n = l['length']; mid = at[-1] / 2 if n < 2 else TOWN_R + (at[-1] - 2 * TOWN_R) * -(-n // 2) / n
        cost += (np.hypot(g.x - np.interp(mid, at, c[:, 0]), g.y - np.interp(mid, at, c[:, 1])) < 1.6) * 5.0
    for t in m['towns']: cost += (np.hypot(g.x - t['x'], g.y - t['y']) < 1.9) * 9.0
    total = cost.cumsum(0).cumsum(1) / g.R ** 2
    def under(b):
        x0, y0, x1, y1 = (int(np.clip((v + g.M) * g.R, 1, lim - 1)) for v, lim in zip(b, (g.gw, g.gh, g.gw, g.gh))); return total[y1, x1] - total[y0, x1] - total[y1, x0] + total[y0, x0]
    tall, options = 2.7, {}
    for t in m['towns']:
        w = width(t['name']); options[t['id']] = []
        for a in np.arange(0, 360, 7.5):
            for reach in (2.1, 2.6, 3.2):
                ux, uy = np.cos(np.radians(a)), np.sin(np.radians(a)); y = t['y'] + uy * (reach + tall / 2)
                for anchor, x0 in (('start', t['x'] + max(ux, -.6) * reach), ('end', t['x'] + min(ux, .6) * reach - w), ('middle', t['x'] + ux * reach - w / 2)):
                    b = (x0, y - tall / 2, x0 + w, y + tall / 2)
                    if b[0] < .6 or b[2] > m['w'] - .6 or b[1] < .6 or b[3] > m['h'] - .6: continue
                    ex, ey = max(b[0] - t['x'], 0, t['x'] - b[2]), max(b[1] - t['y'], 0, t['y'] - b[3]); d = np.hypot(ex, ey)
                    if d < 1.75: continue
                    dx = {'start': x0, 'end': x0 + w, 'middle': x0 + w / 2}[anchor] - t['x']
                    options[t['id']].append((under(b) + (d - 1.75) * 1.3 + .25 * abs(uy), b, dict(dx=round(float(dx), 2), dy=round(float(y - t['y']), 2), anchor=anchor)))
    lap = lambda p, q: max(0, min(p[2], q[2]) - max(p[0], q[0]) + .3) * max(0, min(p[3], q[3]) - max(p[1], q[1]) + .3)
    pick = {k: min(v, key=lambda o: o[0]) for k, v in options.items()}
    for _ in range(8):
        for k in pick: pick[k] = min(options[k], key=lambda o: o[0] + 6 * sum(lap(o[1], pick[q][1]) for q in pick if q != k))
    print('  labels hide', round(float(sum(o[0] for o in pick.values())), 1), 'square units of track; worst:', max(pick, key=lambda k: pick[k][0]))
    for t in m['towns']: t['label'] = pick[t['id']][2]
    return {k: o[2] for k, o in pick.items()}


def place(m, g, lines, state, land, geo):
    """Finds clear places for the lettering: off links, towns and town names, on the right sort of ground."""
    busy = g.near([c for _, c in lines], [(t['x'], t['y']) for t in m['towns']]); words = np.zeros_like(busy, bool)
    def cover(cx, cy, w, h): words[(np.abs(g.x - cx) < w / 2) & (np.abs(g.y - cy) < h / 2)] = True
    for t in m['towns']:
        l = t['label']; w = width(t['name']); cover(t['x'] + l['dx'] + {'start': w / 2, 'end': -w / 2, 'middle': 0}[l['anchor']], t['y'] + l['dy'], w + .6, 3.4)
    free = np.minimum(busy, nd.distance_transform_edt(~words) / g.R)
    clear = lambda x, y: free[int(np.clip((y + g.M) * g.R, 0, g.gh - 1)), int(np.clip((x + g.M) * g.R, 0, g.gw - 1))]
    out = []
    def best(text, size, space, home, reach, kind, need):
        """Tries spots and slopes near `home`; keeps the clearest that still sits on its ground."""
        top, rows = None, text.split('|'); w = max(map(len, rows)) * (size * .66 + space); tall = size * 1.25
        spots = [(u, (k - (len(rows) - 1) / 2) * tall) for k in range(len(rows)) for u in np.linspace(-w / 2, w / 2, 9)]
        for a in (0, -12, 12, -24, 24, -38, 38, -55, 55, -72, 72):
            c, s = np.cos(np.radians(a)), np.sin(np.radians(a))
            for dx in np.arange(-reach, reach + .1, .75):
                for dy in np.arange(-reach, reach + .1, .75):
                    x, y = home[0] + dx, home[1] + dy; line = [(x + c * u - s * v, y + s * u + c * v) for u, v in spots]
                    if any(not (2 < p < m['w'] - 2 and 2 < q < m['h'] - 2) or need(p, q) < .4 for p, q in line): continue
                    v = min(min(clear(p, q) for p, q in line), size * .5 + 1.3) * 3 - .05 * np.hypot(dx, dy) - .012 * abs(a)
                    if top is None or v > top[0]: top = (v, x, y, a, line)
        if top is None: print(f'  no room for {text}'); return
        v, x, y, a, line = top
        for p, q in line: cover(p, q, size, size)
        np.minimum(free, nd.distance_transform_edt(~words) / g.R, out=free)
        out.append(dict(text=text, kind=kind, x=float(x), y=float(y), size=size, angle=a, space=space))
        print(f'  {text}: clearance {v / 3:.1f}')
    at = lambda f: lambda p, q: f[int(np.clip((q + g.M) * g.R, 0, g.gh - 1)), int(np.clip((p + g.M) * g.R, 0, g.gw - 1))]
    inn, off, sea = at(state), at(np.minimum(-state, land) - .6), at(-land - .4)
    for name, home, reach in [('PANHANDLE', (-100.9, 35.6), 7), ('WEST|TEXAS', (-103.9, 30.8), 9), ('HILL|COUNTRY', (-99.6, 30.6), 8), ('PINEY|WOODS', (-94.6, 31.6), 8), ('NORTH|TEXAS', (-97.6, 33.4), 8), ('SOUTH|TEXAS', (-98.6, 28.0), 7), ('GULF|COAST', (-96.2, 29.3), 7)]:
        best(name, 1.35, .3, geo([home])[0], reach, 'region', inn)
    for name, home, size in [('Gulf of Mexico', (91, 93), 2.5)]: best(name, size, .3, home, 9, 'sea', sea)
    for name, home, size in [('New Mexico', (17, 36), 2.6), ('Oklahoma', (72, 20), 2.6), ('Mexico', (32, 84), 2.6), ('Arkansas', (96.2, 22), 1.7)]: best(name, size, .5, home, 9, 'beyond', off)
    return dict(names=out, compass=dict(x=14.0, y=90.0, r=9.0), title=dict(x=13.6, y=9.0, w=24.0))


def hero():
    size = (800, 450) if DRAFT else (1600, 900)
    run(exe('hero'), tmp('hero.raw'), *size, 1 if DRAFT else 4)
    im = raw(tmp('hero.raw')); im.save(tmp('hero.png'))
    if not DRAFT: save(im, 'hero', 80, 118)


def main():
    names = [a for a in sys.argv[1:] if a in ('chart', 'hero')] or ['chart', 'hero']
    if 'chart' in names: chart()
    if 'hero' in names: hero()


main()
