// Small animation helpers over the Web Animations API. Everything here does nothing (or jumps
// straight to the end) when the player asked their device for reduced motion.
import { useEffect, useRef, useState } from 'react';

export const reducedMotion = (): boolean => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; } };

export const EASE = { out: 'cubic-bezier(.2,.8,.3,1)', spring: 'cubic-bezier(.3,1.45,.5,1)', inOut: 'cubic-bezier(.6,0,.3,1)' };

interface FlyOptions { ms?: number; delay?: number; arc?: number; spin?: number; scaleTo?: number; ease?: string }

const box = (x: Element | DOMRect) => (x instanceof Element ? x.getBoundingClientRect() : x);

/**
 * Flies a copy of `from` to `to` over everything else, then removes it. Use it for anything that
 * changes hands: a shard from a kiln, a card to a hand, a coin to a score. Resolves on landing.
 * Pass a DOMRect captured before the state changed when the source has already gone.
 */
export async function fly(node: Element, from: Element | DOMRect, to: Element | DOMRect, o: FlyOptions = {}): Promise<void> {
  if (reducedMotion()) return;
  const a = box(from), b = box(to);
  if (!a.width || !b.width) return;
  const ghost = node.cloneNode(true) as HTMLElement;
  ghost.removeAttribute('id');
  ghost.setAttribute('aria-hidden', 'true');
  const wrap = document.createElement('div');
  wrap.className = 'kg-ghost';
  Object.assign(wrap.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  wrap.append(ghost);
  document.body.append(wrap);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const scale = o.scaleTo ?? Math.min(b.width / a.width, b.height / a.height);
  const arc = o.arc ?? Math.min(70, Math.hypot(dx, dy) * 0.22);
  const anim = wrap.animate([
    { transform: 'translate(0,0) scale(1) rotate(0deg)' },
    { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - arc}px) scale(${(1 + scale) / 2 + 0.08}) rotate(${(o.spin ?? 0) / 2}deg)`, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(${scale}) rotate(${o.spin ?? 0}deg)` },
  ], { duration: o.ms ?? 420, delay: o.delay ?? 0, easing: o.ease ?? EASE.inOut, fill: 'both' });
  try { await anim.finished; } catch { /* cancelled */ } finally { wrap.remove(); }
}

/** A quick pop, for something that just changed. */
export function pop(el: Element | null | undefined, scale = 1.18, ms = 320) {
  if (!el || reducedMotion()) return;
  el.animate([{ transform: 'scale(1)' }, { transform: `scale(${scale})`, offset: 0.4 }, { transform: 'scale(1)' }], { duration: ms, easing: EASE.out });
}

/** A light tap on phones that can (Android; iPhones ignore it). */
export function buzz(ms = 12) { try { if (!reducedMotion()) navigator.vibrate?.(ms); } catch { /* unsupported */ } }

/** Counts from the last value to `n` whenever it changes. */
export function useCount(n: number, ms = 500): number {
  const [shown, setShown] = useState(n);
  const at = useRef(n);
  useEffect(() => {
    const from = at.current;
    if (from === n) return;
    if (reducedMotion()) { at.current = n; setShown(n); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      at.current = Math.round(from + (n - from) * (1 - (1 - k) ** 3));
      setShown(at.current);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n, ms]);
  return shown;
}

/**
 * Keeps the browser from treating a drag on this element as a scroll. Chrome on phones otherwise
 * takes a quick flick for a fling, and swallows the next tap anywhere on the page to "stop" it.
 */
export function useNoFling(ref: { current: HTMLElement | null }) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const stop = (e: TouchEvent) => { if (e.cancelable && e.touches.length === 1) e.preventDefault(); };
    el.addEventListener('touchmove', stop, { passive: false });
    return () => el.removeEventListener('touchmove', stop);
  }, [ref]);
}
