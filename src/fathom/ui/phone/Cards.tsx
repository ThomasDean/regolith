// Cards on a phone: the small ones along the bottom, a card's details in a few lines, and the sheet
// with the whole hand at full size.
import { useEffect, useRef } from 'react';
import { FISH, SITE_NAMES, TAG_NAMES, ZONE_NAMES } from '../../engine/cards';
import { whyNot } from '../../engine/game';
import { costText, effectText, endText } from '../../engine/text';
import type { FishDef, FPlayer } from '../../engine/types';
import { FishArt, homeWater } from '../FishArt';
import { FishCard } from '../FishCard';
import { Ico, type IcoName } from './Ico';
import { needs, readyFirst } from './story';

export const livesIn = (d: FishDef) => `${d.zones.map((z) => ZONE_NAMES[z]).join(', ')}${d.site !== undefined ? `, ${SITE_NAMES[d.site]} only` : ''}${d.edge ? `, ${d.edge === 'abyss' ? 'bottom' : 'top'} row only` : ''}`;
export function CostRow({ d, size = 15 }: { d: FishDef; size?: number }) {
  const c = d.cost, xs: [IcoName, number][] = [['card', c.cards ?? 0], ['egg', c.eggs ?? 0], ['fry', c.fry ?? 0], ['eat', c.eat ? 1 : 0]];
  const shown = xs.filter(([, n]) => n);
  return <span className="fp-cost" title={`Cost: ${costText(c)}`}>{shown.length ? shown.map(([k, n]) => <span key={k} className="fp-gain"><Ico n={k} size={size} />{k === 'eat' ? '' : n}</span>) : 'free'}</span>;
}
export const Abilities = ({ d }: { d: FishDef }) => (
  <>
    {d.play?.length ? <span className="fp-ab"><b>On release</b> {d.play.map(effectText).join(', then ')}</span> : null}
    {d.dive?.length ? <span className="fp-ab"><b>Each dive</b> {d.dive.map(effectText).join(', then ')}</span> : null}
    {d.end ? <span className="fp-ab"><b>Game end</b> {endText(d.end)}</span> : null}
  </>
);
export const tagLine = (d: FishDef) => [...new Set(d.tags)].map((t) => TAG_NAMES[t] + (d.tags.filter((x) => x === t).length > 1 ? ' ×2' : '')).join(', ');

export function MiniCard({ p, id, className = '', note, onTap }: { p: FPlayer; id: string; className?: string; note?: React.ReactNode; onTap: () => void }) {
  const d = FISH[id], why = needs(p, id);
  return (
    <button type="button" className={`fp-mini ${why ? '' : 'ok'} ${className}`} data-card={id} onClick={onTap} aria-label={`${d.name}, ${d.pts} points, costs ${costText(d.cost)}. ${why ?? 'Ready to release'}`}>
      <span className="fp-mini-art" style={homeWater(id)}><FishArt id={id} size="mini" /></span>
      <b className="fp-mini-pts">{d.pts}</b><CostRow d={d} size={14} />
      <span className="fp-mini-note">{note ?? (why ?? <><Ico n="check" size={12} /> Ready</>)}</span>
    </button>
  );
}

/** A panel that slides up over the ocean. Escape, the button or a tap outside closes it. */
export function Sheet({ title, children, onClose, foot }: { title: React.ReactNode; children: React.ReactNode; onClose: () => void; foot?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null), close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.fathom .overlay')) close.current(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <div className="fp-veil" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fp-sheet" role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} tabIndex={-1} ref={ref}>
        <header><h2>{title}</h2><button type="button" className="fp-x" onClick={onClose} aria-label="Close"><Ico n="x" size={20} /></button></header>
        <div className="fp-sheet-body">{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </div>
  );
}

export function HandSheet({ p, title, canRelease, release, inspect, pile, onClose }: { p: FPlayer; title: string; canRelease: boolean; release: (id: string) => void; inspect: (id: string) => void; pile: () => void; onClose: () => void }) {
  const cards = readyFirst(p), n = cards.filter((c) => c.ok).length;
  return (
    <Sheet title={title} onClose={onClose} foot={<button type="button" className="fp-btn" onClick={pile} disabled={!p.discard.length}>Discard pile, {p.discard.length}</button>}>
      <p className="fp-sheet-note">{p.hand.length === 0 ? 'No cards. Dive a site that draws some.' : `${n} of ${p.hand.length} can be released now.`}</p>
      <div className="fp-cards">
        {cards.map(({ id, ok }) => (
          <div key={id} className={`fp-full ${ok ? 'ok' : ''}`}>
            <button type="button" className="fp-full-card" onClick={() => inspect(id)} aria-label={`${FISH[id].name}: how it works`}><FishCard id={id} /></button>
            {ok && canRelease ? <button type="button" className="fp-btn gold" onClick={() => release(id)}>Release</button> : <span className="fp-full-why">{ok ? 'Ready' : whyNot(p, id)}</span>}
          </div>
        ))}
      </div>
    </Sheet>
  );
}
