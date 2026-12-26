import { HOMES } from './homes.js';
import { RUNWAY_YAW, onRunway } from './island.js';

// Where the buildings stand. The sea is toward -z (west), so +x is north and +z is inland. The land reads this list to make level ground.
// x, z is the middle, yaw the turn, hw and hd half the size along local x and z, y the ground there above middle water (without SEA).
/** On the airfield: metres along the runway, metres to the side. Local +z looks at the runway. */
const field = (id, along, side, hw, hd, y = 2.2) => { const [x, z] = onRunway(along, side); return { id, x, z, yaw: RUNWAY_YAW, hw, hd, y }; };
export const SITES = [
  { id: 'whitehouse', x: -52, z: 16.2, yaw: 0, hw: 7.6, hd: 17, y: 2.2 },     // the house with its kitchen at the sea end
  { id: 'warehouse', x: -39.5, z: 15, yaw: 0, hw: 4.9, hd: 10, y: 2.2 },      // roofless walls and the wooden deck
  { id: 'basin', x: -42, z: -13, yaw: 0, hw: 1.3, hd: 4.2, y: -0.95 },        // dug out: the basin in the pier, half under the boathouse
  { id: 'slip', x: -51.2, z: -15.5, yaw: 0, hw: 1.6, hd: 6, y: -0.95 },       // dug out: the slip between the two piers
  { id: 'church', x: 0, z: 21, yaw: 0, hw: 15, hd: 11.8, y: 2.2 },            // churchyard, with its wall along the road
  { id: 'brown', x: 30, z: 20.5, yaw: 0, hw: 8, hd: 12, y: 2.2 },
  { id: 'seayard', x: 29.1, z: 2.35, yaw: 0, hw: 8.6, hd: 2.45, y: 2.2 },     // the terrace behind the sea wall, in front of the Brown House
  { id: 'seafoot', x: 29.1, z: -2.6, yaw: 0, hw: 8.6, hd: 1.6, y: -1.9 },     // dug out: deep water at the foot of that wall
  { id: 'elder', x: 38.1, z: 33.7, yaw: 0, hw: 1.1, hd: 0.9, y: 2.19 },        // the old man's chair by the road, and the crate beside it
  { id: 'window', x: 35, z: 34.75, yaw: 0, hw: 1.4, hd: 0.5, y: 2.18 },        // the window frame with the sea glass, in the sun just in front of the house's shadow
  { id: 'society', x: 48, z: 21, yaw: 0, hw: 5, hd: 4.4, y: 2.2 },
  { id: 'shed', x: 27.4, z: 50.2, yaw: 0, hw: 7.4, hd: 9.2, y: 2.05 },
  { id: 'cottageA', x: -26, z: 21, yaw: 0, hw: 5, hd: 5.4, y: 2.2 },
  { id: 'cart', x: -21.4, z: 29.8, yaw: 0, hw: 1.2, hd: 1.8, y: 2.2 },
  { id: 'cottageB', x: 45, z: 47.5, yaw: 0, hw: 5.4, hd: 5, y: 2 },
  { id: 'cottageC', x: 60, z: 48, yaw: 0, hw: 5.4, hd: 5, y: 2 },
  { id: 'cottageD', x: 64, z: 25, yaw: 0, hw: 5.2, hd: 5, y: 2.2 },
  { id: 'mill', x: -46.8, z: 63, yaw: 0, hw: 1.2, hd: 1.6, y: 1.72 },        // the restored windmill, on the bank beside the causeway
  { id: 'cannon', x: 78, z: -15, yaw: 0, hw: 1.7, hd: 1.9, y: 7.45 },        // top of Little Bluff
  { id: 'light', x: 86, z: -8, yaw: 0, hw: 1.5, hd: 1.5, y: 7.5 },           // what is left of the light tower
  field('airport', 39.5, 29.5, 26.5, 17),                                   // apron, terminal, fire truck, generator
  { id: 'power', x: -184, z: 19, yaw: 0, hw: 14, hd: 13, y: 2.2 },           // the power station, inside its fence
  { id: 'solar', x: -176, z: 54, yaw: 0, hw: 13, hd: 10, y: 2.2 },           // its solar panels, across the road
  ...HOMES,
];
/** The sunken floor under the Brown House. Its edges lie under the concrete round the house. */
export const CELLAR = { x0: 25.6, x1: 34.4, z0: 11.6, z1: 29.4, y: 1.33 };
export const site = (id) => SITES.find((s) => s.id === id);
