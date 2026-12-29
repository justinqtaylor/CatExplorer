// The songs of the mountains. `lufs`: how loud the recording is. `start`, `end`: where one begins and stops to hear it, in seconds. `marks`: beats on which it can go on if she comes back. How they are played: core/soundtrack.js
import golden from './songs/golden-sky-mountains.mp3';
import summit from './songs/near-the-summit.mp3';

export const GOLDEN = { name: 'Golden Sky Mountains', artist: 'Jake Wildwood', by: 'jake', where: 'Around the mountain hut', file: golden, lufs: -20.6, start: 3.06, end: 179.09, marks: [11.02, 15.66, 19.54, 24.67, 29.01, 32.89, 40.74, 44.87, 48.66, 55.74, 62.29, 68.11, 71.6, 78.33, 82.7, 86.71, 93.01, 98.95, 106.19, 109.72, 117.41, 125.3, 133.08, 140.98, 147.99, 153.4, 158.76] };
export const SUMMIT = { name: 'Near the Summit', artist: 'Jake Wildwood', by: 'jake', where: 'Up on the Tooth', file: summit, lufs: -20.1, start: 0.44, end: 109.98, marks: [4.38, 10.44, 15.2, 20.42, 26.55, 30.61, 34.84, 41.39, 48.86, 56.23, 63.47, 69.51, 74.89, 79.17, 83.93, 87.5, 94.17] };
