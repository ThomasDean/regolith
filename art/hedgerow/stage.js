// Runs in the browser page that build.mjs opens: turns the drawings into pictures.
import { Painter, finish, wash } from './paint.js';
import { BIRDS } from '../../src/hedgerow/engine/birds';
import { singers } from './birds/singers.js';
import { finches } from './birds/finches.js';
import { climbers } from './birds/climbers.js';
import { striders } from './birds/striders.js';
import { hunters } from './birds/hunters.js';
import { PLANT_IDS, SEASONS, paintPlant } from './plants.js';
import { paintAway, paintBack, paintHedge, paintMenu, paintSky } from './scenes.js';

export const ALL = { ...singers, ...finches, ...climbers, ...striders, ...hunters };
for (const id in ALL) ALL[id].hour = BIRDS[id].hour; // the light a bird is painted in is its hour in the game

/** The camera: cam = { s, x, y, r, flip } zooms about (x, y), which lands in the middle of the card. */
function shoot(p, cam, fn) { if (!cam) return fn(p); const { s = 1, x = 250, y = 300, r = 0, flip } = cam; p.at(250, 300, { s, r, flip }, () => p.at(-x, -y, {}, () => fn(p))); }

/** Paints one bird's card picture. `cut` leaves out the paper and the setting. */
export function paintBird(id, { S = 2, cut = false, hour } = {}) {
  const d = ALL[id]; if (!d) throw new Error(`No drawing for ${id}`);
  const p = new Painter(500, 600, S, id, hour ?? d.hour);
  if (cut) { shoot(p, d.cam, d.draw); paintBird.bill = p.billTip ? [p.billTip[0] / 500, p.billTip[1] / 600] : null; return p.cv; }
  wash(p, { hour: d.hour, seed: id, ...d.wash }); shoot(p, d.cam, (q) => d.back?.(q)); const put = (cv) => { p.cx.save(); p.cx.setTransform(1, 0, 0, 1, 0, 0); p.cx.drawImage(cv, 0, 0); p.cx.restore(); };
  put(p.paper);
  const under = p.layer(); shoot(p, d.cam, d.draw); const body = p.layer(under); put(body);
  if (d.front) { const u = p.layer(); shoot(p, d.cam, d.front); p.cx.globalCompositeOperation = 'destination-out'; put(p.margin); p.cx.globalCompositeOperation = 'source-over'; const f = p.layer(u); put(f); }
  finish(p.cv, S); return p.cv;
}
export function scaled(cv, w, h) { let c = cv; while (c.width > w * 2) { const n = document.createElement('canvas'); n.width = Math.ceil(c.width / 2); n.height = Math.ceil(c.height / 2); const x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, n.width, n.height); c = n; } const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); return o; }
/** A bird cut out for a larger picture, with where its feet are. */
const cut = (hour) => (id, k) => { const S = Math.max(1, k * 2), cv = scaled(paintBird(id, { S, cut: true, hour }), Math.round(500 * k), Math.round(600 * k)), { s = 1, x = 250, y = 300, flip } = ALL[id].cam ?? {}; return { cv, foot: [(250 + (flip ? -1 : 1) * s * (250 - x)) * k, (300 + s * ((ALL[id].perch ?? 480) - y)) * k] }; };
/** Where the bird itself is in its picture, so that small cards can close in on it: middle x, middle y, width, height and the bill's x and y, as shares of the picture. */
function focus(id) {
  const cv = paintBird(id, { S: 0.4, cut: true }), { width: w, height: h } = cv, d = cv.getContext('2d').getImageData(0, 0, w, h).data, X = [], Y = []; let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 128) { X[x] = (X[x] ?? 0) + 1; Y[y] = (Y[y] ?? 0) + 1; n++; }
  const at = (l, q) => { let s = 0; for (let i = 0; i < l.length; i++) { s += l[i] ?? 0; if (s >= n * q) return i; } return l.length; }, x0 = at(X, 0.02) / w, x1 = at(X, 0.96) / w, y0 = at(Y, 0.004) / h, y1 = at(Y, 0.985) / h;
  return [(x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0, ...(paintBird.bill ?? [(x0 + x1) / 2, y0 + (y1 - y0) * 0.24])].map((v) => Math.round(v * 1000) / 1000);
}
const url = (cv, w, h) => scaled(cv, w, h).toDataURL('image/png');
window.hedgerow = {
  ids: Object.keys(ALL), plants: PLANT_IDS, seasons: SEASONS, focus,
  bird: (id, w, h) => url(paintBird(id), w, h),
  plant: (id, season, w) => url(paintPlant(id, season), w, w),
  sky: (hour) => url(paintSky(hour), 600, 500), hedge: (season) => url(paintHedge(season), 1000, 833),
  away: (kin) => url(paintAway(kin), 400, 480), back: () => url(paintBack(), 400, 480), menu: () => url(paintMenu(cut('dusk')), 1200, 675),
};
