// Writes the game's own map (outline, rivers, towns, links) as JSON for build.py to paint.
// Usage: npx tsx art/causeway/export.ts <out.json>
import { writeFileSync } from 'node:fs';
import * as map from '../../src/causeway/engine/map';

const { MAP_W, MAP_H, OUTLINE, GULF, BARRIERS, RIVERS, REGIONS, TOWNS, LINKS } = map;
writeFileSync(process.argv[2], JSON.stringify({ w: MAP_W, h: MAP_H, outline: OUTLINE, gulf: GULF, barriers: BARRIERS, rivers: RIVERS, regions: REGIONS, towns: TOWNS, links: LINKS }));
