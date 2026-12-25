// Crows, pigeons, gamebirds, hoopoe and woodcock: the walkers.
import { bars, bird, dark, feather, spots, streaks } from '../anatomy.js';
import { hedgeBehind } from '../scenes.js';
import { bower, contact, grass, ground, leaf, litter, spray, stems, thicket, twig } from '../nature.js';

const HEDGE = ['#8fa066', '#a8b078', '#7f9460', '#b9b07c'], ROSE = ['#a88a62', '#8a9a5c', '#c09a78', '#748a50'], AMBER = ['#8a5a48', '#a8683c', '#7a6040', '#b98a48'];
/** Turned earth in furrows. */
const furrows = (p, y, col = '#7a5840') => { for (let i = 0; i < 6; i++) ground(p, (x) => y + i * i * 5 + i * 10 + Math.sin(x / 40 + i * 2) * 4, { col: i % 2 ? col : dark(col, 0.12), stones: i > 2 ? 2 : 0, n: 0 }); };

export const striders = {
  rook: {
    wash: { tint: '#a38a6c' }, cam: { s: 1.02, x: 268, y: 330 },
    back(p) { thicket(p, ['#9a8a72', '#8a8a62', '#b09a80'], 9, { y0: 300, y1: 430, a: 0.3 }); furrows(p, 474); contact(p, 270, 496, 130, 16); },
    draw(p) {
      const black = '#26222e';
      bird(p, { build: 'crow', A: 24, col: black, stand: true, perch: 494, x: 258, leg: 34, bill: 'rook', H: 0.225, tilt: -14, neck: [-0.25, -0.27], legCol: '#3a3436', thighS: 1.5, legs: [-0.16, 0.16], slant: 0.1,
        body: (b) => { p.fill(b.strip(0.12, 0.95, -0.9, 0.2), '#3b3a5c', { soft: 26 }); streaks(p, b, { n: 70, len: 14, w: 4, col: '#5f5c8a', a: 0.4, v: [-0.9, 0.7] }); streaks(p, b, { u: [0.2, 0.5], v: [0.1, 1], n: 24, len: 18, w: 4, col: '#4c4866', a: 0.6 }); },
        head: () => { p.dab(0.1, -0.5, 0.8, 0.4, '#45426a', { soft: 0.5 }); },
        wingCol: { cov: '#2b2838', edge: '#57547c', prim: '#201d28', sec: '#262334' }, tailCol: { col: '#201d28', edge: '#454264', n: 6, fan: 4, grad: 0.12, notch: 0 },
        face: () => { p.part(p.blob([[-0.52, -0.46], [-0.86, -0.36], [-1.24, -0.14], [-1.1, 0.16], [-0.86, 0.5], [-0.5, 0.5], [-0.42, 0.04]]), { col: '#c9bcae', ink: 1, inkA: 0.5, round: 0.8, shadow: 0, melt: [[-0.32, 0.02, 0.3]], marks: () => { for (let i = 0; i < 20; i++) p.dab(p.rnd.in(-1.1, -0.5), p.rnd.in(-0.4, 0.4), 0.05, 0.035, '#8f8278', { a: 0.6, soft: 0.2 }); } }); p.ink([[-0.9, 0.12], [-1.5, 0.14]], 0.05, { a: 0.8 }); },
        billCol: { col: '#8f8780', low: '#7a726c', tip: '#3f3a3a' }, eyeCol: { r: 0.15, iris: '#2a1a14' } });
    },
  },
  jackdaw: {
    wash: { tint: '#7a5a4c' }, cam: { s: 1.12, x: 262, y: 342, flip: true },
    back(p) { twig(p, [[-60, 540, 8], [80, 440, 5], [150, 380, 2]], '#4a3a3a'); wall(p, 480); },
    draw(p) {
      const black = '#2a2630', nape = '#a3a6b4';
      bird(p, { build: 'crow', A: 40, L: 196, D: 0.8, H: 0.25, col: '#25222e', perch: 488, stand: true, leg: 26, bill: 'jackdaw', turn: true, neck: [-0.02, -0.36], tilt: 6, legCol: '#3a3436',
        body: (b) => { p.fill(b.strip(0.18, 0.95, 0.1, 1.2), '#4a4656', { soft: 20 }); p.fill(b.strip(0.2, 0.36, -1.2, 0.7), nape, { soft: 14, a: 0.75 }); streaks(p, b, { n: 60, len: 12, w: 3.4, col: '#6a6680', a: 0.35, v: [-0.9, 0.9] }); },
        head: () => { p.dab(0.62, 0.3, 0.78, 1.0, nape, { soft: 0.2 }); p.dab(0.86, -0.3, 0.5, 0.6, nape, { soft: 0.2 }); p.blobFill([[-1.2, 0.1], [-0.6, 0.0], [-0.1, -0.12], [0.5, -0.34], [0.72, -0.8], [0.2, -1.3], [-0.6, -1.3], [-1.2, -0.8]], '#14121c', { soft: 0.05 }); p.dab(-0.72, 0.5, 0.46, 0.6, '#1c1924', { soft: 0.14 }); },
        wingCol: { cov: '#302c3a', edge: '#5a5878', prim: '#24212c', sec: '#2a2736' }, tailCol: { col: '#24212c', edge: '#454258', n: 6 }, billCol: '#2a272c', eyeCol: { iris: '#e3e6ea', pupil: 0.44, r: 0.165 } });
    },
  },
  jay: {
    wash: { tint: '#b9a85e' }, cam: { s: 1.12, x: 256, y: 344 },
    back(p) { bower(p, ['#8fa056', '#b8a858', '#7f9450', '#c79a4c'], 56, { kind: 'oak' }); twig(p, [[-60, 506, 20], [160, 498, 18], [340, 500, 16], [560, 470, 12]], '#715843', { lichen: 12, bark: 2 }); spray(p, 70, 490, 210, 90, { kind: 'oak', cols: ['#a9a048', '#8f9a44', '#c09a3e'], n: 4, size: 78 }); spray(p, 420, 486, -20, 110, { kind: 'oak', cols: ['#a9a048', '#8f9a44', '#c09a3e'], n: 4, size: 78 }); acorn(p, 440, 540, 15); acorn(p, 474, 530, 15); p.ink([[420, 490], [440, 520]], 2.4, { col: '#6a5a3c' }); p.ink([[430, 492], [474, 512]], 2.4, { col: '#6a5a3c' }); },
    draw(p) {
      const pink = '#c08d78', black = '#231d22';
      bird(p, { build: 'crow', A: 46, L: 198, D: 0.88, H: 0.26, col: pink, bill: 'jackdaw', tail: 0.68, tilt: 4, leg: 14, foot: 1.3, wing: 1.06, wingW: 0.46, neck: [-0.12, -0.32], legCol: '#b88a6c',
        body: (b) => { p.fill(b.strip(0.86, 1, -1.3, 1.3), '#f7f2e8', { soft: 10 }); },
        head: () => { p.dab(-0.7, 0.86, 0.6, 0.36, '#f2e6d6', { soft: 0.25 }); p.dab(-0.3, -0.72, 0.95, 0.44, '#f3e6da', { soft: 0.12, rot: -4 }); for (let i = 0; i < 34; i++) { const x = p.rnd.in(-0.9, 0.7), y = p.rnd.in(-0.98, -0.42); p.ink([[x, y], [x + 0.22, y + 0.03]], 0.1, { col: black, a: 0.95 }); } p.band([[-0.86, 0.34], [-0.5, 0.6], [-0.1, 1.0]], [0.26, 0.4, 0.2], black, { soft: 0.04 }); },
        wingCol: { cov: '#a8745c', sec: '#2a2630', tert: '#5f3428', edge: '#4a4650', prim: '#2c2833', pedge: '#cfc6bc', greater: '#2a2630', plain: true, spots: (q, l, w) => {
          q.part(q.blob([[l * 0.42, w * 0.46], [l * 0.44, w * 0.1], [l * 0.6, w * 0.08], [l * 0.66, w * 0.36]]), { col: '#f7f2e8', ink: 0.9, round: 0.4, shadow: 0 });
          for (let i = 6; i >= 0; i--) { const x = l * (0.06 + i * 0.05), y = w * (0.42 - Math.abs(i - 3) * 0.012); feather(q, x, y - w * 0.14, 10, l * 0.17, w * 0.25, '#4aa6e0', { shaft: false, blunt: 0.9, bars: { n: 4, w: 3.2, col: '#1a2350', from: 0.3, to: 0.95, a: 0.95 } }); feather(q, x + 2, y - w * 0.12, 10, l * 0.1, w * 0.12, '#e6f4fb', { shaft: false, ink: 0, blunt: 0.9 }); }
        } }, tailCol: { col: '#26222a', edge: '#4a4650', n: 6, fan: 4 }, billCol: { col: '#2b2528', open: 0.5 }, eyeCol: { iris: '#a9cbe0', pupil: 0.46, r: 0.17 },
        face: () => p.at(-1.62, 0.16, { r: 8 }, () => acorn(p, 0, 0, 0.3)) });
    },
  },
  magpie: {
    wash: { tint: '#7a5a4c' }, cam: { s: 1.0, x: 292, y: 316 },
    back(p) { bower(p, AMBER, 40, { a: 0.4 }); twig(p, [[-120, 520, 13], [130, 500, 14], [340, 508, 12], [660, 470, 8]], '#5f4c42', { thorns: 9, bark: 1.6 }); spray(p, 70, 508, 200, 100, { fruit: 'haw', fr: 11, fn: 2, n: 4, cols: ['#a8783a', '#8f7a3a'] }); spray(p, 430, 498, 50, 90, { fruit: 'haw', fr: 11, fn: 2, n: 4, cols: ['#a8783a', '#8f7a3a'] }); },
    draw(p) {
      const black = '#211e28', w = '#fbf7ee';
      bird(p, { build: 'crow', A: 32, L: 188, D: 0.78, H: 0.235, col: black, tail: 1.42, tailW: 0.2, perch: 488, leg: 30, foot: 1.35, x: 236, tilt: 12, neck: [-0.16, -0.33], legCol: '#3a3436', wing: 1.0,
        body: (b) => { p.fill(b.strip(0.55, 0.9, -0.2, 1.3), w, { soft: 7 }); p.fill(b.strip(0.1, 0.5, -0.8, 0.4), '#2f3048', { soft: 24 }); },
        head: () => { p.dab(0.1, -0.5, 0.8, 0.4, '#3a3c5a', { soft: 0.5, a: 0.7 }); },
        wingCol: { lesser: w, cov: w, greater: '#24303f', plain: true, sec: '#2a5a8a', tert: '#24405f', edge: '#5fa3d0', prim: '#22283a', pedge: '#4a7aa0', spots: (q, l, wd) => q.part(q.blob([[-l * 0.02, -wd * 0.02], [l * 0.06, -wd * 0.36], [l * 0.24, -wd * 0.46], [l * 0.42, -wd * 0.34], [l * 0.36, -wd * 0.16], [l * 0.2, wd * 0.02], [l * 0.06, wd * 0.14]]), { col: w, ink: 0.8, inkA: 0.4, round: 0.7, shadow: 0.1, fur: { len: 13, w: 4.4, gap: 4, flow: 8, tip: 'round', vary: 0.04 } }) }, tailCol: { ang: -70, col: '#1f3a3c', outer: '#28283c', edge: '#4f8f84', grad: 0.4, notch: 0, fan: 2.6, n: 6 }, billCol: '#242126', eyeCol: { iris: '#2a1a14', r: 0.15 } });
    },
  },
  woodpigeon: {
    wash: { tint: '#a9a08a' }, cam: { s: 1.06, x: 262, y: 336, flip: true },
    back(p) { bower(p, ROSE); twig(p, [[-60, 520, 15], [130, 496, 16], [340, 498, 15], [560, 470, 12]], '#7a6654', { bark: 2, lichen: 12 }); for (const [x, y, a, l] of [[60, 510, 190, 110], [110, 504, 120, 80], [420, 492, 40, 110], [470, 482, -30, 90]]) spray(p, x, y, a, l, { kind: 'ivy', col: '#5f7f44', size: 60, fruit: 'ivy', fr: 9, fn: 4, n: 4 }); },
    draw(p) {
      const g = '#8f9dae', pink = '#c79298';
      bird(p, { build: 'pigeon', A: 40, D: 0.92, col: g, legCol: '#c4585a', tilt: -4, bill: 'dove',
        body: (b) => { p.fill(b.strip(0.24, 0.72, 0.0, 1.3), pink, { soft: 20 }); p.fill(b.strip(0.7, 1, 0.1, 1.3), '#c9cdd2', { soft: 20 }); p.fill(b.strip(0.22, 0.36, -0.85, 0.05), '#7f9a8c', { soft: 9 }); p.fill(b.strip(0.29, 0.39, -0.55, 0.42), '#fbf7ee', { soft: 4 }); },
        head: () => { p.dab(0, 0, 1.3, 1.3, '#8a9ab0', { soft: 0.3 }); },
        wingCol: { cov: '#8a93a0', greater: '#949ca8', edge: '#b3bac4', sec: '#7f8794', tert: '#8f8f94', prim: '#3f434e', pedge: '#eceae4', spots: (q, l, w) => { q.part(q.blob([[l * 0.02, w * 0.36], [l * 0.14, w * 0.3], [l * 0.42, w * 0.38], [l * 0.52, w * 0.47], [l * 0.3, w * 0.5], [l * 0.1, w * 0.46]]), { col: '#fbf8f0', ink: 0.9, round: 0.4, shadow: 0 }); } }, tailCol: { col: '#5a616e', edge: '#8a93a0', tipCol: '#2c2e38', tipL: 0.3, n: 6, fan: 3 }, billCol: { col: '#e8b04a', low: '#d9803c' }, eyeCol: { iris: '#ecdf9a', pupil: 0.42, r: 0.2 },
        face: () => p.part(p.ell(-0.96, -0.02, 0.24, 0.13, -10), { col: '#d9626a', ink: 0.9, shadow: 0 }) });
    },
  },
  'turtle-dove': {
    wash: { tint: '#b9c08c' }, cam: { s: 1.2, x: 262, y: 336 },
    back(p) { hedgeBehind(p, 'summer', 330, { veil: 0.46 }); twig(p, [[-60, 470, 9], [130, 494, 10], [330, 494, 9], [560, 470, 7]], '#5f4c42', { thorns: 12 }); spray(p, 70, 480, 210, 100, { n: 4, bloom: '#fbf3ea' }); spray(p, 420, 486, -30, 110, { n: 4, bloom: '#fbf3ea' }); spray(p, 380, 492, 70, 80, { n: 3 }); },
    draw(p) {
      const black = '#2a2428', org = '#c9793a';
      bird(p, { build: 'pigeon', A: 30, L: 196, D: 0.76, H: 0.175, col: '#a88a76', tail: 0.78, tilt: -14, neck: [-0.19, -0.29], legCol: '#b04a50', foot: 1.05,
        body: (b) => { p.fill(b.strip(0.2, 0.7, 0.0, 1.3), '#d3a09a', { soft: 16 }); p.fill(b.strip(0.7, 1, 0.1, 1.3), '#f2ece2', { soft: 18 }); },
        mid: (f, b) => neckPatch(p, b, 0.225, 0.31, -0.5, 0.34, 4),
        head: () => { p.dab(0, -0.1, 1.2, 1.1, '#a9a6b0', { soft: 0.3 }); p.dab(-0.6, 0.6, 0.6, 0.4, '#dcb0a4', { soft: 0.4 }); },
        wingCol: { lesser: '#8f9098', cov: org, greater: org, sec: org, tert: '#c07236', edge: '#f0b878', prim: '#4a3f40', pedge: '#8a7a74', sedge: '#a9b0bc', spots: (q, l, w) => { for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) { const x = l * (0.05 + r * 0.088 + c * 0.012), y = w * (0.33 - c * 0.118 + (r % 2) * 0.055); q.flat(q.blob([[x - 11, y], [x - 4, y - 7], [x + 8, y - 6], [x + 15, y], [x + 8, y + 6], [x - 4, y + 7]]), org, { w: 0.6, inkA: 0.4 }); q.fill(q.blob([[x - 9, y - 1.6], [x, y - 3.4], [x + 9, y, 1], [x, y + 3.4], [x - 9, y + 1.6]]), black, { a: 0.95, soft: 0.3 }); } } }, tailCol: { ang: 2, col: '#4a4448', tipCol: '#fbf7ee', tipL: 0.13, outer: '#e9e4dc', edge: '#7a6f70', n: 6, fan: 4.4, grad: 0.12, notch: 0 }, billCol: { col: '#5a5058' }, eyeCol: { iris: '#e8902a', pupil: 0.45, r: 0.2, ring: '#c9605a' } });
    },
  },
  'collared-dove': {
    wash: { tint: '#c9c0a0' }, cam: { s: 1.14, x: 262, y: 338, flip: true },
    back(p) { thicket(p, ['#a8b878', '#c9b878'], 10, { a: 0.28 }); gate(p, 486); },
    draw(p) {
      const buff = '#cdb9a6';
      bird(p, { build: 'pigeon', A: 38, L: 200, D: 0.78, H: 0.175, col: '#bda892', tail: 0.84, perch: 486, legCol: '#a34a50', foot: 1.1, turn: true, neck: [0.0, -0.37],
        body: (b) => { p.fill(b.strip(0.2, 1, 0.0, 1.3), '#ddc9bb', { soft: 18 }); p.fill(b.strip(0.4, 0.6, 0.0, 1.2), '#d9b3ac', { soft: 26, a: 0.7 }); },
        mid: (f, b) => { p.fill(b.strip(0.268, 0.33, -0.98, 0.3), '#fbf7ee', { soft: 1 }); p.fill(b.strip(0.28, 0.32, -0.98, 0.26), '#241f26', { soft: 0.8 }); p.ruffle(b.strip(0.255, 0.34, -0.99, 0.36), b); },
        head: () => { p.dab(0, 0, 1.3, 1.3, '#dccbbc', { soft: 0.3 }); },
        wingCol: { cov: '#b8a38c', greater: '#b9b3ae', edge: '#dccab4', sec: '#a9a6a6', tert: '#a8937c', prim: '#5a4f4c', pedge: '#8a7c76' }, tailCol: { col: '#8f7f6f', tipCol: '#f4ede0', tipL: 0.3, outer: '#efe8da', edge: '#b3a18c', n: 6, fan: 3, notch: 0 }, billCol: { col: '#4a434a' }, eyeCol: { iris: '#a3262a', pupil: 0.55, r: 0.19, ring: '#f2ece2' } });
    },
  },
  pheasant: {
    wash: { tint: '#b09a62' }, cam: { s: 0.95, x: 318, y: 340 },
    back(p) { thicket(p, ['#a99a76', '#9a8a5c', '#c79f86'], 14, { y1: 420, a: 0.36 }); ground(p, (x) => 476 + Math.sin(x / 70) * 5, { col: '#7a6a3e', turf: 40, n: 0 }); grass(p, -60, 620, 490, 110, 22, ['#c9a85c', '#a8a050', '#8a8a44'], { w: 5 }); contact(p, 270, 494, 160, 18); },
    draw(p) {
      const cop = '#b5592a', green = '#1f5a4c', red = '#c92a24', deep = '#3a1f18', gold = '#d99a3e';
      bird(p, { build: 'game', A: 28, L: 206, D: 0.82, H: 0.16, x: 226, col: cop, tail: 0, stand: true, perch: 490, leg: 40, tilt: 16, neck: [-0.14, -0.56], thick: 0.76, legCol: '#8f8a84',
        before: (f) => { const [x, y] = f.tailAt; for (let i = 0; i < 6; i++) { const t = i / 5 * 2 - 1; feather(p, x - 8, y + t * 7, 2 + t * 5, 300 * (1 - Math.abs(t - 0.1) * 0.34), 19, i % 2 ? '#c9985c' : '#b98448', { pointed: 1, edge: '#a5502c', bars: { n: 17, w: 3.4, col: deep, from: 0.08, to: 0.94, slant: 0.35, a: 0.85 } }); } },
        body: (b) => { p.fill(b.strip(0.1, 0.33, -1.3, 1.3), green, { soft: 7 }); p.fill(b.strip(0.31, 0.375, -1.3, 1.3), '#fbf6ea', { soft: 3 }); p.fill(b.strip(0.66, 0.96, 0.0, 0.7), gold, { soft: 18 }); p.fill(b.strip(0.66, 0.96, 0.68, 1.3), deep, { soft: 14 }); p.fill(b.strip(0.84, 1, -1.3, 0), '#7f8a72', { soft: 12 }); p.fill(b.strip(0.38, 0.62, 0.1, 1.1), '#8f3a24', { soft: 20, a: 0.7 }); p.raw(() => { for (let i = 0; i < 12; i++) for (let j = 0; j < 9; j++) { const [x, y] = b.at(0.4 + i * 0.047 + (j % 2) * 0.022, -0.8 + j * 0.2); p.ink([[x - 3, y - 5], [x + 4, y], [x - 3, y + 5]], 2.6, { col: deep, a: 0.8 }); if (j < 5) p.dab(x - 4, y, 2.2, 2.6, '#f0d29a', { a: 0.7, soft: 0.2 }); } }); },
        head: () => { p.dab(0, 0, 1.5, 1.5, '#22604f', { soft: 0.1 }); p.dab(0.3, -0.7, 0.8, 0.34, '#3f8a6a', { soft: 0.3 }); p.dab(0.5, 0.7, 0.6, 0.5, '#3a3f7a', { soft: 0.5 }); },
        wingCol: { cov: '#a8623a', greater: '#b08a5c', edge: '#dcb888', sec: '#9a7452', tert: '#9c5a34', prim: '#7f6248', pbars: { n: 6, w: 3.4, col: '#e3cfa4', from: 0.2, to: 0.9 }, sbars: { n: 5, w: 3.4, col: '#e3cfa4', from: 0.2, to: 0.9 }, spots: (q, l, w) => { for (let i = 0; i < 18; i++) { const x = q.rnd.in(6, l * 0.5), y = q.rnd.in(-w * 0.32, w * 0.3); q.ink([[x - 4, y - 4], [x + 4, y], [x - 4, y + 4]], 2.4, { col: '#f0d9ae', a: 0.85 }); } } },
        billCol: { col: '#dcd0a8', len: 1.1, open: 0.5 }, eyeCol: { iris: '#e8a63a', pupil: 0.5, r: 0.17, at: [-0.34, -0.1] },
        face: () => { p.part(p.blob([[-0.88, -0.42], [-0.4, -0.72], [0.14, -0.52], [0.3, 0.0], [0.1, 0.56], [-0.3, 1.0], [-0.68, 0.66], [-0.84, 0.14]]), { col: red, ink: 1.1, round: 0.8, shadow: 0.2, marks: () => { for (let i = 0; i < 26; i++) p.dab(p.rnd.in(-0.8, 0.3), p.rnd.in(-0.6, 0.8), 0.05, 0.05, '#8a1a18', { a: 0.7, soft: 0.2 }); } }); for (let i = 0; i < 4; i++) p.ink([[0.72, -0.62 + i * 0.07], [1.1, -1.0 + i * 0.07], [1.34, -1.32 + i * 0.1]], 0.12, { col: '#1f5a4c', ends: [1, 0.1] }); } });
    },
    front(p) { grass(p, -60, 200, 610, 110, 10, ['#c9a85c', '#a8a050', '#8a8a44'], { w: 6 }); grass(p, 340, 660, 610, 90, 12, ['#c9a85c', '#a8a050', '#8a8a44'], { w: 6 }); },
  },
  hoopoe: {
    wash: { tint: '#b5a070' }, cam: { s: 1.1, x: 262, y: 334, flip: true },
    back(p) { thicket(p, ['#a99a76', '#9aa066', '#c79f86'], 14, { y1: 420, a: 0.36 }); ground(p, (x) => 478 + Math.sin(x / 70) * 4, { col: '#94785a', turf: 24, n: 0 }); contact(p, 270, 492, 130, 15); },
    draw(p) {
      const cin = '#d9966c', black = '#231e22', w = '#fbf5e8';
      const f = bird(p, { build: 'thrush', A: 34, L: 190, D: 0.7, H: 0.21, col: cin, stand: true, perch: 486, leg: 22, bill: 'long', tilt: -6, neck: [-0.2, -0.33], tail: 0.6, tailW: 0.22, legCol: '#7a6a62', wingW: 0.48, wing: 1.02,
        body: (b) => { p.fill(b.strip(0.62, 1, 0.3, 1.3), '#f3e4d2', { soft: 16 }); p.fill(b.strip(0.88, 1, -1.3, 0.2), w, { soft: 7 }); streaks(p, b, { u: [0.66, 0.88], v: [0.2, 0.7], n: 14, len: 18, w: 3, col: '#5a4438', a: 0.5 }); },
        head: () => { p.dab(-0.4, 0.6, 0.8, 0.5, '#e3ab84', { soft: 0.4 }); },
        mid: (f) => { const [x, y] = f.head; p.at(x, y, { s: f.H, r: 6 }, () => { for (let i = 0; i < 9; i++) { const a = -168 + i * 17; feather(p, -0.2 + i * 0.09, -0.62 + Math.abs(i - 3) * 0.05, a, 1.35 + Math.sin((i / 8) * 3.1) * 0.6, 0.42, i % 2 ? '#dc9a6c' : '#d58c5e', { tip: { col: black, l: 0.2 }, blunt: 0.7, ink: 1 / p.k * 1, shaft: true }); } p.part(p.ell(0.05, -0.5, 0.62, 0.42), { col: cin, ink: 0, shadow: 0, round: 0.6, fur: { len: 0.24, w: 0.07, gap: 0.075, flow: -80, tip: 'round' }, melt: [[0.0, 0.1, 0.5]] }); }); },
        wingCol: { ang: 4, lesser: '#c98a66', cov: black, bar2: w, barL: 0.4, greater: black, bar1: w, sec: black, tert: black, prim: black, edge: black, pedge: black, plain: true, sbars: { n: 3, w: 11, col: w, from: 0.34, to: 0.86, slant: 0 }, tbars: { n: 2, w: 10, col: w, from: 0.4, to: 0.8, slant: 0 }, pbars: { n: 1, w: 13, col: w, from: 0.68, to: 0.68, slant: 0 } }, tailCol: { ang: -8, col: black, edge: '#3a343a', bars: { n: 1, w: 17, col: w, from: 0.52, to: 0.52, slant: 0 } }, billCol: { col: '#5a4c48', low: '#8a6a60', len: 1.05 }, eyeCol: { r: 0.18 } });
      return f;
    },
    front(p) { grass(p, -40, 540, 606, 62, 20, ['#8f9a4c', '#b0a85c', '#7a8a45']); },
  },
  woodcock: {
    wash: { tint: '#6a4a34' }, cam: { s: 1.02, x: 240, y: 366 },
    back(p) { p.dab(120, 330, 200, 150, '#f0b878', { a: 0.55, soft: 0.9 }); stems(p, '#5a4448', 5, { a: 0.4, w: [16, 38], lean: 0.06, x0: 230 }); ground(p, (x) => 452 + Math.sin(x / 80) * 6, { col: '#6b4630' }); litter(p, -20, 520, 458, 540, 24, ['#a5602f', '#b8803a', '#8f4f2c', '#9a7038', '#7a4a30'], ['oak', 'plain', 'hazel'], [50, 80]); contact(p, 270, 488, 160, 20); },
    draw(p) {
      const rus = '#a5683c', deep = '#33221a', buff = '#dcb886';
      bird(p, { build: 'game', A: 12, L: 214, D: 0.8, H: 0.235, col: rus, stand: true, perch: 490, leg: 6, bill: 'snipe', tilt: -16, x: 280, neck: [-0.27, -0.21], thick: 1.1, tail: 0.2, tailW: 0.26, legCol: '#c9a08a', wing: 0.86, wingW: 0.44,
        body: (b) => { p.fill(b.strip(0.2, 1, 0.1, 1.3), buff, { soft: 16 }); bars(p, b, { u: [0.24, 0.98], v: [0.1, 1.05], n: 20, w: 2.6, col: '#5a3a28', a: 0.7, wave: 0.006 }); for (const v of [-0.92, -0.5]) { p.fill(b.strip(0.34, 0.98, v - 0.08, v + 0.08), '#e6cd9c', { soft: 2 }); } spots(p, b, { u: [0.34, 0.95], v: [-0.86, -0.1], rows: 9, cols: 4, r: 8, col: deep, kind: 'round', a: 0.75 }); bars(p, b, { u: [0.34, 0.96], v: [-1, 0], n: 18, w: 1.6, col: '#7a4426', a: 0.6 }); },
        head: () => { p.dab(-0.3, 0.3, 1.3, 1.0, '#ecd2a4', { soft: 0.3 }); for (const [x, y] of [[-0.02, -0.98], [0.42, -0.86], [0.8, -0.5]]) p.band([[x, y - 0.1], [x + 0.18, y + 0.26], [x + 0.2, y + 0.5]], 0.3, deep, { soft: 0.05 }); p.band([[-1.0, 0.04], [-0.4, -0.1], [0.0, -0.3]], 0.16, deep, { soft: 0.03 }); p.band([[-0.5, 0.36], [0.1, 0.3], [0.6, 0.2]], 0.1, deep, { soft: 0.05, a: 0.7 }); p.dab(-0.6, -0.6, 0.5, 0.26, '#b8a188', { soft: 0.3 }); },
        wingCol: { ang: 6, lesser: rus, cov: '#99623a', greater: '#8f5a34', edge: '#dcb47c', sec: '#7a4c2e', tert: '#94603a', prim: '#5a3a28', pbars: { n: 7, w: 4.4, col: '#c98a52', from: 0.16, to: 0.92 }, sbars: { n: 6, w: 4.4, col: '#cf955c', from: 0.2, to: 0.92 }, tbars: { n: 6, w: 4.4, col: deep, from: 0.16, to: 0.9, a: 0.7 }, cbars: { n: 2, w: 4, col: deep, a: 0.7 }, spots: (q, l, w) => { for (let i = 0; i < 16; i++) q.dab(q.rnd.in(6, l * 0.34), q.rnd.in(-w * 0.3, w * 0.28), 5, 3.4, i % 2 ? deep : '#e6cd9c', { a: 0.8, soft: 0.2, rot: 30 }); } }, tailCol: { ang: 16, col: deep, tipCol: '#e9e4dc', tipL: 0.12, edge: '#8a5230', fan: 7 }, billCol: { col: '#7a5444', tip: '#2e1e1c', low: '#a07a64', deep: 1.25 }, eyeCol: { r: 0.17, at: [0.04, -0.3], ring: '#cda878' } });
    },
    front(p) { litter(p, -20, 520, 540, 610, 9, ['#a5602f', '#b8803a', '#8f4f2c', '#9a7038'], ['oak', 'plain', 'hazel'], [56, 84]); leaf(p, 210, 540, 200, 70, '#5f7a3c', { kind: 'plain' }); },
  },
  quail: {
    wash: { tint: '#b98a48' }, cam: { s: 1.24, x: 252, y: 362, flip: true },
    back(p) { grass(p, -40, 540, 640, 460, 26, ['#b8843a', '#cf9a48', '#a06f34'], { w: 6, seed: 1, spread: 0.12 }); ground(p, (x) => 478 + Math.sin(x / 60) * 4, { col: '#7f5a3a', stones: 6 }); contact(p, 262, 490, 120, 15); },
    draw(p) {
      const br = '#9a7248', deep = '#3a261a', cream = '#f3e2b6';
      bird(p, { build: 'game', A: 22, L: 176, D: 1.0, H: 0.21, col: br, stand: true, perch: 486, leg: 12, tilt: 14, neck: [-0.19, -0.34], thick: 1.02, tail: 0.16, legCol: '#d9ae88', foot: 1.05, bill: 'game',
        body: (b) => { p.fill(b.strip(0.26, 0.76, 0.1, 1.3), '#cf9058', { soft: 18 }); p.fill(b.strip(0.74, 1, 0.3, 1.3), '#ead6ae', { soft: 18 }); streaks(p, b, { u: [0.32, 0.96], v: [-1.0, -0.1], n: 50, len: 24, w: 7, col: deep, a: 0.6 }); for (const v of [-0.86, -0.56, -0.26]) for (let i = 0; i < 7; i++) p.fill(b.strip(0.34 + i * 0.09, 0.415 + i * 0.09, v - 0.035, v + 0.045), cream, { soft: 1 }); streaks(p, b, { u: [0.5, 0.88], v: [0.1, 0.8], n: 20, len: 32, w: 7, col: '#8a4a28', a: 0.7 }); streaks(p, b, { u: [0.42, 0.88], v: [0.1, 0.9], n: 26, len: 26, w: 3.6, col: '#fbf0d2', a: 0.95 }); },
        head: () => { p.dab(0, 0.1, 1.2, 1.1, '#b58a5c', { soft: 0.3 }); p.dab(0.1, -0.86, 0.95, 0.36, '#4a3222', { soft: 0.12 }); p.band([[-0.5, -1.0], [0.3, -1.1], [1.0, -0.7]], 0.09, cream, { soft: 0.04 }); p.band([[-0.96, -0.28], [-0.3, -0.52], [0.5, -0.4], [1.1, 0.2]], [0.13, 0.17, 0.16, 0.12], cream, { soft: 0.04 }); p.dab(0.3, 0.12, 0.6, 0.2, '#6a4630', { soft: 0.2 }); p.dab(-0.44, 0.76, 0.56, 0.4, '#2e2018', { soft: 0.12 }); p.band([[-0.9, 0.42], [-0.4, 0.42], [0.2, 0.8]], 0.16, cream, { soft: 0.05 }); p.band([[-0.5, 1.26], [0.0, 1.2], [0.5, 0.9]], 0.17, cream, { soft: 0.05 }); },
        wingCol: { cov: '#94704a', greater: '#8a6642', edge: '#dcbb88', sec: '#7f5c3c', tert: '#8a6642', prim: '#6a4e36', pbars: { n: 6, w: 3, col: '#cfa878' }, tbars: { n: 5, w: 3, col: deep, a: 0.7 }, spots: (q, l, w) => { for (let i = 0; i < 12; i++) { const x = q.rnd.in(6, l * 0.5), y = q.rnd.in(-w * 0.34, w * 0.3); q.ink([[x, y], [x + 26, y + 3]], 3, { col: cream, a: 0.95 }); q.dab(x + 10, y + 8, 9, 3, deep, { a: 0.6 }); } } }, billCol: { col: '#7a6658', open: 0.6, len: 0.95 }, eyeCol: { iris: '#a3622c', pupil: 0.56, r: 0.18 } });
    },
    front(p) { grass(p, -40, 60, 640, 330, 5, ['#c08c3e', '#d9a852', '#a8783a'], { w: 6, seed: 1, spread: 0.2 }); grass(p, 440, 560, 640, 380, 6, ['#c08c3e', '#d9a852', '#a8783a'], { w: 6, seed: 1, spread: 0.2 }); },
  },
  'grey-partridge': {
    wash: { tint: '#a87a48' }, cam: { s: 1.08, x: 262, y: 344 },
    back(p) { ground(p, (x) => 474 + Math.sin(x / 60) * 5, { col: '#8a6a48', stones: 8 }); grass(p, -40, 540, 490, 74, 34, ['#c9a85c', '#d9bf7c', '#a98a48'], { w: 5, spread: 0.3 }); contact(p, 260, 492, 150, 18); },
    draw(p) {
      const rust = '#a6502a';
      bird(p, { build: 'game', A: 22, H: 0.165, col: '#a08464', stand: true, perch: 490, leg: 30, tilt: 4, legCol: '#8f8a84', tail: 0.26,
        body: (b) => { p.fill(b.strip(0.28, 0.66, -0.2, 1.3), '#a3a8aa', { soft: 16 }); p.fill(b.strip(0.68, 1, 0.55, 1.3), '#e0d4bc', { soft: 16 }); for (let r = 0; r < 12; r++) bars(p, b, { u: [0.3 + r * 0.028, 0.31 + r * 0.028], v: [-0.5, 0.98], n: 1, w: 1.8, col: '#5c5f62', a: 0.45 }); p.fill(b.strip(0.6, 0.76, 0.5, 1.05), '#5e2a1c', { soft: 9 }); bars(p, b, { u: [0.66, 0.95], v: [-0.02, 0.62], n: 6, w: 11, col: rust, a: 0.85 }); streaks(p, b, { u: [0.4, 0.96], v: [-1, -0.1], n: 70, len: 18, w: 4, col: '#5a4030', a: 0.5 }); streaks(p, b, { u: [0.42, 0.96], v: [-1, -0.1], n: 40, len: 24, w: 2.6, col: '#ecd9b0', a: 0.85 }); },
        head: () => { p.dab(-0.4, 0.2, 1.05, 1.1, '#dd7a36', { soft: 0.1 }); p.dab(0.25, -0.86, 1.1, 0.42, '#86684c', { soft: 0.12, rot: 14 }); p.dab(0.4, 0.05, 0.5, 0.24, '#86684c', { soft: 0.16, rot: 16 }); p.dab(0.8, 0.8, 0.6, 0.6, '#9aa0a2', { soft: 0.3 }); p.dab(0.08, -0.12, 0.2, 0.16, '#b5352c', { soft: 0.06 }); },
        wingCol: { cov: '#9c7c58', edge: '#e0c594', prim: '#7c614a', sec: '#8d6c4c', pbars: { n: 6, w: 3, col: '#d9bf94' }, spots: (q, l, w) => { for (let i = 0; i < 16; i++) { const x = q.rnd.in(6, l * 0.56), y = q.rnd.in(-w * 0.34, w * 0.3); q.ink([[x, y], [x + 24, y + 3]], 2.6, { col: '#f3e2ba', a: 0.95 }); q.dab(x + 9, y + 8, 8, 3.4, '#8a4a2c', { a: 0.65 }); } } }, tailCol: { col: '#a65a34', edge: '#c97a4c', fan: 7 }, billCol: { col: '#9aa39c' }, eyeCol: { r: 0.18 } });
    },
    front(p) { grass(p, -40, 170, 610, 110, 12, ['#c9a85c', '#d9bf7c', '#b08f4c'], { w: 5.5 }); grass(p, 330, 540, 610, 130, 12, ['#c9a85c', '#d9bf7c', '#b08f4c'], { w: 5.5 }); },
  },
};

/** A turtle dove's neck: black and silver bars, crisp over the down. */
function neckPatch(p, b, u0, u1, v0, v1, n) { p.fill(b.strip(u0, u1, v0, v1), '#eef0f2', { soft: 1 }); const d = (u1 - u0) / n; for (let i = 0; i < n; i++) p.fill(b.strip(u0 + d * (i + 0.2), u0 + d * (i + 0.72), v0 + 0.04, v1 - 0.03), '#262028', { soft: 0.6 }); p.ruffle(b.strip(u0 - 0.012, u1 + 0.006, v0 - 0.06, v1 + 0.05), b); }
export function acorn(p, x, y, r) { p.at(x, y, { s: r / 15 }, () => { p.part(p.blob([[-20, 0], [-14, -10], [4, -13], [12, -8], [12, 8], [4, 13], [-14, 10]]), { col: '#a9883e', ink: 1.3, round: 1.3 }); p.part(p.blob([[4, -15], [14, -15], [20, -6], [20, 6], [14, 15], [4, 15], [7, 0]]), { col: '#7a6238', ink: 1.2, round: 1, marks: () => { for (let i = 0; i < 14; i++) p.dab(p.rnd.in(5, 20), p.rnd.in(-14, 14), 2.6, 2.2, i % 2 ? '#b39c64' : '#4f3e24', { soft: 0.2, a: 0.8 }); } }); p.dab(-8, -5, 5, 2.4, '#fff3cc', { a: 0.7, soft: 0.4, rot: -14 }); }); }
/** An old brick chimney top or wall. */
export function wall(p, y) { for (let r = 0; r < 4; r++) for (let i = -2; i < 8; i++) { const x = i * 84 + (r % 2) * 42 - 20, Y = y + 26 + r * 40; p.part(p.blob([[x + 3, Y + 3, 1], [x + 80, Y + 2, 1], [x + 81, Y + 37, 1], [x + 2, Y + 38, 1]]), { col: p.rnd.pick(['#a0563c', '#8f4a36', '#ad6646', '#7f4436']), ink: 1.1, round: 0.5, shadow: 0.2, fur: { len: 9, w: 3, gap: 6, flow: 0, wild: 0.8, alpha: 0.4, vary: 0.16 } }); } p.part(p.blob([[-80, y, 1], [580, y - 4, 1], [580, y + 27, 1], [-80, y + 30, 1]]), { col: '#a3917c', ink: 1.5, round: 0.5, fur: { len: 14, w: 3, gap: 6, flow: 0, wild: 0.5, alpha: 0.4, vary: 0.16 }, marks: () => { for (let i = 0; i < 24; i++) p.dab(p.rnd() * 500, y + p.rnd.in(0, 26), p.rnd.in(5, 16), p.rnd.in(3, 7), p.rnd.pick(['#b9b38a', '#c9b45c', '#7f7566', '#8f9b78']), { a: 0.6 }); } }); }
/** The top bar of a farm gate. */
export function gate(p, y) { const bar = (Y, h, c) => p.part(p.blob([[-60, Y, 1], [560, Y - 3, 1], [560, Y + h, 1], [-60, Y + h + 3, 1]]), { col: c, ink: 1.4, round: 0.7, fur: { len: 34, w: 2, gap: 5, flow: 0, wild: 0.06, alpha: 0.5, vary: 0.2, neat: 1 } }); bar(y + 84, 26, '#94897a'); p.part(p.blob([[380, y - 20, 1], [430, y - 22, 1], [432, 680, 1], [380, 680, 1]]), { col: '#8a7f70', ink: 1.4, fur: { len: 34, w: 2, gap: 5, flow: 90, wild: 0.06, alpha: 0.5, vary: 0.2, neat: 1 } }); bar(y, 32, '#a89c8a'); for (const x of [398, 414]) p.dab(x, y + 14, 3.4, 3.4, '#4a3f3a', { soft: 0.2 }); }
