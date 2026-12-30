import { SEA } from '../layout.js';

// The place on the dune where Kevin digs, seaward of the old doorway. In front of a stone ring that stands in the ground there: F is the way it looks, W runs along it, to the right for somebody who stands in front of it. Its middle lies under the floor of the hollow.

/** The hollow: its middle and the level of its floor. No wave reaches up to there */
export const AT = { x: -148, y: SEA + 1.33, z: -2 };
const a = Math.atan2(0.64, -0.77); export const F = { x: Math.sin(a), z: Math.cos(a) }, W = { x: F.z, z: -F.x };
/** The square of ground that is made anew: whole meters, as the ground around it */
export const AREA = { x0: -154, z0: -8, size: 12 };
/** The ring: outer and inner radius, how thick, how far it leans back, how far its middle is below the floor (along the stone), and where its stones meet, in degrees from W. The seventh has fallen out */
export const RING = { ro: 2.05, ri: 1.55, thick: 0.4, lean: 0.36, sunk: 0.64, joints: [-14, 11, 32, 53.5, 75, 96.5, 117, 136.5, 155, 194], fallen: 7 };
const S = Math.sin(RING.lean), K = Math.cos(RING.lean);
/** From the world to meters along the ring and in front of it */
export const across = (x, z) => (x - AT.x) * W.x + (z - AT.z) * W.z, before = (x, z) => (x - AT.x) * F.x + (z - AT.z) * F.z;
/** A point of the ring in the world: u along it, v up the stone from its middle, d out of its face */
export function onRing(u, v, d, out) { const w = v - RING.sunk, b = d * K - w * S; return out.set(AT.x + W.x * u + F.x * b, AT.y + w * K + d * S, AT.z + W.z * u + F.z * b); }
/** The same for a direction */
export function along(u, v, d, out) { const b = d * K - v * S; return out.set(W.x * u + F.x * b, v * K + d * S, W.z * u + F.z * b); }
/** Where he digs: right above the highest stone */
export const TOP = (() => { const w = RING.ro - RING.sunk, b = -w * S + 0.02; return { x: AT.x + F.x * b, y: AT.y + w * K, z: AT.z + F.z * b }; })();
