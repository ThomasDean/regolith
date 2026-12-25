import type { CSSProperties } from 'react';
import { picture } from './paths';

/** The back of a card: a green cloth field book with a pressed feather. 5:6, fills its width like `Bird`. */
export const CardBack = ({ className, style }: { className?: string; style?: CSSProperties }) => (
  <span className={`h-back${className ? ` ${className}` : ''}`} style={style} aria-hidden="true"><img src={picture('back')} width={400} height={480} alt="" loading="lazy" decoding="async" draggable={false} /></span>
);

/** The menu's 16:9 picture: a hedge at dusk with everyone coming home to it. For GameUi's Art slot. */
export const MenuArt = () => (
  <span className="h-menu" role="img" aria-label="A hedge at dusk: a robin, a barn owl, a bullfinch, long-tailed tits, a wren and a partridge"><img src={picture('menu')} width={1200} height={675} alt="" decoding="async" draggable={false} /></span>
);
