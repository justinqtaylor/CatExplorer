// The old rooms under the hut with the honey: where everything is. Nothing in here knows about the game, because tools/market/tomb.mjs builds every stone and all the light from the same numbers.
// All numbers are in the frame of the hut, in meters: x to the left as one looks out over the counter, z toward the square, y up from the paving. The way leads down under the back wall of the hut and on from there.
// It is the kind of tomb that was built in the Roman provinces on the Danube: steps, a passage under slabs, a low door that was closed with one stone, walls of rubble, a vault of flat bricks. The measures are close to those of the tomb in Silistra (3.3 by 2.6 m) and the one in Mangalia (a door of 84 by 55 cm).
import { clamp, lerp } from '../../../core/util.js';

/** The opening in the floor of the hut */
export const HATCH = { x0: 0.44, x1: 1.24, z0: -0.96, z1: -0.06 };
export const CX = 0.84, CELL = 0.04, YP = -2.36, YA = -2.6;
export const RISE = 0.2, RUN = 0.235, STEPS = 11, S0 = -0.05, S1 = HATCH.z1 - RUN * STEPS;
/** The rooms, one after the other: a piece of floor each, and how high its roof is. They reach a little into each other where one goes over into the next */
const step = (z) => clamp(Math.floor((HATCH.z1 - z) / RUN), 0, STEPS - 1), vault = (cx, spring, R) => (x) => spring + Math.sqrt(Math.max(0, R * R - (x - cx) ** 2));
export const ROOMS = {
  stairs: { x0: 0.4, x1: 1.28, z0: S1, z1: S0, floor: (x, z) => -0.16 - RISE * step(z), roof: (x, z) => (z > HATCH.z0 ? 9 : lerp(-0.12, -1.0, clamp((z - HATCH.z0) / (S1 - HATCH.z0)))) },
  way: { x0: 0.34, x1: 1.34, z0: -5.0, z1: S1, floor: () => YP, roof: () => -1.0 },
  door: { x0: 0.48, x1: 1.2, z0: -5.35, z1: -5.0, floor: () => YP + 0.03, roof: () => YP + 1.0 },
  hall: { x0: CX - 1.45, x1: CX + 1.45, z0: -9.35, z1: -5.35, floor: () => YA, roof: vault(CX, YA + 0.95, 1.45) },
  gap: { x0: -0.25, x1: 0.33, z0: -9.8, z1: -9.35, floor: () => YA + 0.02, roof: () => YA + 0.74 },
  cell: { x0: CELL - 0.87, x1: CELL + 0.87, z0: -11.5, z1: -9.8, floor: () => YA, roof: vault(CELL, YA + 0.75, 0.87) },
};
/** Arched niches: in which wall, where its middle is, how wide, how high its floor and its straight sides are, how deep */
export const NICHES = {
  seat: { wall: 'L', z: -6.45, w: 0.64, y: 0.3, h: 0.25, d: 0.48 }, jug: { wall: 'L', z: -7.4, w: 0.4, y: 0.44, h: 0.22, d: 0.3 }, bird: { wall: 'L', z: -8.25, w: 0.42, y: 0.44, h: 0.22, d: 0.3 }, pots: { wall: 'B', x: 1.76, w: 0.42, y: 0.42, h: 0.22, d: 0.3 },
  high: { wall: 'B', x: CX, w: 0.4, y: 1.02, h: 0.2, d: 0.2 }, end: { wall: 'E', x: CELL, w: 0.4, y: 0.66, h: 0.16, d: 0.2 },
};
/** A small square one in the passage, and the hole behind the loose stone */
export const HOLE = { z0: -3.2, z1: -2.92, y0: YP + 0.26, y1: YP + 0.44, d: 0.24 }, LEDGE = { z0: -3.9, z1: -3.6, y0: YP + 0.8, y1: YP + 1.04, d: 0.16 };
/** The coffin of stone. It stands along the right wall, its foot toward the door */
export const STONE = { x: 1.76, hx: 0.42, z0: -8.46, z1: -6.5, foot: 0.1, eave: 0.7, lid: 0.83, top: 1.07 };
/** The slab that once closed the door leans at the wall of the passage */
export const SLAB = { z0: -4.86, z1: -4.1, h: 0.98, lean: 0.17, t: 0.1 };
/** The flames: a place, and how strong. The third one stands on the floor, where somebody sits now and then. The others stand on small shelves in front of their niches, so that they light their own wall too */
export const FLAMES = [[1.268, YP + 0.905, -3.75, 0.2], [CX, YA + 1.125, -9.27, 0.52], [2.02, YA + 0.165, -5.72, 0.24], [CELL, YA + 0.765, -11.42, 0.24]];
/** How the light of a flame grows weaker: strength / (distance squared + this) */
export const SOFT = 0.09;
/** The brick, and on it the place of the print that can be seen best, with the way the paw points */
export const BRICK = { x: CELL, z: -10.62, s: 0.44 }, PRINT = { x: CELL + 0.03, z: -10.56, turn: 0.42 };
/** The wicks, in the same order, and which way each lamp points */
export const WICKS = [[1.268, LEDGE.y0 + 0.03, -3.75], [CX, YA + NICHES.high.y + 0.03, -9.27], [2.02, YA + 0.074, -5.718], [CELL, YA + NICHES.end.y + 0.03, -11.42]];
/** The color of a flame of oil */
export const WARM = [1, 0.6, 0.27];
/** The light of the hut that comes down through the hatch, and what is left of all light in the last corner */
export const HUT = [0.62, 0.4, 0.225], REST = [0.034, 0.024, 0.016];
