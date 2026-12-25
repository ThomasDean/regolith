// Texas, 100 units wide and 108 tall (y runs down; about 12% taller than true, to suit a phone).
// The outline, rivers and towns are plotted from latitude and longitude, with towns nudged a unit
// or two where they'd be cramped. Every link, length, terrain and number is our own. The curves were
// solved by a script so nothing touches, and tests/causeway.test.ts checks them with `mapProblems`.
import type { Kind, Link, LinkId, Point, Region, RegionId, Terrain, Town, TownId } from './types';

export const MAP_W = 100;
export const MAP_H = 108;
/** how far from a town's centre a link's first section starts */
export const TOWN_R = 1.6;
/** how far each line of a double link sits from its curve */
export const DOUBLE_GAP = 0.7;

/** The state, clockwise from the top left of the Panhandle; close it back to the first point. */
export const OUTLINE: Point[] = [
  [28.8, 4], [39.8, 4], [50.6, 4], [50.6, 13.4], [50.6, 22.2], [51.7, 22.7], [52.8, 23.9], [54.4, 23.7], [55.2, 23.2], [56.2, 24.4], [58.1, 25.6], [60.5, 25.9],
  [62.3, 26], [64, 26.2], [64.7, 27.4], [65.2, 28.6], [67.2, 27.6], [68.7, 28.7], [69.5, 28.8], [70.6, 28.4], [70.8, 29.9], [71.7, 29.1], [72.5, 27.9], [73.1, 28.9],
  [74.7, 29], [75.6, 29.6], [76.6, 30.3], [78, 29.7], [79.6, 28.7], [80.8, 28.9], [82.4, 28.6], [84.2, 28.6], [85.3, 28], [86.7, 28.8], [88.1, 30.2], [90.1, 30.8],
  [91, 31.7], [92.1, 31.4], [93.2, 31.7], [93.2, 39.6], [93.2, 46.3], [94, 47.2], [94.7, 48.4], [94.7, 50], [95.6, 51.2], [95.8, 52.8], [96.6, 53.9], [96.9, 55.6],
  [96.7, 56.7], [95.6, 59.2], [95.4, 61.2], [95.6, 64], [95.1, 65.2], [94, 66.4], [94.6, 67.9], [93.1, 68.1], [90.6, 69.4], [88.5, 70.9], [89.6, 69.2], [88.3, 68.5],
  [88.2, 66.9], [87.1, 67.6], [86.1, 68.4], [86.5, 70.1], [86.5, 71.5], [85.5, 73.1], [84.1, 75], [81.9, 76.5], [79.8, 77.4], [77.9, 77.5], [77.2, 76.6], [76, 77.4],
  [74.8, 77], [74.9, 78.6], [76.2, 79.8], [74.8, 80.9], [73.6, 79.8], [73.1, 81.7], [71.8, 82.6], [70.7, 82.3], [71.5, 83.9], [70.5, 85.1], [68.8, 84.9], [69.3, 86.2],
  [69.9, 87.5], [69, 89.7], [67.6, 90.1], [68.5, 91.2], [68.6, 93.6], [68.5, 95.9], [69, 98.3], [69.5, 100.1], [70.5, 101.7], [71, 102.9], [69.5, 103.7], [68.5, 103.6],
  [67.3, 102.3], [65.9, 101.9], [64.3, 101.9], [63, 101.4], [61.7, 100.4], [59.7, 99.7], [58.4, 99], [57.1, 98.7], [56.5, 97.3], [55.8, 95.9], [55.7, 94.2],
  [54.6, 92.9], [54.5, 90.8], [53.9, 89.8], [54.2, 88.4], [53.4, 87.1], [51.9, 85.9], [51.1, 84], [50, 82.4], [48.5, 81.1], [48.1, 79.2], [47, 77.4], [46, 75.3],
  [45.8, 73.4], [44.9, 72], [43.9, 71], [43, 70], [41.6, 69.4], [40.5, 67.2], [39.3, 66.8], [37.7, 67], [35.9, 66.9], [34, 66.1], [33.5, 67.1], [32.6, 66.9],
  [31.4, 67.6], [30.5, 69.7], [30.3, 71.1], [29.8, 72.2], [29.1, 72.8], [28.3, 74.5], [27.1, 74.4], [25.4, 73], [23.7, 72.2], [21.6, 71.3], [20.2, 69.8], [19.1, 69],
  [18.1, 68], [17.1, 65.6], [17, 64.4], [16.4, 62.6], [15.5, 59.6], [14.8, 58.6], [13.4, 57.6], [11.9, 56.9], [10.5, 54.8], [9.1, 53.7], [7.7, 51.9], [6.1, 51.2],
  [4.9, 48.7], [3.9, 48.2], [3.2, 46.2], [14.8, 46.2], [28.7, 46.2], [28.8, 32.1], [28.8, 18.1],
];

/** The Gulf of Mexico on this sheet: the shore with its bays, then round by the edges. Beyond the state, everything else is land. */
export const GULF: Point[] = [
  [100, 67.4], [97.6, 67.2], [94.6, 67.9], [93.1, 68.1], [90.6, 69.4], [88.5, 70.9], [89.6, 69.2], [88.3, 68.5], [88.2, 66.9], [87.1, 67.6], [86.1, 68.4], [86.5, 70.1],
  [86.5, 71.5], [85.5, 73.1], [84.1, 75], [81.9, 76.5], [79.8, 77.4], [77.9, 77.5], [77.2, 76.6], [76, 77.4], [74.8, 77], [74.9, 78.6], [76.2, 79.8], [74.8, 80.9],
  [73.6, 79.8], [73.1, 81.7], [71.8, 82.6], [70.7, 82.3], [71.5, 83.9], [70.5, 85.1], [68.8, 84.9], [69.3, 86.2], [69.9, 87.5], [69, 89.7], [67.6, 90.1], [68.5, 91.2],
  [68.6, 93.6], [68.5, 95.9], [69, 98.3], [69.5, 100.1], [70.5, 101.7], [71, 102.9], [70.6, 105], [70.9, 108], [100, 108],
];

/** The long sandy islands off the shore. */
export const BARRIERS: { name: string; outline: Point[] }[] = [
  { name: 'Galveston Island', outline: [
    [85.8, 77], [85.4, 77], [85.2, 76.8], [85.2, 76.4], [86.6, 74.2], [89, 72.3], [91.2, 71.1], [91.8, 71.2], [92, 71.6], [91.8, 72], [90, 74], [87.8, 75.8],
  ] },
  { name: 'Matagorda Island', outline: [
    [79.6, 81], [79.2, 81], [79.2, 80.6], [81.2, 79], [83.8, 77.6], [84.1, 77.6], [84.3, 77.8], [84.1, 78.2], [82, 79.8],
  ] },
  { name: 'San Jose Island', outline: [
    [74.6, 85.1], [74.2, 85.1], [74.2, 84.8], [75.2, 83.2], [77.2, 81.9], [77.6, 81.9], [77.7, 82.2], [77.6, 82.5], [76, 84],
  ] },
  { name: 'Padre Island', outline: [
    [74.4, 98.5], [73.9, 98.4], [72.9, 95.6], [72.4, 92.6], [72.5, 90], [73.2, 87.6], [73.6, 87.4], [74, 87.8], [74, 92.4], [74.4, 95.4], [74.5, 98.2],
  ] },
];

/** Main rivers, each from its source (or the state line) down to its mouth. The Rio Grande, the Red and the lower Sabine are the outline itself. */
export const RIVERS: { name: string; path: Point[] }[] = [
  { name: 'Canadian River', path: [
    [28.8, 14.4], [31, 14.9], [32, 14.9], [33, 14.6], [34.9, 13.5], [35.9, 13.4], [37.5, 13.6], [38, 13.5], [38.5, 13.3], [39.6, 12.8], [41, 11.7], [42.7, 10.1],
    [43.7, 9.6], [44.3, 9.6], [44.8, 9.7], [46.2, 10.3], [46.7, 10.3], [47.5, 10], [48.8, 9.1], [49.4, 9.1], [50.6, 9.4],
  ] },
  { name: 'Pecos River', path: [
    [21.8, 46.2], [22.8, 48.1], [24.5, 50.6], [25.3, 51.5], [26.2, 52], [28.6, 52.6], [30, 53.1], [32.3, 54.5], [34.8, 55.9], [35.6, 56.6], [36.3, 57.5], [38, 60.3],
    [38.3, 61.2], [38.4, 63], [38.7, 63.9], [39.2, 64.8], [40.3, 66.5], [40.7, 67.5],
  ] },
  { name: 'Colorado River', path: [
    [39.5, 39.5], [40.7, 40.4], [42.6, 41.5], [43.6, 42.3], [45, 43.6], [47.4, 46.2], [49.8, 48.2], [50.8, 49], [52, 49.6], [54.6, 50.8], [55.9, 51.2], [58.8, 51.7],
    [59.9, 52.4], [60.4, 52.9], [61.1, 54.1], [62.1, 57.5], [62.3, 57.9], [65.3, 61.7], [66.2, 62.4], [66.7, 62.7], [68.9, 63.3], [70, 63.9], [72.3, 65.7], [74.3, 67.1],
    [75.2, 67.9], [75.6, 68.4], [77.2, 70.5], [78.4, 71.9], [79.1, 73], [79.4, 74.2], [79.3, 77.4],
  ] },
  { name: 'Brazos River', path: [
    [42.7, 32.6], [44.5, 33.7], [45.7, 34.2], [47, 34.5], [48.4, 34.5], [49.2, 34.4], [50.6, 33.8], [53.3, 32], [53.9, 31.8], [54.5, 31.8], [55, 32], [55.4, 32.4],
    [60.1, 37], [60.9, 37.4], [62.4, 38.2], [63.4, 38.9], [63.9, 39.4], [64.8, 40.5], [66.3, 43], [67.9, 45.2], [69.7, 48.2], [71.7, 50.8], [72.9, 53.8], [73.8, 54.9],
    [75.4, 56.3], [75.8, 56.9], [76.1, 57.5], [76.2, 58.2], [76.5, 60.2], [77, 61.4], [78.1, 62.9], [78.7, 63.9], [79.2, 66.6], [79.4, 67.2], [80.1, 68.1], [81.3, 69.2],
    [81.9, 70], [82.2, 71], [82.4, 72.6], [82.6, 73], [83.7, 75],
  ] },
  { name: 'Trinity River', path: [
    [64.5, 35.4], [66.4, 36.6], [68.1, 37.5], [68.5, 37.8], [69.2, 38.7], [69.7, 39], [70.1, 39.1], [72.6, 38.7], [73.1, 38.8], [74, 39.4], [74.9, 40.3], [76.7, 43.3],
    [78.6, 45.6], [79.4, 46.8], [80.6, 50.2], [82.2, 53.3], [82.8, 55.1], [83.3, 56.2], [83.7, 56.6], [84.2, 56.9], [85.7, 57.5], [86.1, 57.8], [86.8, 58.8],
    [87.1, 60.1], [87.4, 62.4], [88, 64.9], [88.1, 66.9],
  ] },
  { name: 'Sabine River', path: [
    [78.1, 36.4], [81.5, 39], [82.7, 39.7], [83.9, 40.2], [86.3, 41], [87.3, 41.6], [89.6, 43.4], [91.6, 44.6], [92, 45], [93.2, 46.3],
  ] },
  { name: 'Neches River', path: [
    [81.3, 42.6], [82.3, 44.7], [83.8, 47.3], [85, 49.9], [85.3, 50.5], [86.6, 51.9], [87.9, 53.1], [90.1, 54.8], [91.3, 56.4], [92.1, 57.8], [92.4, 58.6], [92.6, 59.3],
    [92.5, 62], [92.6, 62.6], [93.9, 65.2],
  ] },
  { name: 'Guadalupe River', path: [
    [53.8, 64.5], [56.4, 64.6], [57.7, 64.8], [59, 65.2], [62.6, 66.7], [64.1, 67.6], [65, 68.3], [66.5, 70], [69, 72.1], [69.6, 72.7], [71.1, 75.4], [72.5, 77.2],
    [72.8, 77.8], [73.5, 79.5],
  ] },
  { name: 'Nueces River', path: [
    [50.2, 66.4], [50.5, 68.5], [51.2, 71.3], [51.5, 73.5], [51.9, 74.9], [52.8, 76.5], [54.3, 78.2], [55.6, 79.3], [57.1, 80.2], [59.9, 81.2], [62.2, 81.7],
    [65.7, 82.9], [66.5, 83.3], [67.7, 84.6], [68.9, 85],
  ] },
];

export const REGIONS: Region[] = [
  { id: 'panhandle', name: 'Panhandle', x: 44.5, y: 6.4, angle: 0 },
  { id: 'west', name: 'West Texas', x: 24.8, y: 67.5, angle: 0 },
  { id: 'hill', name: 'Hill Country', x: 49.6, y: 61, angle: 0 },
  { id: 'north', name: 'North Texas', x: 50.5, y: 29.6, angle: 0 },
  { id: 'piney', name: 'Piney Woods', x: 95.4, y: 45.5, angle: 82 },
  { id: 'gulf', name: 'Gulf Coast', x: 79.8, y: 91, angle: 0 },
  { id: 'south', name: 'South Texas', x: 64.4, y: 79.6, angle: 0 },
];

export const TOWNS: Town[] = [
  { id: 'dalhart', name: 'Dalhart', x: 32.5, y: 8.5, region: 'panhandle', label: { dx: 2.3, dy: 0, anchor: 'start' } },
  { id: 'amarillo', name: 'Amarillo', x: 38.5, y: 17.5, region: 'panhandle', label: { dx: 1.5, dy: -2.6, anchor: 'start' } },
  { id: 'childress', name: 'Childress', x: 49.5, y: 24, region: 'panhandle', label: { dx: 1.5, dy: -2.6, anchor: 'start' } },
  { id: 'lubbock', name: 'Lubbock', x: 37.5, y: 31.5, region: 'panhandle', label: { dx: -3.2, dy: 0, anchor: 'end' } },
  { id: 'elpaso', name: 'El Paso', x: 6.5, y: 48, region: 'west', label: { dx: 0, dy: -3.4, anchor: 'middle' } },
  { id: 'vanhorn', name: 'Van Horn', x: 16.5, y: 57, region: 'west', label: { dx: -1.5, dy: 2.6, anchor: 'end' } },
  { id: 'pecos', name: 'Pecos', x: 26, y: 50.5, region: 'west', label: { dx: 0, dy: -4.3, anchor: 'middle' } },
  { id: 'alpine', name: 'Alpine', x: 25, y: 63, region: 'west', label: { dx: 1.5, dy: -2.6, anchor: 'start' } },
  { id: 'midland', name: 'Midland', x: 36, y: 45.5, region: 'west', label: { dx: -1.5, dy: -2.6, anchor: 'end' } },
  { id: 'sanangelo', name: 'San Angelo', x: 46.5, y: 52, region: 'west', label: { dx: -2.4, dy: 3.1, anchor: 'end' } },
  { id: 'abilene', name: 'Abilene', x: 52, y: 41, region: 'west', label: { dx: -3.2, dy: 0, anchor: 'end' } },
  { id: 'brownwood', name: 'Brownwood', x: 58.5, y: 49.5, region: 'hill', label: { dx: -4, dy: 4.3, anchor: 'middle' } },
  { id: 'kerrville', name: 'Kerrville', x: 55.5, y: 63.5, region: 'hill', label: { dx: 4, dy: -4.3, anchor: 'middle' } },
  { id: 'austin', name: 'Austin', x: 67.5, y: 62, region: 'hill', label: { dx: 4, dy: -4.3, anchor: 'middle' } },
  { id: 'sanantonio', name: 'San Antonio', x: 61.5, y: 71.5, region: 'hill', label: { dx: -2.4, dy: 3.1, anchor: 'end' } },
  { id: 'wichitafalls', name: 'Wichita Falls', x: 61.5, y: 29, region: 'north', label: { dx: 1.5, dy: -2.6, anchor: 'start' } },
  { id: 'fortworth', name: 'Fort Worth', x: 66, y: 39.5, region: 'north', label: { dx: -4, dy: 3.4, anchor: 'middle' } },
  { id: 'dallas', name: 'Dallas', x: 75, y: 37.5, region: 'north', label: { dx: -4, dy: -3.4, anchor: 'middle' } },
  { id: 'waco', name: 'Waco', x: 71, y: 50.5, region: 'north', label: { dx: -2.3, dy: 0, anchor: 'end' } },
  { id: 'texarkana', name: 'Texarkana', x: 91.5, y: 33, region: 'piney', label: { dx: -1.5, dy: -2.6, anchor: 'end' } },
  { id: 'tyler', name: 'Tyler', x: 84, y: 42, region: 'piney', label: { dx: 3.2, dy: 0, anchor: 'start' } },
  { id: 'lufkin', name: 'Lufkin', x: 89.5, y: 51, region: 'piney', label: { dx: 4, dy: -3.4, anchor: 'middle' } },
  { id: 'huntsville', name: 'Huntsville', x: 81, y: 56.5, region: 'piney', label: { dx: -4, dy: 4.3, anchor: 'middle' } },
  { id: 'beaumont', name: 'Beaumont', x: 93, y: 63.5, region: 'gulf', label: { dx: 0, dy: 4.3, anchor: 'middle' } },
  { id: 'houston', name: 'Houston', x: 81.5, y: 67, region: 'gulf', label: { dx: 0, dy: 4.3, anchor: 'middle' } },
  { id: 'galveston', name: 'Galveston', x: 89.5, y: 73.5, region: 'gulf', label: { dx: 0, dy: 4.3, anchor: 'middle' } },
  { id: 'victoria', name: 'Victoria', x: 72, y: 75.5, region: 'gulf', label: { dx: 4, dy: 4.3, anchor: 'middle' } },
  { id: 'corpus', name: 'Corpus Christi', x: 67.5, y: 86, region: 'gulf', label: { dx: 2.4, dy: -3.1, anchor: 'start' } },
  { id: 'delrio', name: 'Del Rio', x: 44.5, y: 70, region: 'south', label: { dx: -1.5, dy: 2.6, anchor: 'end' } },
  { id: 'laredo', name: 'Laredo', x: 55.5, y: 87.5, region: 'south', label: { dx: -2.3, dy: 0, anchor: 'end' } },
  { id: 'riogrande', name: 'Rio Grande City', x: 59.5, y: 97.5, region: 'south', label: { dx: -2.3, dy: 0, anchor: 'end' } },
  { id: 'brownsville', name: 'Brownsville', x: 69, y: 102, region: 'south', label: { dx: 1.5, dy: 2.6, anchor: 'start' } },
];

const link = (a: TownId, b: TownId, terrain: Terrain | 'open', kind: Kind, length: number, path: [Point, Point], slots: 1 | 2 = 1): Link => ({ id: `${a}-${b}`, a, b, terrain, kind, length, slots, path });

export const LINKS: Link[] = [
  // prairie
  link('dalhart', 'amarillo', 'prairie', 'rail', 1, [[34.5, 11.5], [36.5, 14.5]]),
  link('dalhart', 'lubbock', 'prairie', 'rail', 4, [[30.7, 19.1], [31, 23.8]]),
  link('amarillo', 'lubbock', 'prairie', 'rail', 2, [[38.2, 22.2], [37.8, 26.8]], 2),
  link('amarillo', 'childress', 'prairie', 'rail', 2, [[42.2, 19.7], [45.8, 21.8]]),
  link('lubbock', 'childress', 'prairie', 'rail', 3, [[41.5, 29], [45.5, 26.5]]),
  link('childress', 'wichitafalls', 'prairie', 'rail', 2, [[53.5, 25.7], [57.5, 27.3]]),
  link('lubbock', 'midland', 'prairie', 'rail', 3, [[37, 36.2], [36.5, 40.8]]),
  link('wichitafalls', 'fortworth', 'prairie', 'rail', 2, [[63, 32.5], [64.5, 36]], 2),
  link('fortworth', 'waco', 'prairie', 'trestle', 2, [[67.7, 43.2], [69.3, 46.8]]),
  link('dallas', 'waco', 'prairie', 'rail', 3, [[73.7, 41.8], [72.3, 46.2]]),
  link('waco', 'austin', 'prairie', 'rail', 2, [[69.8, 54.3], [68.7, 58.2]], 2),
  link('austin', 'houston', 'prairie', 'trestle', 3, [[72.2, 63.7], [76.8, 65.3]], 2),
  link('sanantonio', 'victoria', 'prairie', 'trestle', 2, [[65, 72.8], [68.5, 74.2]]),
  link('laredo', 'corpus', 'prairie', 'rail', 3, [[59.5, 84.5], [63.9, 84.4]]),
  // pines
  link('dallas', 'texarkana', 'pines', 'rail', 4, [[80.3, 35.2], [85.8, 33.6]]),
  link('dallas', 'tyler', 'pines', 'rail', 1, [[78, 39], [81, 40.5]]),
  link('tyler', 'texarkana', 'pines', 'rail', 2, [[86.5, 39], [89, 36]]),
  link('texarkana', 'lufkin', 'pines', 'trestle', 4, [[91.9, 39.2], [91.5, 45.1]]),
  link('tyler', 'lufkin', 'pines', 'rail', 1, [[85.8, 45], [88, 48.1]]),
  link('waco', 'tyler', 'pines', 'trestle', 3, [[75.7, 48.1], [79.2, 44.9]]),
  link('tyler', 'huntsville', 'pines', 'trestle', 3, [[82.8, 46.9], [81.4, 52.3]]),
  link('lufkin', 'huntsville', 'pines', 'trestle', 2, [[86.7, 52.8], [83.8, 54.7]]),
  link('lufkin', 'beaumont', 'pines', 'rail', 3, [[91.5, 55.1], [93.3, 58.7]]),
  link('huntsville', 'beaumont', 'pines', 'trestle', 3, [[85, 58.8], [89, 61.2]]),
  link('huntsville', 'houston', 'pines', 'rail', 1, [[81.2, 60], [81.3, 63.5]], 2),
  // desert
  link('midland', 'abilene', 'desert', 'rail', 3, [[41.3, 44], [46.7, 42.5]]),
  link('midland', 'sanangelo', 'desert', 'rail', 2, [[39.5, 47.7], [43.4, 49.4]]),
  link('midland', 'pecos', 'desert', 'rail', 2, [[32.7, 47.2], [29.3, 48.8]]),
  link('pecos', 'elpaso', 'desert', 'rail', 5, [[19.6, 48.8], [13.1, 46.8]]),
  link('elpaso', 'vanhorn', 'desert', 'rail', 2, [[9.8, 51], [13.2, 54]]),
  link('vanhorn', 'pecos', 'desert', 'rail', 2, [[19.7, 54.8], [22.8, 52.7]]),
  link('alpine', 'delrio', 'desert', 'trestle', 5, [[34.9, 63.2], [39.5, 62.8]]),
  link('pecos', 'sanangelo', 'desert', 'rail', 4, [[32.7, 52.9], [39.5, 52.9]]),
  link('delrio', 'laredo', 'desert', 'rail', 5, [[49.8, 74.6], [52.6, 81.3]]),
  link('laredo', 'riogrande', 'desert', 'rail', 2, [[56.8, 90.8], [58.2, 94.2]]),
  // hills
  link('vanhorn', 'alpine', 'hills', 'rail', 2, [[19.3, 59], [22.2, 61]]),
  link('pecos', 'alpine', 'hills', 'rail', 2, [[25.7, 54.7], [25.3, 58.8]]),
  link('abilene', 'sanangelo', 'hills', 'rail', 2, [[50.2, 44.7], [48.3, 48.3]]),
  link('abilene', 'brownwood', 'hills', 'rail', 1, [[54.2, 43.8], [56.3, 46.7]]),
  link('fortworth', 'abilene', 'hills', 'rail', 3, [[61.3, 40], [56.7, 40.5]]),
  link('sanangelo', 'brownwood', 'hills', 'rail', 2, [[50.5, 51.2], [54.5, 50.3]]),
  link('sanangelo', 'kerrville', 'hills', 'rail', 3, [[49.5, 55.8], [52.5, 59.7]]),
  link('sanangelo', 'delrio', 'hills', 'rail', 4, [[45.8, 58], [45.2, 64]]),
  link('delrio', 'kerrville', 'hills', 'rail', 2, [[48.2, 67.8], [51.8, 65.7]]),
  link('kerrville', 'sanantonio', 'hills', 'rail', 1, [[57.5, 66.2], [59.5, 68.8]]),
  link('kerrville', 'austin', 'hills', 'trestle', 2, [[59.5, 63], [63.5, 62.5]]),
  link('austin', 'brownwood', 'hills', 'rail', 3, [[64.5, 57.8], [61.5, 53.7]]),
  link('austin', 'sanantonio', 'hills', 'trestle', 1, [[65.5, 65.2], [63.5, 68.3]], 2),
  // coast
  link('houston', 'beaumont', 'coast', 'trestle', 2, [[85.3, 65.8], [89.2, 64.7]]),
  link('houston', 'galveston', 'coast', 'trestle', 1, [[84.2, 69.2], [86.8, 71.3]], 2),
  link('galveston', 'beaumont', 'coast', 'trestle', 2, [[90.9, 69.2], [91.4, 67.1]]),
  link('galveston', 'victoria', 'coast', 'trestle', 4, [[83.2, 74.6], [78.3, 75.8]]),
  link('houston', 'victoria', 'coast', 'trestle', 3, [[76.9, 69.1], [74.4, 70.4]]),
  link('galveston', 'corpus', 'coast', 'ferry', 5, [[85.5, 80.3], [80.1, 87.8]]),
  link('victoria', 'corpus', 'coast', 'trestle', 2, [[70.2, 79.1], [68.4, 82]]),
  link('corpus', 'brownsville', 'coast', 'ferry', 4, [[72.5, 91], [71, 98.1]]),
  link('galveston', 'brownsville', 'coast', 'ferry', 5, [[90.7, 81.3], [92.6, 89.7]]),
  link('riogrande', 'brownsville', 'coast', 'rail', 2, [[62.9, 98.9], [65.9, 99.7]]),
  link('corpus', 'riogrande', 'coast', 'rail', 3, [[64.8, 89.8], [62.2, 93.7]]),
  // open
  link('fortworth', 'dallas', 'open', 'rail', 1, [[69, 38.8], [72, 38.2]], 2),
  link('wichitafalls', 'abilene', 'open', 'rail', 3, [[58.3, 33], [55.2, 37]]),
  link('lubbock', 'abilene', 'open', 'rail', 3, [[42.3, 34.7], [47.2, 37.8]]),
  link('waco', 'huntsville', 'open', 'trestle', 2, [[74.3, 52.5], [77.7, 54.5]]),
  link('sanantonio', 'laredo', 'open', 'trestle', 4, [[59.4, 76.5], [57.2, 81.5]]),
  link('austin', 'victoria', 'open', 'rail', 3, [[69, 66.5], [70.5, 71]]),
];

// ---------------------------------------------------------------- lookups

export const TOWN: Record<TownId, Town> = Object.fromEntries(TOWNS.map((t) => [t.id, t]));
export const LINK: Record<LinkId, Link> = Object.fromEntries(LINKS.map((l) => [l.id, l]));
export const REGION: Record<RegionId, Region> = Object.fromEntries(REGIONS.map((r) => [r.id, r])) as Record<RegionId, Region>;
/** the links at each town, in LINKS order */
export const LINKS_AT: Record<TownId, Link[]> = Object.fromEntries(TOWNS.map((t) => [t.id, LINKS.filter((l) => l.a === t.id || l.b === t.id)]));
export const otherEnd = (l: Link, town: TownId): TownId => (l.a === town ? l.b : l.a);
export const linkName = (l: Link) => `${TOWN[l.a].name}–${TOWN[l.b].name}`;

// ---------------------------------------------------------------- geometry (map units), for drawing, tapping and checking

/** The curve as an SVG path, e.g. for a `d` attribute. */
export function linkPath(l: Link): string {
  const a = TOWN[l.a], b = TOWN[l.b], [c, d] = l.path;
  return `M${a.x} ${a.y}C${c[0]} ${c[1]} ${d[0]} ${d[1]} ${b.x} ${b.y}`;
}

/** A point on the curve, t from 0 (town `a`) to 1 (town `b`). */
export function curveAt(l: Link, t: number): Point {
  const a = TOWN[l.a], b = TOWN[l.b], [c, d] = l.path, u = 1 - t;
  const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [w[0] * a.x + w[1] * c[0] + w[2] * d[0] + w[3] * b.x, w[0] * a.y + w[1] * c[1] + w[2] * d[1] + w[3] * b.y];
}

const STEPS = 60;
interface Measured { pts: Point[]; at: number[]; total: number }
const measured: Record<LinkId, Measured> = {};
/** The curve as 61 points with the distance along it to each (worked out once per link). */
export function measure(l: Link): Measured {
  return (measured[l.id] ??= (() => {
    const pts = Array.from({ length: STEPS + 1 }, (_, i) => curveAt(l, i / STEPS)), at = [0];
    for (let i = 1; i <= STEPS; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, at, total: at[STEPS] };
  })());
}

/** The place `dist` units along the link from town `a`, moved `side` units to the right of travel, and its heading in degrees. */
export function along(l: Link, dist: number, side = 0): { x: number; y: number; angle: number } {
  const { pts, at, total } = measure(l), d = Math.max(0, Math.min(total, dist));
  let i = 1;
  while (i < STEPS && at[i] < d) i++;
  const f = (d - at[i - 1]) / (at[i] - at[i - 1] || 1), [p, q] = [pts[i - 1], pts[i]];
  const dx = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dx, dy) || 1;
  return { x: p[0] + dx * f - (dy / n) * side, y: p[1] + dy * f + (dx / n) * side, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

/** How far to the side a slot's line runs: 0 for a single link. */
export const slotSide = (l: Link, slot: number) => (l.slots === 1 ? 0 : slot ? DOUBLE_GAP : -DOUBLE_GAP);

/** Where each of the link's sections starts and ends (distance from `a`) and its middle with heading, clear of the town markers. */
export function sections(l: Link, slot = 0): { from: number; to: number; x: number; y: number; angle: number }[] {
  const { total } = measure(l), size = (total - 2 * TOWN_R) / l.length, side = slotSide(l, slot);
  return Array.from({ length: l.length }, (_, i) => ({ from: TOWN_R + i * size, to: TOWN_R + (i + 1) * size, ...along(l, TOWN_R + (i + 0.5) * size, side) }));
}

/** Where a link's number or badge goes: the middle of the curve. */
export const linkMiddle = (l: Link) => along(l, measure(l).total / 2);

/** The link nearest a tap, if one is within `reach` units. */
export function linkNear(x: number, y: number, reach = 5): Link | null {
  let best: Link | null = null, near = reach;
  for (const l of LINKS) for (const [px, py] of measure(l).pts) { const d = Math.hypot(px - x, py - y); if (d < near) { near = d; best = l; } }
  return best;
}

export function inside(outline: Point[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, ay] = outline[i], [bx, by] = outline[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}
export const onLand = (x: number, y: number) => inside(OUTLINE, x, y) || BARRIERS.some((b) => inside(b.outline, x, y));

/** Do two lines, given as runs of points, cross? */
export function crosses(p: Point[], q: Point[]): boolean {
  const side = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) {
    const [a, b, c, d] = [p[i - 1], p[i], q[j - 1], q[j]];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  }
  return false;
}

// ---------------------------------------------------------------- the surveyor

/** Where each kind of country is found: a link of that terrain has at least one end in one of these. */
const COUNTRY: Record<Terrain, RegionId[]> = {
  prairie: ['panhandle', 'north', 'hill', 'south'], pines: ['piney'], desert: ['west', 'south'], hills: ['hill', 'west'], coast: ['gulf', 'south'],
};

/** Everything wrong with the map as a phone chart and as a board; an empty list means it's sound. */
export function mapProblems(): string[] {
  const bad: string[] = [];
  const need = (ok: boolean, text: string) => { if (!ok) bad.push(text); };
  const gap = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const onSheet = ([x, y]: Point) => x >= 1 && y >= 1 && x <= MAP_W - 1 && y <= MAP_H - 1;

  need(TOWNS.length >= 28 && TOWNS.length <= 34, `${TOWNS.length} towns`);
  need(LINKS.length >= 58 && LINKS.length <= 68, `${LINKS.length} links`);
  need(new Set(TOWNS.map((t) => t.id)).size === TOWNS.length && new Set(LINKS.map((l) => l.id)).size === LINKS.length, 'two things share an id');
  for (const [what, o] of [['the state', OUTLINE], ...BARRIERS.map((b) => [b.name, b.outline] as const)] as const) {
    need(o.every(onSheet), `${what} runs off the sheet`);
    need(o.reduce((n, p, k) => { const q = o[(k + 1) % o.length]; return n + p[0] * q[1] - q[0] * p[1]; }, 0) > 0, `${what} isn't drawn clockwise`);
    for (let a = 0; a < o.length; a++) for (let b = a + 2; b < o.length; b++) if (a || b < o.length - 1) need(!crosses([o[a], o[a + 1]], [o[b], o[(b + 1) % o.length]]), `${what} crosses itself near ${o[a]}`);
  }

  for (const t of TOWNS) {
    need(onLand(t.x, t.y), `${t.name} is in the water`);
    need(t.x >= 5 && t.y >= 5 && t.x <= MAP_W - 5 && t.y <= MAP_H - 5, `${t.name} is too near the edge`);
    need(!!REGION[t.region], `${t.name} has no region`);
    for (const u of TOWNS) if (u.id < t.id) need(gap([t.x, t.y], [u.x, u.y]) >= 9, `${t.name} and ${u.name} are too close`);
    const n = LINKS_AT[t.id].length;
    need(n >= 2 && n <= 7, `${t.name} has ${n} links`);
  }
  for (const r of REGIONS) { const n = TOWNS.filter((t) => t.region === r.id).length; need(n >= 3 && n <= 7, `${r.name} has ${n} towns`); }

  for (const l of LINKS) {
    const a = TOWN[l.a], b = TOWN[l.b];
    if (!a || !b || a === b) { bad.push(`${l.id} has a bad end`); continue; }
    const name = linkName(l), m = measure(l), size = (m.total - 2 * TOWN_R) / l.length;
    need(l.length >= 1 && l.length <= 5 && Number.isInteger(l.length), `${name} is ${l.length} long`);
    need(size >= 3 && size <= 9, `${name}'s sections are ${size.toFixed(1)} units`);
    need(m.pts.every(onSheet), `${name} runs off the sheet`);
    for (const t of TOWNS) if (t !== a && t !== b) need(m.pts.every((p) => gap(p, [t.x, t.y]) >= 3.6), `${name} runs through ${t.name}`);
    const wet = m.pts.filter(([x, y]) => !onLand(x, y)).length / m.pts.length;
    if (l.kind === 'ferry') { need(wet >= 0.5, `${name} is mostly over land`); need(l.terrain === 'coast', `${name} is a ferry inland`); }
    else if (l.kind === 'rail') need(wet <= 0.05, `${name} leaves the land`);
    else need(wet > 0.02 || RIVERS.some((r) => crosses(m.pts, r.path)), `${name} is a trestle over dry land`);
    if (l.terrain !== 'open') need(COUNTRY[l.terrain].some((r) => r === a.region || r === b.region), `${name} isn't ${l.terrain} country`);
  }

  for (let i = 0; i < LINKS.length; i++) for (let j = 0; j < i; j++) {
    const p = LINKS[i], q = LINKS[j], P = measure(p), Q = measure(q);
    const shared = [p.a, p.b].filter((t) => t === q.a || t === q.b);
    need(shared.length < 2, `${linkName(p)} is there twice`);
    const wide = 1.6 + (p.slots === 2 ? DOUBLE_GAP : 0) + (q.slots === 2 ? DOUBLE_GAP : 0);
    // links may close up only as they come in to a town they share
    const clear = (M: Measured, l: Link) => M.pts.filter((_, k) => shared.every((t) => (l.a === t ? M.at[k] : M.total - M.at[k]) > 5));
    need(clear(P, p).every((x) => clear(Q, q).every((y) => gap(x, y) >= wide)), `${linkName(p)} and ${linkName(q)} touch`);
    for (const [l, M] of [[p, Q], [q, P]] as const) { const c = linkMiddle(l); need(M.pts.every((x) => gap(x, [c.x, c.y]) >= 2.6), `the middle of ${linkName(l)} is crowded by ${linkName(l === p ? q : p)}`); }
  }

  const seen = new Set([TOWNS[0].id]), queue = [TOWNS[0].id];
  for (let t = queue.pop(); t; t = queue.pop()) for (const l of LINKS_AT[t]) { const u = otherEnd(l, t); if (!seen.has(u)) { seen.add(u); queue.push(u); } }
  need(seen.size === TOWNS.length, 'some towns are cut off');

  // every suit has as many cards, so every terrain needs about as much track
  for (const t of Object.keys(COUNTRY) as Terrain[]) {
    const mine = LINKS.filter((l) => l.terrain === t), n = mine.reduce((x, l) => x + l.length, 0);
    need(mine.length >= 9 && mine.length <= 15 && n >= 25 && n <= 36, `${t} has ${mine.length} links and ${n} sections`);
  }
  const kinds = (k: Kind) => LINKS.filter((l) => l.kind === k).length;
  need(kinds('trestle') >= 8 && kinds('ferry') >= 3 && kinds('rail') >= 30, 'the kinds are out of balance');
  for (let n = 1; n <= 5; n++) { const c = LINKS.filter((l) => l.length === n).length; need(c >= 4 && c <= 28, `${c} links of length ${n}`); }
  const doubles = LINKS.filter((l) => l.slots === 2).length;
  need(doubles >= 5 && doubles <= 12, `${doubles} double links`);
  return bad;
}
