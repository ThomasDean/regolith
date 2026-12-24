#!/usr/bin/env python3
"""Renders all of Regolith's artwork into public/art. Everything is original and generated here.

    python3 art/build.py              everything (about 8 minutes on two cores)
    python3 art/build.py cards        one part: planets, tiles, tokens, moons, cards or keyart
    python3 art/build.py cards birds,comet     just these cards (also tiles city,ocean and tokens heat)

Needs gcc with OpenMP, and Python with numpy and Pillow. The list of cards and maps comes from the
game itself (scripts/art-manifest.ts), so a new card only needs `python3 art/build.py cards its-id`.
"""
import os, subprocess, sys, tempfile
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'public', 'art')
TMP = os.environ.get('ART_TMP') or tempfile.mkdtemp(prefix='regolith-art-')

TILES = [('ocean', 4), ('greenery', 4), ('city', 4), ('capital', 1), ('mine', 2), ('nuclear', 1), ('lava', 1), ('preserve', 1),
         ('restricted', 1), ('commercial', 1), ('industrial', 1), ('ecological', 1), ('mohole', 1), ('deimos', 1), ('special', 1)]
TOKENS = ['mc', 'steel', 'titanium', 'plants', 'energy', 'heat']
# map: (terrain seed, which pole has the ice cap); a seed ending in 5 gives the cap more room
MAPS = {'tharsis': (3, 'n'), 'hellas': (25, 's'), 'elysium': (7, 'n'), 'utopia': (11, 'n'), 'cimmeria': (16, 's'), 'vastitas': (45, 'n'), 'amazonis': (22, 'n')}
MOONS = ['callisto', 'ceres', 'enceladus', 'europa', 'ganymede', 'io', 'luna', 'miranda', 'pluto', 'titan', 'triton', 'venus', 'earth', 'jupiter']


def run(*cmd): subprocess.run([str(c) for c in cmd], check=True)
def exe(name):
    path = os.path.join(TMP, name)
    run('gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', os.path.join(HERE, name + '.c'), '-o', path, '-lm')
    return path
def webp(raw, out, quality, size=None):
    b = open(raw, 'rb').read()
    w, h = np.frombuffer(b[:8], '<i4')
    im = Image.fromarray(np.frombuffer(b[8:], 'u1').reshape(h, w, 4), 'RGBA')
    if im.getextrema()[3][0] == 255: im = im.convert('RGB')
    if size: im = im.resize(size, Image.LANCZOS)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out, 'WEBP', quality=quality, method=6)


def main():
    part = sys.argv[1] if len(sys.argv) > 1 else 'all'
    only = sys.argv[2].split(',') if len(sys.argv) > 2 else None
    want = lambda p: part in ('all', p)
    run('npx', 'tsx', os.path.join(ROOT, 'scripts', 'art-manifest.ts'), TMP)
    raw = lambda n: os.path.join(TMP, n + '.raw')
    if want('planets'):
        planet = exe('planet')
        for name, (seed, cap) in MAPS.items():
            for living in (0, 1):
                run(planet, os.path.join(TMP, name + '.map'), seed, cap, living, 1160, raw('p'))
                webp(raw('p'), f'{OUT}/planets/{name}-{"living" if living else "barren"}.webp', 78)
            run(planet, os.path.join(TMP, name + '.map'), seed, cap, 0, 1160, raw('p'))
            webp(raw('p'), f'{OUT}/planets/{name}-thumb.webp', 78, (176, 176))
    if want('moons'):
        planet = exe('planet')
        for i, m in enumerate(MOONS):
            run(planet, 'moon', m, 4 + i, 168, raw('m')); webp(raw('m'), f'{OUT}/moons/{m}.webp', 80)
    if want('tiles'):
        tiles = exe('tiles')
        for name, n in TILES:
            for v in range(1, n + 1):
                if only and name not in only: continue
                run(tiles, name, v, 216, raw('t')); webp(raw('t'), f'{OUT}/tiles/{name}-{v}.webp', 84)
    if want('tokens'):
        tiles = exe('tiles')
        for name in only or TOKENS: run(tiles, name, 1, 128, raw('k')); webp(raw('k'), f'{OUT}/tokens/{name}.webp', 88)
    if want('keyart'):
        scenes = exe('scenes')
        lst = os.path.join(TMP, 'keyart.txt')
        open(lst, 'w').write('hero-barren hero barren\nhero-living hero living\nbackdrop backdrop deep\n')
        run(scenes, lst, TMP, 2200, 1238)
        for k in ('hero-barren', 'hero-living', 'backdrop'): webp(raw(k), f'{OUT}/{k}.webp', 72, (800, 450) if k == 'backdrop' else None)
    if want('cards'):
        scenes = exe('scenes')
        lines = [l for l in open(os.path.join(TMP, 'cards.txt')) if not only or l.split()[0] in only]
        lst = os.path.join(TMP, 'cards-now.txt'); open(lst, 'w').writelines(lines)
        run(scenes, lst, TMP, 480, 252)
        for l in lines: webp(raw(l.split()[0]), f'{OUT}/cards/{l.split()[0]}.webp', 74)
    total = sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(OUT) for f in fs)
    print(f'public/art: {total / 1e6:.1f} MB')


main()
