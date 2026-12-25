// Thrushes, chats, warblers, wrens and other songsters.
import { bars, bird, mix, pale, spots, streaks, tail } from '../anatomy.js';
import { hedgeBehind } from '../scenes.js';
import { berry, blossom, bower, contact, grass, ground, leaf, litter, spray, thicket, twig } from '../nature.js';

const ROSE = ['#c98f7a', '#b3a86c', '#d6a088'];

export const singers = {
  robin: {
    wash: { tint: '#b9b58a' }, cam: { s: 1.28, x: 258, y: 344, flip: true },
    back(p) { hedgeBehind(p, 'autumn', 330, { veil: 0.42 }); twig(p, [[-40, 496, 11], [150, 482, 10], [330, 484, 9], [540, 456, 6]], '#6e5544', { lichen: 5, thorns: 7 }); leaf(p, 66, 492, 230, 58, '#7f8f4a', { kind: 'hawthorn' }); leaf(p, 420, 474, -50, 64, '#8a9a50', { kind: 'hawthorn' }); berry(p, 452, 526, 14); berry(p, 478, 512, 13); p.ink([[448, 472], [452, 514]], 2); p.ink([[450, 474], [478, 500]], 2); },
    draw(p) {
      const red = '#dd5f28', ash = '#a7b0ac';
      bird(p, { build: 'chat', A: 52, col: '#8a6f4d', D: 1.0, puff: 0.03,
        body: (b, f) => { p.fill(b.strip(0.6, 1, -0.2, 1.3), '#efe8d8', { soft: 18 }); p.fill(b.strip(0.2, 0.66, -0.12, 1.3), ash, { soft: 14 }); p.fill(b.strip(0.12, 0.64, 0.1, 1.3), red, { soft: 9 }); },
        head: () => { p.dab(-0.45, 0.5, 0.95, 0.95, ash, { soft: 0.2 }); p.dab(-0.72, 0.3, 0.74, 0.9, red, { soft: 0.12 }); p.dab(-0.55, -0.5, 0.4, 0.26, red, { soft: 0.3 }); p.dab(-0.62, 1.3, 0.8, 0.9, red, { soft: 0.12 }); },
        wingCol: { cov: '#87694a', edge: '#ae8f62', prim: '#5f4a37' }, tailCol: { col: '#7a5c3c', edge: '#a5845a' }, legCol: '#94664c', billCol: '#3a2c28', eyeCol: { iris: '#20120d', ring: '#a34a22', r: 0.2 } });
    },
  },
  wren: {
    wash: { tint: '#8f9a66', glow: [0.42, 0.4, 0.5] }, cam: { s: 1.3, x: 246, y: 366 },
    back(p) { hedgeBehind(p, 'spring', 190, { veil: 0.5 }); twig(p, [[-60, 512, 36], [130, 506, 34], [300, 512, 37], [560, 486, 32]], '#7d6652', { bark: 2.4, lichen: 14 }); for (const [x, y, a, l] of [[70, 494, 200, 64], [420, 494, -20, 70], [452, 516, 40, 62]]) leaf(p, x, y, a, l, '#5f7f44', { kind: 'ivy', gloss: 0.25 }); },
    draw(p) {
      const deep = '#5a3620', buff = '#d9b283';
      bird(p, { build: 'wren', col: '#95643a', perch: 480, tilt: 20, bill: 'chat', legCol: '#a5745a', foot: 1.1,
        body: (b) => { p.fill(b.strip(0.2, 1, 0.3, 1.4), buff, { soft: 22 }); bars(p, b, { u: [0.6, 1], v: [0.35, 1.05], n: 11, w: 3.6, col: deep, a: 0.6 }); bars(p, b, { u: [0.46, 0.98], v: [-1, -0.2], n: 12, w: 3.4, col: deep, a: 0.45 }); },
        head: () => { p.dab(-0.7, 0.75, 0.6, 0.4, pale(buff, 0.45), { soft: 0.6 }); p.band([[-0.95, -0.3], [-0.3, -0.5], [0.6, -0.3], [0.95, -0.05]], [0.1, 0.2, 0.18, 0.06], '#f3deb4', { soft: 0.06 }); p.band([[-0.9, -0.04], [-0.2, -0.02], [0.7, 0.18]], [0.12, 0.26, 0.12], deep, { soft: 0.12, a: 0.65 }); },
        wingCol: { ang: 12, cov: '#8f5e36', prim: '#84552f', sec: '#8a5a33', edge: '#c08a52', pbars: { n: 9, w: 3.2, col: deep, a: 0.75 }, sbars: { n: 7, w: 3.2, col: deep, a: 0.7 }, tbars: { n: 5, w: 3, col: deep, a: 0.6 }, cbars: { n: 3, w: 2.6, col: deep, a: 0.5 } },
        tailCol: { ang: -84, col: '#8a5a34', n: 6, fan: 5, bars: { n: 8, w: 3.6, col: deep } }, billCol: { col: '#6b4a34', low: '#c9925e', open: 0.7, len: 1.25 }, eyeCol: { r: 0.19 } });
    },
  },
  blackbird: {
    wash: { tint: '#7f9455', glow: [0.34, 0.4, 0.55] }, cam: { s: 1.06, x: 284, y: 340 },
    back(p) { thicket(p, ['#a99a76', '#8fa066', '#c79f86'], 14, { y1: 380 }); ground(p, () => 478, { col: '#5d6a38', turf: 42, n: 0 }); contact(p, 260, 490, 130, 16); },
    draw(p) {
      bird(p, { build: 'thrush', A: 32, col: '#2b2830', stand: true, perch: 484, tail: 0.86, tilt: 4, legCol: '#5a463c',
        body: (b) => { p.fill(b.strip(0.1, 0.9, 0.2, 1.2), '#3a3640', { soft: 24 }); streaks(p, b, { n: 60, len: 12, w: 3, col: '#565163', a: 0.35, v: [-0.8, 0.8] }); },
        wingCol: { cov: '#2f2c36', edge: '#565163', prim: '#221f27', sec: '#2a2731' }, tailCol: { ang: -14, col: '#232128', edge: '#4a4754', n: 6 }, billCol: { col: '#ef9d1f', low: '#d9821a' }, eyeCol: { iris: '#1a1210', ring: '#f0a52c' },
        face: () => p.part(p.chain([[-1.2, -1.0, 0.09], [-1.62, -0.6, 0.11], [-1.42, 0.1, 0.12], [-1.72, 0.7, 0.115], [-1.35, 1.3, 0.1], [-1.5, 1.75, 0.05]]), { col: '#c9806e', ink: 1.2, round: 1.2 }) });
    },
    front(p) { grass(p, -20, 520, 580, 86, 28, ['#6f8a45', '#8aa256', '#556f38'], { seed: 0.12 }); },
  },
  'song-thrush': {
    wash: { tint: '#9a9a5e' }, cam: { s: 1.08, x: 262, y: 344 },
    back(p) { thicket(p, ['#a99a76', '#8fa066', '#c79f86'], 14, { y1: 400 }); ground(p, () => 474, { col: '#6a5a3e', turf: 30, n: 0 }); contact(p, 270, 488, 120, 14); },
    draw(p) {
      const cream = '#f3e6c6', spot = '#3c2a1e';
      bird(p, { build: 'thrush', A: 50, col: '#92704a', stand: true, perch: 480, legCol: '#cfa084',
        body: (b) => { p.fill(b.strip(0.26, 1, 0.0, 1.3), cream, { soft: 14 }); p.fill(b.strip(0.36, 0.62, 0.05, 1.2), '#eac98a', { soft: 24, a: 0.6 }); spots(p, b, { u: [0.36, 0.88], v: [0.1, 1], rows: 11, cols: 7, r: 4.6, col: spot }); },
        head: () => { p.dab(-0.8, 0.62, 0.6, 0.4, cream, { soft: 0.4 }); p.band([[-0.85, 0.42], [-0.4, 0.7], [0.0, 1.1]], 0.12, spot, { soft: 0.05, a: 0.75 }); p.band([[-0.9, -0.28], [-0.2, -0.52], [0.5, -0.3]], 0.13, '#dcc08c', { soft: 0.06, a: 0.8 }); p.dab(0.2, 0.2, 0.45, 0.3, '#a5815a', { soft: 0.6 }); },
        wingCol: { cov: '#8d6b46', edge: '#b28f62', prim: '#6a5038', bar1: '#dcb67e', bar2: '#dcb67e', barL: 0.12 }, tailCol: { col: '#7c5d3b', edge: '#a5835a' }, billCol: { col: '#6b5038', low: '#c79a5c' }, eyeCol: { r: 0.2, ring: '#e0c796' } });
    },
    front(p) {
      p.part(p.blob([[24, 566], [40, 512], [96, 490], [170, 498], [206, 540], [196, 590], [30, 596]]), { col: '#a39a88', ink: 1.6, round: 1.1, marks: () => { for (let i = 0; i < 26; i++) p.dab(p.rnd.in(30, 200), p.rnd.in(500, 590), p.rnd.in(4, 16), p.rnd.in(3, 8), p.rnd.pick(['#7f7766', '#c2b9a4', '#8f8a70']), { a: 0.5 }); } });
      p.part(p.ell(104, 480, 26, 23), { col: '#d9a94c', ink: 1.3, round: 1.3, marks: () => { p.band([[84, 476], [100, 464], [126, 476], [122, 494], [104, 492], [100, 482]], 5, '#5a3420'); } });
      for (const [x, y, a] of [[52, 504, 20], [160, 498, -30], [190, 556, 60], [226, 560, 10]]) p.part(p.blob([[x - 11, y + 4, 1], [x - 4, y - 8], [x + 10, y - 4, 1], [x + 4, y + 7]]), { col: a > 15 ? '#e2bd66' : '#c98d5a', ink: 1.1, round: 1.2 });
      grass(p, 230, 520, 590, 60, 18);
    },
  },
  dunnock: {
    wash: { tint: '#8a8a5c', glow: [0.3, 0.45, 0.5] }, cam: { s: 1.2, x: 262, y: 376, flip: true },
    back(p) { hedgeBehind(p, 'summer', 130, { veil: 0.52 }); ground(p, (x) => 470 + Math.sin(x / 90) * 6, { col: '#6b5240', moss: 0.6 }); litter(p, -20, 520, 480, 590, 15); contact(p, 260, 484, 130, 16); },
    draw(p) {
      const grey = '#8b929b', deep = '#3b2a22';
      bird(p, { build: 'chat', A: 14, D: 0.72, L: 184, col: '#8a5f3e', stand: true, perch: 478, leg: 26, tilt: -10, neck: [-0.2, -0.17], legCol: '#b87c5a', wingW: 0.36, tail: 0.64, tailW: 0.19,
        body: (b) => { p.fill(b.strip(0.14, 0.66, 0.0, 1.3), grey, { soft: 14 }); p.fill(b.strip(0.66, 1, 0.5, 1.3), '#cfc8ba', { soft: 14 }); streaks(p, b, { u: [0.36, 0.96], v: [-1, -0.2], n: 64, len: 20, w: 5, col: deep, a: 0.65 }); streaks(p, b, { u: [0.58, 0.88], v: [0.2, 0.85], n: 26, len: 18, w: 4, col: '#7a523a', a: 0.7 }); },
        head: () => { p.dab(-0.2, 0.2, 1.3, 1.1, grey, { soft: 0.2 }); p.dab(0.1, -0.85, 1.0, 0.34, '#7b6250', { soft: 0.3 }); p.dab(0.3, 0.12, 0.44, 0.26, '#8a6448', { soft: 0.5 }); for (let i = 0; i < 16; i++) { const x = p.rnd.in(-0.7, 0.9); p.ink([[x, -0.8], [x + 0.22, -0.78 + x * 0.1]], 0.07, { col: '#4d392c', a: 0.6 }); } },
        wingCol: { ang: 4, cov: '#80563a', edge: '#b88a5e', prim: '#55392a', sec: '#5f4030', bar1: '#d9b588', barL: 0.12 }, tailCol: { ang: -4, col: '#6b4c36', edge: '#957154' }, billCol: '#2f2624', eyeCol: { iris: '#7d3c22', pupil: 0.6 } });
    },
    front(p) { litter(p, 330, 540, 540, 600, 4); leaf(p, 30, 560, -20, 70, '#6f8f4a', { kind: 'ivy', gloss: 0.2 }); },
  },
  whitethroat: {
    wash: { tint: '#a7ab78', glow: [0.4, 0.35, 0.5] }, cam: { s: 1.22, x: 262, y: 346 },
    back(p) { hedgeBehind(p, 'summer', 360, { veil: 0.46 }); twig(p, [[-40, 530, 9], [140, 490, 8], [300, 478, 7], [420, 440, 6], [540, 360, 4]], '#8a5a52', { thorns: 12 }); for (const [x, y, a, l] of [[60, 520, 100, 74], [430, 434, 70, 88], [470, 398, 20, 74]]) leaf(p, x, y, a, l, '#7c9450', { kind: 'bramble' }); blossom(p, 470, 490, 26, '#f6e6e8'); berry(p, 100, 566, 16, 'blackberry'); berry(p, 60, 580, 14, 'red'); },
    draw(p) {
      const grey = '#8f9499';
      bird(p, { build: 'warbler', A: 54, col: '#94826c', tilt: 24, neck: [-0.1, -0.32], tail: 0.86, legCol: '#c79068',
        body: (b) => { p.fill(b.strip(0.24, 1, 0.0, 1.3), '#f0e2d6', { soft: 12 }); p.fill(b.strip(0.4, 0.7, 0.2, 1.1), '#e6bfae', { soft: 24, a: 0.6 }); },
        head: () => { p.dab(0.2, -0.1, 1.4, 1.2, grey, { soft: 0.2 }); p.dab(-0.55, 0.82, 0.95, 0.52, '#fffdf6', { soft: 0.2 }); },
        wingCol: { cov: '#9a7350', greater: '#b9703c', sec: '#8a5a38', tert: '#5e4636', edge: '#d6924e', prim: '#5a4638', pedge: '#c9a27a' }, tailCol: { col: '#6b5848', outer: '#efe7d8', edge: '#9a8268' }, billCol: { col: '#5a4a44', low: '#d9a884', open: 0.8, len: 1.05 }, eyeCol: { iris: '#a3622c', pupil: 0.58, ring: '#e3ddd0', rw: 1.26 },
        face: () => { for (let i = 0; i < 9; i++) p.ink([[-0.5 + i * 0.14, -0.86 - Math.sin(i / 8 * 3.1) * 0.1], [-0.28 + i * 0.16, -1.24 + i * 0.05]], 0.09, { col: mix(grey, '#ffffff', i % 2 ? 0.2 : 0), ends: [1, 0.1] }); } });
    },
  },
  nightingale: {
    wash: { tint: '#6a5a48', glow: [0.35, 0.35, 0.5] }, cam: { s: 1.18, x: 268, y: 342, flip: true },
    back(p) { hedgeBehind(p, 'spring', 210, { veil: 0.5, tone: '#7a4a58' }); twig(p, [[-40, 470, 6], [120, 480, 8], [320, 476, 9], [540, 500, 11]], '#5d473c', { thorns: 8 }); for (const [x, y, a, l] of [[60, 474, 210, 60], [100, 478, 140, 56], [410, 484, -70, 66], [452, 490, 20, 60]]) leaf(p, x, y, a, l, '#74803f', { kind: 'hawthorn' }); for (const [x, y] of [[52, 446], [84, 430], [448, 446], [474, 470]]) blossom(p, x, y, 18, '#fbf0e2'); },
    draw(p) {
      bird(p, { build: 'chat', A: 50, D: 0.84, L: 184, col: '#a3683c', tilt: 32, neck: [-0.1, -0.35], tail: 0.8, legCol: '#b88466',
        body: (b) => { p.fill(b.strip(0.26, 1, 0.05, 1.3), '#e3d0b4', { soft: 18 }); p.fill(b.strip(0.42, 0.68, 0.1, 1.1), '#c7a683', { soft: 26, a: 0.6 }); },
        head: () => { p.dab(-0.5, 0.85, 0.9, 0.46, '#efe2cb', { soft: 0.3 }); },
        wingCol: { cov: '#99603a', edge: '#c78c58', prim: '#774a2c' }, tailCol: { ang: -8, col: '#b8562a', edge: '#dd8248', n: 6, fan: 4 }, billCol: { col: '#5f4638', low: '#d9a27e', open: 1, len: 1.05, gape: '#f0a04c' }, eyeCol: { r: 0.21, ring: '#c9a478', rw: 1.26 } });
    },
  },
  redstart: {
    wash: { tint: '#8f9a66' }, cam: { s: 1.2, x: 266, y: 344 },
    back(p) { bower(p, ['#8a8a58', '#a88a62', '#6f7f4c']); twig(p, [[-60, 540, 16], [110, 500, 15], [300, 490, 13], [420, 470, 10], [560, 400, 6]], '#8a7a68', { bark: 2, lichen: 16 }); twig(p, [[120, 500, 8], [96, 440, 5], [50, 400, 3]], '#8a7a68'); spray(p, 440, 464, 60, 90, { kind: 'oak', col: '#8a9a48', n: 3 }); spray(p, 40, 530, 100, 80, { kind: 'oak', col: '#8a9a48', n: 3 }); },
    draw(p) {
      const org = '#dd6a2e', slate = '#7f8fa4', black = '#231e22', red = '#cf5524';
      bird(p, { build: 'chat', A: 58, D: 0.8, L: 178, col: slate, tail: 0.84, tilt: 6, legCol: '#2f2826',
        body: (b) => { p.fill(b.strip(0.24, 0.8, -0.05, 1.3), org, { soft: 10 }); p.fill(b.strip(0.72, 1, 0.05, 1.3), '#ecc8a4', { soft: 18 }); p.fill(b.strip(0.9, 1, -1.3, 0.2), red, { soft: 8 }); },
        head: () => { p.dab(-0.5, 0.42, 0.9, 0.86, black, { soft: 0.1 }); p.dab(0.12, 0.2, 0.42, 0.42, black, { soft: 0.12 }); p.band([[-0.98, -0.34], [-0.5, -0.66], [0.15, -0.62]], [0.2, 0.3, 0.08], '#f6f1e6', { soft: 0.05 }); },
        wingCol: { lesser: slate, cov: '#6a5a50', edge: '#a88a6c', prim: '#4a3c34' }, tailCol: { ang: -10, col: red, n: 6, fan: 7, edge: '#f08a4a' }, billCol: '#262022', eyeCol: { r: 0.17 } });
    },
  },
  chiffchaff: {
    wash: { tint: '#b3c07c' }, cam: { s: 1.26, x: 252, y: 350 },
    back(p) { thicket(p, ['#a8c080', '#c4cc8c', '#8fae70'], 16, { a: 0.4 }); twig(p, [[-60, 520, 8], [120, 494, 8], [320, 486, 7], [560, 420, 4]], '#8a7a4c'); for (const [x, y, a] of [[60, 506, -110], [110, 496, -60], [392, 474, -120], [440, 460, -70], [484, 446, -100]]) catkin(p, x, y, a, 46); twig(p, [[-40, 170, 4], [60, 214, 3], [104, 230, 1.6]], '#8a7a4c'); catkin(p, 60, 220, 70, 40); },
    draw(p) {
      const ol = '#8a8a56';
      bird(p, { build: 'warbler', A: 40, L: 172, D: 0.72, col: ol, tilt: 18, neck: [-0.18, -0.29], legCol: '#3a302c', foot: 0.9,
        body: (b) => { p.fill(b.strip(0.24, 1, 0.05, 1.3), '#ece4c0', { soft: 16 }); p.fill(b.strip(0.4, 0.62, 0.2, 1.1), '#d8cf96', { soft: 22, a: 0.7 }); },
        head: () => { p.dab(-0.5, 0.7, 0.9, 0.5, '#efe7c4', { soft: 0.3 }); p.band([[-0.96, -0.3], [-0.3, -0.42], [0.5, -0.26]], [0.12, 0.16, 0.08], '#eee4b4', { soft: 0.05 }); p.band([[-0.96, -0.02], [-0.4, -0.08], [0.4, 0.04]], 0.12, '#5a5836', { soft: 0.06, a: 0.75 }); },
        wingCol: { cov: '#7f7f4c', edge: '#b3b06c', prim: '#5a5540', sec: '#66624a' }, tailCol: { ang: 6, col: '#6a6648', edge: '#a3a066', notch: 0.12 }, billCol: { col: '#4a3c30', low: '#a88a5c', open: 0.35 }, eyeCol: { r: 0.18, ring: '#e0d8a8', rw: 1.26 } });
    },
    front(p) { p.at(66, 250, { r: -20 }, () => { for (const s of [-1, 1]) p.fill(p.ell(3 * s, -6, 3.4, 8, s * 35), '#ffffff', { a: 0.75 }); p.dab(0, 0, 2.6, 5, '#2a2422', { soft: 0.1 }); for (let i = 0; i < 6; i++) p.ink([[0, -2 + i * 1.4], [(i % 2 ? 9 : -9), i * 3.4]], 0.8); }); },
  },
  waxwing: {
    wash: { tint: '#c9c4a0', sky: 2 }, cam: { s: 1.18, x: 254, y: 336, flip: true },
    back(p) { twig(p, [[-60, 440, 7], [110, 480, 9], [320, 488, 10], [560, 470, 11]], '#6a5048', { lichen: 6 }); for (const [x, y, a, l, n] of [[60, 460, 120, 90, 4], [130, 484, 80, 70, 3], [400, 482, 70, 90, 4], [470, 476, 40, 80, 4]]) spray(p, x, y, a, l, { kind: 'plain', cols: ['#c98a3a', '#b5652f', '#a8983c'], fruit: 'red', fr: 12, fn: 3, n, size: 44 }); },
    draw(p) {
      const fawn = '#c09a80', black = '#221a1e', yel = '#f4c826';
      bird(p, { build: 'chat', A: 54, D: 0.9, L: 184, H: 0.27, neck: [-0.11, -0.32], col: fawn, tail: 0.52, tailW: 0.26, legCol: '#3a2e2c', bill: 'chat',
        body: (b) => { p.fill(b.strip(0.24, 0.66, 0, 1.2), '#cda48c', { soft: 20 }); p.fill(b.strip(0.62, 1, 0.1, 1.3), '#b9aa9c', { soft: 18 }); p.fill(b.strip(0.9, 1, 0, 1.3), '#a5502c', { soft: 10 }); p.fill(b.strip(0.88, 1, -1.3, -0.1), '#9c9a98', { soft: 8 }); },
        head: () => { p.dab(-0.2, -0.3, 1.2, 0.8, '#cb8f6c', { soft: 0.4 }); p.dab(-0.66, 0.66, 0.4, 0.34, black, { soft: 0.1, rot: 20 }); p.band([[-0.98, 0.3], [-0.6, 0.36], [-0.2, 0.22]], 0.1, '#fbf6ea', { soft: 0.03 }); p.blobFill([[-1.1, -0.08], [-0.8, -0.34], [-0.4, -0.38], [0.1, -0.34], [0.66, -0.42], [0.2, -0.1], [-0.3, 0.06], [-0.7, 0.12], [-1.1, 0.14]], black, { soft: 0.04 }); },
        mid: (f) => { const [x, y] = f.head, H = f.H; p.at(x, y, { s: H }, () => { p.part(p.blob([[-0.6, -0.76], [-0.2, -1.02], [0.4, -1.12], [1.1, -1.24], [1.75, -1.12, 1], [1.4, -0.78], [1.0, -0.42], [0.5, -0.5], [0, -0.66]]), { col: '#c98d6c', ink: 1.3, shadow: 0, melt: [[-0.5, -0.5, 0.42], [-0.05, -0.42, 0.62], [0.55, -0.26, 0.62], [1.05, -0.1, 0.5]], fur: { len: 0.34, w: 0.075, gap: 0.075, flow: -12, vary: 0.1, wild: 0.12 }, R: 0.7 }); }); },
        wingCol: { lesser: '#a88a76', cov: '#a08470', greater: '#7a6a62', bar1: '#f6f0e4', barL: 0.18, sec: '#6e6a70', tert: '#8a7a72', prim: '#2a262c', edge: '#8f8a8c', pedge: yel, stip: { col: '#d92f22', l: 0.09 }, ptip: { col: '#f6f0e2', l: 0.07 } }, tailCol: { col: '#5f5a62', n: 6, fan: 4, tipCol: yel, tipL: 0.2, notch: 0, edge: '#7f7a82' }, billCol: { col: '#2c2628', open: 0.5 }, eyeCol: { r: 0.16 },
        face: () => { p.at(-1.42, 0.1, {}, () => { p.part(p.ell(0, 0, 0.27, 0.27), { col: '#c22f22', ink: 1.1, round: 1.3 }); p.dab(-0.09, -0.1, 0.07, 0.05, '#fff', { soft: 0.2 }); }); } });
    },
  },
  blackcap: {
    wash: { tint: '#a8b86c' }, cam: { s: 1.26, x: 248, y: 346 },
    back(p) { bower(p, ['#7f9a56', '#a8b46c', '#66824a', '#94a860']); twig(p, [[-60, 470, 10], [140, 490, 9], [330, 486, 9], [560, 500, 10]], '#6a5c48'); for (const [x, y, a, l, n] of [[70, 480, 130, 100, 4], [400, 488, 60, 90, 4], [450, 492, -40, 100, 4]]) spray(p, x, y, a, l, { kind: 'ivy', col: '#5f7f44', size: 54, fruit: 'ivy', fr: 8, fn: 4, n }); },
    draw(p) {
      const grey = '#9c9c94';
      bird(p, { build: 'warbler', A: 36, L: 178, D: 0.78, H: 0.265, col: '#8a8674', tilt: -26, neck: [-0.24, -0.2], legCol: '#5a5a62',
        body: (b) => { p.fill(b.strip(0.2, 1, 0.05, 1.3), '#cfcabc', { soft: 16 }); p.fill(b.strip(0.3, 0.6, 0.0, 1.1), '#b3b2aa', { soft: 20 }); },
        head: () => { p.dab(0, 0.2, 1.4, 1.2, grey, { soft: 0.2 }); p.blobFill([[-1.25, 0.02], [-0.6, -0.14], [0, -0.22], [0.8, -0.2], [1.02, -0.5], [0.4, -1.3], [-0.6, -1.3], [-1.2, -0.7]], '#17141a', { soft: 0.03 }); p.dab(-0.2, -0.78, 0.5, 0.12, '#4a4656', { soft: 0.1, a: 0.7 }); },
        wingCol: { cov: '#827d6a', edge: '#aaa48c', prim: '#57523f', sec: '#66614e' }, tailCol: { col: '#5f5a4a', edge: '#8f8a72' }, billCol: { col: '#4a4850', low: '#8a8c94' }, eyeCol: { r: 0.18, ring: '#b3b0a8', rw: 1.22 },
        face: () => { p.at(-1.5, 0.12, {}, () => { p.part(p.ell(0, 0, 0.25, 0.26), { col: '#2c2a34', ink: 1.1, round: 1.3 }); p.dab(-0.08, -0.1, 0.06, 0.05, '#e6ecf6', { soft: 0.2 }); }); } });
    },
  },
  redwing: {
    wash: { tint: '#7a5a3c' }, cam: { s: 1.12, x: 260, y: 342 },
    back(p) { hedgeBehind(p, 'autumn', 300, { veil: 0.4 }); twig(p, [[-60, 510, 12], [130, 488, 12], [330, 488, 11], [560, 440, 8]], '#5a453c', { thorns: 10, lichen: 6 }); spray(p, 90, 492, 200, 110, { fruit: 'haw', fr: 12, fn: 2, n: 5, cols: ['#a8783a', '#8f7a3a'] }); spray(p, 390, 476, 20, 120, { fruit: 'haw', fr: 12, fn: 3, n: 5, cols: ['#a8783a', '#8f7a3a'] }); spray(p, 450, 466, -50, 90, { fruit: 'haw', fr: 12, fn: 2, n: 4, cols: ['#a8783a', '#8f7a3a'] }); },
    draw(p) {
      const cream = '#f2e4c2', spot = '#46301f', rust = '#b8482a';
      bird(p, { build: 'thrush', A: 44, col: '#7a5a42', leg: 22, tilt: -4, tail: 0.6, legCol: '#c99a78',
        body: (b) => { p.fill(b.strip(0.24, 1, 0.0, 1.3), cream, { soft: 12 }); streaks(p, b, { u: [0.32, 0.74], v: [0.12, 1.0], n: 76, len: 15, w: 5, col: spot, a: 0.85 }); p.fill(b.strip(0.52, 0.8, 0.12, 0.56), rust, { soft: 9 }); },
        head: () => { p.dab(-0.7, 0.75, 0.75, 0.42, cream, { soft: 0.25 }); p.band([[-0.98, -0.24], [-0.3, -0.52], [0.5, -0.44], [0.98, -0.1]], [0.16, 0.26, 0.22, 0.1], '#f7ecc9', { soft: 0.04 }); p.band([[-0.9, 0.36], [-0.3, 0.42], [0.4, 0.34]], 0.16, '#efdfb8', { soft: 0.06 }); p.band([[-0.86, 0.5], [-0.4, 0.8], [-0.1, 1.15]], 0.13, spot, { soft: 0.04 }); p.dab(0.1, 0.06, 0.55, 0.2, '#4e3626', { soft: 0.2 }); },
        wingCol: { cov: '#7a5a42', edge: '#ab8762', prim: '#54402f', bar1: '#cba982', barL: 0.1 }, tailCol: { col: '#5f4735', edge: '#8a6a4e' }, billCol: { col: '#4a3a2e', low: '#e6b24a' }, eyeCol: { r: 0.18 } });
    },
  },
  fieldfare: {
    wash: { tint: '#6f6a44' }, cam: { s: 1.08, x: 264, y: 348, flip: true },
    back(p) { thicket(p, ['#7a5a54', '#94685a', '#6f6a44'], 14, { y1: 380, a: 0.35 }); ground(p, () => 470, { col: '#6a6a3a', turf: 46, n: 0 }); contact(p, 270, 486, 130, 16); litter(p, 0, 500, 486, 580, 7, ['#a5642f', '#c08a3e', '#8f6a3f'], ['plain']); },
    draw(p) {
      const grey = '#8f9baa', chest = '#7d4630', cream = '#f1e2c4', spot = '#33241c';
      bird(p, { build: 'thrush', A: 46, L: 204, col: chest, stand: true, perch: 480, tilt: 6, legCol: '#5a4036',
        body: (b) => { p.fill(b.strip(0.22, 1, 0.0, 1.3), '#f3ebdb', { soft: 12 }); p.fill(b.strip(0.26, 0.62, -0.04, 1.3), '#e6a650', { soft: 14 }); p.fill(b.strip(0.8, 1, -1.3, -0.1), grey, { soft: 8 }); streaks(p, b, { u: [0.32, 0.5], v: [0.15, 1.05], n: 34, len: 12, w: 4, col: spot, a: 0.8 }); spots(p, b, { u: [0.5, 0.84], v: [0.16, 0.86], rows: 7, cols: 5, r: 4.8, col: spot }); },
        head: () => { p.dab(0.15, -0.05, 1.4, 1.3, grey, { soft: 0.12 }); p.dab(-0.62, 0.86, 0.6, 0.4, cream, { soft: 0.25 }); p.dab(-0.78, -0.04, 0.36, 0.2, '#2e2a30', { soft: 0.2 }); p.band([[-0.3, -0.46], [0.3, -0.5]], 0.1, '#d3d8dc', { soft: 0.06, a: 0.7 }); for (let i = 0; i < 16; i++) { const x = p.rnd.in(-0.6, 0.7); p.ink([[x, p.rnd.in(-0.95, -0.7)], [x + 0.24, p.rnd.in(-0.9, -0.66)]], 0.07, { col: '#4c5260', a: 0.6 }); } },
        wingCol: { lesser: chest, cov: '#824a32', greater: '#7a4a34', edge: '#a88a74', sec: '#5a4438', tert: '#6a4636', prim: '#3a2f2c' }, tailCol: { col: '#28242a', edge: '#4a464e' }, billCol: { col: '#efb13a', tip: '#3a2e28' }, eyeCol: { r: 0.18 } });
    },
    front(p) { for (const [x, y, r, bite] of [[106, 512, 40, 1], [186, 556, 34, 0], [420, 540, 36, 0]]) apple(p, x, y, r, bite); grass(p, -40, 540, 600, 74, 22, ['#7a8a45', '#94984e', '#5f6f38']); },
  },
};

/** Pussy-willow, gold with pollen. */
export function catkin(p, x, y, ang, len) { p.at(x, y, { r: ang }, () => { p.part(p.blob([[0, 0], [len * 0.3, -len * 0.26], [len * 0.8, -len * 0.24], [len, 0], [len * 0.8, len * 0.24], [len * 0.3, len * 0.26]]), { col: '#d9cf94', ink: 1, round: 1.1, fur: { len: 7, w: 1.4, gap: 2.4, flow: 0, wild: 0.6 } }); for (let i = 0; i < 34; i++) { const X = p.rnd.in(0.1, 1) * len, Y = p.rnd.in(-0.3, 0.3) * len; p.ink([[X, Y * 0.8], [X + 4, Y * 1.2]], 0.8, { col: '#b8a84c' }); p.dab(X + 4, Y * 1.25, 2.2, 2, '#f6d63c', { soft: 0.1 }); } p.part(p.ell(2, 0, len * 0.14, len * 0.16), { col: '#7a5236', ink: 0.8, shadow: 0 }); }); }
/** A windfall apple, pecked or whole. */
export function apple(p, x, y, r, bite) { contact(p, x, y + r * 0.9, r * 1.1, r * 0.2); p.part(p.blob([[x - r * 0.1, y - r * 0.86], [x + r * 0.62, y - r * 0.82], [x + r, y], [x + r * 0.62, y + r * 0.88], [x, y + r * 0.9], [x - r * 0.66, y + r * 0.86], [x - r, y - r * 0.02], [x - r * 0.62, y - r * 0.84]]), { col: '#d0a63c', ink: 1.5, round: 1.2, marks: () => { p.dab(x - r * 0.5, y - r * 0.1, r * 0.62, r * 0.8, '#c4482a', { soft: 0.9 }); streaksOn(p, x, y, r); if (bite) { p.dab(x + r * 0.28, y - r * 0.02, r * 0.46, r * 0.4, '#8a5a2c', { soft: 0.12 }); p.dab(x + r * 0.3, y + r * 0.02, r * 0.38, r * 0.32, '#f3e2b4', { soft: 0.15 }); } } }); p.ink([[x, y - r * 0.78], [x + r * 0.1, y - r * 1.2]], 3, { col: '#5a4030', a: 1, ends: [1, 0.8] }); p.dab(x - r * 0.4, y - r * 0.5, r * 0.16, r * 0.1, '#fff6e6', { a: 0.8, soft: 0.4, rot: -30 }); }
const streaksOn = (p, x, y, r) => { for (let i = 0; i < 14; i++) { const u = p.rnd.in(-0.9, 0.5); p.ink([[x + u * r * 0.6, y - r * 0.8], [x + u * r, y], [x + u * r * 0.7, y + r * 0.8]], 1.6, { col: '#b33a24', a: 0.4 }); } };
