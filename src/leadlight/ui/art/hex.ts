// Flat-topped hexagon geometry shared by the drawings, in the engine's units: one pane radius is 1.
import { NEIGHBOURS, PANES } from '../../engine/window';

/** Corner `a` (0-5, clockwise from the right) of a hexagon of radius r. */
export const corner = (a: number, r = 1) => [r * Math.cos((a * Math.PI) / 3), r * Math.sin((a * Math.PI) / 3)] as const;

/** The outline round a group of panes as an SVG path, in units of `u` to a pane radius. */
export function fieldPath(panes: readonly number[], u: number): string {
  const inside = new Set(panes), next = new Map<string, readonly [number, number]>(), key = (p: readonly [number, number]) => `${Math.round(p[0] * 50)},${Math.round(p[1] * 50)}`;
  for (const i of panes) for (let side = 0; side < 6; side++) {
    const { x, y } = PANES[i], mid = corner(side + 0.5, Math.sqrt(3)); // the pane across this side, if there is one
    const across = NEIGHBOURS[i].find((n) => Math.hypot(PANES[n].x - x - mid[0], PANES[n].y - y - mid[1]) < 0.1);
    if (across !== undefined && inside.has(across)) continue;
    const a = corner(side), b = corner(side + 1);
    next.set(key([x + a[0], y + a[1]]), [x + b[0], y + b[1]]);
  }
  let d = '';
  while (next.size) {
    let [k, p] = next.entries().next().value!, pen = 'M';
    while (p) { next.delete(k); d += `${pen}${(p[0] * u).toFixed(1)} ${(p[1] * u).toFixed(1)}`; pen = 'L'; k = key(p); p = next.get(k)!; }
    d += 'Z';
  }
  return d;
}
