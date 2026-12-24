import { memo, useState } from 'react';
import { maxOceans, maxOxy, maxTemp } from '../engine/board';
import type { GameState, Space } from '../engine/types';
import { CARDS } from '../engine/cards';
import { Pic, SvgPic } from './Art';
import { boardGeometry, hexCentre, hexPath, R } from './boardGeometry';
import { resGlyph } from './Icons';
import { hashStr, rng } from './scene';
import { TileGlyph } from './Symbols';

const M = 30; // margin around the map for the planet's rim and its halo

/** Lighten (amt > 0) or darken (amt < 0) a #rrggbb colour. */
function shade(hex: string, amt: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const v = parseInt(m[1], 16);
  const ch = (sh: number) => {
    const c = (v >> sh) & 255;
    return Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt));
  };
  return `#${[16, 8, 0].map((sh) => ch(sh).toString(16).padStart(2, '0')).join('')}`;
}

/** The owner's marker: a little player cube, as on the physical board. */
function OwnerCube({ cx, cy, color, size = 7 }: { cx: number; cy: number; color: string; size?: number }) {
  const k = size, h = k * 0.58;
  const top = `M${cx},${cy - k} l${k},${h} l${-k},${h} l${-k},${-h}Z`;
  const left = `M${cx - k},${cy - k + h} l${k},${h} v${k * 1.05} l${-k},${-h}Z`;
  const right = `M${cx + k},${cy - k + h} l${-k},${h} v${k * 1.05} l${k},${-h}Z`;
  return (
    <g className="owner-cube" pointerEvents="none">
      <path d={`${top} ${left} ${right}`} fill="none" stroke="#fff" strokeWidth="3.6" strokeLinejoin="round" opacity="0.9" />
      <path d={left} fill={shade(color, -0.28)} />
      <path d={right} fill={shade(color, -0.45)} />
      <path d={top} fill={shade(color, 0.22)} />
      <path d={`${top} ${left} ${right}`} fill="none" stroke="#160d0c" strokeWidth="1.1" strokeLinejoin="round" />
    </g>
  );
}

/** Owner rim: a dark keyline under the player colour so it reads on any tile art. */
function OwnerRim({ cx, cy, color }: { cx: number; cy: number; color: string }) {
  return (
    <g pointerEvents="none">
      <polygon points={hexPath(cx, cy, R - 1.8)} fill="none" stroke="#160d0c" strokeWidth={4.6} strokeLinejoin="round" />
      <polygon points={hexPath(cx, cy, R - 1.8)} fill="none" stroke={color} strokeWidth={2.9} strokeLinejoin="round" />
    </g>
  );
}

const GEO = new Map<number, ReturnType<typeof geometry>>();
/** Cached per map shape (the standard maps share one). */
const geometryOf = (board: Space[]) => GEO.get(board.length) ?? GEO.set(board.length, geometry(board)).get(board.length)!;

/** Geometry plus a fixed field of stars around the planet. */
function geometry(board: Space[]) {
  const g = boardGeometry(board);
  const r1 = rng(7);
  const STARS = Array.from({ length: 70 }, () => {
    const x = -M + r1() * (g.BOARD_W + 2 * M), y = -M + r1() * (g.BOARD_H + 2 * M);
    return { x, y, s: 0.3 + r1() * 0.9, o: 0.25 + r1() * 0.6, tw: r1() > 0.8 };
  }).filter((st) => Math.hypot(st.x - g.CX, st.y - g.CY) > g.PLANET_R + 8);
  return { ...g, STARS };
}

function Bonus({ kinds, cx, cy }: { kinds: string[]; cx: number; cy: number }) {
  if (!kinds.length) return null;
  const wide = kinds.some((k) => k === 'ocean' || k === 'temp') ? 36 : kinds.length * 14 + 7;
  return (
    <g aria-hidden="true" className="hex-bonus">
      <rect x={cx - wide / 2} y={cy - 0.8} width={wide} height="17.6" rx="8.8" className="bonus-plate" />
      {kinds.map((k, i) => {
        const x = cx + (i - (kinds.length - 1) / 2) * 14;
        const y = cy + 8;
        if (k === 'wild') {
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <circle r="6.5" fill="#f3ecdd" stroke="#4b4f66" strokeWidth="1" />
              <text y="3.6" textAnchor="middle" className="bonus-q">?</text>
            </g>
          );
        }
        if (k === 'ocean' || k === 'temp') {
          // pay-to-use spaces: price tag plus what it buys
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <rect x="-15" y="-7" width="30" height="14" rx="7" fill="#f3ecdd" stroke="#4b4f66" strokeWidth="1" />
              <text x="-6" y="3.6" textAnchor="middle" className="bonus-cost">{k === 'ocean' ? 6 : 4}</text>
              {k === 'ocean'
                ? <path d="M1,1 q2.5,-3 5,0 t5,0" fill="none" stroke="#2b6cb0" strokeWidth="2" strokeLinecap="round" />
                : <g><rect x="4" y="-5" width="3.2" height="8" rx="1.6" fill="#c4472f" /><circle cx="5.6" cy="3.6" r="2.6" fill="#c4472f" /></g>}
            </g>
          );
        }
        if (k === 'card') {
          return (
            <g key={i} transform={`translate(${x - 5} ${y - 7})`}>
              <rect width="10" height="13" rx="1.6" fill="#f3ecdd" stroke="#4b4f66" strokeWidth="1" />
              <rect x="1.6" y="1.6" width="6.8" height="4.6" fill="#c4472f" />
              <path d="M2 8.4h6M2 10.2h4" stroke="#4b4f66" strokeWidth="0.8" />
            </g>
          );
        }
        return <g key={i} transform={`translate(${x - 6.5} ${y - 6.5}) scale(0.81)`}>{resGlyph(k as 'steel' | 'titanium' | 'plants' | 'heat' | 'energy')}</g>;
      })}
    </g>
  );
}

/** Marks a volcanic area (where Lava Flows and some cities must go). The mountain itself is in the terrain. */
function Volcano({ cx, cy }: { cx: number; cy: number }) {
  return (
    <g className="volcano" transform={`translate(${cx} ${cy})`}>
      <title>Volcanic area</title>
      <circle r="6.4" fill="#2a1210" stroke="#ff9a52" strokeWidth="1.1" />
      <path d="M-4.4,3.2 L-1.4,-1.8 h2.8 L4.4,3.2Z" fill="#ff8a3c" />
      <path d="M-0.8,-2.6 q-1.2,-1.2 0,-2.4 M1,-2.6 q1.2,-1 0.2,-2.2" fill="none" stroke="#ffd9a8" strokeWidth="0.8" strokeLinecap="round" />
    </g>
  );
}

/** The model for a tile: oceans, greeneries and cities vary by space, special tiles by what was built. */
function tileModel(sp: Space): string {
  const t = sp.tile!;
  const vary = (n: number) => 1 + (hashStr(sp.id) % n);
  if (t.kind === 'ocean') return `ocean-${vary(4)}`;
  if (t.kind === 'greenery') return `greenery-${vary(4)}`;
  const c = t.card ?? '';
  if (t.kind === 'city') return c === 'capital' ? 'capital-1' : `city-${vary(4)}`;
  const special: [RegExp, string][] = [
    [/mine|mining/, `mine-${vary(2)}`], [/nuclear/, 'nuclear-1'], [/lava/, 'lava-1'], [/mohole/, 'mohole-1'], [/preserve|habitat|park/, 'preserve-1'],
    [/restricted/, 'restricted-1'], [/commercial/, 'commercial-1'], [/industrial/, 'industrial-1'], [/ecological/, 'ecological-1'], [/deimos/, 'deimos-1'],
  ];
  return special.find(([re]) => re.test(c))?.[1] ?? 'special-1';
}
const TILE_BASE = { ocean: '#2f86a8', greenery: '#5d8a3a', city: '#8f8378', special: '#b98150' } as const;

/** A placed tile. The picture is a little taller than the hex so towers and treetops lean over the row behind. */
function TileArt({ s, sp, cx, cy, fresh }: { s: GameState; sp: Space; cx: number; cy: number; fresh: boolean }) {
  const t = sp.tile!;
  const owner = t.owner !== null ? s.players[t.owner] : null;
  const named = t.card ? CARDS[t.card]?.name : undefined;
  const what = named ?? { ocean: 'Ocean', greenery: 'Greenery', city: 'City', special: 'Special tile' }[t.kind];
  return (
    <g className={`tile tile-${t.kind} ${fresh ? 'tile-new' : ''}`}>
      <polygon points={hexPath(cx, cy, R - 1.6)} fill={TILE_BASE[t.kind]} />
      <SvgPic path={`tiles/${tileModel(sp)}`} x={cx - R} y={cy - R * 1.5} width={R * 2} height={R * 2.56} />
      {t.kind === 'ocean' && (
        <g className="waves" aria-hidden="true">
          {[-9, 7].map((dy) => <path key={dy} d={`M${cx - 15},${cy + dy} q3.8,-2.6 7.5,0 t7.5,0 t7.5,0 t7.5,0`} fill="none" stroke="#e8fbff" strokeWidth="0.9" strokeLinecap="round" opacity="0.35" />)}
        </g>
      )}
      {owner && <OwnerRim cx={cx} cy={cy} color={owner.color} />}
      {owner && <OwnerCube cx={cx} cy={cy + R * 0.60} color={owner.color} size={6.4} />}
      <title>{owner ? `${what} · ${owner.name}` : `${what} (no owner)`}</title>
    </g>
  );
}

interface Props {
  s: GameState;
  options?: string[];
  onPick?: (id: string) => void;
  /** spaces whose tiles were just placed (animate in) */
  fresh?: string[];
  /** a global parameter just moved: tint the planet briefly */
  pulse?: { kind: 'temp' | 'oxy' | 'ocean'; key: number } | null;
  /** only the globe: no off-world spaces or tile owners beneath it */
  bare?: boolean;
  /** tapping any space reports it here instead of picking it; `sel` is the one tapped */
  onTap?: (id: string) => void;
  sel?: string | null;
}

export const Board = memo(function Board({ s, options, onPick, fresh, pulse, bare, onTap, sel }: Props) {
  const opt = new Set(options ?? []);
  const fr = new Set(fresh ?? []);
  /** player whose tiles are highlighted (legend), or null */
  const [focus, setFocus] = useState<number | null>(null);
  const mars = s.board.filter((x) => x.type !== 'off');
  const off = s.board.filter((x) => x.type === 'off');
  const { BOARD_W, BOARD_H, CX, CY, PLANET_R, STARS } = geometryOf(s.board);
  const map = s.options.board ?? 'tharsis';
  const G = PLANET_R * 1.1; // the painting includes a margin for the halo (PAD in art/planet.c)
  // how far along the terraforming is: how much of the living planet shows
  const progress = ((s.temperature + 30) / (maxTemp(s) + 30) + s.oxygen / maxOxy(s) + s.oceans / maxOceans(s)) / 3;
  return (
    <div className="board-wrap">
      <svg viewBox={`${-M} ${-M} ${BOARD_W + 2 * M} ${BOARD_H + 2 * M}`} className="board" role="img" aria-label="Map of Mars" style={{ ['--progress' as string]: progress }}>
        <defs>
          <radialGradient id="planet" cx="38%" cy="32%" r="75%"><stop offset="0" stopColor="#d58a56" /><stop offset="0.65" stopColor="#a3512f" /><stop offset="1" stopColor="#4a1d14" /></radialGradient>
        </defs>
        <g className="stars" aria-hidden="true">
          {STARS.map((st, i) => <circle key={i} cx={st.x} cy={st.y} r={st.s} fill="#ffeeda" opacity={st.o} className={st.tw ? 'twinkle' : undefined} style={st.tw ? { animationDelay: `${(i % 7) * 0.6}s` } : undefined} />)}
        </g>
        <g aria-hidden="true">
          {/* the globe is painted twice, barren and living, and one fades into the other as the planet warms, breathes and floods */}
          <circle cx={CX} cy={CY} r={PLANET_R - 1} fill="url(#planet)" />
          <SvgPic key={`${map}-barren`} path={`planets/${map}-barren`} x={CX - G} y={CY - G} width={G * 2} height={G * 2} />
          <SvgPic key={`${map}-living`} path={`planets/${map}-living`} x={CX - G} y={CY - G} width={G * 2} height={G * 2} className="planet-living" />
          {pulse && <circle key={pulse.key} cx={CX} cy={CY} r={PLANET_R} className={`planet-pulse pulse-${pulse.kind}`} />}
        </g>

        {mars.map((sp) => {
          const [cx, cy] = hexCentre(sp);
          const can = opt.has(sp.id);
          const claimed = sp.claimedBy !== undefined ? s.players[sp.claimedBy] : null;
          const tap = onTap ?? (can ? onPick : undefined);
          return (
            <g
              key={sp.id}
              className={`hex ${can ? 'pickable' : ''} ${sel === sp.id ? 'chosen' : ''} ${focus !== null && !can ? (sp.tile && sp.tile.owner === focus ? 'owner-focus' : 'owner-dim') : ''}`}
              data-space={sp.id}
              onClick={tap ? () => tap(sp.id) : undefined}
              onKeyDown={can && tap ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(sp.id); } } : undefined}
              tabIndex={can ? 0 : -1}
              role={can ? 'button' : undefined}
              aria-label={can ? `Place on space ${sp.id}${sp.name ? ` (${sp.name})` : ''}${sp.cost ? `, costs ${sp.cost} M€` : ''}` : undefined}
            >
              <polygon points={hexPath(cx, cy, R - 0.8)} className={sp.type === 'ocean' ? 'hex-ocean-area' : 'hex-land'} />
              {sp.tile ? <TileArt s={s} sp={sp} cx={cx} cy={cy} fresh={fr.has(sp.id)} /> : (
                <>
                  <Bonus kinds={sp.bonus} cx={cx} cy={cy} />
                  {sp.name && <text x={cx} y={cy - 7} textAnchor="middle" className="hex-name">{sp.name.replace(' Mons', '').replace('Tharsis ', '')}</text>}
                  {sp.volcanic && <Volcano cx={cx} cy={sp.name ? cy - 19.5 : cy - 11} />}
                </>
              )}
              {claimed && !sp.tile && <circle cx={cx} cy={cy - 13} r={5} fill={claimed.color} stroke="#1d2840" strokeWidth={1.5}><title>Claimed by {claimed.name}</title></circle>}
              {fr.has(sp.id) && sp.tile && (
                <g className={`burst burst-${sp.tile.kind}`} pointerEvents="none" style={{ ['--pc' as string]: sp.tile.owner !== null ? s.players[sp.tile.owner].color : '#cfe8f8' }}>
                  <circle cx={cx} cy={cy} r={R - 4} className="burst-ring" />
                  <circle cx={cx} cy={cy} r={R - 4} className="burst-ring late" />
                </g>
              )}
              {can && <polygon points={hexPath(cx, cy, R - 3)} className="hex-ring" />}
              {sel === sp.id && <polygon points={hexPath(cx, cy, R - 1)} className="hex-chosen" />}
            </g>
          );
        })}
      </svg>
      {!bare && <>
      <div className="offworld">
        {off.map((sp) => {
          const can = opt.has(sp.id);
          const owner = sp.tile ? s.players[sp.tile.owner!] : null;
          return (
            <button key={sp.id} type="button" className={`offworld-space ${owner ? 'held' : ''} ${can ? 'pickable' : ''} ${sel === sp.id ? 'chosen' : ''} ${owner && fr.has(sp.id) ? 'tile-new-chip' : ''}`} disabled={!can && !onTap} onClick={() => (onTap ? onTap(sp.id) : can && onPick?.(sp.id))}
              style={owner ? { borderColor: owner.color } : undefined}>
              <Pic path={`moons/${/ganymede/i.test(sp.name ?? '') ? 'ganymede' : /phobos|luna/i.test(sp.name ?? '') ? 'luna' : 'venus'}`} size={30} className="offworld-moon" />
              <span>{sp.name}{owner ? <b style={{ color: owner.color }}> {owner.name}</b> : ''}</span>
            </button>
          );
        })}
      </div>
      <OwnerLegend s={s} focus={focus} setFocus={setFocus} />
      </>}
    </div>
  );
});

/** Who owns what: tile counts per player; tapping one highlights that player's tiles. */
function OwnerLegend({ s, focus, setFocus }: { s: GameState; focus: number | null; setFocus: (f: number | null) => void }) {
  const counts = s.players.map((p) => {
    const mine = s.board.filter((x) => x.tile && x.tile.owner === p.id);
    return {
      p,
      city: mine.filter((x) => x.tile!.kind === 'city').length,
      green: mine.filter((x) => x.tile!.kind === 'greenery').length,
      special: mine.filter((x) => x.tile!.kind === 'special').length,
    };
  });
  return (
    <div className="owner-legend" role="group" aria-label="Tile owners: tap a player to highlight their tiles">
      {counts.map(({ p, city, green, special }) => (
        <button key={p.id} type="button" className={`owner-chip ${focus === p.id ? 'on' : ''}`} aria-pressed={focus === p.id}
          style={{ ['--pc' as string]: p.color }} onClick={() => setFocus(focus === p.id ? null : p.id)}
          title={focus === p.id ? 'Show all tiles' : `Highlight ${p.name}'s tiles`}>
          <svg viewBox="-9 -9 18 18" width="16" height="16" aria-hidden="true"><OwnerCube cx={0} cy={-1} color={p.color} size={6.5} /></svg>
          <span className="owner-name">{p.name}</span>
          <span className="owner-counts" aria-label={`${city} cities, ${green} greeneries${special ? `, ${special} special tiles` : ''}`}>
            <span className="oc"><TileGlyph tile="city" size={13} />{city}</span>
            <span className="oc"><TileGlyph tile="greenery" size={13} />{green}</span>
            {special > 0 && <span className="oc"><TileGlyph tile="special" size={13} />{special}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}
