// The town was first built in a small space, 180 m from end to end, and then everything went to where it really stands. Files that still count from the old places pass them through here.

/** Places that were built by hand, and how far each of them lies from where it was drawn: when the town was made it was only 180 m long. `moved` takes a place in that small town to where it really is. */
export const AT = { white: [-807, 5], point: [-733, -80], church: [-104, 4], shed: [-41, 8], brown: [0, 0], yard: [0, -20], society: [12, 3], dock: [-99, -25], bluff: [494, -79], bar: [-952, -5], stump: [-637, 126], heap: [-756, 142], mill: [-759, 53], trees: [-24, -10], power: [-1616, 97] };
export const from = (at, x, z) => [x + AT[at][0], z + AT[at][1]];
const zone = (x, z) => (x < -120 ? 'power' : x > 56 ? 'bluff' : z > 40 ? (x < 20 ? 'white' : 'brown') : x > 40 ? 'dock' : x > 14 ? 'brown' : x < -14 && z < -18 && x > -40 ? 'point' : x < -14 ? 'white' : 'church');
export const moved = (x, z) => from(zone(x, z), x, z);
