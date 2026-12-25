// Fathom's painted artwork (public/art/fathom, made by art/fathom/build.py; all of it original): the
// fish, the water behind them, tokens and goal medals. If a picture can't load, a drawn one stands in.
import { lazy, memo, Suspense, useState } from 'react';
import { BAIT, fishDef } from '../engine/cards';

const DrawnFish = lazy(() => import('./DrawnFish').then((m) => ({ default: m.DrawnFish })));

export const fathomArt = (path: string) => `${import.meta.env.BASE_URL}art/fathom/${path}.webp`;

/** A picture that falls back to something drawn when it can't be fetched. */
export function Painted({ src, className, w, h, or }: { src: string; className?: string; w?: number; h?: number; or: React.ReactNode }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <>{or}</>;
  return <img src={fathomArt(src)} alt="" width={w} height={h} className={className} decoding="async" draggable={false} onError={() => setFailed(true)} />;
}

/** A fish, cut out, facing left. Every painting is twice as wide as it is tall. */
export const FishArt = memo(function FishArt({ id, size = 'card' }: { id: string; size?: 'card' | 'mini' }) {
  const cls = `fish-art fa-${size}`;
  return <Painted src={`fish/${id}`} className={cls} w={560} h={280} or={<Suspense fallback={null}><DrawnFish id={id} size={size} /></Suspense>} />;
});

/** How big a fish is drawn beside the others: size 6 fills its space, size 1 about two thirds of it. */
export const fishScale = (id: string) => 0.62 + 0.065 * (id === BAIT ? 5 : fishDef(id).len);

/** Where on the ocean painting (3 sites across, 6 rows down) a fish is at home, for card backgrounds. */
export function homeWater(id: string): React.CSSProperties {
  const d = fishDef(id);
  const col = d.site ?? [...id].reduce((n, c) => n + c.charCodeAt(0), 0) % 3;
  const z = d.zones[0];
  const y = d.edge === 'shallows' ? 1 : d.edge === 'abyss' ? 96 : z === 'sun' ? 13 : z === 'twi' ? 46 : 80;
  return { backgroundPosition: `${col * 50}% ${y}%` };
}
