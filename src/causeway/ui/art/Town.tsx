// Town marks and their names on the map. SVG, in map units.
import { memo } from 'react';
import { LINKS_AT } from '../../engine/map';
import type { Town } from '../../engine/types';
import { companyOf } from './companies';
import { CHART } from './spots';

export type TownVariant = 'harbour' | 'station' | 'hill';
/** What a town's mark shows: boats call there, it stands in the hills or the desert mountains, or it's a plain railway town. */
export function townVariant(t: Town): TownVariant {
  if (LINKS_AT[t.id].some((l) => l.kind === 'ferry')) return 'harbour';
  return LINKS_AT[t.id].filter((l) => l.terrain === 'hills').length >= 3 ? 'hill' : 'station';
}
const SHAPE: Record<TownVariant, string> = {
  harbour: 'M0-1.5A1.5 1.5 0 1 1 0 1.5 1.5 1.5 0 0 1 0-1.5Z',
  station: 'M-1.22-1.32H1.22Q1.42-1.32 1.42-1.12V1.12Q1.42 1.32 1.22 1.32H-1.22Q-1.42 1.32-1.42 1.12V-1.12Q-1.42-1.32-1.22-1.32Z',
  hill: 'M0-1.64Q.16-1.64.3-1.48L1.66.96Q1.78 1.34 1.4 1.36H-1.4Q-1.78 1.34-1.66.96L-.3-1.48Q-.16-1.64 0-1.64Z',
};

export interface TownMarkProps {
  town: Town;
  /** seat colour when the town is in your network */
  network?: string | null;
  /** chosen, or one end of a mailbag being shown: a gold ring that beats */
  selected?: boolean;
  /** size on the map: 1 when the whole map fits, smaller as the player zooms in (try `zoom ** -0.6`) */
  k?: number;
}

/** A town: a round harbour, a square station or a peaked hill town. */
export const TownMark = memo(function TownMark({ town, network, selected, k = 1 }: TownMarkProps) {
  const v = townVariant(town), co = network ? companyOf(network) : null;
  return (
    <g className="cw-town" transform={`translate(${town.x} ${town.y}) scale(${k})`} data-variant={v}>
      {selected && <circle className="cw-ring" r="2.7" fill="none" stroke="#ffd766" strokeWidth="0.7" />}
      {selected && <circle r="2.25" fill="#ffd766" stroke="#2b2620" strokeWidth="0.2" />}
      <path d={SHAPE[v]} transform="translate(0.12 0.2)" fill="#000" opacity="0.3" stroke="#000" strokeWidth="0.5" />
      <path d={SHAPE[v]} fill={co ? co.line : '#fdf3dc'} stroke="#2b2620" strokeWidth="0.42" strokeLinejoin="round" />
      {co && <path d={SHAPE[v]} transform="scale(0.68)" fill="none" stroke="#fdf3dc" strokeWidth="0.34" />}
      <circle r={co ? 0.42 : 0.5} cy={v === 'hill' ? 0.32 : 0} fill={co ? '#fdf3dc' : '#2b2620'} />
    </g>
  );
});

export interface TownLabelProps {
  town: Town;
  /** size on the map, as for `TownMark`; at 1 the letters are 3.1 units tall (12px on a 390px map) */
  k?: number;
  selected?: boolean;
}
/** Where a town's name goes: worked out by art/causeway/build.py to hide as little track as it can, or as the map data says. */
export const townLabel = (t: Town): Town['label'] => (CHART.labels as Record<string, Town['label']>)[t.id] ?? t.label;
/** The town's name. Draw every label after every link and town. */
export const TownLabel = memo(function TownLabel({ town, k = 1, selected }: TownLabelProps) {
  const { dx, dy, anchor } = townLabel(town);
  return (
    <text className={`cw-name${selected ? ' on' : ''}`} transform={`translate(${town.x + dx * (0.35 + 0.65 * k)} ${town.y + dy * (0.35 + 0.65 * k)}) scale(${k})`} textAnchor={anchor} dy="1.05">
      {town.name}
    </text>
  );
});
