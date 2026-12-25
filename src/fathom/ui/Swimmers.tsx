// A few painted fish drifting slowly behind a screen. Decoration only: it takes no taps, says nothing
// to a screen reader, and is not shown to people who ask for less motion.
import { memo } from 'react';
import './swimmers.css';

/** id, depth (% from the top), width (px), seconds to cross, head start (s), swims rightwards */
type Fish = [id: string, top: number, width: number, secs: number, start: number, right?: boolean];

const SCHOOLS: Record<'menu' | 'sea' | 'over', Fish[]> = {
  menu: [['blue-tang', 24, 92, 34, 6], ['manta', 46, 170, 58, 30, true], ['anthias', 64, 56, 27, 15], ['anthias', 68, 44, 29, 14], ['butterflyfish', 80, 70, 41, 33, true]],
  // on the board the fish are small and faint, so cards and numbers stay easy to read
  sea: [['anthias', 9, 40, 38, 8], ['herring', 39, 54, 49, 27, true], ['lanternfish', 72, 46, 61, 44]],
  over: [['blue-tang', 18, 64, 22, 3], ['butterflyfish', 52, 52, 27, 17, true], ['anthias', 66, 36, 19, 9]],
};

export const Swimmers = memo(function Swimmers({ school }: { school: keyof typeof SCHOOLS }) {
  return (
    <div className={`swimmers sw-${school}`} aria-hidden="true">
      {SCHOOLS[school].map(([id, top, width, secs, start, right], i) => (
        <span key={i} className={`sw-lane ${right ? 'right' : ''}`} style={{ top: `${top}%`, animationDuration: `${secs}s`, animationDelay: `-${start}s` }}>
          <img src={`${import.meta.env.BASE_URL}art/fathom/fish/${id}.webp`} alt="" width={width} height={width / 2} decoding="async" draggable={false}
            style={{ animationDelay: `-${i * 1.3}s` }} onError={(e) => { e.currentTarget.hidden = true; }} />
        </span>
      ))}
    </div>
  );
});
