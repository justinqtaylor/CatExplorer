import { homesOf } from './homes.js';
import { RUNWAY_YAW, onRunway } from './island.js';
import { GLADE } from './corn/place.js';
import { OPEN } from './wide/lines.js';
import { OPEN as LANE } from './wide/course.js';

// Where the buildings stand. The sea is toward -z (west), so +x is north and +z is inland. The land reads this list to make level ground.
// x, z is the middle, yaw the turn, hw and hd half the size along local x and z, y the ground there above middle water (without SEA).
/** On the airfield: metres along the runway, metres to the side. Local +z looks at the runway. */
const field = (id, along, side, hw, hd, y = 2.2) => { const [x, z] = onRunway(along, side); return { id, x, z, yaw: RUNWAY_YAW, hw, hd, y }; };
const MADE = [
  { id: 'whitehouse', x: -859, z: 21.2, yaw: 0, hw: 7.6, hd: 17, y: 2.2 }, // the house with its kitchen at the sea end
  { id: 'warehouse', x: -846.5, z: 20, yaw: 0, hw: 4.9, hd: 10, y: 2.2 }, // roofless walls and the wooden deck
  { id: 'basin', x: -849, z: -8, yaw: 0, hw: 1.3, hd: 4.2, y: -0.95 }, // dug out: the basin in the pier, half under the boathouse
  { id: 'slip', x: -858.2, z: -10.5, yaw: 0, hw: 1.6, hd: 6, y: -0.95 }, // dug out: the slip between the two piers
  { id: 'church', x: -104, z: 25, yaw: 0, hw: 15, hd: 11.8, y: 2.2 }, // churchyard, with its wall along the road
  { id: 'raker', x: -535, z: 24, yaw: 0.04, hw: 7.2, hd: 5.2, y: 2.2 }, // the ruined Salt Raker House, its door to the street
  { id: 'brown', x: 30, z: 20.5, yaw: 0, hw: 8, hd: 12, y: 2.2 },
  { id: 'seayard', x: 29.1, z: -17.65, yaw: 0, hw: 8.6, hd: 2.45, y: 2.2 }, // the terrace behind the sea wall, in front of the Brown House
  { id: 'seafoot', x: 29.1, z: -22.6, yaw: 0, hw: 8.6, hd: 1.6, y: -1.9 }, // dug out: deep water at the foot of that wall
  { id: 'elder', x: 38.1, z: 33.7, yaw: 0, hw: 1.1, hd: 0.9, y: 2.19 }, // the old man's chair by the road, and the crate beside it
  { id: 'window', x: 35, z: 34.75, yaw: 0, hw: 1.4, hd: 0.5, y: 2.18 }, // the window frame with the sea glass, in the sun just in front of the house's shadow
  { id: 'society', x: 60, z: 24, yaw: 0, hw: 5, hd: 4.4, y: 2.2 },
  { id: 'shed', x: -13.6, z: 58.2, yaw: 0, hw: 7.4, hd: 9.2, y: 2.05 },
  { id: 'cottageA', x: -833, z: 26, yaw: 0, hw: 5, hd: 5.4, y: 2.2 },
  { id: 'cart', x: 2.6, z: 32.6, yaw: 0, hw: 1.2, hd: 1.8, y: 2.2 },
  { id: 'cottageB', x: 10, z: 57.5, yaw: 0, hw: 5.4, hd: 5, y: 2 },
  { id: 'cottageC', x: 131, z: 64, yaw: 0, hw: 5.4, hd: 5, y: 2 },
  // The Coral Reef Bar & Grill at the foot of the north jetty, see town/reef.js: the house with the lower porch, then the high porch, where the sand lies a little lower, the shelter beside it and the kayaks on the beach
  { id: 'reefhouse', x: 91.3, z: -3.75, yaw: 0, hw: 5.6, hd: 4.9, y: 2.2 }, { id: 'reefside', x: 87.3, z: -13.4, yaw: 0, hw: 4.6, hd: 5.2, y: 2.2 }, { id: 'reefunder', x: 94.9, z: -15.2, yaw: 0, hw: 2.9, hd: 6.4, y: 1.75 }, { id: 'reefnook', x: 101.4, z: -17.4, yaw: 0, hw: 2, hd: 2.2, y: 2.2 }, { id: 'reefboats', x: 94.2, z: -25.7, yaw: 0, hw: 2.1, hd: 1.9, flat: false }, { id: 'reefsand', x: 101.6, z: -9.9, yaw: 0, hw: 2, hd: 1.6, flat: false },
  { id: 'divers', x: 75.4, z: -0.1, yaw: Math.PI, hw: 3.7, hd: 3.4, y: 2.2 }, { id: 'diverstables', x: 75, z: -8.4, yaw: 0, hw: 4, hd: 4.9, y: 2.2 }, // Salt Cay Divers to the right of the bar as one comes from the beach, open to the sea, see town/divers.js, and the sand in front of it with the picnic tables, down to the beach
  { id: 'willy', x: -8, z: -8.8, yaw: 0.06, hw: 3.5, hd: 3.1, y: 2.15 }, { id: 'willychairs', x: -2.3, z: -12, yaw: 0.06, hw: 2.7, hd: 2.4, flat: false }, // Willy's Place, see town/willy.js, and its chairs toward the sea
  { id: 'mill', x: -805.8, z: 116, yaw: 0, hw: 1.2, hd: 1.6, y: 1.72 }, // the restored windmill, on the bank beside the causeway
  { id: 'cannon', x: 572, z: -94, yaw: 0, hw: 1.7, hd: 1.9, y: 7.45 }, // top of Little Bluff
  { id: 'anole', x: 604, z: -47, yaw: 0, hw: 4.6, hd: 4.6, flat: false, pears: [[-3.1, 1.7, 0, 1.45, 0.4], [2.9, -2.3, 1, 1.35, 2.1], [1.6, 3.5, 0, 1.2, 4.0]] }, // the big stone beside the path up Little Bluff, see anole.js. Its cactus: [x, z, shape, size, turn]
  { id: 'light', x: 580, z: -87, yaw: 0, hw: 1.5, hd: 1.5, y: 7.5 }, // what is left of the light tower
  { id: 'power', x: -1800, z: 116, yaw: 0, hw: 14, hd: 13, y: 2.2 }, // the power station, inside its fence
  { id: 'solar', x: -1792, z: 204, yaw: 0, hw: 13, hd: 10, y: 2.2 }, // its solar panels, across the road
  { id: 'spit', x: -1599.3, z: 901.6, yaw: 0, hw: 4.4, hd: 4.4, flat: false }, { id: 'spitway', x: -1593.6, z: 900.2, yaw: 0, hw: 4, hd: 3, flat: false }, // the pool the sea left behind on the spit of sand, and its way down to the water, see spitpool.js
  { id: 'lookout', x: 648, z: 2150, yaw: -0.83, hw: 5, hd: 4.6, flat: false }, // the ruin on top of Taylor's Hill, and the way it looks: nothing grows there
  { id: 'view', x: 636, z: 2161, yaw: -0.83, hw: 8, hd: 13, flat: false },
  { id: 'hideaway', x: -1463, z: 122, yaw: Math.PI, w: 5.3, d: 3.7, hw: 7.5, hd: 6.7, y: 2.15, own: 1, // Pirates Hideaway, see town/hideaway.js. Its plants count from the same place: [x, z, kind, size], the hedge from x to x, z to z, how high, and the hollow in it on the side of the house: from x to x, how high, how deep
    hedge: [0.1, 4.7, 5.5, 6.2, 1.75], hollow: [0.2, 1.4, 0.6, 0.52], tree: [6.0, 4.5], shrubs: [[-3.4, 2.1, 1, 0.5], [-1.5, 3.6, 0, 0.42], [6.7, 2.3, 1, 0.6], [6.6, -4.4, 0, 0.8], [-6.9, 3.0, 0, 0.45], [-7.0, -6.2, 1, 0.8]] },
  { id: 'hidepool', beside: true, x: -1466.5, z: 148.2, yaw: 0, hw: 7.2, hd: 8.2, y: 2.1, // the pool behind it, see town/pool.js, and what grows round it, counted from the middle of the pool: palms [x, z], a tree, shrubs [x, z, kind, size]
    garden: { x: -1465.7, z: 148, palms: [[-6.5, -4.7], [-7.0, 5.7], [5.4, -6.9]], trees: [[-7.1, -1.9, 1], [-7.4, 2.9, 0.8]], shrubs: [[-6.0, -7.0, 0, 0.8], [-7.9, 0.6, 0, 0.62], [-6.6, 7.7, 1, 0.7], [-3.6, -7.5, 1, 0.8], [-1.9, -7.6, 0, 0.55], [2.9, -7.6, 1, 0.75], [-4.75, 7.45, 1, 0.3], [6.0, 4.35, 0, 0.3]] } },
  { id: 'hidepath', beside: true, x: -1463.2, z: 135.6, yaw: -0.24, hw: 1.2, hd: 5.6, flat: false }, // the stepping stones that lead to it
  { id: 'store', x: -1508.5, z: 155.5, yaw: Math.PI, hw: 6.5, hd: 5, y: 2.15 }, { id: 'storeyard', x: -1509.5, z: 147.7, yaw: 0, hw: 7.5, hd: 3, flat: false }, // the little grocery store, see town/store.js: at the back of the block south of the hideaway, beside the far lane, as on the satellite map. In front of it open sand, then the house by the road
  // The school, see town/school.js, on the outline of the long house just north of Dunscombe Point. Its yard: the way in from the gate, the slab, and the low foundation by the road
  { id: 'school', x: -653.2, z: -5.7, yaw: 0, hw: 12.6, hd: 6, y: 2.2 }, { id: 'schoolyard', x: -645, z: 13.5, yaw: 0, hw: 8.5, hd: 13.2, flat: false }, { id: 'schoolgate', x: -635, z: 25, yaw: 0, hw: 2.6, hd: 5, flat: false }, { id: 'schoolslab', x: -684, z: -25, yaw: 0, hw: 11, hd: 6, y: 2.2 }, { id: 'schoolbase', x: -700.2, z: 18.7, yaw: 0, hw: 7, hd: 2.4, flat: false },
  { id: 'blowhole', x: 1985, z: 2972, yaw: 0, hw: 2.6, hd: 2.6, flat: false },
  // Open ground at both ends of the island, where the donkeys wait, see stops.js
  { id: 'stopnorth', x: 1980, z: 2897, yaw: 0.8, hw: 8, hd: 8, flat: false }, { id: 'stopsouth', x: -3321, z: 105, yaw: 0.3, hw: 9, hd: 7, flat: false }, { id: 'stopbluff', x: 581, z: -60, yaw: 0, hw: 5, hd: 5.5, flat: false }, { id: 'stopwell', x: -441, z: 1050, yaw: 0, hw: 5.5, hd: 6, flat: false }, { id: 'stophide', x: -1453, z: 101, yaw: 0, hw: 6.5, hd: 4.5, flat: false },
  // Places that Mr. Lightbourne wonders about, see quests/
  { id: 'nestpole', x: 905, z: 215, yaw: 0, hw: 5, hd: 5, flat: false }, // the tall pole with the nest, and open sand round it
  { id: 'oldmill', x: -2300, z: 486.6, yaw: 0, hw: 2.6, hd: 2.8, flat: false },
  { id: 'oldwell', x: -446, z: 1060, yaw: 0, hw: 1.9, hd: 1.9, flat: false },
  { id: 'bones', x: 1000, z: 2461, yaw: 0.3, hw: 8.6, hd: 3.4, y: 2.38 }, // what the whalers left, under the sand
  { id: 'bowl', x: -935, z: 1473, yaw: 0, hw: 0.9, hd: 0.9, flat: false },
  { id: 'wells', x: -2942, z: 261, yaw: 0, hw: 8.5, hd: 7, flat: false },
  // Things to find on the way, see isle/
  { id: 'crate', x: 8.4, z: 33, yaw: 2.75, hw: 0.8, hd: 0.8, flat: false }, { id: 'hens', x: 301, z: 240, yaw: 0, hw: 4.6, hd: 4.6, flat: false }, { id: 'hens2', x: 158, z: 139, yaw: 0, hw: 3.8, hd: 3.8, flat: false }, // quests/chick.js: the crate by the parked cart, and the two yards
  // quests/finds.js: where the groceries came down. The can rolls down its strip, and the tea stands in a ring of cactus
  { id: 'gr_peas', x: 1777.3, z: 2382.1, yaw: 0.76, hw: 14.8, hd: 2, flat: false }, { id: 'gr_sugar', x: 100, z: 1866, yaw: 0, hw: 1.8, hd: 1.8, flat: false }, { id: 'gr_crack', x: -1950, z: 330, yaw: 0, hw: 2.8, hd: 2.8, flat: false },
  { id: 'gr_bread', x: -3050, z: 107, yaw: 0, hw: 2, hd: 2, flat: false }, { id: 'gr_beans', x: -2550, z: 620, yaw: 0, hw: 2.4, hd: 2.4, flat: false }, { id: 'gr_rice', x: -661, z: 196, yaw: 0, hw: 2, hd: 0.9, flat: false },
  { id: 'gr_tea', x: -600, z: 900, yaw: 0, hw: 2.4, hd: 2.4, flat: false, pears: Array.from({ length: 7 }, (_, i) => { const a = 0.35 + i * 0.9 + [0, 0.1, -0.08, 0.06, -0.05, 0.12, -0.1][i], r = [1.32, 1.5, 1.28, 1.42, 1.55, 1.3, 1.46][i]; return [Math.cos(a) * r, Math.sin(a) * r, i % 2, [1.3, 1.1, 1.45, 1.2, 1.35, 1.05, 1.25][i], i * 1.9]; }) },
  { id: 'pitch', x: 295, z: 140, yaw: 0, hw: 13, hd: 5, y: 2.2 }, // where they play cricket
  { id: 'dominoes', x: 177, z: 320.5, yaw: 3.5, hw: 2.6, hd: 2.5, y: 2.2 }, { id: 'band', x: 110, z: 350, yaw: 3.39, hw: 3.4, hd: 3.4, y: 2.2 },
  { id: 'weaver', x: -1292, z: 372, yaw: Math.PI, hw: 2.7, hd: 2.4, y: 2.24 }, { id: 'bucket', x: 430, z: -72, yaw: 0.2, hw: 1.9, hd: 1.6, flat: false },
  { id: 'truck', x: 677.3, z: 1282.8, yaw: 3.62, hw: 2.7, hd: 3.7, y: 2.12 }, // the old pickup beside the road, see isle/truck.js
  { id: 'turks', x: 737.5, z: 1838.5, yaw: 0.5, hw: 4.3, hd: 4.1, flat: false }, // the Turk's head cactus by the pond on the road to Taylor's Hill, see isle/turks.js
  { id: 'crystals', x: -1006.5, z: 1207.7, yaw: 0, hw: 2, hd: 2.6, flat: false }, { id: 'conchs', x: -1991, z: 7.9, yaw: 0, hw: 4, hd: 3.4, flat: false },
  ...[[-2690, 45], [-1788, 572], [-350, 1680], [1576, 1936], [985, -95]].map(([x, z], i) => ({ id: 'horn' + i, x, z, yaw: 0, hw: 1.3, hd: 1.3, flat: false })), // the posts in horns.js
  GLADE, // see corn/
  // Open ground far from everything, for what lives there, see open/. No plants grow on it, or not many
  ...[['turtles', 982, 698, 4.5], ['leastN', 1212, 1155, 7], ['ploverN', 1412, 1500, 5], ['barrelN', 1812, 2392, 4], ['barrelE', -652, 1566, 4], ['ploverS', -2625, 492, 5], ['leastS', -850, 768, 7], ['crabsE', 37, 934, 5], ['crabsS', -1287, 812, 5], ['leaf0', 1350, 2250, 3.4], ['leaf1', 590, 540, 3.4], ['leaf2', 37, 1400, 3.4], ['dust0', 925, 1162, 4.2], ['dust1', 800, 1640, 4.2], ['dust2', -2262, 237, 4.2]].map(([id, x, z, r]) => ({ id, x, z, yaw: 0, hw: r, hd: r, flat: false })),
  { id: 'dug', beside: true, x: -146.6, z: -2.4, yaw: 0, hw: 6.4, hd: 5.4, flat: false }, // bare sand on top of the dune, see dug/
  { id: 'hauled', beside: true, x: 34.7, z: 6.5, yaw: 1.47, hw: 1.0, hd: 2.4, flat: false }, // the blue boat on the sand: no bush through its planks
  { id: 'napneedles', beside: true, x: -2940.2, z: 252.2, yaw: 0, hw: 1.2, hd: 1.2, flat: false }, { id: 'napweed', beside: true, x: 143.4, z: 1896.2, yaw: 0, hw: 1.2, hd: 1.2, flat: false }, { id: 'napgrass', beside: true, x: 1981.3, z: 2945.6, yaw: 0, hw: 1.1, hd: 1.1, flat: false }, // where nothing else may grow, see beds.js
  ...OPEN, // the walls on the hills in the north, what stands in front of them, and the box by the pond, see wide/marks.js
  ...LANE, // the way through the scrub, see wide/round.js
  field('airport', 62.6, 79.4, 26.5, 17), // terminal, fire truck, generator. The apron lies between them and the runway
];
/** The houses where people live, see homes.js, and all of them together. */
export const HOMES = homesOf(MADE), SITES = [...MADE, ...HOMES];
/** The sunken floor under the Brown House. Its edges lie under the concrete round the house. */
export const CELLAR = { x0: 25.6, x1: 34.4, z0: 11.6, z1: 29.4, y: 1.33 };
export const site = (id) => SITES.find((s) => s.id === id);
