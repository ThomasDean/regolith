// Your six kinds of glass. Tap a colour to light the panes it can pay for; with a pane chosen,
// tap a colour to try it there.
import { GLASS, GLASS_NAME, type Colour, type Counts, type Glass } from '../engine/types';
import { Shard } from './art';
import { plural } from './words';

export interface Badge { text: string; tone: 'gain' | 'pay' | 'points' | 'short' }

export function Rack({ glass, on, badges, dim, onPick, name }: {
  glass: Counts;
  /** the colour in hand */
  on: Colour | null;
  badges: Partial<Record<Glass, Badge>>;
  /** colours that won't do right now */
  dim?: (g: Glass) => boolean;
  onPick: (g: Glass) => void;
  name: string;
}) {
  return (
    <div className="lt-rack" role="group" aria-label={`${name} rack of glass`}>
      {GLASS.map((g) => (
        <button key={g} type="button" data-rack={g} data-on={on === g || undefined} data-dim={!glass[g] || dim?.(g) || undefined} aria-pressed={on === g} onClick={() => onPick(g)}
          aria-label={`${GLASS_NAME[g]}, ${plural(glass[g], 'shard')}${badges[g] ? `, ${badges[g].text}` : ''}`}>
          <Shard glass={g} size="var(--shard)" />
          <b key={glass[g]}>{glass[g]}</b>
          {badges[g] && <em data-tone={badges[g].tone}>{badges[g].text}</em>}
        </button>
      ))}
    </div>
  );
}
