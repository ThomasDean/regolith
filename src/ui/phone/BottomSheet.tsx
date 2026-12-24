import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * Draws its children over the whole phone table. The boards sit inside a size container, which
 * on some browsers would otherwise trap a full-screen panel within it.
 */
export function OverTable({ children }: { children: React.ReactNode }) {
  const here = useRef<HTMLSpanElement>(null);
  const [root, setRoot] = useState<Element | null>(null);
  useLayoutEffect(() => { setRoot(here.current?.closest('.pt') ?? here.current?.closest('.game') ?? document.body); }, []);
  return <><span ref={here} hidden />{root && createPortal(children, root)}</>;
}

/** A panel that slides up from the bottom of the phone. Tapping outside it, or Escape, closes it. */
export function BottomSheet(props: { title: string; children: React.ReactNode; onClose: () => void; bare?: boolean }) {
  return <OverTable><Panel {...props} /></OverTable>;
}

function Panel({ title, children, onClose, bare }: { title: string; children: React.ReactNode; onClose: () => void; bare?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <div className="pt-over" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pt-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        {!bare && <header><h2>{title}</h2><button type="button" className="pt-icon-btn" onClick={onClose} aria-label="Close">×</button></header>}
        <div className="pt-sheet-body">{children}</div>
      </div>
    </div>
  );
}
