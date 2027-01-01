import { soft, text } from './notebook.js';

// What the girl draws in her notebook while the cat is under way: the times of that evening on the left, and everybody she knows on the right, each with something they like to have in their hands.
// Everything is a list of strokes in millimeters, from the upper left corner of the left page (see notebook.js).

/** The evening, line by line. The third one is missing in the ship's log */
const ROWS = [['6:40', 'he leaves'], ['6:52', 'last heard'], ['7:05', 'his voice'], ['7:16', 'the flash']];
export const low = (i) => 52.5 + i * 28.5, row = (i) => [...text(ROWS[i][0], 31, low(i), 6, 40 + i), ...text(ROWS[i][1], 73, low(i), 6, 60 + i)], struck = (i) => [soft([[29, low(i) - 4.6], [58, low(i) - 5.8], [96, low(i) - 3.6], [138, low(i) - 5.4]])], title = () => text('That evening', 31, 24, 6, 3);
/** Under the first of the three questions, once it is known */
export const answer = () => [...text('In the pause before', 180, 60, 5, 90), ...text('he left, at 6:24.', 180, 68, 5, 91)];

const ring = (x, y, r, ry = r, n = 9) => Array.from({ length: n + 1 }, (_, i) => [x + Math.sin((i / n) * 6.283) * r, y + Math.cos((i / n) * 6.283) * ry]), pts = (s) => s.split('|').map((q) => q.split(' ').map((p) => p.split(',').map(Number)));
/** Somebody: 20 wide and 38 high, the feet at 0 */
const BODY = '7,25 6,19 5.4,13 10,12.6 14.6,13 14,19 13,25 10,25.4 7,25|8,13 8,3 5.8,2.4|12,13 12,3 14.2,2.4', ARMS = '7,24 4.4,21 2.8,17|13,24 15.4,21 17,17', FACE = '8.6,30.4 8.6,31.2|11.4,30.4 11.4,31.2|8.4,28.2 10,27.9 11.6,28.2';
/** And what belongs to each of them. hands: instead of arms that hang down */
const WHO = {
  renzo: { own: '6.8,33.4 5.4,36 7.4,38 10,37.4 12.6,38 14.6,36 13.2,33.4|17,17 18.6,22 19.4,26', more: [ring(19.4, 27.2, 1.5)] }, juno: { size: 0.74, own: '6.6,32 4.2,29 3.6,24.6|13.4,32 15.8,29 16.4,24.6|4.6,20.4 10,19 15.4,20.4 15.4,14.6 10,13.2 4.6,14.6 4.6,20.4|10,19 10,13.2' },
  table1: { own: '6.4,31.6 7.4,34.2 10,34.8 12.6,34.2 13.6,31.6|13.6,19 14.4,16.2 17.8,16.2 18.8,19 13.6,19|15.2,20.6 14.8,22.2|17,20.6 17.4,22.4' }, table2: { own: '5.6,24 5.4,30 7,34.2 10,35.2 13,34.2 14.6,30 14.4,24|6.6,24.6 6.2,30 7.6,33.6|13.4,24.6 13.8,30 12.4,33.6|6,27 5.8,31 7.4,34|14,27 14.2,31 12.6,34|8,34.2 10,33.4 12,34.2' },
  cup: { own: '6.8,32.4 8,34.4 12,34.4 13.2,32.4|14.6,19.8 14.8,15.4 18.2,15.4 18.4,19.8 14.6,19.8|18.4,18.8 20,18 18.3,16.6|15.8,21.4 16.6,23 15.8,24.6|17.4,21.4 18.2,23' }, sofa: { own: '6,29 5,31 6.4,32.6 6,34.6 8.4,34.6 10,36 11.6,34.6 14,34.6 13.6,32.6 15,31 14,29|14.6,20.6 19.6,21.2 19.6,15.4 14.6,14.8 14.6,20.6|16,20.8 16,15' },
  chess: { own: '6,28 5.6,32 8,35 12,35 14.4,32 14,28|15,9 20,9|15.6,9 16.6,12 16.6,15 18.6,15 18.6,12 19.6,9|17.6,15 17.6,19|16,17.4 19.2,17.4' }, matti: { own: '6.2,29.4 7,26.4 10,24.8 13,26.4 13.8,29.4|14,16.6 20.4,16.6 19,14 15.4,14 14,16.6|17,16.6 17,24|17,23.4 20,18 17,18' },
  walk1: { own: '6.6,32.6 8,34.6 12,34.6 13.8,32.6 17,31.6 18.2,28 16.8,24.8|13.8,32.6 16,30.6 16.4,27' }, walk2: { own: '6.4,31.4 7.4,34 12.6,34 13.6,31.4|15.4,11 19.8,11 19.2,15 16,15 15.4,11|17.6,15 17.6,21|17.6,19 20,21.4|17.6,17.6 15.2,20', more: [ring(10, 36, 1.9)] },
  bench: { own: '6.4,32 8,34.4 12,34.4 13.6,32|16.2,17 18.4,17 18.4,13 16.2,13 16.2,17|17.3,17 17.3,24|16.6,24 18,24' }, rack: { own: '6,27 5.6,32 8,34.8 12,34.8 14.4,32 14,27|13.8,21.6 19.8,21.6 19.8,13.6 13.8,13.6 13.8,21.6|15,19.4 18.6,19.4|15,17.4 18.6,17.4|15,15.4 17.6,15.4' },
  captain: { own: '5.4,33 10,32.4 14.6,33 14,36.4 10,37.2 6,36.4 5.4,33|14.6,33 17,32|9,35 11,35|10,34 10,36' }, watch: { face: '8.4,28.2 10,27.9 11.6,28.2', hands: '7,24 3.6,25.4 6.6,30|13,24 16.4,25.4 13.4,30', own: '6.8,33.2 8,34.6 12,34.6 13.2,33.2', more: [ring(8.2, 30.8, 1.7), ring(11.8, 30.8, 1.7)] },
  tomek: { hands: '7,24 4.4,21 2.8,17|13,24 16,22.4 18.4,20.4', own: '6.6,32 8.4,34.2 11.6,34.2 13.4,32|15.4,3 21,3|18.2,3 18.9,19', more: [ring(19, 20.4, 1.4)] },
};
/** In which order they stand on the page: four in a row */
export const ABOARD = ['renzo', 'walk2', 'watch', 'juno', 'chess', 'cup', 'matti', 'table2', 'table1', 'captain', 'sofa', 'bench', 'rack', 'tomek', 'walk1'];
export const COLS = 4, spot = (i) => [178 + (i % COLS) * 28 + 10, 54 + Math.floor(i / COLS) * 47.5 - 18];
const on = (i, l) => { const [x, y] = spot(i); return l.map((q) => soft(q).map(([a, b]) => [x - 10 + a, y + 18 - b])); };
export const someone = (i) => { const o = WHO[ABOARD[i]], k = o.size || 1; return on(i, [ring(10, 30, 4.1), ...pts(BODY), ...pts(o.hands || ARMS), ...pts(o.face || FACE), ...pts(o.own), ...(o.more || [])].map((q) => q.map(([x, y]) => [10 + (x - 10) * k, y * k]))); };
/** With the pencil round somebody, once and a little further */
export const ringed = (i) => on(i, [Array.from({ length: 24 }, (_, j) => { const w = 0.5 + j * 0.3; return [10 + Math.sin(w) * (12.6 + j * 0.03), 18.6 + Math.cos(w) * (21.4 + j * 0.04)]; })]);
/** A small tick beside somebody's feet */
export const ticked = (i) => on(i, [[[17.4, 5.4], [19.6, 1.8], [24.6, 11.2]]]);
export const crossed = (i) => on(i, [[[0, 36], [10, 18], [20, 2]], [[20, 35], [9, 19], [1, 3]]]);

// ---- how, and why
/** Under the second and the third question, once they are known */
export const HOW = () => [...text('The pin was hidden', 180, 117, 5, 92), ...text('on the bridge.', 180, 125, 5, 93)], WHY = () => [...text('Matti would have', 180, 174, 5, 94), ...text('seen the dish.', 180, 182, 5, 95)];
/** Once round the pin while it lies on the page: its ring, down one side, round the tip and up the other, and a bit of the thread. x, y: the middle of it, w and h: how large it is, in millimeters */
export const around = (x, y, w, h) => { const r = w / 2, k = r * 0.5, top = y - h / 2 + r, end = y + h / 2; return [soft([[x - k, top + r * 0.95], [x - r, top + r * 0.35], [x - r * 1.02, top - r * 0.4], [x - r * 0.45, top - r], [x + r * 0.45, top - r], [x + r * 1.02, top - r * 0.4], [x + r, top + r * 0.35], [x + k, top + r * 0.95]]), soft([[x + k, top + r * 0.95], [x + k * 1.05, (top + end) / 2], [x + k * 0.95, end - k], [x + k * 0.3, end + 0.6], [x - k * 0.4, end + 0.5], [x - k, end - k], [x - k * 1.04, (top + end) / 2], [x - k * 0.95, top + r * 0.9]])]; };

/** How far it is from here to home: the ship, the earth, and a line with a mark for each year. All of it lies across both pages */
export const SHIP = 50, HOME = 252, WAY = 88, year = (k) => SHIP + ((HOME - SHIP) * k) / 4;
export const way = () => [...text('A letter', 31, 24, 6, 5), ...text('4 years', 180, 24, 6, 6), ...pts('-9,-6 5,-6 9,0 5,6 -9,6 -9,-6|-9,-4 -13,-7|-9,4 -13,7|-3,-6 -3,6|3,-6 3,6').map((l) => l.map(([a, b]) => [SHIP - 8 + a, WAY + b])), ring(HOME + 11, WAY, 10, 10, 14), soft([[HOME + 5, WAY - 7], [HOME + 9, WAY - 3], [HOME + 8, WAY + 2], [HOME + 12, WAY + 6]]), soft([[HOME + 15, WAY - 8], [HOME + 14, WAY - 3], [HOME + 19, WAY]]), [[SHIP + 4, WAY], [HOME - 2, WAY - 0.4]], ...[1, 2, 3].map((k) => [[year(k), WAY - 5], [year(k) + 0.4, WAY + 5]]), ...text('here', SHIP - 18, WAY + 20, 5, 7), ...text('home', HOME - 6, WAY + 24, 5, 8), ...['1', '2', '3'].flatMap((t, i) => text(t, year(i + 1) - 1.5, WAY + 14, 4, 20 + i))];
/** Where the answer is now, and how long the two ways take: her question from halfway out, and the answer all the way */
export const now = () => [[[year(0.34) - 3, WAY - 3], [year(0.34) + 3, WAY + 3]], [[year(0.34) + 3, WAY - 3], [year(0.34) - 3, WAY + 3]], ring(year(0.34), WAY, 6, 6, 12)];
export const there = () => [soft([[year(2.05), WAY - 13], [year(2.5), WAY - 21], [year(3.3), WAY - 21], [year(3.85), WAY - 12]]), [[year(3.85), WAY - 12], [year(3.7), WAY - 18]], [[year(3.85), WAY - 12], [year(3.7), WAY - 11]], ...text('2', year(2.88), WAY - 26, 6, 24)], back = () => [soft([[year(3.8), WAY + 34], [year(2.6), WAY + 46], [year(1.4), WAY + 46], [year(0.15), WAY + 32]]), [[year(0.15), WAY + 32], [year(0.32), WAY + 32]], [[year(0.15), WAY + 32], [year(0.22), WAY + 39]], ...text('4', 160, WAY + 60, 6, 25)], who = () => text('So who wrote it?', 170, 192, 6.5, 26);
