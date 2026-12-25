// Year's end: frost feathers in from the corners and stays. Drawn once, moved with transform and opacity only.
const BARBS = 9;
/** One fern of frost, growing up and to the right from its corner. */
function fern(len: number, turn: number): string {
  const a = (turn * Math.PI) / 180, out = [`M0 0L${(Math.cos(a) * len).toFixed(1)} ${(-Math.sin(a) * len).toFixed(1)}`];
  for (let i = 1; i < BARBS; i++) {
    const k = i / BARBS, x = Math.cos(a) * len * k, y = -Math.sin(a) * len * k, barb = len * 0.34 * (1 - k * 0.75);
    for (const side of [-1, 1]) {
      const b = a + side * 0.86;
      const ex = x + Math.cos(b) * barb, ey = y - Math.sin(b) * barb;
      out.push(`M${x.toFixed(1)} ${y.toFixed(1)}L${ex.toFixed(1)} ${ey.toFixed(1)}`);
      for (const u of [0.45, 0.7]) out.push(`M${(x + (ex - x) * u).toFixed(1)} ${(y + (ey - y) * u).toFixed(1)}l${(Math.cos(a) * barb * 0.26).toFixed(1)} ${(-Math.sin(a) * barb * 0.26).toFixed(1)}`);
    }
  }
  return out.join('');
}
const CORNER = [fern(150, 52), fern(118, 20), fern(112, 82), fern(70, 36), fern(64, 66)].join('');

export const Frost = () => (
  <div className="hg-frost" aria-hidden="true">
    <i className="rime" />
    {['bl', 'br', 'tl', 'tr'].map((c) => <svg key={c} className={c} viewBox="0 -160 160 160"><path d={CORNER} /></svg>)}
  </div>
);
