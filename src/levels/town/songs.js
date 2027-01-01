// What Jake Wildwood plays in front of the Town Hall: all of his Book 1, in its order. `lufs`: how loud the recording is. `start`, `end`: where one begins and stops to hear it, in seconds. `marks`: beats on which it can go on if she comes back. How they are played: core/soundtrack.js. Made with tools/music/songs.py
import { MORNING } from '../farm/songs.js';
import rain from './songs/rain-and-coffee.mp3';
import idaho from './songs/idaho-quickdraw.mp3';
import lily from './songs/lily-girl-waltz.mp3';
import caulk from './songs/caulk-up-the-walk.mp3';
import oxbow from './songs/oxbow-blues.mp3';
import piney from './songs/pineywoods-bending.mp3';
import pony from './songs/pony-dance.mp3';
import reunion from './songs/reunion-blues.mp3';
import lady from './songs/lady-had-a-baby.mp3';
import rattlebag from './songs/rattlebag-reel.mp3';
import patton from './songs/patton-jig.mp3';
import retreat from './songs/retreat.mp3';
import sunline from './songs/sunline-on-jacket.mp3';

export const RAIN = { name: 'Rain and Coffee', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: rain, lufs: -17.4, start: 0.38, end: 87.65, marks: [8.09, 11.62, 18.44, 23.27, 30.46, 35.21, 39.37, 44.93, 52.21, 57.37, 61.53, 66.38, 73.54] };
export const IDAHO = { name: 'Idaho Quickdraw', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: idaho, lufs: -17.6, start: 0.12, end: 104.80, marks: [6.85, 13.27, 19.65, 23.02, 27.58, 31.36, 35.72, 42.49, 47.4, 51.77, 56.01, 60.78, 64.68, 69.84, 73.82, 78.39, 83.95, 88.3] };
export const LILY = { name: 'Lily Girl Waltz', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: lily, lufs: -18.1, start: 0.44, end: 94.35, marks: [6.49, 11.96, 17.52, 23.16, 28.69, 32.07, 39.66, 45.2, 50.51, 55.85, 61.08, 66.26, 71.81, 77.08] };
export const CAULK = { name: 'Caulk Up the Walk', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: caulk, lufs: -16.4, start: 0.40, end: 106.63, marks: [6.4, 12.81, 18.61, 23.85, 29.6, 35.39, 41.27, 48.91, 55.84, 61.85, 66.44, 73.44, 79.18, 86.04, 91.51] };
export const OXBOW = { name: 'Oxbow Blues', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: oxbow, lufs: -18.2, start: 0.26, end: 112.94, marks: [6.55, 12.35, 19.63, 23.82, 29.61, 35.39, 38.75, 46.2, 52.01, 59.43, 65.25, 70.69, 78.0, 81.84, 85.28, 92.84, 99.45] };
export const PINEY = { name: 'Pineywoods Bending', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: piney, lufs: -17.2, start: 0.35, end: 108.68, marks: [3.9, 10.11, 16.16, 22.27, 28.3, 34.53, 40.66, 44.94, 52.11, 56.55, 60.42, 67.97, 74.51, 81.97, 88.02, 94.7] };
export const PONY = { name: 'Pony Dance', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: pony, lufs: -17.8, start: 0.46, end: 114.90, marks: [7.69, 14.02, 19.61, 26.75, 31.94, 38.21, 44.55, 49.52, 55.78, 62.64, 66.44, 70.76, 77.61, 81.15, 88.76, 92.58, 97.5] };
export const REUNION = { name: 'Reunion Blues', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: reunion, lufs: -19.0, start: 0.33, end: 123.40, marks: [7.75, 11.34, 16.63, 23.75, 29.18, 36.7, 43.47, 50.77, 57.73, 64.86, 68.87, 73.0, 78.6, 82.51, 86.36, 93.72, 100.76, 107.87] };
export const LADY = { name: 'Lady Had a Baby', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: lady, lufs: -18.4, start: 0.53, end: 120.06, marks: [4.51, 8.52, 12.1, 16.62, 24.12, 28.66, 35.45, 42.79, 46.36, 52.78, 58.49, 64.88, 69.09, 72.45, 79.02, 85.4, 89.33, 95.49, 101.26, 107.67] };
export const RATTLEBAG = { name: 'Rattlebag Reel', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: rattlebag, lufs: -15.2, start: 0.42, end: 89.64, marks: [7.0, 10.9, 15.75, 19.2, 24.76, 28.67, 35.24, 39.08, 44.74, 52.06, 58.39, 61.93, 67.51, 73.14] };
export const PATTON = { name: 'Patton Jig', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: patton, lufs: -18.7, start: 0.16, end: 81.17, marks: [4.54, 9.41, 13.75, 19.17, 23.97, 27.67, 34.01, 38.93, 43.71, 47.95, 53.87, 60.61, 68.21] };
export const RETREAT = { name: 'Retreat', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: retreat, lufs: -17.9, start: 0.30, end: 95.21, marks: [5.02, 12.55, 16.86, 22.26, 28.71, 35.24, 39.63, 45.07, 49.41, 52.69, 59.22, 65.83, 70.23, 73.46, 77.8] };
export const SUNLINE = { name: 'Sunline on Jacket', artist: 'Jake Wildwood', by: 'jake', where: 'In front of the Town Hall', file: sunline, lufs: -19.2, start: 0.39, end: 119.33, marks: [6.51, 12.37, 17.56, 23.9, 29.53, 34.76, 40.71, 44.35, 51.97, 58.86, 65.86, 71.47, 78.65, 82.7, 88.92, 92.98, 97.27, 101.61] };
/** The book from its first page to its last. Number ten is the one the farm begins with */
export const BOOK = [RAIN, IDAHO, LILY, CAULK, OXBOW, PINEY, PONY, REUNION, LADY, MORNING, RATTLEBAG, PATTON, RETREAT, SUNLINE];
