import { Vector3 as V } from 'three';
import PLAN from './engines.json';
import CABINS from './cabins.json';
import LAB from './lab.json';
import { DECK } from './plan.js';
import { place } from './furnish.js';

// Where things are in the engine room, in the cabins and in the laboratory. What stands there is in engines.json, cabins.json and lab.json

const PI = Math.PI, RAD = PI / 180, Y = DECK.engines.y, R = PLAN.ring;
/** A place told from a piece of furniture: x along it, y over the floor, z toward its back */
const finder = (plan, deck) => (id, x, y, z, way = 0) => { const o = plan.things.find((k) => k.id === id), q = place(o.on, deck), a = q.yaw + (o.turn || 0) * RAD, s = Math.sin(a), c = Math.cos(a); return { at: new V(q.x + c * x + s * z, q.y + y, q.z - s * x + c * z), yaw: a + way, face: a + PI }; };
export const spot = finder(PLAN, 'engines'), cabin = finder(CABINS, 'cabins'), lab = finder(LAB, 'lab');
/** A place on the skin of the ring, `off` meters away from it. t: degrees along the hull, f: round the ring, 180 is the side to the room */
export function onRing(t, f, off) { const r = R.r + off, d = R.d + r * Math.cos(f * RAD), y = R.y + r * Math.sin(f * RAD); return new V(Math.sin(t * RAD) * d, Y + y, Math.cos(t * RAD) * d); }
