import * as THREE from 'three';

// Every place on the ball has its own hour, for ever, because the ball does not turn. This file knows where the star stands and which of the five regions a place belongs to.

const V = THREE.Vector3, dir = (yaw, up) => new V(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up));
/** The same sky as outside the ship. There the star, the planet with the thin ring and the axis of the ring stand like this (levels/space/sky.js: SUN, PLANET, uRing), and must be changed here too if they are changed there. */
const OUT = { sun: new V(-0.42, 0.44, -0.79).normalize(), planet: new V(0.1457, 0.0412, 0.9885).normalize(), ring: new V(-0.36, 0.84, -0.36).normalize() };
const basis = (a, b) => { const z = new V().crossVectors(a, b).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, new V().crossVectors(z, a), z)); };
/** Turns a direction from outside the ship into one on the ball. The ball lies in space so that it is morning at the start, and the planet stands high where the night is deepest. Whoever draws the ball from outside turns it by the inverse of this. */
export const OUTSIDE = basis(dir(0.44, 0.45), dir(4.0, 0.24)).multiply(basis(OUT.sun, OUT.planet).invert());
/** Where the star stands, seen from the ball, the big neighbor, which lights most of the night, and the axis of its ring. */
export const SUN = OUT.sun.clone().applyQuaternion(OUTSIDE), BIG = OUT.planet.clone().applyQuaternion(OUTSIDE), RING = OUT.ring.clone().applyQuaternion(OUTSIDE);
/** Where it is always about to be morning: square to the star, on the side one comes from when one goes straight ahead. */
export const DAWN = (() => { const a = Math.atan2(SUN.z, SUN.y) - Math.PI / 2, d = new V(0, Math.cos(a), Math.sin(a)); return d.addScaledVector(SUN, -d.dot(SUN)).normalize(); })();

const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The hour of a place in degrees: 0 is noon, 90 the first light, -90 the last, 180 the middle of the night. */
export const hour = (d) => Math.atan2(d.dot(DAWN), d.dot(SUN)) * 57.2958;
/** How much a place belongs to each of the five: they always add up to 1. `h` is its hour, already bent a little by noise so that no border is a line. The same as in GLSL_HOURS. */
export function regions(h, o = {}) {
  const a = Math.abs(h); o.noon = step(54, 38, a); o.morning = h > 0 ? step(38, 54, h) * step(90, 78, h) : 0; o.dawn = h > 0 ? step(78, 90, h) * step(121, 107, h) : 0; o.evening = h < 0 ? step(-38, -54, h) * step(-113, -100, h) : 0; o.night = h > 0 ? step(107, 121, h) : step(-100, -113, h); return o;
}
export const GLSL_HOURS = /* glsl */`
uniform vec3 uDawnB;
float hourAt(vec3 n){ return atan(dot(n, uDawnB), dot(n, uSunB))*57.2958; }
/* x noon, y morning, z the first light, w evening. What is missing to 1 is night */
vec4 regionAt(float h){ float a = abs(h); return vec4(smoothstep(54., 38., a), h > 0. ? smoothstep(38., 54., h)*smoothstep(90., 78., h) : 0., h > 0. ? smoothstep(78., 90., h)*smoothstep(121., 107., h) : 0., h < 0. ? smoothstep(-38., -54., h)*smoothstep(-113., -100., h) : 0.); }`;
