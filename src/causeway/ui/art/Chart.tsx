// The painted map of Texas under everything: rendered tiles (art/causeway) with crisp engraved
// lettering, compass and title on top. It fills its parent, which should keep the map's own shape
// (100 x 108) and carry the pan and zoom transform; put the SVG with links and towns over it.
import { memo } from 'react';
import { MAP_H, MAP_W } from '../../engine/map';
import { CHART } from './spots';

const src = (name: string) => `${import.meta.env.BASE_URL}art/causeway/${name}.webp`;
const pc = (n: number, of: number) => `${(100 * n) / of}%`;

export interface ChartProps {
  /** load the sharp tiles and show the regions' names: turn it on once the player zooms past about 1.4 */
  detail?: boolean;
  /** draw the lettering, compass and title (default true) */
  furniture?: boolean;
}

/** The map picture. Decorative: towns and links carry the meaning. */
export const Chart = memo(function Chart({ detail = true, furniture = true }: ChartProps) {
  return (
    <div className="cw-chart" aria-hidden="true">
      <img className="cw-chart-all" src={src(CHART.overview.src)} width={CHART.overview.w} height={CHART.overview.h} alt="" draggable={false} decoding="async" />
      {detail && CHART.tiles.map((t) => (
        <img key={t.src} src={src(t.src)} width={t.pw} height={t.ph} alt="" draggable={false} decoding="async"
          style={{ left: pc(t.x, MAP_W), top: pc(t.y, MAP_H), width: pc(t.w, MAP_W), height: pc(t.h, MAP_H) }} />
      ))}
      {furniture && (
        <svg className="cw-letters" viewBox={`0 0 ${MAP_W} ${MAP_H}`}>
          {CHART.names.filter((n) => detail || n.kind !== 'region').map((n) => (
            <text key={n.text} className={n.kind} transform={`translate(${n.x} ${n.y}) rotate(${n.angle})`} fontSize={n.size} letterSpacing={n.space}>
              {n.text.split('|').map((row, i, all) => <tspan key={row} x="0" y={((i - (all.length - 1) / 2) * 1.25 + 0.34) * n.size}>{row}</tspan>)}
            </text>
          ))}
          <g transform={`translate(${CHART.compass.x} ${CHART.compass.y}) scale(${CHART.compass.r / 50})`}><CompassRose /></g>
          <g transform={`translate(${CHART.title.x} ${CHART.title.y}) scale(${CHART.title.w / 200})`}><TitlePlate /></g>
        </svg>
      )}
    </div>
  );
});

const ray = (deg: number, r: number, w: number) => { const a = (deg * Math.PI) / 180, s = Math.sin(a), c = -Math.cos(a); return { tip: [s * r, c * r], l: [s * w * 1.2 - c * w, c * w * 1.2 + s * w], r: [s * w * 1.2 + c * w, c * w * 1.2 - s * w] }; };
const p2 = (p: number[]) => p.map((n) => n.toFixed(2)).join(' ');
function Point({ deg, r, w }: { deg: number; r: number; w: number }) {
  const q = ray(deg, r, w);
  return <><path d={`M0 0L${p2(q.l)}L${p2(q.tip)}Z`} fill="#4a3a28" /><path d={`M0 0L${p2(q.r)}L${p2(q.tip)}Z`} fill="#fbf1d8" /></>;
}
function CompassRose() {
  return (
    <g stroke="#4a3a28" strokeWidth="0.8" strokeLinejoin="round">
      <circle r="36" fill="#f3e6c4" fillOpacity="0.55" strokeWidth="1" /><circle r="33.4" fill="none" strokeWidth="0.5" /><circle r="25" fill="none" strokeWidth="0.5" />
      <path d={Array.from({ length: 72 }, (_, i) => { const a = (i * Math.PI) / 36, k = i % 6 ? 34.8 : 33.4; return `M${(Math.sin(a) * k).toFixed(2)} ${(-Math.cos(a) * k).toFixed(2)}L${(Math.sin(a) * 36).toFixed(2)} ${(-Math.cos(a) * 36).toFixed(2)}`; }).join('')} strokeWidth="0.5" />
      {[22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5].map((d) => <Point key={d} deg={d} r={24} w={3.4} />)}
      {[45, 135, 225, 315].map((d) => <Point key={d} deg={d} r={31} w={5} />)}
      {[90, 180, 270, 0].map((d) => <Point key={d} deg={d} r={d ? 40 : 43} w={6.6} />)}
      <circle r="8.6" fill="#b5482f" /><path d="m0-6.6 1.55 4.5 4.75.080-3.8 2.85 1.4 4.55L0 2.65-3.9 5.38l1.4-4.55-3.8-2.85 4.75-.08Z" fill="#fbf1d8" stroke="none" />
      <text y="-45" textAnchor="middle" fontSize="11" fill="#4a3a28" stroke="none">N</text>
    </g>
  );
}
/** A compass rose with a star at its heart. Use it on its own as an ornament. */
export function Compass({ size = 96 }: { size?: number }) {
  return <svg className="cw-letters-alone" width={size} height={size} viewBox="-50 -56 100 100" aria-hidden="true"><circle r="36" fill="#f6ead0" /><CompassRose /></svg>;
}

function TitlePlate() {
  return (
    <g textAnchor="middle">
      <path d="M-86-30Q-92-30-92-24 -98-22-98-14V20Q-98 28-92 30 -92 36-86 36H86Q92 36 92 30 98 28 98 20V-14Q98-22 92-24 92-30 86-30Z" fill="#f6ead0" stroke="#4a3a28" strokeWidth="2" />
      <path d="M-82-25Q-87-25-87-20 -93-18-93-12V18Q-93 24-87 26 -87 31-82 31H82Q87 31 87 26 93 24 93 18V-12Q93-18 87-20 87-25 82-25Z" fill="none" stroke="#b5482f" strokeWidth="1" />
      <g fill="none" stroke="#4a3a28"><path d="M-60 24.5H60" strokeWidth="1.4" /><path d="M-60 21H60M-60 28H60" strokeWidth="0.8" /><path d="M-60 24.5H60" strokeWidth="9" strokeDasharray="1.8 4.2" strokeDashoffset="-1" opacity="0.85" /></g>
      <text className="cw-title" y="3" fontSize="31">CAUSEWAY</text>
      <text className="cw-subtitle" y="17" fontSize="10">Texas, by rail &amp; by water</text>
    </g>
  );
}
/** The map's title plate, for the top of the rules or an empty corner. */
export function Cartouche({ width = 220 }: { width?: number }) {
  return <svg className="cw-letters-alone" width={width} height={width * 0.36} viewBox="-100 -33 200 72" role="img" aria-label="Causeway"><TitlePlate /></svg>;
}
