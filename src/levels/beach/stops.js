// The places that the map can take her to: both ends of the island and the town in between from the beginning, and the others once she has found her own way there. Donkeys are always there, and
// at every place a mother has her foal with her, so that nobody has to go on by paw. The two far ones have open ground around them, see `stopnorth` and `stopsouth` in sites.js.

/** `x`, `z`, `yaw`: where the cat stands. `herd`: [which coat, x, z, which way, where it grazes: x0, x1, z0, z1, the coat of its foal, if it has one].
 *  `at`: the number of the place in NAMES (minimap.js) where she has to have been. `note`: what has to be remembered instead. `hidden`: it has no name in the list before that.
 *  `side`: on which side of the point its donkey is on the map, 1 is to the right. `down`: how far below it, in pixels. */
export const STOPS = [
  { id: 'north', where: 'At the north end', down: 10, name: 'North East Point', x: 1975, z: 2892, yaw: 0.72, herd: [[1, 1980, 2896.5, -2.0, [1974, 1987, 2890, 2904], 2], [3, 1985, 2901, 0.6, [1978, 1988, 2893, 2905]]] },
  { id: 'hill', at: 12, where: 'The highest place on the island', name: 'Taylor\u2019s Hill', x: 636, z: 2153, yaw: 1.82, side: -1, herd: [[0, 631, 2160, -2.4, [625, 637, 2155, 2167], 3]] },
  { id: 'bluff', at: 0, where: 'Below the old gun', name: 'Little Bluff', x: 586.5, z: -67, yaw: -2.65, herd: [[3, 581, -60, 0.5, [577, 585, -64, -55], 0]] },
  { id: 'airport', at: 10, where: 'By the terminal', name: 'The airport', x: 484, z: 975, yaw: -0.32, side: -1, herd: [[4, 489.5, 967.5, 1.1, [484, 495, 960, 972], 1]] },
  { id: 'town', where: 'By the dock', name: 'Balfour Town', x: 8.5, z: 17, yaw: 0.6, herd: [[2, 17.6, 30, 2.6, [13.5, 21.5, 13, 39], 4]] },
  { id: 'well', note: 'q2cow', hidden: true, where: 'In the middle of the scrub', name: 'The watering hole', x: -441, z: 1056, yaw: -0.9, side: 0, herd: [[1, -441, 1049, 0.4, [-446, -436, 1045, 1053], 4]] },
  { id: 'hideaway', at: 6, where: 'Across the road from it', name: 'Pirates Hideaway', x: -1458.5, z: 105, yaw: -0.25, herd: [[2, -1452, 101, 1.9, [-1457, -1447, 97, 105], 3]] },
  { id: 'south', where: 'Beyond the last track', name: 'The south end', x: -3312.5, z: 108.5, yaw: -1.95, herd: [[4, -3321, 104.5, 1.3, [-3329, -3315, 98, 111], 1], [0, -3327, 108, -1.2, [-3331, -3318, 98, 112]]] },
];
/** May she go there? */
export const isOpen = (s, G) => (s.at == null || G.noted('at' + s.at)) && (!s.note || G.noted(s.note));
