// A panel that slides up from the bottom on a phone and sits in the middle on a bigger screen.
// Drag its handle down, tap outside it or press Escape to close it.
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNoFling } from './motion';

export function Sheet({ title, children, onClose, footer, tall }: { title: string; children: ReactNode; onClose?: () => void; footer?: ReactNode; tall?: boolean }) {
  const ref = useRef<HTMLDivElement>(null), head = useRef<HTMLElement>(null);
  useNoFling(head);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current?.(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); before?.focus?.({ preventScroll: true }); };
  }, []);
  const drag = useRef<number | null>(null);
  const move = (dy: number) => { if (ref.current) ref.current.style.transform = dy > 0 ? `translateY(${dy}px)` : ''; };
  // the game on screen: the online simulation keeps a second, hidden one on the page
  const root = [...document.querySelectorAll('.kg')].find((x) => x.getClientRects().length) ?? document.body;
  return createPortal(
    <div className="kg-over" onClick={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`kg-sheet${tall ? ' tall' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <header ref={head}
          onPointerDown={(e) => { if (onClose && !(e.target as Element).closest('button')) { drag.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); } }}
          onPointerMove={(e) => { if (drag.current !== null) move(e.clientY - drag.current); }}
          onPointerUp={(e) => { if (drag.current !== null && e.clientY - drag.current > 90) onClose?.(); drag.current = null; move(0); }}
          onPointerCancel={() => { drag.current = null; move(0); }}>
          <i className="kg-grip" aria-hidden="true" />
          <h2>{title}</h2>
          {onClose && <button type="button" className="kg-x" onClick={onClose} aria-label="Close">×</button>}
        </header>
        <div className="kg-sheet-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>, root);
}
