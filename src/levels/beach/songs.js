// The song of Salt Cay. `lufs`: how loud the recording is. `start`, `end`: where one begins and stops to hear it, in seconds. `marks`: beats on which it can go on if she comes back. How they are played: core/soundtrack.js
import stomp from './songs/aberdeen-stomp.mp3';

export const STOMP = { name: 'Aberdeen Stomp', artist: 'Jake Wildwood', by: 'jake', where: 'On the back of the donkeycorn', file: stomp, lufs: -13.3, start: 0.29, end: 92.48, secret: 'corn', marks: [7, 12.46, 20, 27.11, 31.94, 36.84, 40.69, 44.1, 49.89, 53.97, 61.89, 66.79, 74.2] };
