// The songs of the market. `lufs`: how loud the recording is. `start`, `end`: where one begins and stops to hear it, in seconds. `marks`: beats on which it can go on if she comes back. How they are played: core/soundtrack.js
import santivo from './songs/streets-of-santivo.mp3';
import chilis from './songs/dried-chilis.mp3';

export const SANTIVO = { name: 'Streets of Sant’Ivo', artist: 'Mid-Air Machine', by: 'midair', where: 'At the Christmas market', file: santivo, lufs: -14.8, start: 0.88, end: 136.15, marks: [6.19, 13.2, 17.68, 24.41, 28.9, 35.63, 43.48, 47.68, 54.69, 62.54, 69.27, 72.64, 76.57, 81.6, 88.34, 95.07, 99.83, 104.04, 110.49, 117.5] };
export const CHILIS = { name: 'Dried Chilis', artist: 'Jake Wildwood', by: 'jake', where: 'At the Christmas market', file: chilis, lufs: -18.2, start: 2.45, end: 139.86, marks: [9.39, 15.17, 22.39, 27.59, 33.59, 40.53, 46.61, 52.42, 55.9, 60.73, 68.55, 76.38, 84.04, 91.66, 95.75, 99.67, 106.12, 113.53, 117.85, 122.49] };
