// Finches, buntings and sparrows: the seed-crackers.
import { bird, dark, spots, streaks } from '../anatomy.js';
import { hedgeBehind } from '../scenes.js';
import { bower, contact, grass, ground, litter, spray, stems, thicket, twig } from '../nature.js';

const HEDGE = ['#8fa066', '#a8b078', '#7f9460', '#b9b07c'], ROSE = ['#c99a86', '#b3a86c', '#d6a88c', '#a8a070'], AMBER = ['#8a5a48', '#a8683c', '#7a6040', '#b98a48'];

export const finches = {
  yellowhammer: {
    wash: { tint: '#8fa06a', glow: [0.4, 0.4, 0.5] }, cam: { s: 1.22, x: 266, y: 340, flip: true },
    back(p) { hedgeBehind(p, 'spring', 390, { veil: 0.5 }); twig(p, [[264, 700, 12], [252, 590, 10], [256, 492, 8]], '#6e5a48', { thorns: 6 }); twig(p, [[30, 506, 5], [180, 488, 8], [330, 482, 7], [520, 440, 4]], '#6e5a48', { thorns: 9 }); spray(p, 110, 494, 150, 90, { bloom: '#fbf3ea', n: 3 }); spray(p, 420, 462, -20, 90, { bloom: '#fbf3ea', n: 3 }); spray(p, 256, 560, 30, 80, { bloom: '#fbf3ea', n: 3 }); },
    draw(p) {
      const y = '#f4cf2c', rust = '#ad6230', deep = '#4a3524', ol = '#7c6c2c';
      bird(p, { build: 'bunting', A: 52, col: '#a07b46', tilt: 26, neck: [-0.09, -0.34], legCol: '#c08f6c',
        body: (b) => { p.fill(b.strip(0.24, 1, -0.05, 1.3), y, { soft: 12 }); p.fill(b.strip(0.86, 1, -1.2, 0), rust, { soft: 10 }); p.fill(b.strip(0.42, 0.56, 0.0, 1.2), '#c59a3a', { soft: 24, a: 0.55 }); streaks(p, b, { u: [0.5, 0.86], v: [0.15, 0.8], n: 40, len: 18, w: 3.4, col: '#96602e', a: 0.8 }); streaks(p, b, { u: [0.36, 0.8], v: [-1, -0.1], n: 40, len: 22, w: 6, col: deep, a: 0.7 }); },
        head: () => { p.dab(0, 0, 1.5, 1.5, y, { soft: 0.1 }); p.band([[-0.6, -0.78], [0.1, -0.84], [0.8, -0.4]], 0.12, ol, { soft: 0.06, a: 0.7 }); p.band([[-0.2, -0.14], [0.35, -0.12], [0.72, 0.16], [0.5, 0.5], [-0.05, 0.55]], 0.11, ol, { soft: 0.05, a: 0.75 }); p.band([[-0.85, 0.42], [-0.3, 0.7]], 0.08, ol, { soft: 0.05, a: 0.6 }); },
        wingCol: { cov: '#94673a', edge: '#d8a868', prim: '#503d2e', pedge: '#d9c05a', sec: '#5a412c', tert: '#4c3626', bar1: '#ecd9ae', bar2: '#ecd9ae', barL: 0.14 }, tailCol: { col: '#5a4432', outer: '#f1ead8', edge: '#a88a5c', notch: 0.12, fan: 4 }, billCol: { col: '#8794a0', low: '#6f7c88', open: 0.7 }, eyeCol: {} });
    },
  },
  chaffinch: {
    wash: { tint: '#a9b07c' }, cam: { s: 1.24, x: 262, y: 338 },
    back(p) { bower(p, ROSE); twig(p, [[-60, 470, 10], [120, 492, 10], [330, 484, 8], [560, 430, 6]], '#7a6050', { lichen: 8 }); spray(p, 110, 490, 215, 100, { kind: 'plain', col: '#8fa856', bloom: '#fbe3e4', br: 20, n: 4, size: 48 }); spray(p, 400, 472, -40, 110, { kind: 'plain', col: '#8fa856', bloom: '#fbe3e4', br: 20, n: 4, size: 48 }); },
    draw(p) {
      const slate = '#7d8fa6', pink = '#c97a5e';
      bird(p, { build: 'finch', A: 48, col: '#8e5638', tilt: 4, legCol: '#a07a68',
        body: (b) => { p.fill(b.strip(0.22, 1, -0.05, 1.3), pink, { soft: 10 }); p.fill(b.strip(0.74, 1, 0.3, 1.3), '#ecdccb', { soft: 18 }); p.fill(b.strip(0.86, 1, -1.2, -0.1), '#7f8a4c', { soft: 8 }); },
        head: () => { p.dab(0.25, -0.3, 1.2, 1.0, slate, { soft: 0.12 }); p.dab(-0.35, 0.42, 0.8, 0.66, pink, { soft: 0.14 }); p.dab(-0.86, -0.42, 0.2, 0.3, '#2c2628', { soft: 0.3 }); },
        wingCol: { lesser: '#8e5638', cov: '#f4efe4', greater: '#2f2a2e', bar1: '#f6f1e6', barL: 0.4, sec: '#38322f', tert: '#4a3d34', prim: '#2e2a2c', edge: '#cfc58a', pedge: '#d9d29a', patch: '#f7f2e8' }, tailCol: { col: '#33343c', outer: '#f1ece0', edge: '#5b5d66', notch: 0.14 }, billCol: { col: '#7f8fa3', tip: '#2f3440', len: 0.95 }, eyeCol: {} });
    },
  },
  'corn-bunting': {
    wash: { tint: '#c0a868' }, cam: { s: 1.2, x: 262, y: 340, flip: true },
    back(p) { grass(p, -20, 520, 640, 230, 34, ['#c9a85c', '#d9bf7c', '#b89650'], { w: 5, seed: 0.8, spread: 0.35 }); twig(p, [[250, 720, 34], [250, 600, 34], [252, 494, 33]], '#8a7a68', { bark: 3, lichen: 8 }); p.part(p.ell(252, 492, 35, 10), { col: '#b3a390', ink: 1.3, shadow: 0, round: 0.4 }); },
    draw(p) {
      const deep = '#4a3626';
      bird(p, { build: 'bunting', A: 56, D: 0.96, col: '#a88a64', H: 0.28, tilt: 30, neck: [-0.08, -0.33], tail: 0.66, perch: 486, leg: 14, legs: [-0.08, 0.1], legCol: '#d6a184',
        body: (b) => { p.fill(b.strip(0.24, 1, -0.05, 1.3), '#ecdfc2', { soft: 14 }); streaks(p, b, { u: [0.32, 0.62], v: [0.1, 1.05], n: 80, len: 13, w: 3.8, col: deep, a: 0.75 }); streaks(p, b, { u: [0.6, 0.85], v: [0.0, 0.6], n: 26, len: 20, w: 3, col: '#7a5c40', a: 0.7 }); streaks(p, b, { u: [0.3, 0.9], v: [-1, -0.1], n: 60, len: 22, w: 5, col: deep, a: 0.65 }); },
        head: () => { p.dab(-0.55, 0.85, 0.8, 0.5, '#f3e8cd', { soft: 0.3 }); p.band([[-0.8, 0.34], [-0.5, 0.75], [-0.25, 1.15]], 0.12, deep, { soft: 0.05, a: 0.8 }); p.band([[0.1, 0.5], [0.55, 0.4], [0.75, 0.0]], 0.1, deep, { soft: 0.06, a: 0.6 }); p.band([[-0.85, -0.3], [-0.1, -0.5], [0.7, -0.24]], 0.14, '#dcc79c', { soft: 0.08 }); for (let i = 0; i < 34; i++) { const x = p.rnd.in(-0.8, 1); p.ink([[x, p.rnd.in(-1, -0.6)], [x + 0.26, p.rnd.in(-0.95, -0.5)]], 0.08, { col: deep, a: 0.65 }); } },
        wingCol: { cov: '#8c6c48', edge: '#d3b586', prim: '#5c4836', sec: '#66503a', tert: '#4f3c2c', bar1: '#dcc496', barL: 0.12 }, tailCol: { col: '#6d5640', edge: '#a98c66', notch: 0.12 }, billCol: { col: '#dcb988', low: '#e8cda0', open: 0.85, deep: 1.18, len: 1.1 }, eyeCol: { r: 0.17 } });
    },
  },
  'cirl-bunting': {
    wash: { tint: '#b8a65e' }, cam: { s: 1.24, x: 258, y: 338 },
    back(p) { hedgeBehind(p, 'summer', 370, { veil: 0.55 }); twig(p, [[-60, 508, 9], [140, 490, 9], [330, 486, 8], [560, 498, 6]], '#6e5544', { thorns: 9 }); spray(p, 60, 498, 200, 90, { n: 3 }); spray(p, 380, 486, -26, 130, { n: 5 }); spray(p, 420, 492, 60, 90, { n: 3 }); },
    draw(p) {
      const y = '#efd24a', ol = '#7f8a52', black = '#262120', rust = '#a0532e', deep = '#40301f';
      bird(p, { build: 'bunting', A: 50, col: '#a5683c', tilt: 2, legCol: '#c08f6c',
        body: (b) => { p.fill(b.strip(0.24, 1, -0.05, 1.3), y, { soft: 12 }); p.fill(b.strip(0.42, 0.56, -0.05, 1.3), ol, { soft: 10 }); p.fill(b.strip(0.53, 0.68, -0.05, 0.45), rust, { soft: 12 }); streaks(p, b, { u: [0.62, 0.9], v: [0.1, 0.8], n: 34, len: 18, w: 3, col: '#6a4a2c', a: 0.8 }); streaks(p, b, { u: [0.34, 0.82], v: [-1, -0.15], n: 40, len: 22, w: 6, col: deep, a: 0.7 }); p.fill(b.strip(0.88, 1, -1.2, -0.2), ol, { soft: 8 }); },
        head: () => { p.dab(0.1, 0, 1.4, 1.3, ol, { soft: 0.1 }); p.band([[-0.96, -0.28], [-0.3, -0.5], [0.5, -0.36], [0.85, -0.05]], 0.24, y, { soft: 0.05 }); p.band([[-0.96, 0.0], [-0.3, -0.08], [0.5, 0.06], [0.72, 0.26]], 0.22, black, { soft: 0.04 }); p.band([[-0.94, 0.3], [-0.3, 0.32], [0.3, 0.46], [0.5, 0.66]], 0.24, y, { soft: 0.05 }); p.dab(-0.62, 0.86, 0.66, 0.42, black, { soft: 0.12, rot: 14 }); p.band([[-0.6, 1.36], [0.0, 1.26], [0.55, 0.92]], 0.24, y, { soft: 0.06 }); for (let i = 0; i < 24; i++) { const x = p.rnd.in(-0.75, 0.9); p.ink([[x, p.rnd.in(-0.98, -0.7)], [x + 0.24, p.rnd.in(-0.92, -0.66)]], 0.08, { col: black, a: 0.6 }); } },
        wingCol: { lesser: '#a5683c', cov: '#99613a', edge: '#d8a868', prim: '#4c3a2c', pedge: '#b9ab62', sec: '#5a412c', tert: '#463324', bar1: '#dcc496', barL: 0.12 }, tailCol: { col: '#4e3c2e', outer: '#efe8d6', edge: '#8c7452', notch: 0.12 }, billCol: { col: '#6f7a88', low: '#a3b0bc' }, eyeCol: { r: 0.17 } });
    },
  },
  goldfinch: {
    wash: { tint: '#b9b874' }, cam: { s: 1.2, x: 236, y: 330 },
    back(p) { thicket(p, ['#a8b878', '#c9b878', '#8fa870'], 16, { a: 0.28 }); teasel(p, 380, 660, 420, 250, 40, 0.75); teasel(p, 236, 700, 224, 470, 62, 1); },
    draw(p) {
      const red = '#cf2f22', black = '#201b1e', gold = '#f6c322', fawn = '#c39a68';
      bird(p, { build: 'finch', A: 40, L: 168, col: fawn, bill: 'sharp', tilt: -34, x: 262, neck: [-0.24, -0.2], perch: 426, leg: 6, legCol: '#c79a86',
        body: (b) => { p.fill(b.strip(0.24, 1, 0.1, 1.3), '#f3ebdc', { soft: 12 }); p.fill(b.strip(0.46, 0.7, 0.2, 0.7), '#cfa670', { soft: 16 }); p.fill(b.strip(0.88, 1, -1.2, 0), '#f3ebdc', { soft: 8 }); },
        head: () => { p.dab(0.25, 0.1, 1.2, 1.2, '#f7f0e4', { soft: 0.1 }); p.band([[0.2, -1.05], [0.62, -0.5], [0.72, 0.1], [0.5, 0.62]], [0.5, 0.5, 0.42, 0.22], black, { soft: 0.05 }); p.dab(1.25, 0.1, 0.5, 0.8, fawn, { soft: 0.3 }); p.dab(-0.66, 0.02, 0.58, 1.0, red, { soft: 0.06 }); p.band([[-0.95, 0.02], [-0.62, -0.04], [-0.42, -0.12]], 0.18, black, { soft: 0.05 }); },
        wingCol: { lesser: fawn, cov: black, greater: gold, sec: '#241f22', tert: '#241f22', prim: '#241f22', edge: '#241f22', pedge: '#241f22', plain: true, flash: { x0: 0.38, x1: 0.62, y: 0.1, col: gold }, ptip: { col: '#fbf6ec', l: 0.1 }, stip: { col: '#fbf6ec', l: 0.12 } }, tailCol: { col: '#231e22', edge: '#3c363a', tipCol: '#fbf6ec', tipL: 0.12, notch: 0.16 }, billCol: { col: '#efdcc2', tip: '#5a4a44', len: 1.1 }, eyeCol: { r: 0.17 } });
    },
  },
  bullfinch: {
    wash: { tint: '#9aa86c' }, cam: { s: 1.24, x: 258, y: 336, flip: true },
    back(p) { hedgeBehind(p, 'spring', 340, { veil: 0.4 }); twig(p, [[-60, 470, 9], [130, 490, 10], [330, 486, 9], [560, 460, 7]], '#5f4a40', { thorns: 6 }); spray(p, 96, 482, 205, 100, { fruit: 'sloe', fr: 13, fn: 1, kind: 'plain', size: 50, n: 4 }); spray(p, 400, 478, 25, 120, { fruit: 'sloe', fr: 13, fn: 2, kind: 'plain', size: 50, n: 5 }); },
    draw(p) {
      const rose = '#dd6150', cap = '#211d24', grey = '#8c939e';
      bird(p, { build: 'finch', A: 46, D: 1.0, H: 0.31, neck: [-0.13, -0.24], col: grey, bill: 'stub', puff: 0.03, legCol: '#7a5c50', thick: 1.1,
        body: (b) => { p.fill(b.strip(0.2, 0.8, -0.1, 1.3), rose, { soft: 9 }); p.fill(b.strip(0.8, 1, 0, 1.3), '#f7f1e8', { soft: 14 }); p.fill(b.strip(0.88, 1, -1.3, 0), '#f7f1e8', { soft: 7 }); },
        head: () => { p.dab(-0.1, 0.62, 1.15, 0.9, rose, { soft: 0.12 }); p.blobFill([[-1.15, 0.5], [-0.85, 0.56], [-0.6, 0.24], [-0.1, 0.06], [0.5, -0.12], [0.84, -0.42], [0.5, -1.1], [-0.4, -1.2], [-1.1, -0.7]], cap, { soft: 0.05 }); },
        wingCol: { lesser: grey, cov: '#7d8490', greater: '#2a262e', bar1: '#dfe0df', barL: 0.42, sec: '#262331', tert: '#262331', prim: '#28252e', edge: '#4c4a62', pedge: '#5a5866' }, tailCol: { col: '#201d28', edge: '#45435a', notch: 0.06 }, billCol: '#2a2527', eyeCol: { r: 0.17 } });
    },
  },
  greenfinch: {
    wash: { tint: '#a8b068' }, cam: { s: 1.2, x: 236, y: 338 },
    back(p) { bower(p, HEDGE); twig(p, [[-60, 440, 6], [120, 482, 8], [330, 490, 9], [560, 470, 9]], '#7a5c42', { thorns: 10 }); spray(p, 60, 470, 160, 70, { kind: 'bramble', fruit: 'hip', fr: 14, fn: 1, n: 3, size: 46 }); spray(p, 380, 486, -34, 120, { kind: 'bramble', fruit: 'hip', fr: 14, fn: 1, n: 5, size: 46 }); },
    draw(p) {
      const g = '#8a9a46', y = '#f0d13a';
      bird(p, { build: 'finch', A: 40, D: 0.94, H: 0.31, col: '#76833f', tilt: -8, legCol: '#c99c88', thick: 1.06,
        body: (b) => { p.fill(b.strip(0.24, 1, 0, 1.3), '#a8b355', { soft: 14 }); p.fill(b.strip(0.6, 1, 0.45, 1.3), '#dcd890', { soft: 20 }); p.fill(b.strip(0.88, 1, -1.2, 0), '#b9c04c', { soft: 8 }); },
        head: () => { p.dab(-0.4, 0.2, 1.0, 0.9, g, { soft: 0.3 }); p.dab(0.32, 0.24, 0.5, 0.36, '#8a927c', { soft: 0.5 }); p.dab(-0.8, -0.12, 0.28, 0.2, '#4a5030', { soft: 0.4 }); },
        wingCol: { cov: '#76823f', greater: '#7f8a62', sec: '#6a6c58', tert: '#7a7c68', prim: '#3a382f', edge: '#a3a890', pedge: y, spots: (q, l, w) => { for (let i = 0; i < 4; i++) q.ink([[l * 0.42, w * (0.42 - i * 0.05)], [l * 0.86, w * (0.36 - i * 0.05)]], w * 0.075, { col: y, a: 0.95, ends: [0.8, 0.5] }); } }, tailCol: { col: '#3f3d30', outer: y, edge: '#8a8f4a', notch: 0.18 }, billCol: { col: '#ecc9ae', low: '#f0d5bc', deep: 1.12, len: 1.08 }, eyeCol: { r: 0.17 },
        face: () => { p.at(-1.62, 0.34, {}, () => { p.part(p.ell(0, 0, 0.3, 0.38, 14), { col: '#cf3b1c', ink: 1.2, round: 1.3 }); p.dab(-0.1, -0.12, 0.07, 0.05, '#fff6e6', { soft: 0.3 }); p.ink([[0.02, -0.34], [0.2, -0.8], [0.5, -1.0]], 0.07, { col: '#6a7a3a', a: 1, ends: [1, 1] }); }); } });
    },
  },
  linnet: {
    wash: { tint: '#b9b45c' }, cam: { s: 1.26, x: 258, y: 334, flip: true },
    back(p) { thicket(p, ['#a8b878', '#c9c078', '#8fa870'], 16, { a: 0.28 }); gorse(p, 250, 490); },
    draw(p) {
      const grey = '#a29a92', rust = '#97592f', crim = '#c53a3c';
      bird(p, { build: 'finch', A: 50, D: 0.8, H: 0.265, L: 172, col: rust, tilt: 14, neck: [-0.1, -0.32], legCol: '#7a5c50',
        body: (b) => { p.fill(b.strip(0.24, 1, 0, 1.3), '#e8d8bc', { soft: 12 }); p.fill(b.strip(0.4, 0.6, 0.1, 1.2), crim, { soft: 16 }); streaks(p, b, { u: [0.62, 0.88], v: [0.1, 0.7], n: 22, len: 20, w: 4, col: '#9a6a42', a: 0.7 }); streaks(p, b, { u: [0.36, 0.82], v: [-1, -0.2], n: 26, len: 18, w: 4, col: '#6a3c20', a: 0.5 }); },
        head: () => { p.dab(0.1, 0.05, 1.3, 1.15, grey, { soft: 0.12 }); p.dab(-0.6, -0.72, 0.42, 0.34, crim, { soft: 0.14, rot: -30 }); p.dab(-0.5, 0.72, 0.6, 0.3, '#d9ccb8', { soft: 0.4 }); p.dab(0.2, 0.24, 0.4, 0.26, '#8a7f76', { soft: 0.6 }); p.dab(-0.4, -0.12, 0.34, 0.26, '#cfc5b6', { soft: 0.3 }); },
        wingCol: { cov: rust, edge: '#c98a58', prim: '#33291f', pedge: '#f4eee0', sec: '#4a3626', tert: '#5f4028' }, tailCol: { col: '#322a26', outer: '#efe8da', edge: '#efe8da', notch: 0.2 }, billCol: { col: '#77706c', deep: 0.86, len: 0.92 }, eyeCol: { r: 0.18 } });
    },
  },
  'house-sparrow': {
    wash: { tint: '#c9ae84' }, cam: { s: 1.2, x: 256, y: 350 },
    back(p) { stems(p, '#a39a70', 7, { a: 0.3 }); ground(p, (x) => 470 + Math.abs(x - 250) * 0.04, { col: '#b3936a', stones: 7 }); p.dab(250, 506, 170, 26, '#8f7250', { a: 0.5, soft: 0.6 }); grass(p, -20, 110, 486, 80, 9); grass(p, 400, 530, 486, 90, 9); },
    draw(p) {
      const rust = '#8f4f2a', deep = '#3a2a20', grey = '#a3a09a', black = '#241f1f';
      bird(p, { build: 'sparrow', A: 34, puff: 0.06, col: '#9c6c42', stand: true, perch: 484, leg: 12, tilt: 6, legCol: '#b98a70', turn: false,
        body: (b) => { p.fill(b.strip(0.2, 1, 0.05, 1.3), '#c9c0b0', { soft: 14 }); p.fill(b.strip(0.84, 1, -1.2, 0), '#9a9488', { soft: 10 }); streaks(p, b, { u: [0.34, 0.86], v: [-1, -0.1], n: 44, len: 24, w: 6, col: deep, a: 0.75 }); },
        head: () => { p.dab(-0.25, 0.42, 0.9, 0.6, '#d9d4c8', { soft: 0.15 }); p.dab(0.62, -0.1, 0.6, 1.0, rust, { soft: 0.14 }); p.dab(-0.15, -0.95, 0.9, 0.46, '#80807f', { soft: 0.1 }); p.band([[-0.3, -0.36], [0.3, -0.42], [0.8, -0.1]], 0.26, rust, { soft: 0.08 }); p.dab(-0.82, 0.06, 0.34, 0.2, black, { soft: 0.12 }); p.blobFill([[-1.1, 0.3], [-0.7, 0.36], [-0.4, 0.66], [-0.1, 1.3], [-0.5, 1.7], [-1.1, 1.4], [-1.25, 0.8]], black, { soft: 0.08 }); },
        wingCol: { lesser: rust, cov: '#9a5a30', bar2: '#f6f0e2', barL: 0.3, greater: '#6a4a32', edge: '#cf9c66', sec: '#4a3628', tert: '#43301f', prim: '#4c3a2c' }, tailCol: { col: '#5a4838', edge: '#8f785c', notch: 0.06 }, billCol: { col: '#33302f', len: 0.95 }, eyeCol: { r: 0.17 } });
    },
    front(p) { for (let i = 0; i < 34; i++) { const a = p.rnd() * Math.PI, d = p.rnd.in(120, 230); p.dab(250 + Math.cos(a) * d, 500 - Math.sin(a) * d * 0.34 + p.rnd.in(-8, 22), p.rnd.in(2, 9), p.rnd.in(2, 6), '#e3cba2', { a: 0.65, soft: 0.6 }); } },
  },
  brambling: {
    wash: { tint: '#8a5f3c' }, cam: { s: 1.2, x: 262, y: 344, flip: true },
    back(p) { stems(p, '#6a5048', 5, { a: 0.4, w: [14, 34], lean: 0.08 }); ground(p, (x) => 468 + Math.sin(x / 80) * 6, { col: '#6b4830' }); litter(p, -20, 520, 474, 600, 26, ['#b5672f', '#cf8a3e', '#8f4f2c', '#c07a34', '#a5562a'], ['plain', 'round', 'plain'], [48, 78]); contact(p, 260, 486, 120, 16); },
    draw(p) {
      const org = '#e08a3c', black = '#2e282a';
      bird(p, { build: 'finch', A: 26, col: '#54443a', stand: true, perch: 482, tilt: -14, neck: [-0.18, -0.24], legCol: '#c08a70',
        body: (b) => { p.fill(b.strip(0.22, 0.66, -0.1, 1.3), org, { soft: 12 }); p.fill(b.strip(0.62, 1, 0.1, 1.3), '#f7f0e2', { soft: 14 }); p.fill(b.strip(0.84, 1, -1.3, 0.1), '#f7f0e2', { soft: 8 }); spots(p, b, { u: [0.7, 0.92], v: [0.15, 0.7], rows: 4, cols: 5, r: 3.6, col: black, kind: 'round' }); streaks(p, b, { u: [0.34, 0.8], v: [-1, -0.3], n: 44, len: 18, w: 5, col: '#c08f5c', a: 0.6 }); },
        head: () => { p.dab(0, -0.2, 1.4, 1.2, black, { soft: 0.12 }); p.dab(-0.35, 0.92, 0.9, 0.36, org, { soft: 0.2 }); p.band([[0.9, -0.6], [0.75, 0.0], [0.6, 0.5]], 0.32, '#a3917c', { soft: 0.2, a: 0.85 }); for (let i = 0; i < 40; i++) { const x = p.rnd.in(-0.8, 0.9), y = p.rnd.in(-0.95, 0.5); p.ink([[x, y], [x + 0.18, y + 0.06]], 0.06, { col: '#b08a62', a: 0.6 }); } },
        wingCol: { lesser: org, cov: org, bar2: '#fbf3e4', barL: 0.26, greater: '#2c2728', bar1: '#e8a35a', sec: '#2e2828', tert: '#3c302a', edge: '#c98a50', prim: '#282426', pedge: '#d9c58e', flash: { x0: 0.4, x1: 0.47, y: 0.22, col: '#fbf3e4' } }, tailCol: { col: '#262226', edge: '#4c464a', notch: 0.2 }, billCol: { col: '#e6b95a', tip: '#3a3230' }, eyeCol: { r: 0.17 } });
    },
  },
  'tree-sparrow': {
    wash: { tint: '#7a6a48' }, cam: { s: 1.24, x: 254, y: 336 },
    back(p) { hedgeBehind(p, 'autumn', 370, { veil: 0.42 }); twig(p, [[-60, 500, 12], [130, 488, 12], [330, 492, 11], [560, 456, 8]], '#66503f', { lichen: 9 }); spray(p, 80, 488, 215, 90, { n: 4, cols: ['#8a8a3c', '#b08a38', '#7a7a3a'], fruit: 'haw', fr: 9 }); spray(p, 410, 476, -20, 110, { n: 4, cols: ['#8a8a3c', '#b08a38', '#7a7a3a'], fruit: 'haw', fr: 9 }); },
    draw(p) {
      const cap = '#8a4426', deep = '#38281e', black = '#221d1c', w = '#f4ecdc';
      bird(p, { build: 'sparrow', A: 46, D: 0.88, col: '#a27448', turn: true, neck: [-0.02, -0.36], tilt: 2, legCol: '#b98a70',
        body: (b) => { p.fill(b.strip(0.3, 1, 0.0, 1.3), '#d6c8ac', { soft: 14 }); streaks(p, b, { u: [0.38, 0.86], v: [-1, -0.1], n: 44, len: 24, w: 6, col: deep, a: 0.75 }); },
        head: () => { p.dab(0, 0, 1.5, 1.5, w, { soft: 0.1 }); p.blobFill([[-1.15, -0.2], [-0.5, -0.24], [0.1, -0.26], [0.8, 0.1], [1.2, 0.4], [1.3, -0.6], [0.4, -1.3], [-0.7, -1.2]], cap, { soft: 0.05 }); p.dab(-0.82, 0.04, 0.4, 0.16, black, { soft: 0.1 }); p.dab(0.22, 0.34, 0.27, 0.25, black, { soft: 0.08 }); p.dab(-0.74, 0.62, 0.36, 0.42, black, { soft: 0.08 }); },
        wingCol: { cov: '#9a5a30', bar1: w, bar2: w, barL: 0.2, greater: '#6a4a32', edge: '#cf9c66', sec: '#4a3628', tert: '#3c2b1e', prim: '#4c3a2c' }, tailCol: { col: '#5f4a38', edge: '#8f785c', notch: 0.06 }, billCol: { col: '#2c2828', len: 0.9 }, eyeCol: { r: 0.17 } });
    },
  },
  hawfinch: {
    wash: { tint: '#8a6a3c' }, cam: { s: 1.18, x: 256, y: 336, flip: true },
    back(p) { bower(p, AMBER, 50, { a: 0.45 }); twig(p, [[-60, 500, 13], [130, 486, 13], [330, 490, 12], [560, 462, 9]], '#5e463c', { bark: 1.6, lichen: 5 }); spray(p, 90, 486, 160, 100, { kind: 'plain', size: 66, n: 4, cols: ['#8f8a3a', '#b5822f', '#a5562a'], fruit: 'red', fr: 14, fn: 1 }); spray(p, 420, 478, 16, 110, { kind: 'plain', size: 66, n: 4, cols: ['#8f8a3a', '#b5822f', '#a5562a'], fruit: 'red', fr: 14, fn: 2 }); },
    draw(p) {
      const head = '#c98544', grey = '#a09a94', back = '#7a4c30', black = '#241d1c';
      bird(p, { build: 'finch', A: 50, D: 0.96, H: 0.34, neck: [-0.14, -0.27], col: back, bill: 'haw', tail: 0.46, thick: 1.12, legCol: '#c99a80',
        body: (b) => { p.fill(b.strip(0.2, 1, -0.05, 1.3), '#cfa27c', { soft: 12 }); p.fill(b.strip(0.24, 0.38, -1.2, 0.2), grey, { soft: 10 }); p.fill(b.strip(0.86, 1, 0, 1.3), '#f3eadb', { soft: 10 }); },
        head: () => { p.dab(0, 0, 1.35, 1.3, head, { soft: 0.1 }); p.dab(1.15, 0.45, 0.66, 0.9, grey, { soft: 0.2 }); p.dab(-0.86, 0.02, 0.36, 0.42, black, { soft: 0.1 }); p.dab(-0.7, 0.8, 0.4, 0.36, black, { soft: 0.12 }); p.dab(-0.2, -0.75, 0.8, 0.34, '#b86f34', { soft: 0.5, a: 0.7 }); },
        wingCol: { lesser: back, cov: '#6a4630', greater: '#f2e6d2', bar1: '#f7efe0', barL: 0.3, sec: '#262a42', tert: '#5a3c2a', prim: '#23253c', edge: '#4a5070', pedge: '#59608a', inkA: 0.75 }, tailCol: { col: '#7a4a2c', outer: '#4a352c', tipCol: '#fbf4e6', tipL: 0.24, edge: '#a56c40' }, billCol: { col: '#8fa0b4', low: '#aebccb', tip: '#39424f' }, eyeCol: { iris: '#b0693a', pupil: 0.55, r: 0.17 } });
    },
  },
};

/** A teasel head on its prickly stem. */
export function teasel(p, x0, y0, x, y, r, a = 1) {
  const col = '#a8814c'; p.cx.save(); p.cx.globalAlpha = a;
  p.ink([[x0, y0], [(x0 + x) / 2 + 8, (y0 + y) / 2], [x, y + r * 1.1]], 9, { col: dark('#8a7a48', 0.1), a: 1, ends: [1, 1] }); p.ink([[x0 - 2, y0], [(x0 + x) / 2 + 5, (y0 + y) / 2], [x - 2, y + r * 1.1]], 2.4, { col: '#cdbb7c', a: 0.8, ends: [1, 1] });
  for (let i = 0; i < 9; i++) { const t = i / 9, X = p.rnd.in(-4, 4) + x0 + (x - x0) * t, Y = y0 + (y - y0) * t; p.ink([[X, Y], [X + (i % 2 ? 11 : -11), Y - 6]], 2, { col: '#8a7a48', ends: [1, 0] }); }
  for (const [d, h] of [[-1, 1.7], [1, 1.5], [-0.6, 0.6], [0.7, 0.8]]) p.ink([[x, y + r * 1.15], [x + d * r * 1.0, y + r * 0.9], [x + d * r * 1.35, y - r * h * 0.7]], 4, { col: '#9a8a50', a: 1, ends: [1, 0.05] });
  p.part(p.blob([[x, y - r * 1.25], [x + r * 0.62, y - r * 0.6], [x + r * 0.72, y + r * 0.35], [x + r * 0.3, y + r * 1.15], [x - r * 0.3, y + r * 1.15], [x - r * 0.72, y + r * 0.35], [x - r * 0.62, y - r * 0.6]]), { col, ink: 1.2, round: 1.15 });
  for (let i = 0; i < 17; i++) for (let j = 0; j < 9; j++) { const v = 1.1 - i * 0.145, h = Math.sqrt(Math.max(0, 1 - (v * 0.78) ** 2)), u = ((j + (i % 2) * 0.5) / 8.5 - 0.5) * 1.8, X = x + u * r * 0.74 * h, Y = y + v * r; if (Math.abs(u) > 1) continue; p.ink([[X, Y + 3], [X + u * r * 0.1, Y - r * 0.1], [X + u * r * 0.24, Y - r * 0.24]], 2.6, { col: (i + j) % 3 ? '#d6b374' : '#6e4e2c', a: 0.95, ends: [1, 0] }); }
  p.cx.restore();
}
/** A gorse top: dark spines and butter-yellow pea flowers. */
export function gorse(p, x, y) {
  const spike = (X, Y, A, L) => { p.ink([[X, Y], [X + Math.cos(A) * L, Y + Math.sin(A) * L]], 5, { col: '#5f7338', a: 1, ends: [1, 0.3] }); for (let i = 0; i < 16; i++) { const t = i / 16, qx = X + Math.cos(A) * L * t, qy = Y + Math.sin(A) * L * t, b = A + (i % 2 ? 0.75 : -0.75), l = 24 * (1 - t * 0.5); p.ink([[qx, qy], [qx + Math.cos(b) * l, qy + Math.sin(b) * l]], 3, { col: i % 3 ? '#6f8540' : '#8a9c50', a: 1, ends: [1, 0] }); } };
  twig(p, [[x - 6, y + 220, 12], [x + 4, y + 100, 9], [x, y + 2, 6]], '#6a5a42');
  for (let i = 0; i < 26; i++) { const t = p.rnd(), s = i % 2 ? 1 : -1; spike(x + p.rnd.in(-12, 12), y + 16 + t * 190, -Math.PI / 2 + s * p.rnd.in(0.55, 1.35), p.rnd.in(90, 230)); }
  for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, d = p.rnd.in(20, 230), X = x + s * d, Y = y + 26 + p.rnd() * 160 - d * 0.18 + 20; p.at(X, Y, { r: p.rnd.in(-40, 40), s: p.rnd.in(0.8, 1.15) }, () => { p.flat(p.blob([[0, 0], [-10, -8], [-9, -20], [0, -24], [9, -20], [10, -8]]), '#f7cf2e', { w: 1 }); p.flat(p.blob([[0, 2], [-8, -2], [-5, -11], [0, -13], [5, -11], [8, -2]]), '#e8b020', { w: 0.9 }); }); }
}
