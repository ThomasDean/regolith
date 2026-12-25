import json
from layout import *
m = json.load(open('map.json'))
def n(v): v = round(float(v), 1); return str(int(v)) if v == int(v) else str(v)
def pt(p): return f'[{n(p[0])}, {n(p[1])}]'
def poly(o, ind='  '):
    L, cur = [], ind
    for p in o:
        s = pt(p) + ', '
        if len(cur) + len(s) > 170: L.append(cur.rstrip()); cur = ind
        cur += s
    return '\n'.join(L + [cur.rstrip()])
o = ['/** The state, clockwise from the top left of the Panhandle; close it back to the first point. */', 'export const OUTLINE: Point[] = [', poly(m['outline']), '];\n']
out = m['outline']; i = out.index(min(out, key=lambda p: abs(p[0] - XY(-93.84, 29.69)[0]) + abs(p[1] - XY(-93.84, 29.69)[1]))); j = out.index(min(out, key=lambda p: abs(p[0] - XY(-97.15, 25.96)[0]) + abs(p[1] - XY(-97.15, 25.96)[1])))
shore = out[i:j + 1] if i < j else out[i:] + out[:j + 1]
gulf = [[W, 67.4], [97.6, 67.2]] + shore + [[70.6, 105], [70.9, H], [W, H]]
o += ['/** The Gulf of Mexico on this sheet: the shore with its bays, then round by the edges. Beyond the state, everything else is land. */', 'export const GULF: Point[] = [', poly(gulf), '];\n']
o += ['/** The long sandy islands off the shore. */', 'export const BARRIERS: { name: string; outline: Point[] }[] = [']
for k, v in m['barriers'].items(): o.append(f"  {{ name: '{k}', outline: [\n{poly(v, '    ')}\n  ] }},")
o += ['];\n', '/** Main rivers, each from its source (or the state line) down to its mouth. The Rio Grande, the Red and the lower Sabine are the outline itself. */', 'export const RIVERS: { name: string; path: Point[] }[] = [']
for k, v in m['rivers'].items(): o.append(f"  {{ name: '{k}', path: [\n{poly(v, '    ')}\n  ] }},")
o += ['];\n', 'export const REGIONS: Region[] = [']
for k, v in REGIONS: x, y, a = REGION_AT[k]; o.append(f"  {{ id: '{k}', name: '{v}', x: {x}, y: {y}, angle: {a} }},")
o += ['];\n', 'export const TOWNS: Town[] = [']
for k, t in TOWNS.items():
    dx, dy, an = m['labels'][k]
    o.append(f"  {{ id: '{k}', name: '{t['name']}', x: {n(t['x'])}, y: {n(t['y'])}, region: '{t['region']}', label: {{ dx: {n(dx)}, dy: {n(dy)}, anchor: '{an}' }} }},")
o += ['];\n', "const link = (a: TownId, b: TownId, terrain: Terrain | 'open', kind: Kind, length: number, path: [Point, Point], slots: 1 | 2 = 1): Link => ({ id: `${a}-${b}`, a, b, terrain, kind, length, slots, path });\n", 'export const LINKS: Link[] = [']
last = None
for l, c, k in zip(LINKS, m['paths'], m['kinds']):
    t = l[2].strip('*')
    if t != last: o.append(f'  // {t}'); last = t
    o.append(f"  link('{l[0]}', '{l[1]}', '{t}', '{k}', {l[3]}, [{pt(c[0])}, {pt(c[1])}]{', 2' if l[4] == 2 else ''}),")
o.append('];')
open('/home/claude/regolith/src/causeway/engine/map.ts', 'w').write(open('head.ts').read() + '\n' + '\n'.join(o) + '\n' + open('tail.ts').read())
