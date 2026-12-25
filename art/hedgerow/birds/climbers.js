// Tits, woodpeckers, treecreeper, nuthatch, wryneck and goldcrest: birds of bark and twig-ends.
import { bars, bird, clingFoot, dark, spots, streaks } from '../anatomy.js';
import { hedgeBehind } from '../scenes.js';
import { bower, contact, grass, ground, leaf, spray, thicket, trunk, twig } from '../nature.js';

const HEDGE = ['#8fa066', '#a8b078', '#7f9460', '#b9b07c'], ROSE = ['#a88a62', '#8a9a5c', '#c09a78', '#748a50'], AMBER = ['#8a5a48', '#a8683c', '#7a6040', '#b98a48'];

export const climbers = {
  'great-tit': {
    wash: { tint: '#a9b07c' }, cam: { s: 1.26, x: 256, y: 348 },
    back(p) { bower(p, ROSE); twig(p, [[-60, 450, 8], [120, 486, 10], [330, 486, 10], [560, 500, 12]], '#6e5a4a', { lichen: 7 }); spray(p, 80, 474, 215, 90, { kind: 'hazel', col: '#8fa850', n: 3, size: 62 }); spray(p, 420, 492, -30, 110, { kind: 'hazel', col: '#8fa850', n: 3, size: 66 }); },
    draw(p) {
      const black = '#1f1c22', yel = '#ecd049', gr = '#8a9a52', blue = '#7f93a4';
      bird(p, { build: 'tit', A: 48, L: 168, H: 0.315, col: gr, tilt: 18, neck: [-0.12, -0.31], legCol: '#6a7684',
        body: (b) => { p.fill(b.strip(0.2, 0.94, -0.02, 1.3), yel, { soft: 8 }); p.fill(b.strip(0.24, 0.96, (u) => 0.34 + (u < 0.4 ? 0.1 : 0) + Math.abs(u - 0.62) * 0.3, (u) => 0.62 + (u - 0.62) * 0.2), black, { soft: 5 }); p.fill(b.strip(0.3, 0.42, -0.9, -0.1), '#d3d46a', { soft: 10 }); p.fill(b.strip(0.88, 1, 0, 1.3), '#f3efe2', { soft: 8 }); },
        head: () => { p.dab(0, 0, 1.5, 1.5, black, { soft: 0.05 }); p.blobFill([[-0.82, 0.22], [-0.4, 0.1], [0.1, -0.02], [0.62, 0.0], [0.86, 0.3], [0.6, 0.66], [0.0, 0.74], [-0.5, 0.56]], '#fbf7ec', { soft: 0.05 }); p.dab(-0.2, -0.8, 0.6, 0.12, '#46465e', { soft: 0.1, a: 0.8 }); },
        wingCol: { lesser: gr, cov: '#7e8f9e', greater: '#6a7f94', bar1: '#f4f1e4', barL: 0.26, sec: '#566a80', tert: '#5a6a72', prim: '#3a4250', edge: '#a9b8b4', pedge: '#9fb4c4' }, tailCol: { col: '#3f4c60', outer: '#e9ecec', edge: '#7f97ae', notch: 0.06 }, billCol: { col: '#26242a', open: 0.7 }, eyeCol: { r: 0.16, iris: '#1c1412' } });
    },
  },
  'coal-tit': {
    wash: { tint: '#8a9a78' }, cam: { s: 1.34, x: 246, y: 352, flip: true },
    back(p) { thicket(p, ['#8a9a7c', '#7f8f72', '#a09a80'], 12, { a: 0.35 }); conifer(p, [[-60, 470, 7], [130, 492, 7], [330, 486, 6], [560, 440, 4]]); conifer(p, [[-60, 600, 5], [150, 590, 5], [400, 610, 3]]); p.at(420, 520, { r: 12 }, () => cone(p, 0, 0, 34)); },
    draw(p) {
      const black = '#211f26';
      bird(p, { build: 'tit', A: 30, L: 150, D: 0.98, H: 0.36, col: '#8a8c86', tilt: -14, neck: [-0.22, -0.22], tail: 0.56, legCol: '#5f6672',
        body: (b) => { p.fill(b.strip(0.24, 1, 0.05, 1.3), '#e8d3b0', { soft: 14 }); p.fill(b.strip(0.6, 1, 0.1, 0.8), '#cfa878', { soft: 22, a: 0.8 }); },
        head: () => { p.dab(0, 0, 1.6, 1.5, black, { soft: 0.05 }); p.blobFill([[-0.84, 0.22], [-0.4, 0.06], [0.16, -0.04], [0.6, 0.06], [0.95, 0.5], [0.8, 0.98], [0.1, 0.9], [-0.5, 0.56]], '#f8f4ea', { soft: 0.05 }); p.band([[0.86, -0.66], [1.1, -0.2], [1.2, 0.3]], [0.2, 0.34, 0.4], '#f8f4ea', { soft: 0.05 }); },
        wingCol: { cov: '#7f828a', greater: '#767a84', bar1: '#f7f3e8', bar2: '#f7f3e8', barL: 0.2, sec: '#646a72', prim: '#43464e', edge: '#a7a890' }, tailCol: { col: '#5a5e68', edge: '#8a8f92', notch: 0.12 }, billCol: { col: '#26242a', len: 0.95 }, eyeCol: { r: 0.155 },
        face: () => { p.at(-1.3, 0.1, { r: -14 }, () => { p.part(p.blob([[0.16, 0], [0, -0.14], [-0.32, -0.08], [-0.42, 0.02], [-0.3, 0.1], [0, 0.14]]), { col: '#8a5a34', ink: 1, round: 1.2 }); }); } });
    },
  },
  'marsh-tit': {
    wash: { tint: '#b3c07c' }, cam: { s: 1.28, x: 254, y: 348 },
    back(p) { hedgeBehind(p, 'summer', 250, { veil: 0.5 }); twig(p, [[-60, 500, 8], [130, 488, 9], [330, 488, 9], [560, 450, 6]], '#6f7a48', { bark: 0.4 }); spindle(p, 70, 494, 120, 4); spindle(p, 420, 480, 60, 5); spray(p, 400, 484, -30, 120, { kind: 'plain', cols: ['#b56a3c', '#c98a48', '#a8a04c'], n: 4, size: 56 }); },
    draw(p) {
      const cap = '#1c1a22', br = '#a08a6c';
      bird(p, { build: 'tit', A: 44, L: 160, H: 0.335, col: br, tilt: 0, legCol: '#6a7684', neck: [-0.13, -0.29],
        body: (b) => { p.fill(b.strip(0.22, 1, 0.0, 1.3), '#e9dcc6', { soft: 14 }); p.fill(b.strip(0.66, 0.96, 0.05, 0.7), '#cdb08c', { soft: 18, a: 0.8 }); },
        head: () => { p.dab(0, 0.3, 1.4, 1.1, '#f2eadb', { soft: 0.1 }); p.blobFill([[-1.2, 0.1], [-0.7, -0.06], [-0.2, -0.1], [0.4, -0.16], [0.9, 0.2], [1.3, 0.3], [1.2, -0.7], [0.2, -1.3], [-0.8, -1.1]], cap, { soft: 0.04 }); p.dab(-0.15, -0.7, 0.55, 0.14, '#54587a', { soft: 0.12, a: 0.85 }); p.dab(-0.74, 0.46, 0.2, 0.2, cap, { soft: 0.1 }); },
        wingCol: { cov: '#96805f', edge: '#bfa884', prim: '#625442', sec: '#74634c' }, tailCol: { col: '#6a5a46', edge: '#9c8866', notch: 0.06 }, billCol: { col: '#2a272c' }, eyeCol: { r: 0.155 } });
    },
  },
  'blue-tit': {
    wash: { tint: '#b8cc8c' }, cam: { s: 1.2, x: 250, y: 296 },
    back(p) { bower(p, HEDGE, 50, { y: 320 }); twig(p, [[-60, 120, 10], [120, 150, 9], [300, 146, 7], [420, 176, 5], [560, 230, 3]], '#77604e', { lichen: 8 }); spray(p, 60, 142, 100, 110, { kind: 'oak', col: '#9ab052', n: 4, size: 70, holes: 3 }); spray(p, 400, 170, 80, 130, { kind: 'oak', col: '#9ab052', n: 5, size: 70, holes: 3 }); spray(p, 160, 150, -60, 90, { kind: 'oak', col: '#9ab052', n: 3, size: 66 }); },
    draw(p) {
      const blue = '#3f86c4', navy = '#27304e', yel = '#f2d74a', w = '#fbf8ee';
      p.at(250, 330, { r: 196 }, () => p.at(-250, -330, {}, () => {
        bird(p, { build: 'tit', A: 40, L: 158, H: 0.35, col: '#93a252', perch: 511, leg: 1, legCol: '#5f7088', tilt: 30, neck: [-0.2, -0.24], x: 246,
          body: (b) => { p.fill(b.strip(0.22, 1, -0.02, 1.3), yel, { soft: 9 }); p.fill(b.strip(0.6, 0.84, 0.6, 0.76), '#5a6480', { soft: 8, a: 0.7 }); p.fill(b.strip(0.86, 1, 0.1, 1.3), '#f3efd4', { soft: 12 }); },
          head: () => { p.dab(0, 0, 1.5, 1.5, w, { soft: 0.05 }); p.blobFill([[-0.85, -0.5], [-0.3, -0.56], [0.4, -0.5], [0.9, -0.36], [1.2, -0.8], [0.4, -1.3], [-0.6, -1.2]], blue, { soft: 0.05 }); p.band([[-1.0, -0.04], [-0.4, -0.12], [0.4, -0.1], [0.98, 0.04]], [0.13, 0.17, 0.17, 0.2], navy, { soft: 0.03 }); p.band([[0.96, -0.2], [1.02, 0.4], [0.5, 0.9], [-0.2, 0.98], [-0.7, 0.72]], [0.36, 0.34, 0.22, 0.22, 0.3], navy, { soft: 0.05 }); p.dab(-0.78, 0.46, 0.18, 0.24, navy, { soft: 0.08 }); },
          wingCol: { lesser: '#5a8ab4', cov: blue, greater: '#3a78b8', bar1: w, barL: 0.24, sec: '#3a6ea6', prim: '#345a86', edge: '#7fb4dc', pedge: '#8fbfe0', tert: '#4a7fae' }, tailCol: { col: '#3a78b8', edge: '#7fb4dc', notch: 0.05 }, billCol: { col: '#2a2c38', len: 0.95 }, eyeCol: { r: 0.155 },
          face: () => p.at(-1.25, 0.12, { r: 70 }, () => { p.part(p.chain([[0, -0.1, 0.09], [0.12, 0.12, 0.11], [0.0, 0.34, 0.11], [0.1, 0.6, 0.08]]), { col: '#9cc24a', ink: 1, round: 1.2 }); }) });
      }));
    },
  },
  'long-tailed-tit': {
    perch: 398, // sits higher up its card than most
    wash: { tint: '#8a5a4c' }, cam: { s: 1.12, x: 288, y: 338 },
    back(p) { hedgeBehind(p, 'winter', 430, { veil: 0.5, tone: '#8a5560' }); twig(p, [[-60, 380, 5], [110, 392, 5], [260, 402, 4.4], [400, 384, 3.4], [560, 330, 2]], '#5f4a40'); for (const [x, y, a] of [[70, 388, 200], [120, 392, 130], [420, 378, -20], [470, 362, 50], [30, 384, 70]]) leaf(p, x, y, a, 40, p.rnd.pick(['#b5823c', '#9c8a3c', '#a5602f']), { kind: 'plain' }); },
    draw(p) {
      const black = '#241e24', pink = '#d39a92', w = '#f7f0e6';
      bird(p, { build: 'tit', A: 44, L: 136, D: 1.12, H: 0.4, col: black, bill: 'stub', perch: 396, leg: 10, tail: 1.62, tailW: 0.2, neck: [-0.16, -0.24], tilt: -4, thick: 1.1, legCol: '#4a3a36', foot: 0.9, wingW: 0.44, wing: 1.0,
        body: (b) => { p.fill(b.strip(0.18, 1, 0.0, 1.3), w, { soft: 9 }); p.fill(b.strip(0.66, 1, 0.0, 1.3), '#d9a59c', { soft: 18 }); p.fill(b.strip(0.42, 0.84, -1.3, -0.52), pink, { soft: 9 }); p.fill(b.strip(0.84, 1, -1.3, 0.1), pink, { soft: 8 }); },
        head: () => { p.dab(0, 0, 1.5, 1.4, w, { soft: 0.06 }); p.band([[-0.5, -0.4], [0.1, -0.62], [0.7, -0.46], [1.15, 0.1]], [0.12, 0.42, 0.5, 0.56], black, { soft: 0.06 }); },
        wingCol: { lesser: pink, cov: '#3a2f34', greater: '#322a30', sec: '#3f3438', tert: '#f0e4da', edge: '#e8d8ce', prim: '#2c252a', pedge: '#8a7a78' }, tailCol: { ang: -2, col: '#231e26', outer: '#f7f1e8', edge: '#4a424c', grad: 0.34, notch: 0, fan: 2.6, n: 5 }, billCol: { col: '#231d20', len: 0.8, deep: 0.62 }, eyeCol: { r: 0.15, ring: '#c98a72', at: [-0.36, -0.06] } });
    },
  },
  goldcrest: {
    wash: { tint: '#6a6a4c' }, cam: { s: 1.42, x: 250, y: 370, flip: true },
    back(p) { thicket(p, ['#5f6a4c', '#6f7450', '#8a6a4c'], 18, { a: 0.42 }); conifer(p, [[-60, 450, 6], [130, 486, 6], [330, 490, 6], [560, 470, 4]], 1.1); conifer(p, [[60, 640, 6], [220, 580, 5], [420, 560, 3]], 1); conifer(p, [[380, 200, 5], [470, 260, 4], [560, 300, 3]], 1); },
    draw(p) {
      const ol = '#8a9150', yel = '#f6b41e', black = '#201c1c';
      bird(p, { build: 'crest', A: 32, col: ol, tilt: -10, legCol: '#7a5a3c', foot: 0.8, leg: 14,
        body: (b) => { p.fill(b.strip(0.24, 1, 0.05, 1.3), '#dcd3b0', { soft: 14 }); },
        head: () => { p.dab(-0.5, 0.2, 0.9, 0.8, '#b9b594', { soft: 0.3 }); p.dab(-0.4, -0.12, 0.42, 0.36, '#efe9d2', { soft: 0.12 }); p.band([[-0.96, -0.48], [-0.4, -0.72], [0.3, -0.7], [0.95, -0.34]], 0.17, black, { soft: 0.03 }); p.band([[-0.9, -0.7], [-0.3, -0.96], [0.4, -0.94], [1.02, -0.56]], [0.18, 0.34, 0.36, 0.2], yel, { soft: 0.03 }); p.band([[-0.2, -1.02], [0.3, -1.04], [0.8, -0.82]], 0.16, '#f07a1c', { soft: 0.05 }); p.band([[-0.86, 0.26], [-0.6, 0.42], [-0.3, 0.6]], 0.08, '#6a6440', { soft: 0.05 }); },
        wingCol: { cov: '#7f864a', greater: '#4c4a38', bar1: '#f7f2e0', bar2: '#f7f2e0', barL: 0.26, sec: '#4a4836', tert: '#3a382c', edge: '#c2c26a', prim: '#4a4838', stip: { col: '#f2ecd6', l: 0.06 } }, tailCol: { col: '#5a5838', edge: '#a3a35c', notch: 0.16 }, billCol: { col: '#28242a', len: 0.92, deep: 0.8 }, eyeCol: { r: 0.18 } });
    },
  },
  'great-spotted-woodpecker': {
    wash: { tint: '#a99a7c' }, cam: { s: 1.18, x: 232, y: 318 },
    back(p) { bower(p, ROSE, 40, { x: 300 }); trunk(p, -30, 150, '#8a7864', { lean: 24, lichen: 16 }); for (const [x, y] of [[92, 140], [118, 172], [80, 206]]) { p.dab(x, y, 9, 11, '#2a1d18', { soft: 0.2 }); p.dab(x - 1, y - 2, 13, 15, '#d8b98c', { soft: 0.4, a: 0.4 }); } },
    draw(p) {
      const black = '#1f1c26', w = '#fbf6ea', red = '#cf2a24';
      bird(p, { build: 'woodpecker', A: 84, L: 226, D: 0.6, H: 0.22, x: 226, perch: null, y: 300, cling: 162, col: black, tilt: 6, legCol: '#7c7f7c', foot: 1.3,
        body: (b) => { p.fill(b.strip(0.2, 1, -0.05, 1.3), '#efe4d0', { soft: 9 }); p.fill(b.strip(0.74, 1, -0.2, 1.3), red, { soft: 8 }); },
        head: () => { p.dab(0, 0, 1.4, 1.3, black, { soft: 0.05 }); p.blobFill([[-1.1, -0.36], [-0.86, -0.66], [-0.66, -0.3], [-0.3, -0.42], [0.5, -0.24], [0.62, 0.24], [0.1, 0.44], [-0.6, 0.4], [-1.05, 0.34]], w, { soft: 0.04 }); p.band([[-0.95, 0.5], [-0.3, 0.62], [0.4, 0.62], [0.95, 0.3]], [0.14, 0.2, 0.24, 0.26], black, { soft: 0.03 }); p.dab(0.98, -0.24, 0.34, 0.4, red, { soft: 0.06, rot: 20 }); p.dab(-0.5, 0.95, 0.6, 0.3, '#efe4d0', { soft: 0.1 }); p.band([[0.4, 0.86], [0.8, 0.7], [1.0, 1.0]], 0.24, w, { soft: 0.05 }); },
        wingCol: { lesser: black, cov: black, greater: '#24212c', sec: '#24212c', tert: '#24212c', prim: '#24212c', edge: '#3c3a48', pedge: '#3c3a48', plain: true, pbars: { n: 6, w: 7, col: w, from: 0.2, to: 0.92, slant: 0.05 }, sbars: { n: 3, w: 5, col: w, from: 0.5, to: 0.95 }, spots: (q, l, wd) => { q.part(q.blob([[l * 0.05, -wd * 0.1], [l * 0.18, -wd * 0.24], [l * 0.36, -wd * 0.16], [l * 0.42, wd * 0.0], [l * 0.3, wd * 0.12], [l * 0.12, wd * 0.12]]), { col: w, ink: 0.8, inkA: 0.4, shadow: 0, round: 0.5, fur: { len: 12, w: 4, gap: 4, flow: 4, tip: 'round', vary: 0.04 } }); } },
        tailCol: { ang: 34, col: black, outer: w, edge: '#4a4756', pointed: 1, n: 5, fan: 3, bars: undefined, grad: 0.24 }, billCol: { col: '#4a4c54', low: '#5c5e66' }, eyeCol: { iris: '#5a1f1a', r: 0.165, at: [-0.36, -0.1] } });
    },
    front(p) { for (const [x, y, a] of [[96, 98, 20], [118, 112, 60], [70, 120, -30], [128, 84, 10]]) p.part(p.blob([[x, y, 1], [x + 9, y - 3], [x + 15, y + 2, 1], [x + 6, y + 5]]), { col: '#d9bd90', ink: 0.8 }); },
  },
  'lesser-spotted-woodpecker': {
    wash: { tint: '#a9a07c' }, cam: { s: 1.3, x: 240, y: 312, flip: true },
    back(p) { bower(p, ROSE, 30, { x: 300 }); twig(p, [[150, 700, 28], [152, 460, 25], [140, 260, 22], [150, 60, 18], [146, -80, 15]], '#94866e', { bark: 2.6, lichen: 18 }); twig(p, [[150, 180, 12], [230, 90, 8], [330, 30, 5], [430, -20, 3]], '#94866e', { lichen: 6 }); spray(p, 316, 38, 60, 80, { kind: 'round', col: '#94a856', n: 3, size: 50 }); spray(p, 250, 74, 110, 60, { kind: 'round', col: '#94a856', n: 2, size: 46 }); },
    draw(p) {
      const black = '#24212a', w = '#f8f1e2', red = '#d23a2a';
      bird(p, { build: 'woodpecker', A: 82, L: 172, D: 0.68, H: 0.265, x: 233, perch: null, y: 320, cling: 176, col: black, bill: 'chisel', tilt: 2, legCol: '#77797a', neck: [-0.1, -0.29],
        body: (b) => { p.fill(b.strip(0.2, 1, -0.05, 1.3), '#efe3cc', { soft: 9 }); p.fill(b.strip(0.3, 1, -1.3, -0.1), black, { soft: 4 }); bars(p, b, { u: [0.4, 0.92], v: [-1.12, -0.12], n: 6, w: 9, col: w, a: 1, wave: 0 }); streaks(p, b, { u: [0.42, 0.84], v: [0.15, 0.7], n: 16, len: 13, w: 2, col: '#4a3e38', a: 0.55 }); },
        head: () => { p.dab(0, 0.1, 1.5, 1.4, w, { soft: 0.05 }); p.blobFill([[-0.62, -0.62], [-0.2, -0.56], [0.4, -0.5], [0.78, -0.34], [0.86, -0.8], [0.3, -1.25], [-0.5, -1.15]], red, { soft: 0.05 }); p.band([[0.84, -0.5], [1.06, 0.0], [1.1, 0.6]], [0.24, 0.36, 0.5], black, { soft: 0.05 }); p.band([[-0.92, 0.46], [-0.4, 0.58], [0.1, 0.74]], [0.1, 0.15, 0.24], black, { soft: 0.04 }); p.dab(-0.86, -0.5, 0.2, 0.2, '#d9bf98', { soft: 0.2 }); },
        wingCol: { lesser: black, cov: black, bar2: w, greater: '#2a2730', bar1: w, barL: 0.22, sec: '#2a2730', tert: '#2a2730', prim: '#2a2730', edge: '#45424e', plain: true, pbars: { n: 6, w: 5.5, col: w, from: 0.2, to: 0.92, slant: 0.05 }, sbars: { n: 5, w: 5.5, col: w, from: 0.2, to: 0.92 }, tbars: { n: 4, w: 5.5, col: w, from: 0.25, to: 0.9 } },
        tailCol: { ang: 34, col: black, outer: w, edge: '#4a4756', pointed: 1, fan: 3, grad: 0.24 }, billCol: { col: '#55555c', len: 0.68, deep: 0.8 }, eyeCol: { r: 0.165 } });
    },
  },
  'green-woodpecker': {
    wash: { tint: '#a8b85c' }, cam: { s: 1.1, x: 262, y: 344 },
    back(p) { thicket(p, ['#a8c080', '#8fae70', '#c4cc8c'], 12, { y1: 380, a: 0.35 }); ground(p, (x) => 476 - 58 * Math.exp(-(((x - 70) / 88) ** 2)), { col: '#6d7a3c', turf: 50, n: 0 }); p.dab(74, 452, 70, 34, '#8a6a44', { a: 0.75, soft: 0.6 }); for (let i = 0; i < 40; i++) ant(p, p.rnd.in(10, 170), p.rnd.in(436, 520), p.rnd() * 360); contact(p, 270, 488, 120, 14); },
    draw(p) {
      const g = '#7a9440', yel = '#dcd84c', red = '#d32c24', black = '#231e22';
      bird(p, { build: 'woodpecker', A: 44, L: 214, D: 0.66, H: 0.215, stand: true, perch: 484, leg: 16, bill: 'chisel', col: g, tilt: -22, neck: [-0.2, -0.26], legCol: '#7c8474', foot: 1.3, tail: 0.6,
        body: (b) => { p.fill(b.strip(0.2, 1, 0.05, 1.3), '#d3d9a8', { soft: 14 }); p.fill(b.strip(0.82, 1, -1.3, 0.05), yel, { soft: 8 }); bars(p, b, { u: [0.76, 0.98], v: [0.2, 0.9], n: 6, w: 2.4, col: '#7c8a5c', a: 0.6 }); },
        head: () => { p.dab(0.1, 0.3, 1.2, 1.0, '#a9b874', { soft: 0.12 }); p.blobFill([[-0.96, -0.24], [-0.4, -0.5], [0.3, -0.46], [0.9, 0.0], [1.4, 0.5], [1.6, 0.1], [1.0, -0.8], [0.1, -1.3], [-0.8, -1.0]], red, { soft: 0.05 }); p.blobFill([[-1.1, -0.2], [-0.5, -0.5], [0.02, -0.3], [0.06, 0.1], [-0.4, 0.34], [-1.05, 0.32]], black, { soft: 0.06 }); p.dab(-0.36, 0.52, 0.52, 0.17, black, { soft: 0.05, rot: 12 }); p.dab(-0.34, 0.52, 0.4, 0.08, red, { soft: 0.05, rot: 12 }); for (let i = 0; i < 12; i++) { const x = p.rnd.in(-0.5, 0.9); p.ink([[x, -0.8 + x * 0.3], [x + 0.2, -0.74 + x * 0.34]], 0.05, { col: '#8a93a0', a: 0.7 }); } },
        wingCol: { lesser: g, cov: '#748f3c', greater: '#6d8838', edge: '#a3b85c', sec: '#6a8238', tert: '#6f8a3c', prim: '#3c3a30', pedge: '#5c5a48', pbars: { n: 7, w: 5, col: '#e9e6c2', from: 0.16, to: 0.9 } },
        tailCol: { ang: 6, col: '#4a5030', edge: '#8a9a4c', pointed: 1, fan: 3, grad: 0.2, bars: { n: 5, w: 3, col: '#7c8a4c', a: 0.7 } }, billCol: { col: '#5a5c5c', low: '#c9b45c' }, eyeCol: { iris: '#eef0ea', pupil: 0.42, r: 0.15 } });
    },
    front(p) { grass(p, 200, 540, 596, 80, 22, ['#7f9a45', '#9ab05c', '#5f7f3c']); },
  },
  nuthatch: {
    wash: { tint: '#b3c08c' }, cam: { s: 1.2, x: 262, y: 290 },
    back(p) { bower(p, HEDGE, 40, { x: 200 }); trunk(p, 330, 560, '#8a7a66', { lean: -10, lichen: 14 }); },
    draw(p) {
      const blue = '#6f8aa6', org = '#d9985c', chest = '#a5502c', black = '#221e26';
      p.at(250, 300, { r: -84 }, () => p.at(-250, -300, {}, () => {
        const f = bird(p, { build: 'nuthatch', A: 24, L: 190, perch: null, x: 264, y: 312, col: blue, tilt: 30, neck: [-0.22, -0.2],
          before: (f) => { for (const k of [0.16, -0.2]) { const [x, y] = f.P(k, -0.36); clingFoot(p, x - 16, y + 34, [x, y], '#a5805a', 1.25, 96); } },
          body: (b) => { p.fill(b.strip(0.18, 0.8, 0.0, 1.3), org, { soft: 12 }); p.fill(b.strip(0.7, 1, 0.1, 1.3), chest, { soft: 16 }); },
          head: () => { p.dab(-0.3, 0.6, 1.1, 0.66, '#fbf5e8', { soft: 0.12 }); p.band([[-1.05, -0.02], [-0.4, -0.12], [0.4, -0.06], [1.2, 0.3], [1.6, 0.6]], [0.16, 0.3, 0.32, 0.3, 0.1], black, { soft: 0.03 }); },
          wingCol: { cov: '#6a84a0', edge: '#8fa6bc', sec: '#5f7894', tert: '#6a84a0', prim: '#3a4250', pedge: '#5f6a7c', greater: '#647e9a' }, tailCol: { col: '#5f7a98', outer: '#2a2c38', edge: '#8fa6bc', notch: 0, tipCol: '#e9edf0', tipL: 0.05 }, billCol: { col: '#4c5664', low: '#8b97a4', len: 0.92 }, eyeCol: { r: 0.16, iris: '#1c1412' },
          face: () => {} });
        return f;
      }));
    },
    front(p) { p.at(392, 505, { r: 20 }, () => { p.dab(0, 4, 30, 26, '#3a2a22', { a: 0.6, soft: 0.5 }); p.part(p.blob([[0, -24], [20, -14], [22, 8], [0, 24], [-22, 8], [-20, -14]]), { col: '#b9803e', ink: 1.4, round: 1.3, marks: () => { for (let i = 0; i < 9; i++) p.ink([[-18 + i * 4.6, -18], [-20 + i * 5, 4], [-14 + i * 3.6, 20]], 1.4, { col: '#8a5a2c', a: 0.6 }); p.dab(0, 20, 17, 7, '#d9b886', { soft: 0.3 }); } }); }); },
  },
  treecreeper: {
    wash: { tint: '#7a6248' }, cam: { s: 1.26, x: 238, y: 300, flip: true },
    back(p) { bower(p, AMBER, 40, { x: 300, a: 0.5 }); trunk(p, -90, 160, '#7a6652', { lean: 20, lichen: 20, rough: 1.3, ivy: 0 }); for (const [x, y, a, l] of [[40, 540, 160, 50], [80, 566, 30, 54], [20, 590, 90, 56], [118, 590, 80, 50]]) leaf(p, x, y, a, l, '#5f7a40', { kind: 'ivy', gloss: 0.2 }); },
    draw(p) {
      const br = '#8a6846', deep = '#4a3524', w = '#f8f3e8';
      bird(p, { build: 'creeper', A: 80, L: 186, x: 218, perch: null, y: 306, cling: 166, col: br, tilt: -4, legCol: '#c9a584', foot: 1.1,
        body: (b) => { p.fill(b.strip(0.16, 1, -0.02, 1.3), w, { soft: 9 }); p.fill(b.strip(0.84, 1, -1.2, 0), '#b5703c', { soft: 10 }); streaks(p, b, { u: [0.2, 0.86], v: [-1.05, -0.1], n: 60, len: 16, w: 4.4, col: deep, a: 0.6 }); streaks(p, b, { u: [0.2, 0.86], v: [-1.05, -0.1], n: 70, len: 12, w: 3.4, col: '#ecd9b4', a: 0.95 }); },
        head: () => { p.dab(-0.5, 0.62, 0.9, 0.55, w, { soft: 0.15 }); p.band([[-0.96, -0.3], [-0.2, -0.46], [0.6, -0.3], [1.05, 0.0]], [0.12, 0.2, 0.18, 0.1], w, { soft: 0.04 }); p.band([[-0.96, 0.0], [-0.2, 0.0], [0.6, 0.16]], 0.2, '#6a4c32', { soft: 0.08 }); for (let i = 0; i < 26; i++) { const x = p.rnd.in(-0.8, 0.9); p.ink([[x, p.rnd.in(-0.98, -0.62)], [x + 0.18, p.rnd.in(-0.9, -0.56)]], 0.09, { col: '#ecd9b4', a: 0.9 }); } },
        wingCol: { lesser: br, cov: '#7f5f40', bar2: '#f0e0bc', greater: '#5a4230', bar1: '#f0e0bc', barL: 0.26, sec: '#54402e', tert: '#5a4430', edge: '#c9a87c', prim: '#4a3828', ptip: { col: '#f3e8cc', l: 0.06 }, sbars: { n: 1, w: 9, col: '#e6cd9a', from: 0.55, to: 0.55 }, pbars: { n: 1, w: 9, col: '#e6cd9a', from: 0.3, to: 0.3 } },
        tailCol: { ang: 32, col: '#94704a', edge: '#c09a6c', pointed: 1, grad: 0.16, fan: 2.4, n: 5 }, billCol: { col: '#4a3a30', low: '#d9b494', len: 1.02 }, eyeCol: { r: 0.17 } });
    },
  },
  wryneck: {
    wash: { tint: '#a08a62' }, cam: { s: 1.12, x: 250, y: 344, flip: true },
    back(p) { bower(p, ROSE, 50); twig(p, [[-60, 520, 24], [130, 502, 24], [330, 508, 22], [560, 480, 18]], '#8a7660', { bark: 2.6, lichen: 18 }); spray(p, 420, 484, -50, 100, { kind: 'plain', col: '#94a856', n: 4, bloom: '#fbe9e4', br: 18 }); spray(p, 60, 508, 200, 80, { kind: 'plain', col: '#94a856', n: 3 }); },
    draw(p) {
      const g = '#a39a8c', deep = '#3a2c24', buff = '#dcc193';
      bird(p, { build: 'chat', A: 24, L: 208, D: 0.62, H: 0.215, col: g, tilt: 22, neck: [-0.24, -0.34], thick: 0.92, tail: 0.68, tailW: 0.2, wingW: 0.36, wing: 0.98, leg: 16, legCol: '#a08a6c', foot: 1.1, bill: 'sharp',
        body: (b) => { p.fill(b.strip(0.2, 0.62, 0.0, 1.3), buff, { soft: 12 }); p.fill(b.strip(0.6, 1, 0.1, 1.3), '#ece0c4', { soft: 14 }); bars(p, b, { u: [0.2, 0.62], v: [0.1, 1.05], n: 12, w: 2, col: deep, a: 0.6 }); spots(p, b, { u: [0.62, 0.94], v: [0.1, 0.9], rows: 7, cols: 5, r: 3.2, col: '#6a4c34', a: 0.7 }); p.fill(b.strip(0.12, 0.86, -0.86, -0.52), deep, { soft: 5, a: 0.9 }); streaks(p, b, { u: [0.2, 0.96], v: [-1, -0.1], n: 80, len: 10, w: 1.8, col: deep, a: 0.5 }); streaks(p, b, { u: [0.4, 0.96], v: [-1, 0], n: 50, len: 10, w: 2.4, col: '#dcd2c0', a: 0.8 }); },
        head: () => { p.dab(-0.45, 0.7, 0.8, 0.5, buff, { soft: 0.2 }); p.band([[-0.98, 0.02], [-0.3, -0.06], [0.5, 0.14], [1.1, 0.6]], [0.12, 0.22, 0.24, 0.22], '#6a4630', { soft: 0.05 }); p.band([[0.0, -0.98], [0.8, -0.6], [1.2, 0.1]], [0.1, 0.24, 0.3], deep, { soft: 0.06 }); p.band([[-0.9, -0.3], [-0.2, -0.46], [0.6, -0.3]], 0.12, '#e6d6b4', { soft: 0.05 }); for (let i = 0; i < 8; i++) p.ink([[-0.7 + i * 0.12, 0.5], [-0.62 + i * 0.12, 0.95]], 0.04, { col: deep, a: 0.6 }); },
        wingCol: { lesser: '#8f7f6c', cov: '#8f7252', greater: '#87694a', edge: '#c2a67c', sec: '#7a5c40', tert: '#94785a', prim: '#54402f', pbars: { n: 7, w: 5, col: '#c08f5c', from: 0.15, to: 0.92 }, sbars: { n: 6, w: 4, col: '#c79a68', from: 0.2, to: 0.92 }, spots: (q, l, w) => { for (let i = 0; i < 26; i++) { const x = q.rnd.in(4, l * 0.56), y = q.rnd.in(-w * 0.34, w * 0.3); q.dab(x, y, 3.4, 2.4, i % 2 ? '#f0e0bc' : deep, { a: 0.8, soft: 0.2 }); } q.ink([[l * 0.12, -w * 0.3], [l * 0.34, -w * 0.18], [l * 0.6, -w * 0.12]], 7, { col: deep, a: 0.7 }); } },
        tailCol: { ang: -4, col: '#a39a8c', edge: '#c2b8a8', n: 5, fan: 3, blunt: 0.9, notch: -0.04, bars: { n: 5, w: 6, col: '#4a3a30', a: 0.85, from: 0.24, to: 0.94 } }, billCol: { col: '#8a7a60', low: '#a8987c', len: 0.92, deep: 0.8, open: 0.4 }, eyeCol: { iris: '#8a4a24', pupil: 0.55, r: 0.17 },
        face: () => p.ink([[-0.95, 0.12], [-1.4, 0.06], [-1.7, 0.18], [-1.86, 0.08]], 0.08, { col: '#d9a09a', a: 1, ends: [1, 0.4] }) });
    },
  },
};

/** A bough of short dark needles. */
export function conifer(p, nodes, size = 1) {
  const s = twig(p, nodes, '#7a5c44'), cols = ['#4f6b4a', '#5f7c54', '#3f5a42', '#6f8c5c'];
  for (let i = 0; i < 150; i++) { const u = p.rnd(), side = i % 2 ? 1 : -1, q = s.at(u, side * 0.5), t = s.at(Math.min(1, u + 0.02), side * 0.5), a = Math.atan2(t[1] - q[1], t[0] - q[0]) + side * p.rnd.in(0.5, 1.25), l = p.rnd.in(18, 32) * size * p.k; p.raw((k) => { p.k = 1; p.ink([q, [q[0] + Math.cos(a) * l * 0.6, q[1] + Math.sin(a) * l * 0.6], [q[0] + Math.cos(a) * l, q[1] + Math.sin(a) * l + 1.5]], 3.4 * k, { col: p.rnd.pick(cols), a: 0.95, ends: [1, 0.2] }); }); }
}
export function cone(p, x, y, r) { p.part(p.blob([[x, y - r * 1.3], [x + r * 0.6, y - r * 0.7], [x + r * 0.62, y + r * 0.6], [x, y + r * 1.3], [x - r * 0.62, y + r * 0.6], [x - r * 0.6, y - r * 0.7]]), { col: '#a0714a', ink: 1.2, round: 1.2 }); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const X = x + ((j + (i % 2) * 0.5) / 3.5 - 0.5) * r * 1.1, Y = y - r + i * r * 0.4; p.ink([[X - r * 0.16, Y], [X, Y + r * 0.16], [X + r * 0.16, Y]], 1.8, { col: '#5a3a28', a: 0.8 }); } }
/** Spindle: pink four-lobed fruits splitting on orange seeds. */
export function spindle(p, x, y, ang, n) { spray(p, x, y, ang, 40 + n * 16, { kind: 'plain', cols: ['#b56a3c', '#c98a48', '#a8a04c'], n, size: 44, stem: '#6f7a48' }); for (let i = 0; i < n; i++) { const a = (ang * Math.PI) / 180, t = (i + 0.7) / n, X = x + Math.cos(a) * (40 + n * 16) * t + (i % 2 ? 16 : -14), Y = y + Math.sin(a) * (40 + n * 16) * t + 20; p.ink([[X, Y - 20], [X, Y - 8]], 1.6, { col: '#8a6a4c' }); for (const [dx, dy] of [[-7, -3], [7, -3], [-5, 6], [5, 6]]) p.part(p.ell(X + dx, Y + dy, 8, 7.4), { col: '#d9527c', ink: 1, round: 1.2, shadow: 0.1 }); p.part(p.ell(X, Y + 12, 4.6, 5.4), { col: '#ee8a2c', ink: 0.9, shadow: 0.1 }); } }
export function ant(p, x, y, a) { p.at(x, y, { r: a }, () => { for (const [dx, r] of [[-4, 2], [0, 1.5], [4.4, 2.7]]) p.dab(dx, 0, r * 1.2, r, '#33201a', { soft: 0.1 }); for (const d of [-2, 0, 2]) p.ink([[d - 1.4, -4.4], [d, 0], [d - 1.4, 4.4]], 0.7); }); }
