"""Offline map generator for the Merrow Isles: coastlines from rails + hand-placed capes and bays,
then link curves by random-restart descent. Emits map.json and check.png. All geography invented."""
import json, sys, math
import numpy as np
from scipy import ndimage
from skimage import measure
from layout import *

R = 5  # R = pixels per unit
rng = np.random.default_rng(11)
yy, xx = np.mgrid[0:H * R + 1, 0:W * R + 1] / R
def seg_dist(ax, ay, bx, by, ra=0, rb=0):
    d = np.array([bx - ax, by - ay], float); L2 = max(1e-9, d @ d)
    t = np.clip(((xx - ax) * d[0] + (yy - ay) * d[1]) / L2, 0, 1)
    return np.hypot(xx - ax - t * d[0], yy - ay - t * d[1]) - (ra + (rb - ra) * t)
def rdp(pts, eps):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; d = b - a; L = np.hypot(*d)
    dist = np.hypot(*(pts - a).T) if L < 1e-9 else np.abs(d[0] * (pts[:, 1] - a[1]) - d[1] * (pts[:, 0] - a[0])) / L
    i = int(dist.argmax())
    if dist[i] <= eps: return np.array([a, b])
    return np.vstack([rdp(pts[:i + 1], eps)[:-1], rdp(pts[i:], eps)])


state = np.round(np.array([XY(*p) for p in OUT]), 1)
barriers = {}
isle = np.full_like(xx, -99.)
for name, (pts, hw) in BARRIERS.items():
    f = np.max([-seg_dist(*pts[i], *pts[i + 1], hw * (.55 if i == 0 else 1), hw * (.45 if i == len(pts) - 2 else 1)) for i in range(len(pts) - 1)], 0)
    isle = np.maximum(isle, f)
    c = max(measure.find_contours(f, 0), key=len)[:, ::-1] / R
    i = int(np.argmax(np.hypot(*(c - c[0]).T)))
    o = np.vstack([rdp(c[:i + 1], .12)[:-1], rdp(c[i:], .12)])[:-1]
    if np.sum(o[:, 0] * np.roll(o[:, 1], -1) - np.roll(o[:, 0], -1) * o[:, 1]) < 0: o = o[::-1]
    barriers[name] = np.round(o, 1)
if np.sum(state[:, 0] * np.roll(state[:, 1], -1) - np.roll(state[:, 0], -1) * state[:, 1]) < 0: state = state[::-1]
mask = measure.grid_points_in_poly(xx.shape, state[:, ::-1] * R)
main = np.where(mask, ndimage.distance_transform_edt(mask), -ndimage.distance_transform_edt(~mask)) / R
# the Gulf: outside the state, south and east of the shore
lab_, _ = ndimage.label(~mask)
anyland = np.maximum(main, isle)
gulf = (~mask) & (yy > 70) & (xx > 70)
offland = np.where(gulf, 0., 1.)   # everything that isn't the Gulf counts as land to a ferry
def catmull(p, k=4):
    p = np.array(p, float); q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); o = []
    for i in range(len(p) - 1):
        a, b, c, d = q[i:i + 4]
        for t in np.arange(k) / k: o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(o + [p[-1]])
rivers = {}
for n_, pts in RIVERS.items():
    q = catmull([XY(*p) for p in pts], 6)
    # a little meander, more on the lower course
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; g_ = np.gradient(q, axis=0); nn = np.stack([-g_[:, 1], g_[:, 0]], 1) / np.hypot(*g_.T)[:, None]
    ph = sum(map(ord, n_)); w = np.minimum(1, np.minimum(s, s[-1] - s) / 3)
    q = q + nn * (np.sin(s / 1.15 + ph) * .28 * w * (.4 + .6 * s / s[-1]))[:, None]
    rivers[n_] = np.round(rdp(q, .06), 1)
def samp(F, p): return ndimage.map_coordinates(F, [np.clip(p[:, 1], 0, H) * R, np.clip(p[:, 0], 0, W) * R], order=1)

T = np.linspace(0, 1, 41)
B = np.stack([(1 - T) ** 3, 3 * (1 - T) ** 2 * T, 3 * (1 - T) * T ** 2, T ** 3], 1)
XY = {k: np.array([t['x'], t['y']], float) for k, t in TOWNS.items()}
names = list(TOWNS); TP = np.array([XY[n] for n in names])

def curve(l, c): return B @ np.array([XY[l[0]], c[0], c[1], XY[l[1]]])
def length(p): return np.hypot(*np.diff(p, axis=0).T).sum()

def selfcost(l, c):
    a, b, terr, n, slots = l[:5]; kind = 'ferry' if terr.endswith('*') else 'rail'
    p = curve(l, c); A, Bb = XY[a], XY[b]; chord = np.hypot(*(Bb - A))
    L = length(p); cost = 10 * (L / chord - 1) ** 2 * 6 + (L / chord - 1) * 6
    # evenness of the parameterisation and no kinks
    s = np.hypot(*np.diff(p, axis=0).T); cost += 2 * (s.std() / s.mean())
    dd = np.diff(p, 2, axis=0); cost += 2.2 * np.abs(np.diff(np.unwrap(np.arctan2(*np.diff(p, axis=0).T[::-1])))).sum() ** 2
    th = np.abs(np.diff(np.unwrap(np.arctan2(*np.diff(p, axis=0).T[::-1])))) / np.maximum(.05, (s[1:] + s[:-1]) / 2)
    cost += (np.clip(th - .085, 0, None) ** 2).sum() * 700
    # other towns
    o = [i for i, nme in enumerate(names) if nme not in (a, b)]
    d = np.hypot(p[:, None, 0] - TP[None, o, 0], p[:, None, 1] - TP[None, o, 1]).min(0)
    cost += (np.clip(4.8 - d, 0, None) ** 2 * 3).sum()
    # medium
    da = np.hypot(*(p - A).T); db = np.hypot(*(p - Bb).T)
    if kind == 'ferry':
        far = (da > 3) & (db > 3)
        cost += (np.clip(samp(anyland, p) + .9, 0, None)[far] ** 2).sum() * 6
    else:
        far = (da > 1.6) & (db > 1.6)
        cost += (np.clip(1.4 - samp(anyland if TOWNS[a]['name'] == 'Galveston' or TOWNS[b]['name'] == 'Galveston' else main, p), 0, None)[far] ** 2).sum() * (6 if 'galveston' not in (a, b) else 0)
    # stay on the sheet
    cost += (np.clip(2.5 - np.minimum(np.minimum(p[:, 0], W - p[:, 0]), np.minimum(p[:, 1], H - p[:, 1])), 0, None) ** 2).sum() * 4
    # room for the sections
    cost += max(0, n * 3.3 + 3.2 + .3 - L) ** 2 * 8
    return cost, p

def pair(l1, p1, l2, p2):
    if min(p1[:, 0].max(), p2[:, 0].max()) + 6 < max(p1[:, 0].min(), p2[:, 0].min()): return 0
    if min(p1[:, 1].max(), p2[:, 1].max()) + 6 < max(p1[:, 1].min(), p2[:, 1].min()): return 0
    want = 3.4 + (.8 if l1[4] == 2 else 0) + (.8 if l2[4] == 2 else 0)
    D = np.hypot(p1[:, None, 0] - p2[None, :, 0], p1[:, None, 1] - p2[None, :, 1])
    shared = [t for t in l1[:2] if t in l2[:2]]
    if not shared:
        return (np.clip(want - D.min(1), 0, None) ** 2).sum() * 2.2 + (np.clip(want - D.min(0), 0, None) ** 2).sum() * 2.2 + (D.min() < .6) * 60
    cost = 0
    d1 = np.min([np.hypot(*(p1 - XY[t]).T) for t in shared], 0); d2 = np.min([np.hypot(*(p2 - XY[t]).T) for t in shared], 0)
    # near a shared town they may close up like the spokes of a wheel (about 38 degrees)
    w1 = np.minimum(want, d1 * .66); w2 = np.minimum(want, d2 * .66)
    cost += (np.clip(w1 - D.min(1), 0, None) ** 2)[d1 > 2].sum() * 2.2 + (np.clip(w2 - D.min(0), 0, None) ** 2)[d2 > 2].sum() * 2.2
    # middles, where the numbers go, need more room
    m1, m2 = p1[20], p2[20]
    cost += max(0, 4 - np.hypot(*(p2 - m1).T).min()) ** 2 * 1.5 + max(0, 4 - np.hypot(*(p1 - m2).T).min()) ** 2 * 1.5
    return cost

def solve(rounds):
    C = []
    for l in LINKS:
        A, Bb = XY[l[0]], XY[l[1]]; d = Bb - A; n = np.array([-d[1], d[0]])
        bend = l[5] if len(l) > 5 else 0
        C.append(np.array([A + d / 3 + n * bend, A + 2 * d / 3 + n * bend]))
    S, PS = map(list, zip(*[selfcost(l, c) for l, c in zip(LINKS, C)]))
    def pc(i, p): return sum(pair(LINKS[i], p, LINKS[j], PS[j]) for j in range(len(LINKS)) if j != i)
    for r in range(rounds):
        sig = 3.5 * (.86 ** r) + .3
        for i in rng.permutation(len(LINKS)):
            best = S[i] + pc(i, PS[i])
            if best < .25 and r > 3: continue
            for _ in range(40):
                c = C[i] + rng.normal(0, sig, (2, 2)) * (rng.random((2, 1)) < .75)
                s, p = selfcost(LINKS[i], c)
                if s >= best: continue
                t = s + pc(i, p)
                if t < best: best, C[i], S[i], PS[i] = t, c, s, p
        if r % 4 == 3: print('round', r, 'self', round(sum(S), 1), 'pairs', round(sum(pc(i, PS[i]) for i in range(len(LINKS))) / 2, 1), flush=True)
    bad = sorted(((S[i] + pc(i, PS[i]), i) for i in range(len(LINKS))), reverse=True)[:10]
    for v, i in bad: print('  worst', LINKS[i][:4], round(v, 1), 'self', round(S[i], 1))
    return C, PS


rounds = int(sys.argv[1]) if len(sys.argv) > 1 else 14
C, PS = solve(rounds)
# town names: eight places round each town at two distances, chosen together
CH, FS = .5, 2.6
def box(t, dx, dy, an):
    w = len(t['name']) * FS * CH; x = t['x'] + dx - {'start': 0, 'middle': w / 2, 'end': w}[an]; y = t['y'] + dy - FS / 2
    return np.array([x, y, x + w, y + FS])
def opts(t):
    o = []
    for d in (0, .9):
        o += [(2.3 + d, 0, 'start'), (-2.3 - d, 0, 'end'), (0, -3.4 - d, 'middle'), (0, 3.4 + d, 'middle')]
        for sx, an in ((1, 'start'), (-1, 'end')): o += [(sx * (1.5 + d), -2.6 - d / 2, an), (sx * (1.5 + d), 2.6 + d / 2, an)]
        for sx in (-4, 4): o += [(sx, -3.4 - d, 'middle'), (sx, 3.4 + d, 'middle')]
    return o
allp = np.vstack([p[2:-2] for p in PS])
def lcost(k, o):
    t = TOWNS[k]; b = box(t, *o); c = 0
    if b[0] < 1.5 or b[2] > W - 1.5 or b[1] < 1.5 or b[3] > H - 1.5: c += 400
    dx = np.maximum(np.maximum(b[0] - allp[:, 0], allp[:, 0] - b[2]), 0); dy = np.maximum(np.maximum(b[1] - allp[:, 1], allp[:, 1] - b[3]), 0)
    c += (np.clip(1.1 - np.hypot(dx, dy), 0, None)).sum() * 6
    for n2, u in TOWNS.items():
        if n2 != k:
            q = math.hypot(max(b[0] - u['x'], u['x'] - b[2], 0), max(b[1] - u['y'], u['y'] - b[3], 0)); c += max(0, 2.3 - q) * 40
    return c + math.hypot(o[0], o[1]) * .3
def ov(a, b): return max(0, min(a[2], b[2]) + .5 - max(a[0], b[0])) * max(0, min(a[3], b[3]) + .4 - max(a[1], b[1]))
O = {k: sorted(((lcost(k, o), o) for o in opts(t)), key=lambda q: q[0]) for k, t in TOWNS.items()}
pick = {k: 0 for k in TOWNS}
for _ in range(20):
    for k in TOWNS:
        bs = [box(TOWNS[j], *O[j][pick[j]][1]) for j in TOWNS if j != k]
        pick[k] = min(range(len(O[k])), key=lambda i: O[k][i][0] + 30 * sum(ov(box(TOWNS[k], *O[k][i][1]), b) for b in bs))
labels = {k: O[k][pick[k]][1] for k in TOWNS}
for k in TOWNS:
    c = O[k][pick[k]][0]
    if c > 4: print('label', TOWNS[k]['name'], round(c, 1))

def cross(p, q):
    # do two polylines cross?
    def c(a, b, c_): return (b[..., 0] - a[..., 0]) * (c_[..., 1] - a[..., 1]) - (b[..., 1] - a[..., 1]) * (c_[..., 0] - a[..., 0])
    A, Bq = p[:-1, None], p[1:, None]; D, E = q[None, :-1], q[None, 1:]
    hit = ((c(A, Bq, D) * c(A, Bq, E) < 0) & (c(D, E, A) * c(D, E, Bq) < 0)).any(0)
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    return bool(hit.any()) and s[int(np.argmax(hit))] / s[-1] > .42
kinds = []
for l, p in zip(LINKS, PS):
    core = p[3:-3]
    if l[2].endswith('*'): kinds.append('ferry'); continue
    wet = (samp(anyland, core) < -.3).any()
    kinds.append('trestle' if wet or any(cross(core, r) for r in rivers.values()) else 'rail')
json.dump({'outline': state.tolist(), 'barriers': {k: v.tolist() for k, v in barriers.items()}, 'rivers': {k: v.tolist() for k, v in rivers.items()}, 'labels': labels, 'kinds': kinds, 'paths': [np.round(c, 1).tolist() for c in C]}, open('map.json', 'w'))
from collections import Counter
print(Counter(kinds), len(state), {k: len(v) for k, v in rivers.items()})
print('sections:', '  '.join(f"{l[0][:4]}-{l[1][:4]} {l[3]}: {(length(p) - 3.2) / l[3]:.1f}" for l, p in sorted(zip(LINKS, PS), key=lambda q: (length(q[1]) - 3.2) / q[0][3])))
