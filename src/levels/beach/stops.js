// Three places that the pause menu can take her to: both ends of the island, and the town in between. Donkeys are always there, and each mother has her foal with her, so that nobody has to go on by paw.
// The two far ones have open ground around them, see `stopnorth` and `stopsouth` in sites.js.

/** `x`, `z`, `yaw`: where the cat stands. `herd`: [which coat, x, z, which way, where it grazes: x0, x1, z0, z1, the coat of its foal, if it has one]. */
export const STOPS = [
  { id: 'north', where: 'North', name: 'North East Point', x: 1975, z: 2892, yaw: 0.72, herd: [[1, 1980, 2896.5, -2.0, [1974, 1987, 2890, 2904], 2], [3, 1985, 2901, 0.6, [1978, 1988, 2893, 2905]]] },
  { id: 'town', where: 'Middle', name: 'Balfour Town', x: 8.5, z: 17, yaw: 0.6, herd: [[2, 17.6, 30, 2.6, [13.5, 21.5, 13, 39], 4]] },
  { id: 'south', where: 'South', name: 'The south end', x: -3312.5, z: 108.5, yaw: -1.95, herd: [[4, -3321, 104.5, 1.3, [-3329, -3315, 98, 111], 1], [0, -3327, 108, -1.2, [-3331, -3318, 98, 112]]] },
];
