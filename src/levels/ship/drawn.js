import { soft, text } from './notebook.js';

// What the girl draws in her notebook while the cat is under way: the times of that evening on the left, and everybody she knows on the right, each with something they like to have in their hands.
// Everything is a list of strokes in millimeters, from the upper left corner of the left page (see notebook.js).

/** The evening, line by line. The third one is missing in the ship's log */
const ROWS = [['18:40', 'he leaves'], ['18:52', 'no answer'], ['19:05', 'his voice'], ['19:16', 'the light']];
export const low = (i) => 52.5 + i * 28.5, row = (i) => [...text(ROWS[i][0], 31, low(i), 6, 40 + i), ...text(ROWS[i][1], 73, low(i), 6, 60 + i)], struck = (i) => [soft([[29, low(i) - 4.6], [58, low(i) - 5.8], [96, low(i) - 3.6], [138, low(i) - 5.4]])], title = () => text('That evening', 31, 24, 6, 3);
/** Under the first of the three questions, once it is known */
export const answer = () => [...text('In the pause before', 180, 60, 5, 90), ...text('he left, at 18:24.', 180, 68, 5, 91)];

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
export const crossed = (i) => on(i, [[[0, 36], [10, 18], [20, 2]], [[20, 35], [9, 19], [1, 3]]]);
