#!/usr/bin/env python3
"""Paints all of Fathom's artwork into public/art/fathom. Everything is original and made here.

    python3 art/fathom/build.py                   everything (about 2 minutes on two cores)
    python3 art/fathom/build.py fish              one part: fish, ocean, tokens, goals or menu
    python3 art/fathom/build.py fish opah,manta   just these fish

Fish anatomy lives in fish.py; fish.c and ocean.c do the painting. Needs gcc with OpenMP, and Python
with numpy, Pillow and cairocffi. A new fish needs an entry in fish.py under the id it has in
src/fathom/engine/cards.ts. After repainting, bump ART in public/sw.js so installed apps fetch it.
"""
import math, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(os.path.dirname(HERE)), 'public', 'art', 'fathom')
TMP = os.environ.get('ART_TMP') or tempfile.mkdtemp(prefix='fathom-art-')
os.makedirs(TMP, exist_ok=True)
sys.path.insert(0, HERE)
FW, FH = 560, 280  # a fish picture
PLAYERS = {'red': '#e4574a', 'blue': '#4a9fe4', 'green': '#5fc07a', 'yellow': '#e8c547', 'purple': '#b077e0'}
raw = lambda n: os.path.join(TMP, n + '.raw')


def exe(name):
    path = os.path.join(TMP, name)
    subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', os.path.join(HERE, name + '.c'), '-o', path, '-lm'], check=True)
    return path
def load(name):
    b = open(raw(name), 'rb').read(); w, h = np.frombuffer(b[:8], '<i4')
    return Image.fromarray(np.frombuffer(b[8:], 'u1').reshape(h, w, 4), 'RGBA')
def save(im, name, q):
    p = os.path.join(OUT, name + '.webp'); os.makedirs(os.path.dirname(p), exist_ok=True); im.save(p, 'WEBP', quality=q, method=6, alpha_quality=80)

def paint_fish(ids=None):
    import fish
    if ids: fish.out[:] = [f for f in fish.out if f.id in ids]
    spec = os.path.join(TMP, 'fish.txt'); fish.write(spec)
    subprocess.run([exe('fish'), spec, TMP, str(FW), str(FH)], check=True, stdout=subprocess.DEVNULL)
def need(*ids):
    miss = [i for i in ids if not os.path.exists(raw(i))]
    if miss: paint_fish(miss)
def sprite(id, w, angle=0, flip=False, dim=1.0, alpha=1.0):
    im = load(id); im = im.crop(im.getbbox()); im = im.resize((int(w), max(1, int(im.height * w / im.width))), Image.LANCZOS)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if angle: im = im.rotate(angle, Image.BICUBIC, expand=True)
    if dim != 1: a = im.getchannel('A'); im = ImageEnhance.Brightness(im.convert('RGB')).enhance(dim).convert('RGBA'); im.putalpha(a)
    if alpha != 1: im.putalpha(im.getchannel('A').point(lambda v: int(v * alpha)))
    return im
def put(bg, im, cx, cy): bg.alpha_composite(im, (0, 0)) if False else bg.paste(im, (int(cx - im.width / 2), int(cy - im.height / 2)), im)
def paste(bg, im, cx, cy):  # alpha-over that keeps a transparent background right
    lay = Image.new('RGBA', bg.size); lay.paste(im, (int(cx - im.width / 2), int(cy - im.height / 2))); bg.alpha_composite(lay)

SHOAL = [(.20, .34, .30, 5), (.50, .20, .30, -4), (.80, .32, .28, 6), (.30, .58, .33, -3), (.62, .50, .34, 4), (.88, .60, .26, -6), (.46, .80, .30, 3), (.74, .82, .26, -4)]
def shoal(w, h, k=1.0, fish='minnow'):
    bg = Image.new('RGBA', (w, h))
    for x, y, s, a in SHOAL: paste(bg, sprite(fish, w * s * k, a), w * x, h * y)
    return bg

# ---------- tokens ----------
def glass(S, base, hi, rim, spot=None):  # a lit bead
    y, x = np.mgrid[0:S, 0:S]; u = (x + .5) / S * 2 - 1; v = (y + .5) / S * 2 - 1; r = np.sqrt(u * u + v * v) / .92; a = np.clip((1 - r) * S * .46 + .5, 0, 1)
    nz = np.sqrt(np.clip(1 - r * r, 0, 1)); base, hi, rim = (np.array(c, float) for c in (base, hi, rim)); l = np.clip(-.45 * u - .62 * v + .55 * nz, 0, 1)[..., None]
    c = base * (.42 + .75 * l) + (hi - base) * np.clip(1.15 * (v * .8 + .1) * (1 - nz[..., None][..., 0]), 0, 1)[..., None] * .9; c = c + (rim - c) * (np.clip((r - .82) / .18, 0, 1) ** 2)[..., None] * .75
    if spot: d = np.hypot(u - spot[0], v - spot[1]); c = c * (1 - .85 * np.clip((spot[2] - d) * 9, 0, 1))[..., None]
    g = np.exp(-(((u + .36) ** 2 + (v + .42) ** 2) * 26))[..., None] * 255 + np.exp(-(((u - .30) ** 2 + (v - .46) ** 2) * 14))[..., None] * 70
    return Image.fromarray(np.dstack([np.clip(c + g, 0, 255), a * 255]).astype('u1'), 'RGBA')
def diver(col, S=160):  # a diver heading down, seen from the side, in the player's colour
    import cairocffi as cairo
    K = 3; s = cairo.ImageSurface(cairo.FORMAT_ARGB32, S * K, S * K); c = cairo.Context(s); c.scale(S * K / 100, S * K / 100); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
    r, g, b = (int(col[i:i + 2], 16) / 255 for i in (1, 3, 5)); dk = (r * .42, g * .42, b * .42); lt = (min(1, r * .7 + .42), min(1, g * .7 + .42), min(1, b * .7 + .42)); ink = (.03, .08, .13)
    c.translate(50, 50); c.rotate(math.radians(-128)); c.translate(-50, -50)
    def limb(pts, w, rgb):
        for ww, k in ((w + 3.6, ink), (w, rgb)):
            c.set_source_rgb(*k); c.set_line_width(ww); c.move_to(*pts[0]); c.curve_to(*pts[1], *pts[2], *pts[3]) if len(pts) == 4 else [c.line_to(*p) for p in pts[1:]]; c.stroke()
    def poly(pts, rgb):
        c.move_to(*pts[0]); [c.line_to(*p) for p in pts[1:]]; c.close_path(); c.set_source_rgb(*ink); c.set_line_width(3.6); c.stroke_preserve(); c.set_source_rgb(*rgb); c.fill()
    limb([(62, 54), (74, 60), (80, 50), (88, 58)], 8, dk); poly([(86, 53), (101, 58), (100, 70), (87, 63)], (.95, .80, .25))
    limb([(40, 36), (52, 33), (60, 36)], 13, (.78, .82, .84)); limb([(41, 34), (58, 34)], 3.5, (.95, .97, .98))
    limb([(38, 50), (48, 52), (56, 50), (62, 50)], 17, (r, g, b)); limb([(38, 46), (47, 47), (55, 46), (61, 46)], 4.5, lt); limb([(60, 48), (72, 50), (80, 40), (90, 44)], 8.5, (r, g, b)); poly([(88, 39), (103, 38), (105, 50), (90, 49)], (.95, .80, .25))
    limb([(38, 54), (30, 66), (20, 66), (12, 62)], 7, (r, g, b)); c.arc(10.5, 61.5, 4, 0, 7); c.set_source_rgb(.96, .78, .62); c.fill()
    c.arc(26, 48, 13, 0, 7); c.set_source_rgb(*ink); c.fill(); c.arc(26, 48, 11.2, 0, 7); c.set_source_rgb(*dk); c.fill(); c.arc(26, 46.8, 9.6, 0, 7); c.set_source_rgb(r, g, b); c.fill()
    c.save(); c.translate(19, 49); c.rotate(-.15); c.scale(1, 1.25); c.arc(0, 0, 7.2, 0, 7); c.restore(); c.set_source_rgb(*ink); c.fill(); c.save(); c.translate(19, 49); c.rotate(-.15); c.scale(1, 1.25); c.arc(0, 0, 5.6, 0, 7); c.restore(); c.set_source_rgb(.62, .92, .98); c.fill(); c.set_source_rgba(1, 1, 1, .85); c.set_line_width(1.8); c.move_to(16.5, 45); c.line_to(18.5, 52); c.stroke()
    a = np.frombuffer(bytes(s.get_data()), 'u1').reshape(S * K, S * K, 4).astype(float); al = a[..., 3:] / 255; rgb = np.where(al > 0, a[..., :3] / np.maximum(al, 1e-3), 0)[..., ::-1]
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a[..., 3]]).astype('u1'), 'RGBA').resize((S, S), Image.LANCZOS)
def tokens():
    need('fry', 'minnow'); S = 128
    egg = glass(S, (246, 142, 44), (255, 214, 120), (176, 72, 14)); d = ImageDraw.Draw(egg); 
    emb = Image.new('RGBA', (S * 4, S * 4)); e = ImageDraw.Draw(emb); e.arc((150, 170, 380, 400), 20, 250, fill=(120, 40, 10, 210), width=40); e.ellipse((285, 160, 385, 260), fill=(28, 18, 20, 255)); e.ellipse((305, 180, 335, 210), fill=(255, 244, 220, 255)); egg.alpha_composite(emb.resize((S, S), Image.LANCZOS)); save(egg, 'tokens/egg', 88)
    fry = Image.new('RGBA', (160, 104)); paste(fry, sprite('fry', 152), 80, 52); save(fry, 'tokens/fry', 88)
    b = glass(176, (18, 84, 118), (90, 220, 230), (150, 240, 240)); sh = shoal(150, 118, 1.12); paste(b, sh, 88, 90); save(b, 'tokens/school', 88)
    for n, c in PLAYERS.items(): save(diver(c), f'tokens/diver-{n}', 88)
    bait = shoal(FW, FH, .92); save(bait, 'fish/bait', 80)

# ---------- goal medals ----------
def disc(S, top, bottom, rays=False):
    y, x = np.mgrid[0:S, 0:S]; v = y / S; c = np.array(top, float) * (1 - v[..., None]) + np.array(bottom, float) * v[..., None]
    if rays: a = np.arctan2(y + S * .25, x - S * .36); c += (np.clip(np.sin(a * 17) * .5 + .3, 0, 1) * np.clip(1 - v * 1.1, 0, 1))[..., None] * 75
    return Image.fromarray(np.dstack([np.clip(c, 0, 255), np.full((S, S), 255.)]).astype('u1'), 'RGBA')
def medal(pic, S=240):
    y, x = np.mgrid[0:S, 0:S]; u = (x + .5) / S * 2 - 1; v = (y + .5) / S * 2 - 1; r = np.hypot(u, v); a = np.clip((.985 - r) * S / 2, 0, 1); inn = np.clip((.845 - r) * S / 2, 0, 1)[..., None]
    k = (r - .915) / .07; l = np.clip(.62 - .55 * (u + v) * .7 * np.sign(k) * np.abs(k) ** .6 + .25 * (1 - k * k), .15, 1.25)[..., None]; brass = np.array([226, 178, 92.]) * l + np.array([40, 20, 0.]) * (1 - l); p = np.asarray(pic.convert('RGB'), float); sh = np.clip((.845 - r) * 7, .35, 1)[..., None]
    return Image.fromarray(np.dstack([np.clip(p * sh * inn + brass * (1 - inn), 0, 255), a * 255]).astype('u1'), 'RGBA')
def goals():
    S = 240; SUN, SEA, DEEP = ((120, 226, 220), (18, 110, 146)), ((40, 140, 176), (10, 54, 96)), ((14, 48, 86), (3, 8, 20)); need('fry', 'yellow-tang', 'clownfish', 'blue-tang', 'great-white', 'anglerfish', 'dragonfish', 'whale-shark', 'grouper', 'sardine', 'minnow', 'garibaldi', 'opah', 'viperfish')
    if not os.path.exists(os.path.join(OUT, 'tokens/egg.webp')): tokens()
    egg = Image.open(os.path.join(OUT, 'tokens/egg.webp')).convert('RGBA'); E = lambda n: egg.resize((n, n), Image.LANCZOS)
    m = disc(S, *SUN); [paste(m, E(n), x, y) for x, y, n in ((74, 140, 66), (118, 166, 62), (62, 98, 48))]; paste(m, sprite('fry', 122, 8), 146, 84); save(medal(m), 'goals/brood', 86)
    m = disc(S, *SEA); [paste(m, sprite(f, 84), x, 120) for f, x in (('garibaldi', 62), ('blue-tang', 122), ('yellow-tang', 184))]; d = Image.new('RGBA', (S, S)); q = ImageDraw.Draw(d); [q.line((14, y, 226, y), fill=(255, 255, 255, 80), width=4) for y in (74, 166)]; m.alpha_composite(d); save(medal(m), 'goals/rows', 86)
    m = disc(S, *SEA); paste(m, shoal(200, 160, 1.15), 120, 122); save(medal(m), 'goals/schools', 86)
    m = disc(S, (30, 104, 140), (8, 34, 64)); paste(m, sprite('great-white', 320, -6), 190, 128); save(medal(m), 'goals/hunters', 86)
    m = disc(S, *DEEP); paste(m, sprite('anglerfish', 186), 124, 112); save(medal(m), 'goals/deep', 86)
    m = disc(S, (190, 246, 226), (30, 150, 178), True); paste(m, sprite('yellow-tang', 128, 6), 124, 128); save(medal(m), 'goals/sunlit', 86)
    m = disc(S, *SEA); paste(m, sprite('whale-shark', 268, 4), 140, 112); paste(m, sprite('minnow', 34), 62, 182); save(medal(m), 'goals/giants', 86)
    m = disc(S, *SEA); paste(m, sprite('grouper', 214), 152, 118); paste(m, sprite('sardine', 64), 42, 128); save(medal(m), 'goals/feast', 86)
    m = disc(S, (120, 226, 220), (3, 8, 24)); [paste(m, sprite(f, w), 120, y) for f, w, y in (('clownfish', 78, 56), ('opah', 74, 120), ('viperfish', 96, 188))]; save(medal(m), 'goals/columns', 86)
    m = disc(S, (246, 190, 110), (22, 70, 120)); d = Image.new('RGBA', (S * 2, S * 2)); q = ImageDraw.Draw(d); pts = [(S + (170 if i % 2 == 0 else 62) * math.sin(i * math.pi / 5), S - (170 if i % 2 == 0 else 62) * math.cos(i * math.pi / 5)) for i in range(10)]; q.polygon(pts, fill=(255, 224, 138, 255)); [q.polygon([(S, S), pts[i], pts[i + 1]], fill=(236, 172, 66, 255)) for i in range(0, 10, 2)]; m.alpha_composite(d.resize((S, S), Image.LANCZOS)); save(medal(m), 'goals/final', 86)

# ---------- the ocean and the menu ----------
def ocean():
    subprocess.run([exe('ocean'), 'board', '7', '1200', '2000', raw('_ocean')], check=True); save(load('_ocean').convert('RGB'), 'ocean', 80)
def menu():
    need('blue-tang', 'yellow-tang', 'clownfish', 'manta', 'moorish-idol', 'parrotfish', 'lionfish', 'hammerhead', 'mahi', 'anthias', 'minnow')
    subprocess.run([exe('ocean'), 'hero', '7', '1600', '900', raw('_hero')], check=True); m = load('_hero')
    for f, w, x, y, a, fl, d, al in (('manta', 380, 1130, 250, 10, 0, .85, .92), ('hammerhead', 330, 1400, 560, 4, 0, .62, .8), ('anthias', 130, 690, 520, 4, 0, .95, 1), ('anthias', 105, 800, 465, -5, 0, .9, 1), ('anthias', 115, 850, 560, 6, 0, .9, 1), ('parrotfish', 300, 560, 330, -5, 1, 1, 1), ('blue-tang', 190, 980, 620, 5, 0, .95, 1), ('yellow-tang', 170, 1110, 740, -4, 0, .95, 1), ('moorish-idol', 170, 360, 520, 0, 1, 1, 1), ('lionfish', 260, 790, 730, 3, 0, 1, 1), ('clownfish', 120, 210, 700, 6, 1, 1.05, 1)): paste(m, sprite(f, w, a, fl, d, al), x, y)
    im = m.convert('RGB'); save(im, 'menu', 78); save(im.crop((480, 0, 1200, 900)).resize((720, 900), Image.LANCZOS), 'menu-tall', 76)

def main():
    part = sys.argv[1] if len(sys.argv) > 1 else 'all'; only = sys.argv[2].split(',') if len(sys.argv) > 2 else None; want = lambda p: part in ('all', p)
    if want('fish'):
        import fish; ids = [f.id for f in fish.out if not only or f.id in only]; paint_fish(only)
        for i in ids:
            if i not in ('fry', 'minnow'): save(load(i), f'fish/{i}', 80)
    if want('tokens'): tokens()
    if want('goals'): goals()
    if want('ocean'): ocean()
    if want('menu'): menu()
    print(f'public/art/fathom: {sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(OUT) for f in fs) / 1e6:.1f} MB')


if __name__ == '__main__': main()
