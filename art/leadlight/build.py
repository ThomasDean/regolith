#!/usr/bin/env python3
"""Renders all of Leadlight's pictures into public/art/leadlight. Everything is original and generated here.

    python3 art/leadlight/build.py                 everything (about five minutes on two cores)
    python3 art/leadlight/build.py glass           one part: glass, shards, joints, window, seals, props, scenes

Needs gcc with OpenMP, and Python with numpy and Pillow. Shard outlines come from
src/leadlight/ui/art/shards.ts, so the pictures always match the shapes the game draws.
"""
import atexit, os, re, shutil, subprocess, sys, tempfile
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
OUT = os.path.join(ROOT, 'public', 'art', 'leadlight')
TMP = os.environ.get('ART_TMP')
if not TMP:
    TMP = tempfile.mkdtemp(prefix='leadlight-art-')
    atexit.register(shutil.rmtree, TMP, True)
KINDS = ['amber', 'rose', 'cobalt', 'moss', 'violet', 'clear']


def run(*cmd): subprocess.run([str(c) for c in cmd], check=True)
def exe(name):
    path = os.path.join(TMP, name)
    run('gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', os.path.join(HERE, name + '.c'), '-o', path, '-lm')
    return path
def picture(prog, *args):
    raw = os.path.join(TMP, 'out.raw')
    run(prog, *args, raw)
    b = open(raw, 'rb').read()
    w, h = np.frombuffer(b[:8], '<i4')
    return Image.fromarray(np.frombuffer(b[8:], 'u1').reshape(h, w, 4), 'RGBA')
def webp(im, name, quality, size=None):
    if im.getextrema()[3][0] == 255: im = im.convert('RGB')
    if size: im = im.resize(size, Image.LANCZOS)
    os.makedirs(OUT, exist_ok=True)
    im.save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=quality, method=6, alpha_quality=85)


def main():
    part = sys.argv[1] if len(sys.argv) > 1 else 'all'
    want = lambda p: part in ('all', p)
    sheets = exe('sheets')
    if want('glass'):
        for k in KINDS:
            for v in (1, 2, 3): webp(picture(sheets, 'pane', k, v), f'pane-{k}-{v}', 86)
    if want('shards'):
        shapes = open(os.path.join(ROOT, 'src/leadlight/ui/art/shards.ts')).read()
        for k in KINDS: webp(picture(sheets, 'shard', k, 1, re.search(rf"{k}: '([^']+)'", shapes)[1]), f'shard-{k}', 84)
    if want('joints'):
        for k in ('ember', 'prism', 'dull'): webp(picture(sheets, 'joint', k), f'joint-{k}', 84)
    if want('window'): webp(picture(sheets, 'window'), 'window', 80)
    if want('seals'):
        for lit in (0, 1): webp(picture(sheets, 'seal', lit), 'seal-lit' if lit else 'seal', 82)
    if want('props'):
        props = exe('props')
        for name, w, h in (('kiln-lit', 372, 270), ('kiln-cold', 372, 270), ('bin-3', 300, 208), ('bin-6', 540, 116)): webp(picture(props, name, w, h), name, 80)
    if want('scenes'):
        scene = exe('scene')
        webp(picture(scene, 'hero', 1280, 720), 'hero', 84)
        webp(picture(scene, 'backdrop', 860, 1864), 'backdrop', 88)
        webp(picture(scene, 'backdrop-wide', 1600, 1000), 'backdrop-wide', 86)
    files = [os.path.join(OUT, f) for f in os.listdir(OUT)]
    print(f'public/art/leadlight: {sum(map(os.path.getsize, files)) / 1e6:.2f} MB in {len(files)} pictures, largest {max(map(os.path.getsize, files)) / 1000:.0f} kB')


main()
