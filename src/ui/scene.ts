// What a card's illustration shows. Used by the art build (scripts/art-manifest.ts), to pick a stand-in
// painting for custom cards, and by the drawn fallback in CardArt.tsx.
import type { CardDef } from '../engine/cards';

export function hashStr(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type SceneKind = 'impact' | 'ice' | 'flora' | 'fauna' | 'microbe' | 'city' | 'power' | 'industry' | 'orbit' | 'jovian' | 'earth' | 'science' | 'atmosphere' | 'ops' | 'survey' | 'corp' | 'venus';

export function sceneFor(c: CardDef): SceneKind {
  if (c.type === 'corp') return 'corp';
  const w = `${c.id} ${c.name}`.toLowerCase();
  const t = new Set(c.tags);
  if (/asteroid|comet|deimos|meteor/.test(w)) return 'impact';
  if (/hack|sabotage|raider|bribe|indentured|virus|security|penal|banned|confidence|air-raid|conscription|taxation/.test(w)) return 'ops';
  if ((t.has('venus') && !t.has('animal') && !t.has('microbe') && !t.has('plant')) || /floater|dirigible|balloon|aerial|aerosport|airliner|stratopolis|scrapping/.test(w)) return 'venus';
  if (/aquifer|lake|flood|water|permafrost|reservoir|ice-cap|polar|great-dam|wave-power|convoy|europa/.test(w)) return 'ice';
  if (t.has('animal') || /bird|fish|pets|livestock|predator|herbivore/.test(w)) return 'fauna';
  if (t.has('microbe') && !t.has('plant')) return 'microbe';
  if (t.has('plant') || /tree|grass|moss|lichen|bush|heather|mangrove|kelp|farm|greenhouse|preserve|park|valley/.test(w)) return 'flora';
  if (t.has('jovian') || /titan|io-|ganymede|callisto|miranda|saturn|vesta|neptune/.test(w)) return 'jovian';
  if (t.has('city') || /habitat|dome|resort|district|stronghold|camp|outpost/.test(w)) return 'city';
  if (/ghg|lava|volcan|mohole|magnet|cloud|zeppelin|insulation|dust|gas|carbonate|nitrogen|hydrogen|heat-trap|local-heat|release/.test(w) && !t.has('power')) return 'atmosphere';
  if (t.has('power') || /power|energy|solar|wind|nuclear|lightning|reactor/.test(w)) return 'power';
  if (/mine|mining|steel|iron|ore|titanium|factory|works|processing|industr|mill|rover|rails|catapult|building-industries|mineral|strip|detonation|alloy|toll|fuel/.test(w)) return 'industry';
  if (t.has('space')) return 'orbit';
  if (t.has('earth')) return 'earth';
  if (t.has('science')) return 'science';
  if (t.has('building')) return 'industry';
  return 'survey';
}

/** Corporations get a painting of the business they're in, behind their crest. */
export function corpScene(c: CardDef): Exclude<SceneKind, 'corp'> {
  const t = new Set(c.tags);
  const pick: [boolean, Exclude<SceneKind, 'corp'>][] = [
    [t.has('venus'), 'venus'], [t.has('jovian'), 'jovian'], [t.has('plant'), 'flora'], [t.has('animal'), 'fauna'], [t.has('microbe'), 'microbe'],
    [t.has('science'), 'science'], [t.has('space'), 'orbit'], [t.has('power'), 'power'], [t.has('earth'), 'earth'], [t.has('building'), 'industry'],
  ];
  return pick.find(([on]) => on)?.[1] ?? 'city';
}
