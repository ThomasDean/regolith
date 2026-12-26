// Is there a picture for everything in the game, and does it all fit?   npx tsx --tsconfig tsconfig.app.json art/hedgerow/check.ts
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { BIRDS, PLANTS } from '../../src/hedgerow/engine/birds';
import { TALLIES } from '../../src/hedgerow/engine/tallies';
import { HOURS, KINS } from '../../src/hedgerow/engine/types';
import { FOCUS } from '../../src/hedgerow/ui/art/focus';
import { TALLY_ART } from '../../src/hedgerow/ui/art/TallyBadge';

const ROOT = join(import.meta.dirname, '../../public/art/hedgerow'), wrong: string[] = [];
const wanted = [
  ...Object.keys(BIRDS).map((id) => `birds/${id}`),
  ...Object.keys(PLANTS).flatMap((id) => ['spring', 'summer', 'autumn', 'winter'].map((s) => `plants/${id}-${s}`)),
  ...HOURS.map((h) => `sky-${h}`), ...['spring', 'summer', 'autumn', 'winter'].map((s) => `hedge-${s}`), ...KINS.map((k) => `away-${k}`), 'back', 'menu',
].map((n) => `${n}.webp`);
for (const f of wanted) if (!existsSync(join(ROOT, f))) wrong.push(`missing picture ${f}`);
for (const id of Object.keys(BIRDS)) if (!FOCUS[id]) wrong.push(`no focus for ${id}`);
for (const id of Object.keys(TALLIES)) if (!TALLY_ART.includes(id)) wrong.push(`no emblem for tally ${id}`);
for (const id of TALLY_ART) if (!TALLIES[id]) wrong.push(`emblem for a tally that isn't in the game: ${id}`);
const have = (readdirSync(ROOT, { recursive: true }) as string[]).filter((f) => f.endsWith('.webp')); let total = 0;
for (const f of have) { const n = statSync(join(ROOT, f)).size; total += n; if (!wanted.includes(f)) wrong.push(`unused picture ${f}`); if (n > (f === 'menu.webp' ? 120e3 : 160e3)) wrong.push(`${f} is ${Math.round(n / 1e3)} kB`); }
if (total > 2.5e6) wrong.push(`${(total / 1e6).toFixed(2)} MB of pictures: the budget is 2.5`);
console.log(wrong.length ? wrong.join('\n') : `All here: ${Object.keys(BIRDS).length} birds, ${Object.keys(PLANTS).length} plants in 4 seasons, ${TALLY_ART.length} tallies; ${have.length} pictures, ${(total / 1e6).toFixed(2)} MB.`);
process.exitCode = wrong.length ? 1 : 0;
