// The works cards: one travel poster per suit, drawn flat in a few inks so they stay bold at 48px.
// All pictures are our own compositions on a 100 x 140 field.
import { memo, type CSSProperties, type ReactNode } from 'react';
import { TERRAIN_NAMES, TERRAINS, type Suit } from '../../engine/types';
import { SUIT_LOOK, SuitDisc, SuitMark } from './suits';

const r1 = (n: number) => +n.toFixed(1);
const each = <T,>(n: number, fn: (i: number) => T) => Array.from({ length: n }, (_, i) => fn(i));
/** a steady pretend-random number for scattering things */
const jig = (i: number, s = 1) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

/** A pine with stepped boughs: foot at (x, y), height h. */
const pine = (x: number, y: number, h: number, w = 0.42) => {
  const n = 4, L: string[] = [], R: string[] = [];
  for (let i = 1; i <= n; i++) { const yy = y - h + (h * 0.9 * i) / n, half = (h * w * i) / n / 1.6; R.push(`L${r1(x + half)} ${r1(yy)}L${r1(x + half * 0.45)} ${r1(yy - h * 0.03)}`); L.unshift(`L${r1(x - half * 0.45)} ${r1(yy - h * 0.03)}L${r1(x - half)} ${r1(yy)}`); }
  return `M${x} ${r1(y - h)}${R.join('')}L${r1(x + h * 0.035)} ${y}L${r1(x - h * 0.035)} ${y}${L.join('')}Z`;
};
/** A little train in side view, running left: engine nose at (x, y on the rail), n coaches. */
const train = (x: number, y: number, s: number, n: number) =>
  `M${x} ${y}v${-3 * s}h${4 * s}v${-3 * s}h${1.4 * s}v${3 * s}h${2.6 * s}v${-2.8 * s}h${3.6 * s}V${y}Z` + each(n, (i) => `M${r1(x + (12.6 + i * 10) * s)} ${y}v${-5 * s}h${9 * s}v${5 * s}Z`).join('');
const puffs = (x: number, y: number, s: number, n: number) => each(n, (i) => <circle key={i} cx={r1(x + i * i * s * 0.62 + i * s * 1.9)} cy={r1(y - i * s * 0.95 - Math.sin(i) * s * 0.4)} r={r1(s * (1.1 + i * 0.36))} />);
/** An ear of wheat on its stalk: top at (x, y). */
const ear = (x: number, y: number, s: number, lean: number) => (
  <g key={`${x}`} transform={`translate(${x} ${y}) rotate(${lean}) scale(${s})`}>
    <path d="M0 0V60" strokeWidth="1.3" stroke="currentColor" />
    <path d={each(5, (i) => `M0 ${i * 4 + 4}c-4-.6-5.2-3.2-5-6.4 3.6.6 5 3 5 6.4ZM0 ${i * 4 + 4}c4-.6 5.2-3.2 5-6.4-3.6.6-5 3-5 6.4Z`).join('') + 'M0-1c2.2-2.6 2.2-5.2 0-8-2.2 2.8-2.2 5.4 0 8Z'} fill="currentColor" />
  </g>
);

const SCENES: Record<Suit, ReactNode> = {
  prairie: (
    <>
      <path d="M0 0H100V140H0Z" fill="#f4b93f" /><path d="M0 40Q50 30 100 40V140H0Z" fill="#f9cc66" /><path d="M0 60Q50 52 100 60V140H0Z" fill="#fce09a" />
      <circle cx="42" cy="68" r="17" fill="#fff6d8" />
      <path d="M6 57c4-6 11-6 14-2 5-3 11 0 11 4ZM58 40c2-7 11-9 15-3 6-4 14-1 15 5Z" fill="#fff6d8" />
      <path d="M0 84H100V96H0Z" fill="#c98a1f" /><path d="M0 84q18-4 34-1t30 0 36 0v4H0Z" fill="#a96f14" />
      <g fill="#fff6d8" opacity="0.9">{puffs(17, 73, 1.7, 7)}</g>
      <path d={train(10, 84, 0.9, 3)} fill="#5a3608" />
      <g stroke="#5a3608" fill="none"><path d="M76 45 68.5 98M76 45l7.5 53M74.3 58h3.6M72.7 68h6.8M71.3 78h9.6M70 88h12.2M74.3 58l5.2 10M77.9 58l-5.2 10M72.7 68l8.2 10M79.5 68l-8.2 10M71.3 78l10.9 10M80.9 78 70 88" strokeWidth="1.3" /><path d="M76 45l14 5" strokeWidth="1.6" /></g>
      <path d="M88 45.5l7 2.5-2 8-7-3.5Z" fill="#5a3608" />
      <g transform="translate(75 44)">{each(12, (i) => <path key={i} d="M-1.1-3.5-3.2-15.5H1.8L.9-3.5Z" transform={`rotate(${i * 30})`} fill={i % 2 ? '#fff6d8' : '#5a3608'} />)}<circle r="4" fill="#cb5530" stroke="#5a3608" strokeWidth="1.3" /></g>
      <path d="M0 94H100V140H0Z" fill="#e0a02a" />
      {each(9, (i) => <path key={i} d={`M40 94 ${-70 + i * 26} 140h13Z`} fill={i % 2 ? '#c98a1f' : '#f3c14e'} />)}
      <g style={{ color: '#8a5a0c' }}>{ear(12, 100, 0.85, -7)}{ear(27, 107, 0.8, 4)}{ear(90, 101, 0.85, 8)}{ear(74, 108, 0.8, -4)}</g>
      <g style={{ color: '#fff0bd' }}>{ear(19, 109, 0.75, -2)}{ear(83, 110, 0.75, 3)}{ear(4, 110, 0.75, -10)}{ear(97, 112, 0.7, 10)}</g>
    </>
  ),
  pines: (
    <>
      <path d="M0 0H100V140H0Z" fill="#c4dfa6" /><path d="M0 34Q50 22 100 34V140H0Z" fill="#dcecbb" /><circle cx="52" cy="56" r="21" fill="#fdf8d2" />
      <path d={each(12, (i) => pine(i * 9 + 1, 92, 26 + jig(i) * 16)).join('')} fill="#9cc790" />
      <path d={each(9, (i) => pine(i * 13 - 2, 100, 34 + jig(i, 2) * 14)).join('')} fill="#61a072" />
      <path d="M0 92Q50 86 100 92V140H0Z" fill="#3d7f55" />
      <path d="M47 90 12 140H88L57 90Z" fill="#d9b878" /><path d="M48.5 90 26 140h5.5L50 90ZM55.5 90 74 140h-5.5L54 90Z" fill="#4a3423" />
      <path d="M46.6 95.5h10.8v1.6H46.6ZM44.5 101h15v2h-15ZM41 108h22v2.6H41ZM36.5 117h31v3.4h-31ZM30.5 129h43v4.6h-43Z" fill="#6b4a2c" />
      <g><circle cx="52" cy="80" r="11" fill="#fff6b8" opacity="0.75" /><path d="M43.5 95V79q0-9 8.5-9t8.5 9V95Z" fill="#1c2f27" /><path d="M41.5 93h21l3 5h-27Z" fill="#cb5530" /><path d="M49.5 71v-7h5v7Z" fill="#1c2f27" /><circle cx="52" cy="80" r="6.2" fill="#456357" /><circle cx="52" cy="80" r="3.2" fill="#fff6d8" /></g>
      <g fill="#fdfdf0" opacity="0.92"><circle cx="54" cy="60" r="3.4" /><circle cx="59" cy="54" r="4.6" /><circle cx="66" cy="47" r="6" /><circle cx="75" cy="41" r="7.4" /></g>
      <path d={pine(84, 128, 84, 0.46) + pine(101, 138, 74, 0.5)} fill="#1f5a3e" /><path d={pine(9, 134, 82, 0.44)} fill="#1f5a3e" /><path d={pine(94, 142, 58, 0.5) + pine(-3, 142, 62, 0.5) + pine(21, 143, 40, 0.5)} fill="#143828" />
    </>
  ),
  desert: (
    <>
      <path d="M0 0H100V140H0Z" fill="#ee8a4c" /><path d="M0 26Q50 16 100 26V140H0Z" fill="#f5a968" /><path d="M0 46Q50 38 100 46V140H0Z" fill="#fbc98d" /><path d="M0 64Q50 58 100 64V140H0Z" fill="#fee3b6" />
      <circle cx="40" cy="58" r="15" fill="#fff5da" />
      <path d="M0 84 12 74l9 4 13-9 12 8 10-4 9 9 35-4v12H0Z" fill="#dc7b4e" />
      <path d="M52 90 57 58l3-3V43l4-3h22l3 4v12l5 4 8 30Z" fill="#b9452a" /><path d="M64 40h22l3 4v12l5 4 8 30H84l-3-28-2-4V44Z" fill="#8f2f1c" />
      <path d="M60 50h19M58.6 56h21M56.5 64h25M55 73h27.5" stroke="#e58a5b" strokeWidth="1.7" fill="none" />
      <path d="M0 88H100V140H0Z" fill="#e39457" /><path d="M0 100Q30 90 60 98t40-4V140H0Z" fill="#d17440" /><path d="M0 120Q40 106 100 118V140H0Z" fill="#a9452a" />
      <path d="M-2 97Q34 88 60 97T102 93" fill="none" stroke="#5a1f12" strokeWidth="2.4" /><path d="M-2 97Q34 88 60 97T102 93" fill="none" stroke="#fee3b6" strokeWidth="0.8" strokeDasharray="1.4 2" />
      <g fill="#fff5da" opacity="0.95">{puffs(17, 77, 1.9, 7)}</g><path d={train(10, 92, 1, 3)} fill="#5a1f12" transform="rotate(-1.5 28 92)" />
      <g fill="#2f5a47" stroke="#17382b" strokeWidth="1.2"><ellipse cx="79" cy="124" rx="9" ry="12" transform="rotate(8 79 124)" /><ellipse cx="68" cy="111" rx="6.6" ry="9.4" transform="rotate(-32 68 111)" /><ellipse cx="87" cy="107" rx="7" ry="10" transform="rotate(24 87 107)" /><ellipse cx="76" cy="103" rx="5.4" ry="8" transform="rotate(-6 76 103)" /><ellipse cx="94" cy="122" rx="6.4" ry="9" transform="rotate(38 94 122)" /></g>
      <g fill="#ffd766" stroke="#7a2815" strokeWidth="1"><circle cx="91.5" cy="97" r="2.9" /><circle cx="75" cy="94.6" r="2.9" /><circle cx="62.5" cy="103" r="2.7" /></g>
      <path d="M74 119v3M80 115v3M83 124v3M77 128v3M88 104v3M84 109v3M68 108v3M71 113v3M76 100v3M95 119v3" stroke="#cfe3b4" strokeWidth="1.2" />
    </>
  ),
  hills: (
    <>
      <path d="M0 0H100V140H0Z" fill="#c6caf0" /><path d="M0 26Q50 16 100 26V140H0Z" fill="#dddff7" /><path d="M0 46Q50 38 100 46V140H0Z" fill="#f8eaea" /><circle cx="66" cy="46" r="13" fill="#fffaf0" />
      <path d="M0 70Q14 54 30 62T58 58t24 2 18-4V140H0Z" fill="#b2b9e6" /><path d="M0 80Q18 64 36 74t30-6 34 6V140H0Z" fill="#8c96d6" />
      <path d="M0 96Q12 80 28 86T46 100H0ZM100 92Q84 74 68 86T52 100H100Z" fill="#5b67bd" />
      <path d="M0 98H100V140H0Z" fill="#7f9b63" /><path d="M42 98Q56 104 44 112T62 140H92Q58 122 66 112T56 98Z" fill="#fdf3dc" /><path d="M44.5 98Q59 104 48 112T68 140H84Q56 122 62.5 112T54 98Z" fill="#7fc4cf" />
      <path d="M4 84H96V90H90V108H85V96A5.5 5.5 0 0 0 74 96V108H69V96A5.5 5.5 0 0 0 58 96V110H53V96A5.5 5.5 0 0 0 42 96V110H37V96A5.5 5.5 0 0 0 26 96V108H21V96A5.5 5.5 0 0 0 10 96V104H4Z" fill="#f1e4c4" stroke="#2d3472" strokeWidth="1.3" />
      <path d="M0 84H100" stroke="#2d3472" strokeWidth="2" /><path d={train(30, 83, 1.05, 3)} fill="#2d3472" /><g fill="#fffaf0">{puffs(37, 73, 1.7, 7)}</g>
      <path d="M0 108Q26 100 46 116T100 112V140H0Z" fill="#4c6a45" />
      {[[11, 92, 1.05], [25, 101, 0.9], [38, 109, 0.7], [89, 95, 1.05], [76, 105, 0.85], [1, 104, 0.8], [99, 107, 0.8]].map(([x, y, s]) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path d="M0 4V40" stroke="#2f4a30" strokeWidth="1.8" /><path d="M0-5c2.4 1.6 3 3.6 2.6 6h-5.2C-3-1.4-2.4-3.4 0-5Z" fill="#fffaf0" />{each(4, (i) => <path key={i} d={`M0 ${3 + i * 4.6}c${-2.4 - i * 0.7}-3.4-${5 + i}-2-${5 + i} 1.4s3.4 4 ${5 + i} 2c1.6 2 ${5 + i} 1.4 ${5 + i}-2s-${2.6}-4.8-${5 + i}-1.4Z`} fill={i % 2 ? '#3f4ba6' : '#5b67bd'} stroke="#2d3472" strokeWidth="0.7" />)}</g>
      ))}
    </>
  ),
  coast: (
    <>
      <path d="M0 0H100V140H0Z" fill="#f7cf8d" /><path d="M0 30Q50 20 100 30V140H0Z" fill="#fbe0b0" /><path d="M0 50Q50 43 100 50V140H0Z" fill="#fdf0d2" /><circle cx="30" cy="70" r="16" fill="#fffaf0" />
      <path d="M0 78H100V140H0Z" fill="#4fbcbd" /><path d="M18 78h24l4 3H14ZM12 83h36l3 2H9Z" fill="#fffaf0" />
      <path d="M100 74 0 86V92H4V98H9V91.5L22 90V97H27V89.3L41 87.6V97H47V86.9L63 85V96H70V84.2L88 82V96H100Z" fill="#fdf3dc" stroke="#0c4c5a" strokeWidth="1.3" />
      <g transform="rotate(-6.8 50 80)"><path d={train(20, 80, 1.15, 4)} fill="#0c4c5a" /><g fill="#fffaf0">{puffs(28, 68, 2, 7)}</g></g>
      <path d="M0 98q8-5 16 0t16 0 16 0 16 0 16 0 16 0 16 0V140H0Z" fill="#1b93a3" /><path d="M-8 108q8-5 16 0t16 0 16 0 16 0 16 0 16 0 16 0V140H-8Z" fill="#147686" />
      <path d="M0 98q8-5 16 0t16 0 16 0 16 0 16 0 16 0 16 0M-8 108q8-5 16 0t16 0 16 0 16 0 16 0 16 0 16 0" fill="none" stroke="#cdeee6" strokeWidth="1.7" />
      <path d="M0 126Q34 108 66 118t34 4V140H0Z" fill="#f3dda6" /><path d="M0 134Q40 120 100 131V140H0Z" fill="#dfbc76" />
      <path d="M10 126Q14 108 8 96M14 126Q20 112 20 100M6 128Q4 116-1 108M18 126q8-10 12-20" fill="none" stroke="#7c7a34" strokeWidth="1.8" /><path d="M8 96q-4-4-2-9 4 3 2 9ZM20 100q-1-5 3-8 1 5-3 8ZM30 106q1-5 5-6 0 5-5 6Z" fill="#a08a3a" />
      <path d="M46 44C54 34 62 34 67 41 72 32 84 27 97 30 90 32 86 36 84 40 78 47 74 48 70 48.5 68 52 64 53.5 60 53L47 62 45.5 59.5 56 50C54 46 51 44 46 44Z" fill="#0c4c5a" /><path d="M97 30C84 29 74 34 69.5 42M46 44c6-3 14-3 18 2" fill="none" stroke="#fdf3dc" strokeWidth="1.2" /><path d="M56 50 47 62 45.5 59.5Z" fill="#e3913a" />
    </>
  ),
  crew: (
    <>
      <path d="M0 0H100V140H0Z" fill="#2c323e" />
      {each(16, (i) => <path key={i} d="M0 0-13-120H13Z" transform={`translate(50 70) rotate(${i * 22.5 + 6})`} fill={i % 2 ? '#3d4350' : '#4d5563'} />)}
      <circle cx="50" cy="70" r="39" fill="#6d6a5c" /><circle cx="50" cy="70" r="31" fill="#b98f43" /><circle cx="50" cy="70" r="24" fill="#f0b840" />
      <path d="M30 46C30 14 70 14 70 46" fill="none" stroke="#fdf3dc" strokeWidth="3.6" />
      <path d="M37 40h26l4 9H33ZM42 33h16v7H42Z" fill="#cb5530" stroke="#1f232c" strokeWidth="1.6" /><path d="M35 49H65L69 92H31Z" fill="#fff2b8" stroke="#1f232c" strokeWidth="2" />
      <path d="M50 58c-9 11-9.5 24 0 29 9.5-5 9-18 0-29Z" fill="#ef8b2c" /><path d="M50 69c-4.5 6-4.5 13 0 16 4.5-3 4.5-10 0-16Z" fill="#fffaf0" />
      <path d="M41 49 38.5 92M59 49l2.5 43M34 63H66M32.5 78H67.5" stroke="#1f232c" strokeWidth="1.7" fill="none" /><path d="M27 92H73V103H27Z" fill="#cb5530" stroke="#1f232c" strokeWidth="1.6" /><path d="M31 95.5h38" stroke="#f3b18c" strokeWidth="1.6" />
      <path d="M0 108H100V140H0Z" fill="#1f232c" /><path d="M0 112H100" stroke="#8d939f" strokeWidth="3.4" /><path d="M0 110.9H100" stroke="#fdf3dc" strokeWidth="0.9" />
      <path d="M0 118H100" stroke="#6b4a2c" strokeWidth="6" strokeDasharray="10 7" strokeDashoffset="-3" />
    </>
  ),
};

/** The band along a card's foot: each suit's own pattern, so a sliver of a card is enough to know it. */
const BANDS: Record<Suit, ReactNode> = {
  prairie: <path d={each(15, (i) => `M${i * 7} 141 ${i * 7 + 5} 113`).join('')} stroke="#f3c14e" strokeWidth="2.2" />,
  pines: <path d={each(11, (i) => `M${i * 10 - 5} 126l5-9 5 9ZM${i * 10} 139l5-9 5 9Z`).join('')} fill="#4b9a6c" />,
  desert: <path d={each(24, (i) => `M${(i % 12) * 9 + (i > 11 ? 4.5 : 0)} ${i > 11 ? 131 : 121}h.01`).join('')} stroke="#f5a968" strokeWidth="4" strokeLinecap="round" />,
  hills: <path d={each(3, (j) => `M-4 ${124 + j * 7}` + 'q9-10 18 0'.repeat(7)).join('')} fill="none" stroke="#8c96d6" strokeWidth="2.2" />,
  coast: <path d={each(4, (j) => `M-6 ${119 + j * 6}q4.5-4 9 0` + 't9 0'.repeat(12)).join('')} fill="none" stroke="#57c3c3" strokeWidth="2" />,
  crew: <path d={each(12, (i) => `M${i * 10} 141l10-14v7l-5 7ZM${i * 10} 127l10-14v7l-10 14Z`).join('')} fill="#5d6471" />,
};

export interface WorksCardProps {
  suit: Suit;
  /** width in px; the height is 1.4 times it. The name shows from 72px up. */
  width?: number;
  /** will be spent: a gold frame (lift the card yourself) */
  selected?: boolean;
  dim?: boolean;
  className?: string;
  style?: CSSProperties;
}

/** A works card, face up. Give the button around it the label; the picture itself is decorative. */
export const WorksCard = memo(function WorksCard({ suit, width = 80, selected, dim, className = '', style }: WorksCardProps) {
  const look = SUIT_LOOK[suit], named = width >= 72, foot = named ? 117 : 121;
  return (
    <svg className={`cw-card ${className}`} data-suit={suit} data-dim={dim || undefined} width={width} height={r1(width * 1.4)} viewBox="0 0 100 140" style={style} aria-hidden="true">
      <rect x="0.75" y="0.75" width="98.5" height="138.5" rx="9" fill={selected ? '#ffd766' : '#fdf3dc'} stroke="#2b2620" strokeWidth="1.5" />
      <svg x="5" y="5" width="90" height="130" viewBox="5 5 90 130">
        {SCENES[suit]}
        <svg x="0" y={foot} width="100" height={140 - foot} viewBox={`0 ${foot} 100 ${140 - foot}`}>
          <path d="M0 110H100V140H0Z" fill={look.deep} />{BANDS[suit]}
          {named && <><path d="M12 118.5H88V133.5H12Z" fill={look.deep} /><text className="cw-card-name" x="50" y="130.6" textAnchor="middle" fill="#fdf3dc">{TERRAIN_NAMES[suit].toUpperCase()}</text></>}
        </svg>
        <path d={`M0 ${foot}H100`} stroke="#fdf3dc" strokeWidth="2" />
      </svg>
      {suit === 'crew' && (
        <g transform="translate(0 -1)">{TERRAINS.map((t, i) => <g key={t} transform={`translate(${18 + i * 16} ${named ? 108.5 : 111})`}><SuitDisc suit={t} r={7} /></g>)}</g>
      )}
      <g transform="translate(20.5 20.5)"><circle r="16.5" fill="#2b2620" opacity="0.35" cy="1.2" /><SuitDisc suit={suit} r={14.6} /></g>
    </svg>
  );
});

/** A works card, face down: the deck, or a rival's card in flight. */
export const CardBack = memo(function CardBack({ width = 80, className = '', style }: { width?: number; className?: string; style?: CSSProperties }) {
  return (
    <svg className={`cw-card ${className}`} width={width} height={r1(width * 1.4)} viewBox="0 0 100 140" style={style} aria-hidden="true">
      <rect x="0.75" y="0.75" width="98.5" height="138.5" rx="9" fill="#fdf3dc" stroke="#2b2620" strokeWidth="1.5" />
      <svg x="5" y="5" width="90" height="130" viewBox="5 5 90 130">
        <path d="M0 0H100V140H0Z" fill="#1e4a4d" />
        {each(20, (i) => <path key={i} d="M0 0-9-130H9Z" transform={`translate(50 70) rotate(${i * 18})`} fill={i % 2 ? '#1e4a4d' : '#275a5b'} />)}
        <path d="M50-14 118 70 50 154-18 70Z" fill="none" stroke="#f0b840" strokeWidth="2" /><path d="M50-6 110 70 50 146-10 70Z" fill="none" stroke="#f0b840" strokeWidth="0.8" />
        <g fill="none" stroke="#4a3423"><path d="M-10 70H110" stroke="#143437" strokeWidth="26" /><path d="M-10 70H110" stroke="#8d6238" strokeWidth="22" strokeDasharray="5 6.5" strokeDashoffset="-1" /><path d="M-10 63H110M-10 77H110" stroke="#fdf3dc" strokeWidth="2.6" /></g>
        <circle cx="50" cy="70" r="24" fill="#fdf3dc" /><circle cx="50" cy="70" r="21" fill="#b5482f" /><circle cx="50" cy="70" r="17.5" fill="none" stroke="#fdf3dc" strokeWidth="1" />
      </svg>
      <g style={{ color: '#fdf3dc' }}><SuitMark suit="open" size={24} x={38} y={57.5} /></g>
      <path d="M9.5 9.5h81v121h-81Z" fill="none" stroke="#f0b840" strokeWidth="1.2" />
    </svg>
  );
});
