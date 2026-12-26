import { useEffect, useRef, useState } from 'react';

export interface Turn<K extends string> { key: K; n: number; now: boolean }
/** The current picture and, while it fades, the one before: at most two are ever mounted. */
export function useTurns<K extends string>(key: K, ms = 1500): Turn<K>[] {
  const n = useRef(0), [list, setList] = useState<Turn<K>[]>([{ key, n: 0, now: true }]), last = list[list.length - 1];
  if (last.key !== key) setList([{ ...last, now: false }, { key, n: ++n.current, now: true }]);
  useEffect(() => {
    if (list.length < 2) return;
    const t = setTimeout(() => setList((l) => l.slice(-1)), ms);
    return () => clearTimeout(t);
  }, [list, ms]);
  return list;
}
