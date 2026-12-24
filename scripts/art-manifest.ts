// Lists what the art build has to draw: every card with its scene, and each map's ocean and volcanic
// spaces so the planet's terrain matches the board. Usage: npx tsx scripts/art-manifest.ts <outdir>
import { writeFileSync } from 'node:fs';
import { createGame } from '../src/engine/game';
import { BOARD_IDS } from '../src/engine/board';
import { CARDS } from '../src/engine/cards';
import { corpScene, sceneFor } from '../src/ui/scene';
import { boardGeometry, hexCentre, R } from '../src/ui/boardGeometry';

const out = process.argv[2] ?? '.';
writeFileSync(`${out}/cards.txt`, Object.values(CARDS).map((c) => {
  const kind = sceneFor(c);
  return `${c.id} ${kind === 'corp' ? corpScene(c) : kind} ${`${c.id} ${c.name}`.toLowerCase()} ${c.type}\n`;
}).join(''));
for (const id of BOARD_IDS) {
  const s = createGame([{ name: 'a', color: '#000', cpu: null }, { name: 'b', color: '#000', cpu: null }], { seed: 1, board: id });
  const { CX, CY, PLANET_R } = boardGeometry(s.board);
  writeFileSync(`${out}/${id}.map`, s.board.filter((x) => x.type !== 'off').flatMap((sp) => {
    const [x, y] = hexCentre(sp);
    const at = `${((x - CX) / PLANET_R).toFixed(4)} ${((y - CY) / PLANET_R).toFixed(4)}`;
    return [...(sp.type === 'ocean' ? [`o ${at} ${(R / PLANET_R).toFixed(4)}\n`] : []), ...(sp.volcanic ? [`v ${at} ${((R * 0.95) / PLANET_R).toFixed(4)}\n`] : [])];
  }).join(''));
}
