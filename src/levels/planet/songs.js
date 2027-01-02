// What is heard on the small world. `lufs`: how loud the recording is. `start`, `end`: where one begins and stops to hear it, in seconds. `marks`: beats on which it can go on if she comes back. How they are played: core/soundtrack.js
import crash from './data/crash-landing.mp3';
import pluto from './data/small-town-on-pluto.mp3';
import caverns from './data/crystal-caverns.mp3';
import robobull from './data/robobull-rider.mp3';

export const CRASH = { name: 'An Unfortunate Crash Landing', artist: 'Jake Wildwood', by: 'jake', where: 'Landing on Matti\u2019s World', file: crash, lufs: -15.6, start: 0.43, end: 103.5, once: true, marks: [4.12, 9.34, 14.55, 20.81, 26.04, 29.15, 36.44, 39.6, 46.89, 50.03, 53.14, 59.41, 67.23, 74.03, 81.81, 89.69] };
export const PLUTO = { name: 'A Small Town On Pluto', artist: 'HoliznaCC0', by: 'holizna', where: 'On Matti\u2019s World', file: pluto, lufs: -16.5, start: 0.13, end: 227.3, marks: [5.77, 11.43, 18.1, 24.76, 30.1, 34.1, 40.76, 46.1, 50.1, 55.44, 62.1, 66.09, 71.43, 78.1, 82.09, 87.43, 94.1, 98.09, 103.43, 106.45, 111.09, 118.11, 126.09, 131.43, 135.43, 140.77, 147.43, 151.43, 156.77, 160.76, 167.43, 172.77, 179.43, 183.42, 188.76, 195.43, 202.09, 208.76, 212.77] };
export const CAVERNS = { name: 'Exploring the Crystal Caverns', artist: 'Jake Wildwood', by: 'jake', where: 'Under Matti\u2019s World', file: caverns, lufs: -12.8, start: 0.53, end: 160.5, secret: 'caverns', hides: true, marks: [7.7, 14.29, 17.29, 22.09, 29.27, 33.82, 39.46, 45.52, 53.02, 57.48, 62.59, 67.72, 74.89, 81.84, 89.29, 94.1, 98.3, 103.69, 110.61, 115.41, 119.8, 124.7, 130.97, 138.77, 143.86] };
export const RIDER = { name: 'The Best Robobull Rider on Mercury', artist: 'Jake Wildwood', by: 'jake', where: 'Riding on Matti\u2019s World', file: robobull, lufs: -15.7, start: 0.5, end: 141.5, marks: [8.52, 11.22, 19.38, 24.82, 29.1, 37.12, 42.57, 50.91, 56.54, 61.95, 67.1, 73.9, 77.01, 84.85, 90.35, 97.34, 102.58, 107.99, 116.19, 121.75, 126.98, 132.73] };
