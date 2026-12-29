// The songs of the farm. `lufs`: how loud the recording is. `start`, `end`: where one begins and stops to hear it, in seconds. `marks`: beats on which it can go on if she comes back. How they are played: core/soundtrack.js
import morning from './songs/slow-morning.mp3';
import dublin from './songs/mistake-in-dublin.mp3';
import farmer from './songs/playing-farmer.mp3';
import hay from './songs/laying-in-the-hay.mp3';
import rail from './songs/split-rail.mp3';
import royalty from './songs/misplaced-royalty.mp3';

export const MORNING = { name: 'Slow Morning', artist: 'Jake Wildwood', by: 'jake', where: 'Out on the farm', file: morning, lufs: -20.4, start: 0.22, end: 107.39, marks: [4.75, 9.23, 13.36, 20.49, 23.58, 30.01, 34.4, 38.46, 44.92, 51.53, 58.71, 62.29, 66.74, 72.43, 79.68, 85.04, 89.13] };
export const DUBLIN = { name: 'Mistake in Dublin', artist: 'Jake Wildwood', by: 'jake', where: 'Out on the farm', file: dublin, lufs: -17.9, start: 0.37, end: 99.02, marks: [6.4, 13.36, 19.61, 22.6, 27.18, 35.1, 42.01, 47.08, 50.23, 58.08, 64.96, 71.71, 74.94, 79.58] };
export const FARMER = { name: 'Playing Farmer', artist: 'Jake Wildwood', by: 'jake', where: 'In the barn', file: farmer, lufs: -18.9, start: 0.31, end: 103.05, marks: [7.44, 11.34, 15.96, 23.69, 26.81, 34.56, 42.39, 46.96, 54.27, 57.87, 62.47, 66.09, 73.99, 81.33] };
export const HAY = { name: 'Laying in the Hay', artist: 'Jake Wildwood', by: 'jake', where: 'In the barn', file: hay, lufs: -14.5, start: 0.08, end: 88.05, marks: [7.18, 13.78, 16.87, 21.77, 29.22, 34.05, 39.27, 42.76, 47.01, 53.93, 60.5, 67.84] };
export const RAIL = { name: 'Split Rail', artist: 'Jake Wildwood', by: 'jake', where: 'In the cottage', file: rail, lufs: -14.8, start: 0.16, end: 116.47, marks: [7.74, 12.8, 17.38, 24.34, 27.39, 32.7, 39.51, 44.99, 48.03, 53.53, 59.03, 62.03, 66.56, 70.02, 76.77, 82.77, 86.81, 93.17, 96.67] };
export const ROYALTY = { name: 'Misplaced Royalty', artist: 'Jake Wildwood', by: 'jake', where: 'In the round tower', file: royalty, lufs: -18.1, start: 0.43, end: 69.86, marks: [6.14, 12.27, 16.59, 23.62, 28.52, 34.14, 39.69, 45.31, 51.81] };
