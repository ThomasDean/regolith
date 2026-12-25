// Hawks, falcons, kite, buzzard, owls and shrikes.
import { DOWN, bars, bird, dark, feather, flyer, mix, openWing, spots, streaks, tail } from '../anatomy.js';
import { hedgeBehind } from '../scenes.js';
import { berry, bower, grass, leaf, spray, thicket, trunk, twig } from '../nature.js';

const ROSE = ['#a88a62', '#8a9a5c', '#c09a78', '#748a50'], AMBER = ['#8a5a48', '#a8683c', '#7a6040', '#b98a48'], HEDGE = ['#8fa066', '#a8b078', '#7f9460', '#b9b07c'];
/** Far fields and hedges, soft and low, for birds seen against the sky. */
const country = (p, y, cols) => { const c = p.cx; cols.forEach((col, i) => { const Y = y + i * 34; p.fill(p.blob([[-160, Y + 10], [40, Y - 6 + i * 4], [220, Y + 6], [400, Y - 10 + i * 5], [680, Y + 8], [680, 760, 1], [-160, 760, 1]]), col, { soft: 1.4 }); for (let j = 0; j < 26; j++) { const x = -60 + j * 24 + p.rnd.in(-8, 8), h = p.rnd.in(5, 15) + i * 3; p.dab(x, Y + p.rnd.in(-4, 6), h * 1.2, h * 0.8, dark(col, 0.24), { soft: 0.4, a: 0.6 }); } }); c.globalAlpha = 1; };

/** An owl's face, full on. r is the radius of the head. The feathers fan out from each eye. */
export function owlFace(p, x, y, r, kind, { tilt = 0 } = {}) {
  p.at(x, y, { s: r, r: tilt }, () => {
    const px = 1 / p.k, both = (fn) => { for (const s of [-1, 1]) p.at(0, 0, { sx: s }, () => fn(s)); };
    const q = {
      barn: { disc: '#fbf4e8', eye: '#1c1210', ex: 0.36, ey: -0.04, er: 0.13 },
      tawny: { disc: '#cdb08a', eye: '#1c1210', ex: 0.35, ey: -0.02, er: 0.165 },
      little: { disc: '#a88c6c', eye: '#f6cc2c', ex: 0.35, ey: 0.0, er: 0.165 },
      eared: { disc: '#dc9a50', eye: '#f28f22', ex: 0.34, ey: 0.02, er: 0.155 },
    }[kind], { ex, ey } = q, E = [p.pt([-ex, ey]), p.pt([ex, ey])];
    const fan = (X, Y) => { const d = E.map((e) => Math.hypot(X - e[0], Y - e[1])), i = d[0] < d[1] ? 0 : 1; return [Math.atan2(Y - E[i][1], X - E[i][0]), d[i], 0]; };
    const fur = { len: 0.2, w: 0.05, gap: 0.05, flow: fan, tip: 'round', vary: 0.07, wild: 0.16, swirl: 0.2, alpha: 0.9, shuffle: 4 };
    if (kind === 'barn') {
      const heart = (s) => p.blob([[0, -0.62 * s], [0.34 * s, -0.86 * s], [0.78 * s, -0.56 * s], [0.84 * s, -0.02], [0.52 * s, 0.56 * s], [0, 0.98 * s], [-0.52 * s, 0.56 * s], [-0.84 * s, -0.02], [-0.78 * s, -0.56 * s], [-0.34 * s, -0.86 * s]]);
      p.part(heart(1.09), { col: '#b8742f', ink: 1.6, round: 0.7, shadow: 0.2, fur: { ...fur, len: 0.12 } });
      p.part(heart(0.96), { col: q.disc, ink: 0.7, inkA: 0.4, round: -0.32, shadow: 0, rim: 0, fur: { ...fur, len: 0.15, alpha: 0.6, neat: 1 }, marks: () => both(() => p.dab(0.24, 0.1, 0.12, 0.15, '#c08a50', { a: 0.6, soft: 0.8, rot: 24 })) });
      p.part(p.blob([[0, -0.52], [0.1, -0.1], [0.12, 0.3], [0, 0.44], [-0.12, 0.3], [-0.1, -0.1]]), { col: '#fffaf0', ink: 0, shadow: 0.12, round: 0.8, rim: 0, melt: [[0, -0.52, 0.3]] });
      p.flat(p.blob([[-0.07, 0.24], [0.07, 0.24], [0.06, 0.42], [0, 0.54, 1], [-0.06, 0.42]]), '#e8c9b0', { w: px });
    } else {
      const w = '#fdf6e6', deep = '#33211a', O = kind === 'little' ? [[0, -0.52], [0.42, -0.56], [0.84, -0.32], [0.94, 0.06], [0.74, 0.5], [0.32, 0.7], [0, 0.66]] : [[0, -0.58], [0.36, -0.78], [0.76, -0.56], [0.94, -0.02], [0.78, 0.5], [0.36, 0.84], [0, 0.78]];
      p.part(p.blob([...O, ...O.slice(1, -1).reverse().map(([a, b]) => [-a, b])]), { col: q.disc, ink: 0, round: -0.22, shadow: 0, rim: 0, fur, marks: () => both(() => {
        if (kind === 'tawny') {
          for (const d of [0.32, 0.42, 0.52]) for (let i = 0; i < 30; i++) { const A = (-100 + i * 8) * Math.PI / 180; p.dab(ex + Math.cos(A) * d, ey + Math.sin(A) * d, 0.035, 0.018, '#7f5c40', { a: 0.6, rot: (A * 180) / Math.PI + 90, soft: 0.3 }); }
          p.dab(ex, ey, 0.27, 0.27, '#94583e', { soft: 0.5, a: 0.75 }); p.dab(0, -0.5, 0.12, 0.34, '#6a4029', { soft: 0.3 });
          p.band([[0.07, 0.34], [0.09, -0.02], [0.17, -0.36], [0.36, -0.66]], [0.1, 0.13, 0.13, 0.06], w, { soft: 0.03 }); p.band([[0.1, 0.36], [0.22, 0.56], [0.4, 0.68]], [0.13, 0.12, 0.05], w, { soft: 0.04 });
          p.band([O[1], O[2], O[3], O[4], O[5]], 0.13, deep, { soft: 0.05, a: 0.85 });
        } else if (kind === 'eared') {
          p.dab(ex + 0.2, ey, 0.4, 0.6, '#e8a85c', { soft: 0.6, a: 0.7 }); p.band([[0.2, -0.36], [0.24, -0.1], [0.22, 0.14], [0.26, 0.4]], [0.1, 0.24, 0.26, 0.08], deep, { soft: 0.06, a: 0.92 });
          p.band([[0.05, 0.26], [0.06, -0.08], [0.14, -0.4], [0.34, -0.7]], [0.09, 0.13, 0.17, 0.08], w, { soft: 0.03 }); p.band([[0.08, 0.34], [0.18, 0.54], [0.36, 0.7]], [0.13, 0.14, 0.05], w, { soft: 0.04 });
          p.band([O[1], O[2], O[3], O[4], O[5]], 0.12, deep, { soft: 0.03 });
        } else {
          p.dab(ex, ey, 0.32, 0.3, '#5f4632', { soft: 0.35, a: 0.9 }); for (let i = 0; i < 30; i++) p.dab(p.rnd.in(0.45, 0.9), p.rnd.in(-0.4, 0.45), 0.035, 0.03, w, { a: 0.75, soft: 0.2 });
          p.band([[0.06, 0.2], [0.08, -0.12], [0.24, -0.33], [0.56, -0.4], [0.8, -0.28]], [0.1, 0.15, 0.19, 0.14, 0.04], w, { soft: 0.03 }); p.band([[0.1, 0.36], [0.34, 0.42], [0.68, 0.28]], [0.16, 0.19, 0.05], w, { soft: 0.04 }); p.band([[0.02, 0.6], [0.3, 0.6], [0.6, 0.48]], 0.09, '#5f4632', { soft: 0.05 });
        }
      }) });
      p.flat(p.blob([[-0.085, 0.06], [0.085, 0.06], [0.09, 0.28], [0, 0.48, 1], [-0.09, 0.28]]), kind === 'little' ? '#cfcf8e' : kind === 'tawny' ? '#dccd90' : '#4a403c', { w: 1.2 * px });
      for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1; p.ink([[s * 0.07, 0.02 + i * 0.012], [s * 0.13, 0.16 + i * 0.016], [s * 0.15, 0.3 + i * 0.012]], 0.035, { col: '#f6ecd6', a: 0.9 }); }
    }
    both(() => p.eye(ex, ey, q.er, { iris: q.eye, pupil: kind === 'tawny' ? 0.74 : kind === 'barn' ? 0.7 : 0.52, ring: { tawny: '#7a3f30', barn: '#d9a88a', little: '#2a1c16', eared: '#2a1c16' }[kind], rw: 1.3 }));
    if (kind !== 'barn') both(() => p.ink([[ex - q.er * 1.35, ey - q.er * (kind === 'little' ? 0.45 : 0.75)], [ex, ey - q.er * 1.22], [ex + q.er * 1.3, ey - q.er * 0.62]], kind === 'little' ? 0.075 : 0.05, { col: '#1c1210', a: 0.9 }));
  });
}
/** Feathered toes over a perch. */
const owlToes = (p, x, y, col, s = 1) => { for (const d of [-15, -3, 10]) { p.part(p.chain([[x + d * s * 0.6, y - 12 * s, 6.5 * s], [x + d * s, y, 6.6 * s], [x + d * 1.15 * s, y + 9 * s, 5 * s]]), { col, ink: 1, round: 0.8, shadow: 0.2, fur: { len: 6, w: 2, gap: 2.6, flow: 90 } }); p.ink([[x + d * 1.15 * s, y + 11 * s], [x + d * 1.25 * s, y + 21 * s]], 3 * s, { col: '#241c1c', a: 1, ends: [1, 0] }); } };

export const hunters = {
  sparrowhawk: {
    wash: { tint: '#a99a7c' }, cam: { s: 1.08, x: 262, y: 340 },
    back(p) { bower(p, ROSE, 60); twig(p, [[-60, 480, 13], [130, 500, 15], [330, 498, 14], [560, 516, 12]], '#6e5a4a', { bark: 2, lichen: 10, thorns: 6 }); spray(p, 60, 486, 215, 110, { fruit: 'haw', fr: 10, fn: 2, n: 5 }); spray(p, 410, 500, -40, 100, { fruit: 'haw', fr: 10, fn: 2, n: 4 }); },
    draw(p) {
      const slate = '#6b7a8e', org = '#c4703c';
      bird(p, { build: 'hawk', A: 70, tail: 0.68, col: slate, fur: { len: 9, w: 3, gap: 2.9, wild: 0.12, swirl: 0.2 }, tilt: -8, perch: 490, legCol: '#e6b62c', x: 252, thigh: '#ecd2b0',
        body: (b) => { p.fill(b.strip(0.2, 1, -0.05, 1.3), '#f4e8d6', { soft: 12 }); p.fill(b.strip(0.26, 0.5, 0.35, 1.2), '#dda06c', { soft: 20, a: 0.6 }); bars(p, b, { u: [0.34, 0.94], v: [-0.05, 1.05], n: 15, w: 6, col: org, a: 0.95, wave: 0.005 }); p.fill(b.strip(0.9, 1, 0.1, 1.3), '#fbf6ec', { soft: 9 }); },
        head: () => { p.dab(-0.42, 0.42, 0.82, 0.52, '#cf7a46', { soft: 0.2 }); p.dab(-0.66, 0.84, 0.5, 0.26, '#f4e4cc', { soft: 0.3 }); p.dab(-0.1, -0.5, 1.2, 0.66, '#5f6d82', { soft: 0.2 }); p.band([[-0.7, -0.42], [-0.2, -0.52]], 0.07, '#d9dde2', { soft: 0.05 }); },
        wingCol: { cov: '#64728a', edge: '#8a98ac', prim: '#4c5668', sec: '#5a6880' }, tailCol: { ang: 6, col: '#8f97a3', edge: '#a9b1bc', n: 5, fan: 2.4, notch: 0, blunt: 0.95, bars: { n: 4, w: 13, col: '#4a5262', from: 0.24, to: 0.92, slant: 0, a: 0.9 } }, billCol: { col: '#3f4450', low: '#4c5260' }, eyeCol: { iris: '#f2a01e', pupil: 0.45, r: 0.2, rw: 1.24, at: [-0.36, -0.12], ring: '#e8c02c' },
        face: () => { p.dab(-0.93, -0.12, 0.1, 0.12, '#dcb83c', { soft: 0.1 }); p.ink([[-0.8, -0.44], [-0.3, -0.42], [0.0, -0.22]], 0.13, { col: '#3a4354', a: 0.95 }); } });
    },
  },
  'great-grey-shrike': {
    wash: { tint: '#c9c4b4', sky: 1 }, cam: { s: 1.16, x: 268, y: 338, flip: true },
    back(p) { twig(p, [[240, 700, 9], [262, 580, 7], [246, 488, 5]], '#5f4a42', { thorns: 7 }); twig(p, [[262, 580, 5], [350, 500, 3.4], [430, 440, 1.6]], '#5f4a42', { thorns: 4 }); twig(p, [[254, 630, 5], [150, 560, 3.6], [70, 520, 1.8]], '#5f4a42', { thorns: 5 }); for (const [x, y] of [[390, 492], [420, 474], [110, 566], [84, 546], [330, 540]]) { p.ink([[x, y - 20], [x, y - 6]], 1.6); berry(p, x, y, 10); } for (const [x, y, a] of [[350, 500, 200], [150, 560, 40]]) leaf(p, x, y, a, 40, '#a5703a', { kind: 'hawthorn' }); },
    draw(p) {
      const grey = '#a9b4c0', black = '#1f1c22', w = '#fbf8f0';
      bird(p, { build: 'shrike', A: 60, L: 192, col: grey, perch: 484, legs: [-0.06, 0.06], leg: 12, tail: 0.94, tilt: 2, legCol: '#3a3436',
        body: (b) => { p.fill(b.strip(0.2, 1, -0.05, 1.3), w, { soft: 12 }); p.fill(b.strip(0.36, 0.44, -0.7, 0.0), '#dfe4e8', { soft: 10 }); },
        head: () => { p.dab(-0.4, 0.66, 0.9, 0.5, w, { soft: 0.12 }); p.blobFill([[-1.1, -0.06], [-0.7, -0.26], [-0.2, -0.34], [0.4, -0.22], [0.86, 0.14], [0.4, 0.26], [-0.3, 0.22], [-1.1, 0.24]], black, { soft: 0.04 }); p.band([[-0.98, -0.26], [-0.3, -0.48], [0.4, -0.34]], 0.09, w, { soft: 0.03 }); },
        wingCol: { lesser: grey, cov: black, greater: '#262229', sec: '#262229', tert: '#262229', edge: '#3f3a46', prim: '#262229', plain: true, stip: { col: w, l: 0.1 }, flash: { x0: 0.38, x1: 0.47, y: 0.16, col: w } }, tailCol: { col: '#221e26', outer: w, edge: '#3f3a46', grad: 0.16, notch: 0, n: 6, fan: 3 }, billCol: { col: '#2a262c', tip: '#121014' }, eyeCol: { r: 0.16, iris: '#241512' } });
    },
  },
  'red-backed-shrike': {
    wash: { tint: '#b3c08c' }, cam: { s: 1.2, x: 262, y: 332 },
    back(p) { bower(p, HEDGE, 60); twig(p, [[-60, 540, 9], [130, 500, 9], [330, 488, 8], [560, 430, 5]], '#5f4c42', { thorns: 9 }); twig(p, [[110, 504, 6], [96, 420, 4.6], [70, 350, 3]], '#5f4c42', { thorns: 3 }); p.ink([[94, 418], [130, 398], [158, 392]], 5, { col: '#4a3a34', a: 1, ends: [1, 0] }); spray(p, 420, 466, 30, 100, { n: 4 }); spray(p, 40, 520, 190, 80, { n: 3 }); spray(p, 70, 352, -120, 60, { n: 2 }); },
    draw(p) {
      const grey = '#93a1b4', rust = '#a5542e', black = '#1f1b20', pink = '#e6b9a6';
      bird(p, { build: 'shrike', A: 54, L: 182, col: rust, tilt: -4, tail: 0.88, x: 262, legCol: '#3a3234',
        body: (b) => { p.fill(b.strip(0.2, 1, -0.05, 1.3), pink, { soft: 12 }); p.fill(b.strip(0.2, 0.38, -1.3, -0.05), grey, { soft: 8 }); p.fill(b.strip(0.84, 1, -1.3, -0.1), grey, { soft: 8 }); p.fill(b.strip(0.84, 1, 0.1, 1.3), '#f6ece0', { soft: 10 }); },
        head: () => { p.dab(0.1, -0.2, 1.4, 1.2, grey, { soft: 0.1 }); p.dab(-0.5, 0.76, 0.86, 0.46, '#fbf6ee', { soft: 0.1 }); p.blobFill([[-1.1, -0.12], [-0.7, -0.36], [-0.2, -0.38], [0.4, -0.26], [0.92, 0.16], [0.4, 0.28], [-0.3, 0.24], [-1.1, 0.26]], black, { soft: 0.04 }); },
        wingCol: { lesser: rust, cov: '#a5542e', greater: '#7a4028', edge: '#d98a54', sec: '#5a382c', tert: '#6a3c2a', prim: '#3a2c2a', pedge: '#8a6a58' }, tailCol: { col: '#221d22', outer: '#fbf6ee', edge: '#4a4248', n: 6, notch: -0.03 }, billCol: { col: '#29242a' }, eyeCol: { r: 0.165 } });
    },
    front(p) { p.at(146, 384, { r: -28, s: 1.15 }, () => { for (const s of [-1, 1]) for (const [x, a] of [[-11, -130], [0, -96], [11, -50]]) { const A = (a * Math.PI) / 180; p.ink([[x, s * 5], [x + Math.cos(A) * 13, s * (5 - Math.sin(A) * 11)], [x + Math.cos(A) * 21, s * (12 - Math.sin(A) * 11)]], 2, { col: '#2a1f1c' }); } p.part(p.ell(-3, 0, 19, 11.5), { col: '#4c6b3c', ink: 1.2, round: 1.4, marks: () => { p.ink([[-22, 0], [16, 0]], 1.5, { a: 0.8 }); } }); p.part(p.ell(19, 0, 8, 8.4), { col: '#3a5630', ink: 1.1, round: 1.3 }); p.dab(-6, -4.6, 8, 2, '#d9f0b4', { a: 0.7, soft: 0.6 }); }); },
  },
  buzzard: {
    wash: { tint: '#a8b07c' }, cam: { s: 1.16, x: 262, y: 322 },
    back(p) { country(p, 452, ['#a3b086', '#8fa066', '#7f9450']); twig(p, [[256, 720, 40], [254, 600, 40], [256, 500, 39]], '#8a7a68', { bark: 3, lichen: 12 }); p.part(p.ell(256, 498, 41, 12), { col: '#b3a390', ink: 1.4, shadow: 0, round: 0.4 }); p.ink([[-40, 560], [110, 566], [216, 556]], 2.4, { col: '#5a4c44' }); p.ink([[296, 556], [420, 570], [560, 552]], 2.4, { col: '#5a4c44' }); },
    draw(p) {
      const br = '#6b4a34', deep = '#3a261c', cream = '#ecd9b8';
      bird(p, { build: 'buzzard', A: 66, L: 218, col: br, perch: 494, x: 252, legs: [-0.07, 0.09], tilt: 2, legCol: '#e6b62c', thigh: '#7a5236',
        body: (b) => { p.fill(b.strip(0.2, 0.46, -0.1, 1.3), '#755039', { soft: 14 }); p.fill(b.strip(0.46, 0.64, 0.0, 1.3), cream, { soft: 14 }); p.fill(b.strip(0.64, 1, 0.1, 1.3), '#b8926a', { soft: 18 }); streaks(p, b, { u: [0.22, 0.5], v: [0.0, 1.05], n: 60, len: 18, w: 6, col: deep, a: 0.6 }); bars(p, b, { u: [0.6, 0.9], v: [0.05, 0.95], n: 8, w: 6, col: br, a: 0.7 }); streaks(p, b, { u: [0.2, 0.9], v: [-1, -0.1], n: 40, len: 16, w: 6, col: '#9c7852', a: 0.5 }); },
        head: () => { p.dab(-0.5, 0.7, 0.7, 0.5, '#a5835f', { soft: 0.4 }); for (let i = 0; i < 30; i++) { const x = p.rnd.in(-0.6, 0.9), y = p.rnd.in(-0.9, 0.7); p.ink([[x, y], [x + 0.2, y + 0.08]], 0.09, { col: i % 2 ? '#b8946c' : deep, a: 0.6 }); } },
        wingCol: { cov: '#6b4a34', edge: '#b38f66', prim: '#3f2d24', sec: '#5a3f2e', tert: '#64452f', greater: '#5f4230', pbars: { n: 5, w: 4, col: '#2a1c16', a: 0.6 } }, tailCol: { ang: 6, col: '#a08262', edge: '#c2a27c', notch: 0, blunt: 0.95, bars: { n: 7, w: 4.4, col: '#5a4030', from: 0.2, to: 0.94, slant: 0 } }, billCol: { col: '#3a3a40', low: '#5a5a5c' }, eyeCol: { iris: '#7a4a24', pupil: 0.55, r: 0.2, at: [-0.36, -0.12] },
        face: () => { p.dab(-0.92, -0.1, 0.17, 0.17, '#e8c02c', { soft: 0.08 }); p.ink([[-0.92, 0.2], [-0.62, 0.24]], 0.09, { col: '#e8c02c', a: 0.9 }); p.ink([[-0.8, -0.42], [-0.3, -0.42], [0.02, -0.22]], 0.14, { col: '#3a261c', a: 0.95 }); } });
    },
  },
  kestrel: {
    wash: { tint: '#b3bf7c' }, cam: { s: 1.0, x: 254, y: 298 },
    back(p) { country(p, 470, ['#b3c094', '#9cae6c', '#859a50']); grass(p, -40, 540, 612, 70, 34, ['#a9b05c', '#c4b870', '#8a9a4c']); },
    draw(p) {
      const ch = '#b8683a', sp = '#2a1c1a', dk = '#3a2f30', grey = '#8d9bae';
      const pr = (i, t) => ({ col: mix(dk, '#5a4844', t < 0.2 ? 0.4 : 0), edge: '#8a7468', tip: { col: '#b3a294', l: 0.03 } }), se = () => ({ col: '#8a5238', edge: '#c98a5c', bars: { n: 4, w: 4, col: sp, from: 0.3, to: 0.92, a: 0.7 } });
      const lead = (s) => ({ col: ch, w: 16, marks: (c) => { spots(p, c, { u: [0.05, 0.72], v: [-0.8, 0.9], rows: 9, cols: 3, r: 4, col: sp, kind: 'round' }); } });
      const rows = [{ f: 0.66, col: (k) => (k ? '#4a3a38' : ch), to: 0.7 }, { f: 0.44, col: ch, bars: { n: 1, w: 7, col: sp, from: 0.72, to: 0.72, a: 0.75 }, to: 0.6 }];
      openWing(p, { S: [288, 268], W: [360, 196], T: [486, 150], a0: 70, a1: 40, sec: 104, secW: 100, np: 9, ns: 8, fw: 21, prim: pr, secs: se, rows, lead: lead(1), blunt: 0.12 });
      openWing(p, { S: [222, 266], W: [150, 196], T: [22, 156], a0: 110, a1: 140, sec: 104, secW: 100, np: 9, ns: 8, fw: 21, prim: pr, secs: se, rows, lead: lead(-1), blunt: 0.12 });
      for (let i = 0; i < 9; i++) { const j = [0, 8, 1, 7, 2, 6, 3, 5, 4][i], t = j / 4 - 1; feather(p, 258 + t * 9, 384, 88 - t * 27, 150 - Math.abs(t) * 10, 27, grey, { edge: '#aab6c4', blunt: 0.95, bars: { n: 1, w: 21, col: sp, from: 0.86, to: 0.86, slant: 0, a: 1 }, tip: { col: '#f6f1e6', l: 0.055 } }); }
      flyer(p, { nodes: [[232, 226, 30], [244, 214, 34], [252, 244, 36], [255, 284, 47], [257, 330, 42], [258, 372, 28], [258, 398, 18]], head0: [244, 216, 35], tilt: -34, col: ch,
        body: (b) => { p.fill(b.strip(0.78, 1, -1.4, 1.4), grey, { soft: 9 }); spots(p, b, { u: [0.36, 0.78], v: [-0.85, 0.85], rows: 6, cols: 5, r: 4.6, col: sp, kind: 'round' }); },
        head: () => { p.dab(0.1, -0.1, 1.4, 1.25, grey, { soft: 0.1 }); p.dab(-0.4, 0.6, 0.7, 0.42, '#f0e2ca', { soft: 0.2 }); p.band([[-0.46, 0.06], [-0.5, 0.5], [-0.44, 0.96]], [0.24, 0.3, 0.16], '#353a48', { soft: 0.06 }); for (let i = 0; i < 14; i++) { const x = p.rnd.in(-0.6, 0.8); p.ink([[x, -0.76], [x + 0.22, -0.7]], 0.05, { col: '#4a5262', a: 0.7 }); } },
        billCol: { col: '#4a5060', len: 0.9 }, eyeCol: { r: 0.19, rw: 1.32, ring: '#eec22e', at: [-0.38, -0.12] }, face: () => p.dab(-0.92, -0.1, 0.13, 0.13, '#eec22e', { soft: 0.08 }) });
    },
  },
  'red-kite': {
    wash: { tint: '#b3bf8c', glow: [0.5, 0.45, 0.55] }, cam: { s: 1.0, x: 250, y: 292 },
    back(p) { country(p, 498, ['#a9b890', '#8fa468', '#7a904c']); },
    draw(p) {
      const rus = '#b05a30', deep = '#2e2220', w = '#f1ebe2';
      p.at(250, 280, { r: -16 }, () => p.at(-250, -280, {}, () => {
        const mk = (s) => {
          const X = (x) => 250 + s * x, ang = (a) => (s > 0 ? a : 180 - a);
          openWing(p, { S: [X(26), 238], W: [X(112), 196], T: [X(268), 262], a0: ang(94), a1: ang(76), sec: 92, secW: 98, np: 10, ns: 9, fw: 22, under: true, spread: 0.34, reach: 0.74, blunt: 0.2, bend: s * -3,
            prim: (i, t) => ({ col: t > 0.42 ? deep : w, edge: t > 0.42 ? '#5a4a44' : '#fffaf2', bars: t > 0.42 ? undefined : { n: 5, w: 2.6, col: '#8a7a70', a: 0.6 }, tip: t > 0.42 ? undefined : { col: '#5a4a44', l: 0.2 } }), secs: () => ({ col: '#5a4a46', edge: '#8a7870', bars: { n: 5, w: 3, col: '#2e2422', a: 0.6 } }),
            rows: [{ f: 0.62, col: (k) => (k ? '#cfc2b4' : '#7a5a4a'), to: 0.62 }, { f: 0.42, col: rus, tip: { col: '#6a3420', l: 0.24 }, to: 0.5 }], lead: { col: '#b8622f', w: 15, marks: (c) => streaks(p, c, { u: [0.05, 0.8], v: [-0.8, 0.8], n: 40, len: 10, w: 4, col: deep, a: 0.6 }) } });
        };
        mk(-1); mk(1);
        for (const [i, t] of [-1, 1, -0.7, 0.7, -0.4, 0.4, -0.12, 0.12].entries()) feather(p, 250 + t * 11, 372, 90 - t * 17, 122 + Math.abs(t) * 44, 25, i < 2 ? '#a5502c' : '#c9764a', { edge: '#e6a878', blunt: 0.5, bars: { n: 6, w: 2, col: '#8a4428', a: 0.5 }, tip: { col: '#8a5a48', l: 0.05 } });
        flyer(p, { nodes: [[240, 170, 20], [248, 176, 24], [250, 204, 26], [250, 244, 37], [250, 294, 35], [250, 346, 25], [250, 384, 15]], head0: [247, 174, 25], tilt: 6, col: rus,
          body: (b) => { p.fill(b.strip(0, 0.3, -1.4, 1.4), '#ddd3c6', { soft: 14 }); streaks(p, b, { u: [0.2, 0.86], v: [-0.9, 0.9], n: 90, len: 18, w: 4.4, col: deep, a: 0.65 }); streaks(p, b, { u: [0.3, 0.9], v: [-0.9, 0.9], n: 40, len: 16, w: 4, col: '#dd8a54', a: 0.6 }); p.fill(b.strip(0.86, 1, -1.3, 1.3), '#d08a5c', { soft: 9 }); },
          head: () => { p.dab(0, 0, 1.3, 1.3, '#dcd4ca', { soft: 0.2 }); for (let i = 0; i < 30; i++) { const x = p.rnd.in(-0.6, 1), y = p.rnd.in(-0.8, 0.9); p.ink([[x, y], [x + 0.26, y + 0.04]], 0.06, { col: '#5a504c', a: 0.7 }); } },
          billCol: { col: '#e8b72c', tip: '#3a3436' }, eyeCol: { iris: '#f0d890', pupil: 0.45, r: 0.2, at: [-0.4, -0.1] } });
      }));
    },
  },
  hobby: {
    wash: { tint: '#7a4a4c', glow: [0.5, 0.45, 0.5] }, cam: { s: 1.02, x: 262, y: 292 },
    back(p) { country(p, 510, ['#7a5458', '#5f4048', '#4a3038']); },
    draw(p) {
      const sl = '#46506a', w = '#f6eddc', red = '#b5472a', deep = '#26222e';
      const pr = (u) => (i, t) => ({ col: u ? mix('#8a7a78', '#55505e', t) : '#353c52', edge: u ? '#b3a29a' : '#5a6480', bars: u ? { n: 7, w: 3.4, col: '#e0c4a0', from: 0.12, to: 0.8, a: 0.8 } : undefined }), se = (u) => () => ({ col: u ? '#7f706e' : '#3f4860', edge: u ? '#b3a29a' : '#66728e', bars: u ? { n: 4, w: 3.4, col: '#e0c4a0', a: 0.8 } : undefined });
      // far wing, upper side
      openWing(p, { S: [214, 262], W: [168, 176], T: [226, 22], a0: 20, a1: -18, sec: 62, secW: 74, np: 10, ns: 6, fw: 18, prim: pr(0), secs: se(0), rows: [{ f: 0.62, col: sl, to: 0.5 }, { f: 0.4, col: '#525e78', to: 0.4 }], lead: { col: sl, w: 13 }, blunt: 0, ease: 0.7, last: 1.0, bend: 3 });
      for (const [i, t] of [-1, 1, -0.5, 0.5, 0].entries()) feather(p, 366, 330 + t * 6, 24 + t * 6, 128 - Math.abs(t) * 6, 21, mix('#7f7678', '#5a5662', i % 2 ? 0.3 : 0), { edge: '#a89c98', blunt: 0.6, bars: { n: 8, w: 3, col: '#d9b48c', from: 0.16, to: 0.9, a: 0.7 } });
      flyer(p, { nodes: [[136, 222, 29], [150, 226, 34], [186, 246, 36], [232, 268, 46], [284, 292, 41], [334, 316, 26], [372, 334, 14]], head0: [148, 226, 35], tilt: -20, col: sl,
        body: (b) => { p.fill(b.strip(0.14, 1, -0.3, 1.3), w, { soft: 8 }); streaks(p, b, { u: [0.3, 0.72], v: [-0.2, 0.98], n: 64, len: 24, w: 6, col: deep, a: 0.85 }); p.fill(b.strip(0.74, 1, -0.2, 1.3), red, { soft: 9 }); },
        head: () => { p.dab(-0.2, 0.62, 1.1, 0.66, w, { soft: 0.06 }); p.blobFill([[-1.2, -0.02], [-0.6, 0.08], [-0.52, 0.6], [-0.4, 0.82], [-0.24, 0.5], [-0.16, 0.14], [0.3, 0.12], [0.46, 0.42], [0.62, 0.1], [1.2, 0.1], [1.0, -0.9], [0, -1.3], [-1.1, -0.9]], '#333a4e', { soft: 0.04 }); p.band([[-0.76, -0.34], [-0.3, -0.42], [0.2, -0.32]], 0.06, '#c9ccd4', { soft: 0.03, a: 0.8 }); },
        billCol: { col: '#3f4658', len: 0.84 }, eyeCol: { r: 0.19, rw: 1.32, ring: '#eec22e', at: [-0.36, -0.1] }, face: () => p.dab(-0.92, -0.12, 0.13, 0.13, '#eec22e', { soft: 0.08 }) });
      // near wing, underside
      openWing(p, { S: [262, 256], W: [318, 166], T: [470, 48], a0: 62, a1: 20, sec: 68, secW: 82, np: 10, ns: 7, fw: 19, under: true, prim: pr(1), secs: se(1), rows: [{ f: 0.6, col: '#d9bd9c', bars: { n: 3, w: 3, col: '#6a5650', a: 0.7 }, to: 0.5 }, { f: 0.38, col: '#e8d0ae', bars: { n: 2, w: 3, col: '#6a5650', a: 0.7 }, to: 0.4 }], lead: { col: '#ead2ae', w: 14, marks: (c) => spots(p, c, { u: [0.05, 0.8], v: [-0.7, 0.8], rows: 10, cols: 3, r: 3.4, col: '#5a4844', kind: 'round' }) }, blunt: 0, ease: 0.7, last: 1.0, bend: -3 });
      // a hawker held in the feet
      p.at(206, 372, { r: 26, s: 1.1 }, () => { for (const [a, l] of [[-150, 60], [-118, 54], [-34, 60], [-62, 54]]) p.at(-6, 0, { r: a }, () => { p.fill(p.blob([[0, 0], [l * 0.5, -7], [l, -4], [l * 0.96, 5], [l * 0.4, 4]]), '#f6ecd8', { a: 0.6 }); p.ink([[0, 0], [l * 0.5, -6], [l, -4], [l * 0.96, 5], [l * 0.4, 4], [0, 0]], 1, { a: 0.7 }); p.ink([[2, 0], [l * 0.9, 0]], 0.8, { a: 0.5 }); p.dab(l * 0.84, -4, 4, 1.6, '#3a2a24', { soft: 0.1 }); }); p.part(p.chain([[-26, 0, 7], [-10, 0, 8.4], [4, 0, 5], [70, 4, 4], [84, 5, 3]]), { col: '#5f8a4a', ink: 1.2, marks: () => { for (let i = 0; i < 9; i++) p.dab(10 + i * 8, 1, 2, 6, i % 2 ? '#2a2422' : '#4a9ac0', { soft: 0.2 }); } }); p.part(p.ell(-34, 0, 8, 9), { col: '#6a9a5c', ink: 1.1, round: 1.3 }); });
      for (const x of [226, 246]) { p.part(p.chain([[x + 22, 306, 14], [x + 4, 334, 8], [x - 10, 352, 4]]), { col: red, ink: 0.9, shadow: 0.2, melt: [[x + 24, 298, 22]], fur: { ...DOWN, len: 9 } }); for (const d of [-8, 0, 9]) p.ink([[x - 10, 350], [x - 22 + d, 362], [x - 24 + d * 1.4, 374]], 4, { col: '#e6b62c', a: 1, ends: [1, 0.5] }); }
    },
  },
  'barn-owl': {
    wash: { tint: '#5f4a58', sky: 0, glow: [0.5, 0.42, 0.55] }, cam: { s: 1.0, x: 250, y: 290 },
    back(p) { country(p, 500, ['#7a5860', '#5f4650', '#4a3640']); grass(p, -40, 540, 616, 90, 34, ['#8a6a50', '#a88458', '#6a5044'], { seed: 0.3 }); },
    draw(p) {
      const w = '#fbf5ea', gold = '#d9a05a', gry = '#b3a8a4';
      const mk = (s) => { const X = (x) => 250 + s * x, ang = (a) => (s > 0 ? a : 180 - a);
        openWing(p, { S: [X(42), 282], W: [X(116), 176], T: [X(236), 88], a0: ang(66), a1: ang(18), sec: 104, secW: 124, np: 10, ns: 9, fw: 25, under: true, spread: 0.32, reach: 0.82, blunt: 0.6, bend: s * -2, prim: (i, t) => ({ col: mix(w, '#efdfc6', t * 0.7), edge: '#fffdf6', bars: { n: 4, w: 4, col: '#a5886a', from: 0.42, to: 0.9, a: 0.5 } }), secs: () => ({ col: '#fbf3e6', edge: '#fffdf6', bars: { n: 3, w: 3.4, col: '#b89a7a', from: 0.5, to: 0.9, a: 0.45 } }),
          rows: [{ f: 0.6, col: '#fffaf0', to: 0.6 }, { f: 0.38, col: '#fdf6ea', to: 0.5 }], lead: { col: '#f3dfbc', w: 15, marks: (c) => { p.fill(c.strip(0, 1, s > 0 ? -1.3 : 0.4, s > 0 ? -0.4 : 1.3), gold, { soft: 5 }); } } }); };
      mk(-1); mk(1);
      for (const [i, t] of [-1, 1, -0.6, 0.6, -0.2, 0.2].entries()) feather(p, 250 + t * 12, 400, 90 - t * 18, 78, 28, '#f3e0c2', { edge: '#fffaf0', blunt: 0.95, bars: { n: 3, w: 4, col: '#b8946a', from: 0.4, to: 0.86, slant: 0, a: 0.6 } });
      for (const s of [-1, 1]) { p.part(p.chain([[250 + s * 14, 392, 17], [250 + s * 18, 428, 9], [250 + s * 20, 456, 6]]), { col: w, ink: 1.1, melt: [[250 + s * 12, 386, 24]], fur: { ...DOWN, len: 10 } }); for (const d of [-9, 0, 9]) { p.ink([[250 + s * 20, 454], [250 + s * 20 + d * 0.8, 466], [250 + s * 20 + d, 478]], 5, { col: '#cdb3a0', a: 1, ends: [1, 0.7] }); p.ink([[250 + s * 20 + d, 476], [250 + s * 20 + d * 1.1, 488]], 3, { col: '#241c1c', a: 1, ends: [1, 0] }); } }
      flyer(p, { nodes: [[250, 214, 50], [250, 232, 60], [250, 280, 62], [250, 326, 58], [250, 372, 42], [250, 408, 22]], head0: [250, 222, 62], col: w, billCol: null, body: (b) => { p.dab(250, 176, 84, 40, gold, { soft: 0.4 }); for (const s of [-1, 1]) p.dab(250 + s * 66, 262, 26, 40, '#ecc48c', { soft: 0.9, a: 0.7 }); spots(p, b, { u: [0.5, 0.86], v: [-0.8, 0.8], rows: 6, cols: 7, r: 2.4, col: '#6a4a34', kind: 'round', a: 0.75 }); for (let i = 0; i < 40; i++) p.dab(p.rnd.in(190, 310), p.rnd.in(156, 190), 2.4, 2, i % 2 ? '#8a7f86' : '#fff6e0', { a: 0.7, soft: 0.2 }); } });
      owlFace(p, 250, 224, 62, 'barn');
    },
  },
  'tawny-owl': {
    wash: { tint: '#5a4048', sky: 1 }, cam: { s: 1.12, x: 262, y: 326 },
    back(p) { bower(p, ['#6a4a44', '#7a5a3c', '#5a4a40', '#8a5a3c'], 60, { kind: 'oak', a: 0.55, r: 230 }); twig(p, [[-60, 500, 24], [130, 500, 25], [330, 506, 23], [560, 470, 17]], '#5f4a3e', { bark: 2.6, lichen: 14 }); spray(p, 420, 482, -50, 110, { kind: 'oak', cols: ['#7f8040', '#9a8038', '#6a7038'], n: 4, size: 76 }); spray(p, 50, 488, 220, 90, { kind: 'oak', cols: ['#7f8040', '#9a8038', '#6a7038'], n: 4, size: 76 }); },
    draw(p) {
      const br = '#94623c', deep = '#3a241a', buff = '#ecd4a8';
      const f = bird(p, { build: 'owl', A: 74, col: br, perch: 486, x: 258, legs: [], billCol: null, tail: 0.5,
        body: (b) => { p.fill(b.strip(0.2, 1, -0.15, 1.3), buff, { soft: 18 }); streaks(p, b, { u: [0.3, 0.9], v: [-0.1, 1.0], n: 46, len: 34, w: 6, col: deep, a: 0.8 }); bars(p, b, { u: [0.34, 0.94], v: [0.0, 1.0], n: 16, w: 2.4, col: '#8a5a38', a: 0.6 }); streaks(p, b, { u: [0.2, 0.9], v: [-1, -0.2], n: 60, len: 20, w: 5, col: deep, a: 0.55 }); },
        head: () => { p.dab(0, -0.3, 1.3, 1.1, '#8f5f3c', { soft: 0.2 }); p.band([[-0.14, -1.0], [-0.1, -0.6]], 0.16, deep, { soft: 0.1 }); for (let i = 0; i < 40; i++) { const x = p.rnd.in(-0.9, 0.9), y = p.rnd.in(-0.98, -0.5); p.ink([[x, y], [x * 1.1, y + 0.16]], 0.05, { col: i % 2 ? deep : '#e6cba0', a: 0.7 }); } },
        wingCol: { cov: '#8a5834', edge: '#c99a68', prim: '#6a4630', sec: '#7a5034', tert: '#8a5a38', pbars: { n: 6, w: 8, col: '#c9a074', from: 0.16, to: 0.92, slant: 0 }, sbars: { n: 5, w: 7, col: '#b88a5c', from: 0.2, to: 0.92 }, bar1: buff, barL: 0.14, spots: (q, l, w) => { for (let i = 0; i < 5; i++) q.dab(l * (0.07 + i * 0.09), -w * (0.27 - i * 0.014), 11, 5, '#f0dcb4', { soft: 0.4, rot: 24, a: 0.9 }); for (let i = 0; i < 16; i++) { const x = q.rnd.in(4, l * 0.42), y = q.rnd.in(-w * 0.3, w * 0.3); q.ink([[x, y], [x + 18, y + 2]], 3, { col: deep, a: 0.6 }); } } }, tailCol: { ang: 10, col: '#7f5638', edge: '#b88a5c', bars: { n: 5, w: 5, col: '#c9a074', slant: 0 } } });
      owlToes(p, 226, 486, '#dcc49c', 1.1); owlToes(p, 272, 490, '#dcc49c', 1.1);
      owlFace(p, f.head[0] - 4, f.head[1] + 5, f.H * 1.02, 'tawny', { tilt: 5 });
    },
  },
  'little-owl': {
    wash: { tint: '#7a5040' }, cam: { s: 1.3, x: 256, y: 352, flip: true },
    back(p) { thicket(p, ['#8a5a48', '#7a6040'], 10, { a: 0.3 }); country(p, 470, ['#8a5f4c', '#6f4a40']); twig(p, [[256, 720, 48], [256, 600, 48], [256, 498, 46]], '#7f6c5a', { bark: 3.4, lichen: 14 }); p.part(p.ell(256, 496, 48, 14), { col: '#a8957f', ink: 1.4, shadow: 0, round: 0.4 }); leaf(p, 214, 560, 100, 60, '#5f7a40', { kind: 'ivy', gloss: 0.2 }); leaf(p, 232, 600, 60, 56, '#4f6c3c', { kind: 'ivy', gloss: 0.2 }); leaf(p, 206, 610, 140, 54, '#5f7a40', { kind: 'ivy', gloss: 0.2 }); },
    draw(p) {
      const br = '#8a6a4c', deep = '#4a3424', w = '#f7ecd4';
      const f = bird(p, { build: 'owl', A: 64, L: 156, D: 1.04, H: 0.45, neck: [-0.06, -0.3], col: br, perch: 494, leg: 18, legs: [-0.12, 0.12], foot: 1.3, legCol: '#d9c49c', x: 254, billCol: null, tail: 0.32, thigh: '#ecdcb8',
        body: (b) => { p.fill(b.strip(0.24, 1, -0.05, 1.3), w, { soft: 12 }); streaks(p, b, { u: [0.32, 0.88], v: [0.0, 1.0], n: 56, len: 24, w: 7.4, col: '#7a5638', a: 0.85 }); spots(p, b, { u: [0.3, 0.92], v: [-0.95, -0.2], rows: 6, cols: 3, r: 5, col: w, kind: 'round' }); },
        head: () => { p.dab(0, -0.4, 1.3, 1.0, br, { soft: 0.2 }); for (let i = 0; i < 46; i++) p.dab(p.rnd.in(-0.95, 0.95), p.rnd.in(-0.98, -0.5), 0.045, 0.035, w, { a: 0.9, soft: 0.2 }); },
        wingCol: { cov: '#80603f', edge: '#a8855c', prim: '#64492f', sec: '#74553a', pbars: { n: 4, w: 7, col: w, from: 0.24, to: 0.86, slant: 0 }, sbars: { n: 3, w: 6.4, col: w, from: 0.3, to: 0.86, slant: 0 }, spots: (q, l, wd) => { for (let i = 0; i < 17; i++) q.dab(q.rnd.in(l * 0.02, l * 0.46), q.rnd.in(-wd * 0.32, wd * 0.32), 6, 4.6, w, { a: 0.95, soft: 0.2 }); } }, tailCol: { col: '#74553a', edge: '#a8855c', bars: { n: 3, w: 5, col: w, slant: 0 } } });
      p.at(f.head[0] - 2, f.head[1] + 3, { sx: 1.08, sy: 0.92 }, () => owlFace(p, 0, 0, f.H * 1.0, 'little', { tilt: -7 }));
    },
  },
  'long-eared-owl': {
    wash: { tint: '#5a3c38', sky: 2 }, cam: { s: 1.12, x: 256, y: 318 },
    back(p) { hedgeBehind(p, 'autumn', 60, { veil: 0.42, tone: '#8a4c3c' }); trunk(p, 330, 440, '#5f4c42', { lean: 26, lichen: 10 }); twig(p, [[-60, 540, 12], [130, 518, 14], [300, 514, 16], [430, 530, 20]], '#5f4c42', { thorns: 6, bark: 2 }); twig(p, [[-60, 200, 5], [60, 170, 4], [150, 110, 2.4]], '#5a463c', { thorns: 5 }); spray(p, 40, 176, 100, 100, { cols: ['#8a7a38', '#a5703a'], n: 4, fruit: 'haw', fr: 9 }); },
    draw(p) {
      const br = '#a5703f', deep = '#33211a', buff = '#e3b06c';
      const f = bird(p, { build: 'owl', A: 83, L: 236, D: 0.6, H: 0.265, neck: [-0.02, -0.25], thick: 1.16, col: br, perch: 508, x: 246, legs: [], billCol: null, tail: 0.46, tailW: 0.2, wing: 1.06, wingW: 0.32,
        body: (b) => { p.fill(b.strip(0.2, 1, -0.2, 1.3), buff, { soft: 16 }); streaks(p, b, { u: [0.28, 0.9], v: [-0.12, 1.0], n: 46, len: 44, w: 8, col: deep, a: 0.88 }); bars(p, b, { u: [0.46, 0.94], v: [0.0, 1.0], n: 14, w: 2.4, col: '#7a4c2c', a: 0.65 }); streaks(p, b, { u: [0.16, 0.9], v: [-1, -0.2], n: 60, len: 22, w: 6, col: deep, a: 0.6 }); },
        head: () => { p.dab(0, -0.3, 1.3, 1.1, br, { soft: 0.2 }); for (let i = 0; i < 40; i++) { const x = p.rnd.in(-0.9, 0.9), y = p.rnd.in(-0.98, -0.5); p.ink([[x, y], [x * 1.1, y + 0.16]], 0.05, { col: i % 2 ? deep : '#ecc890', a: 0.7 }); } },
        mid: (f) => { const [x, y] = f.head; for (const s of [-1, 1]) p.at(x - 2, y - f.H * 0.62, { sx: s, s: f.H / 62 }, () => { for (const [dx, a, l, w, c] of [[31, -62, 58, 15, '#8a5a34'], [13, -92, 62, 15, '#8a5a34'], [27, -72, 80, 17, '#5a3a26'], [17, -84, 82, 17, '#2e1e18'], [22, -78, 90, 15, '#2a1a16']]) feather(p, dx, 8, a, l, w, c, { edge: '#eab870', pointed: 1, shaft: false }); p.part(p.ell(23, 4, 22, 13, 12), { col: br, ink: 0, shadow: 0, round: 0.4, rim: 0, melt: [[23, 20, 20]], fur: { ...DOWN, flow: -80, len: 14, w: 3.4 } }); }); },
        wingCol: { cov: '#94643c', edge: '#cf9c60', prim: '#6a4630', sec: '#7a5236', tert: '#8a5c38', bar1: '#f0dcb0', barL: 0.12, pbars: { n: 7, w: 6, col: '#cf9c64', from: 0.16, to: 0.92, slant: 0 }, sbars: { n: 6, w: 5, col: '#c08a54', from: 0.2, to: 0.92 }, tbars: { n: 5, w: 4, col: deep, a: 0.6 }, spots: (q, l, w) => { for (let i = 0; i < 16; i++) { const x = q.rnd.in(4, l * 0.42), y = q.rnd.in(-w * 0.3, w * 0.3); q.ink([[x, y], [x + 20, y + 2]], 3.6, { col: deep, a: 0.65 }); } } }, tailCol: { ang: 4, col: '#94683f', edge: '#c99a60', bars: { n: 6, w: 4, col: deep, slant: 0, a: 0.7 } } });
      owlToes(p, 222, 508, '#e3b878', 1.0); owlToes(p, 266, 512, '#e3b878', 1.0);
      owlFace(p, f.head[0] - 3, f.head[1] + 4, f.H * 1.0, 'eared', { tilt: -4 });
    },
    front(p) { spray(p, -10, 420, 20, 110, { cols: ['#8a7a38', '#a5703a', '#7a6a34'], n: 5, fruit: 'haw', fr: 10, thorns: 4 }); spray(p, 520, 200, 160, 100, { cols: ['#8a7a38', '#a5703a', '#7a6a34'], n: 4, fruit: 'haw', fr: 10, thorns: 4 }); },
  },
};
