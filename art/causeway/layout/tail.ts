
// ---------------------------------------------------------------- lookups

export const TOWN: Record<TownId, Town> = Object.fromEntries(TOWNS.map((t) => [t.id, t]));
export const LINK: Record<LinkId, Link> = Object.fromEntries(LINKS.map((l) => [l.id, l]));
export const REGION: Record<RegionId, Region> = Object.fromEntries(REGIONS.map((r) => [r.id, r])) as Record<RegionId, Region>;
/** the links at each town, in LINKS order */
export const LINKS_AT: Record<TownId, Link[]> = Object.fromEntries(TOWNS.map((t) => [t.id, LINKS.filter((l) => l.a === t.id || l.b === t.id)]));
export const otherEnd = (l: Link, town: TownId): TownId => (l.a === town ? l.b : l.a);
export const linkName = (l: Link) => `${TOWN[l.a].name}–${TOWN[l.b].name}`;

// ---------------------------------------------------------------- geometry (map units), for drawing, tapping and checking

/** The curve as an SVG path, e.g. for a `d` attribute. */
export function linkPath(l: Link): string {
  const a = TOWN[l.a], b = TOWN[l.b], [c, d] = l.path;
  return `M${a.x} ${a.y}C${c[0]} ${c[1]} ${d[0]} ${d[1]} ${b.x} ${b.y}`;
}

/** A point on the curve, t from 0 (town `a`) to 1 (town `b`). */
export function curveAt(l: Link, t: number): Point {
  const a = TOWN[l.a], b = TOWN[l.b], [c, d] = l.path, u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [w[0] * a.x + w[1] * c[0] + w[2] * d[0] + w[3] * b.x, w[0] * a.y + w[1] * c[1] + w[2] * d[1] + w[3] * b.y];
}

const STEPS = 60;
interface Measured { pts: Point[]; at: number[]; total: number }
const measured: Record<LinkId, Measured> = {};
/** The curve as 61 points with the distance along it to each (worked out once per link). */
export function measure(l: Link): Measured {
  return (measured[l.id] ??= (() => {
    const pts = Array.from({ length: STEPS + 1 }, (_, i) => curveAt(l, i / STEPS)), at = [0];
    for (let i = 1; i <= STEPS; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, at, total: at[STEPS] };
  })());
}

/** The place `dist` units along the link from town `a`, moved `side` units to the right of travel, and its heading in degrees. */
export function along(l: Link, dist: number, side = 0): { x: number; y: number; angle: number } {
  const { pts, at, total } = measure(l), d = Math.max(0, Math.min(total, dist));
  let i = 1;
  while (i < STEPS && at[i] < d) i++;
  const f = (d - at[i - 1]) / (at[i] - at[i - 1] || 1), [p, q] = [pts[i - 1], pts[i]];
  const dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy) || 1;
  return { x: p[0] + dx * f - (dy / n) * side, y: p[1] + dy * f + (dx / n) * side, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

/** How far to the side a slot's line runs: 0 for a single link. */
export const slotSide = (l: Link, slot: number) => (l.slots === 1 ? 0 : slot ? DOUBLE_GAP : -DOUBLE_GAP);

/** Where each of the link's sections starts and ends (distance from `a`) and its middle with heading, clear of the town markers. */
export function sections(l: Link, slot = 0): { from: number; to: number; x: number; y: number; angle: number }[] {
  const { total } = measure(l), size = (total - 2 * TOWN_R) / l.length, side = slotSide(l, slot);
  return Array.from({ length: l.length }, (_, i) => ({ from: TOWN_R + i * size, to: TOWN_R + (i + 1) * size, ...along(l, TOWN_R + (i + 0.5) * size, side) }));
}

/** Where a link's number or badge goes: the middle of the curve. */
export const linkMiddle = (l: Link) => along(l, measure(l).total / 2);

/** The link nearest a tap, if one is within `reach` units. */
export function linkNear(x: number, y: number, reach = 5): Link | null {
  let best: Link | null = null, near = reach;
  for (const l of LINKS) for (const [px, py] of measure(l).pts) { const d = Math.hypot(px - x, py - y); if (d < near) { near = d; best = l; } }
  return best;
}

export function inside(outline: Point[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, ay] = outline[i], [bx, by] = outline[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}
export const onLand = (x: number, y: number) => inside(OUTLINE, x, y) || BARRIERS.some((b) => inside(b.outline, x, y));

/** Do two lines, given as runs of points, cross? */
export function crosses(p: Point[], q: Point[]): boolean {
  const side = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) {
    const [a, b, c, d] = [p[i - 1], p[i], q[j - 1], q[j]];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  }
  return false;
}

// ---------------------------------------------------------------- the surveyor

/** Where each kind of country is found: a link of that terrain has at least one end in one of these. */
const COUNTRY: Record<Terrain, RegionId[]> = {
  prairie: ['panhandle', 'north', 'hill', 'south'], pines: ['piney'], desert: ['west', 'south'], hills: ['hill', 'west'], coast: ['gulf', 'south'],
};

/** Everything wrong with the map as a phone chart and as a board; an empty list means it's sound. */
export function mapProblems(): string[] {
  const bad: string[] = [];
  const need = (ok: boolean, text: string) => { if (!ok) bad.push(text); };
  const gap = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const onSheet = ([x, y]: Point) => x >= 1 && y >= 1 && x <= MAP_W - 1 && y <= MAP_H - 1;

  need(TOWNS.length >= 28 && TOWNS.length <= 34, `${TOWNS.length} towns`);
  need(LINKS.length >= 58 && LINKS.length <= 68, `${LINKS.length} links`);
  need(new Set(TOWNS.map((t) => t.id)).size === TOWNS.length && new Set(LINKS.map((l) => l.id)).size === LINKS.length, 'two things share an id');
  for (const [what, o] of [['the state', OUTLINE], ...BARRIERS.map((b) => [b.name, b.outline] as const)] as const) {
    need(o.every(onSheet), `${what} runs off the sheet`);
    need(o.reduce((n, p, k) => { const q = o[(k + 1) % o.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0) > 0, `${what} isn't drawn clockwise`);
    for (let a = 0; a < o.length; a++) for (let b = a + 2; b < o.length; b++) if (a || b < o.length - 1) need(!crosses([o[a], o[a + 1]], [o[b], o[(b + 1) % o.length]]), `${what} crosses itself near ${o[a]}`);
  }

  for (const t of TOWNS) {
    need(onLand(t.x, t.y), `${t.name} is in the water`);
    need(t.x >= 5 && t.y >= 5 && t.x <= MAP_W - 5 && t.y <= MAP_H - 5, `${t.name} is too near the edge`);
    need(!!REGION[t.region], `${t.name} has no region`);
    for (const u of TOWNS) if (u.id < t.id) need(gap([t.x, t.y], [u.x, u.y]) >= 9, `${t.name} and ${u.name} are too close`);
    const n = LINKS_AT[t.id].length;
    need(n >= 2 && n <= 7, `${t.name} has ${n} links`);
  }
  for (const r of REGIONS) { const n = TOWNS.filter((t) => t.region === r.id).length; need(n >= 3 && n <= 7, `${r.name} has ${n} towns`); }

  for (const l of LINKS) {
    const a = TOWN[l.a], b = TOWN[l.b];
    if (!a || !b || a === b) { bad.push(`${l.id} has a bad end`); continue; }
    const name = linkName(l), m = measure(l), size = (m.total - 2 * TOWN_R) / l.length;
    need(l.length >= 1 && l.length <= 5 && Number.isInteger(l.length), `${name} is ${l.length} long`);
    need(size >= 3 && size <= 9, `${name}'s sections are ${size.toFixed(1)} units`);
    need(m.pts.every(onSheet), `${name} runs off the sheet`);
    for (const t of TOWNS) if (t !== a && t !== b) need(m.pts.every((p) => gap(p, [t.x, t.y]) >= 3.6), `${name} runs through ${t.name}`);
    const wet = m.pts.filter(([x, y]) => !onLand(x, y)).length / m.pts.length;
    if (l.kind === 'ferry') { need(wet >= 0.5, `${name} is mostly over land`); need(l.terrain === 'coast', `${name} is a ferry inland`); }
    else if (l.kind === 'rail') need(wet <= 0.05, `${name} leaves the land`);
    else need(wet > 0.02 || RIVERS.some((r) => crosses(m.pts, r.path)), `${name} is a trestle over dry land`);
    if (l.terrain !== 'open') need(COUNTRY[l.terrain].some((r) => r === a.region || r === b.region), `${name} isn't ${l.terrain} country`);
  }

  for (let i = 0; i < LINKS.length; i++) for (let j = 0; j < i; j++) {
    const p = LINKS[i], q = LINKS[j], P = measure(p), Q = measure(q);
    const shared = [p.a, p.b].filter((t) => t === q.a || t === q.b);
    need(shared.length < 2, `${linkName(p)} is there twice`);
    const wide = 1.6 + (p.slots === 2 ? DOUBLE_GAP : 0) + (q.slots === 2 ? DOUBLE_GAP : 0);
    // links may close up only as they come in to a town they share
    const clear = (M: Measured, l: Link) => M.pts.filter((_, k) => shared.every((t) => (l.a === t ? M.at[k] : M.total - M.at[k]) > 5));
    need(clear(P, p).every((x) => clear(Q, q).every((y) => gap(x, y) >= wide)), `${linkName(p)} and ${linkName(q)} touch`);
    for (const [l, M] of [[p, Q], [q, P]] as const) { const c = linkMiddle(l); need(M.pts.every((x) => gap(x, [c.x, c.y]) >= 2.6), `the middle of ${linkName(l)} is crowded by ${linkName(l === p ? q : p)}`); }
  }

  const seen = new Set([TOWNS[0].id]), queue = [TOWNS[0].id];
  for (let t = queue.pop(); t; t = queue.pop()) for (const l of LINKS_AT[t]) { const u = otherEnd(l, t); if (!seen.has(u)) { seen.add(u); queue.push(u); } }
  need(seen.size === TOWNS.length, 'some towns are cut off');

  // every suit has as many cards, so every terrain needs about as much track
  for (const t of Object.keys(COUNTRY) as Terrain[]) {
    const mine = LINKS.filter((l) => l.terrain === t), n = mine.reduce((x, l) => x + l.length, 0);
    need(mine.length >= 9 && mine.length <= 15 && n >= 25 && n <= 36, `${t} has ${mine.length} links and ${n} sections`);
  }
  const kinds = (k: Kind) => LINKS.filter((l) => l.kind === k).length;
  need(kinds('trestle') >= 8 && kinds('ferry') >= 3 && kinds('rail') >= 30, 'the kinds are out of balance');
  for (let n = 1; n <= 5; n++) { const c = LINKS.filter((l) => l.length === n).length; need(c >= 4 && c <= 28, `${c} links of length ${n}`); }
  const doubles = LINKS.filter((l) => l.slots === 2).length;
  need(doubles >= 5 && doubles <= 12, `${doubles} double links`);
  return bad;
}
