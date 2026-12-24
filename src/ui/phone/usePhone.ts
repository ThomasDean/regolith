import { useSyncExternalStore } from 'react';

const query = () => window.matchMedia('(max-width: 640px)');
const subscribe = (f: () => void) => { const q = query(); q.addEventListener('change', f); return () => q.removeEventListener('change', f); };

/** Whether the screen is phone-narrow, where the game gets its own layout. */
export const usePhone = () => useSyncExternalStore(subscribe, () => query().matches, () => false);
