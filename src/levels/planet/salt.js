import * as THREE from 'three';
import { shared } from '../../world/materials.js';
import { R, at, carry, heightTo } from './ball.js';

// The skin of salt on the evening lake. It lies on all of the water to the left of the gravel bar, from shore to shore, so there is no edge to it that anybody could fall off.
// It carries whoever is as light as a cat (or a dog). For the large animals it is not there: they would break through, so they keep away from it, see mount.js.
// Whoever steps on it draws a ring. It is flooded by a film of water, thinner than a hair, and that is why it mirrors as nothing else does.

const V = THREE.Vector3;
/** A place in the middle of the lake, and how far it may reach. Everything under water inside of this, to the left of the way around the world, is covered. */
const MID = at(645, 62), COS = Math.cos(92 / R), TOP = 0.004;
/** The middle of what she walks on, for whoever wants to know how far it is to the lake. */
export const LAKE = at(664, 30);
/** How many rings of steps there can be at once, and how many of taps. */
const STEPS = 18, TAPS = 8;

/** Could there be salt in this direction (of any length)? Only where it is under water, which is for whoever asks to find out. */
export const inLake = (x, y, z) => x > 0 && x * MID.x + y * MID.y + z * MID.z > COS * Math.sqrt(x * x + y * y + z * z);
/** The height of what carries a cat: the ground, the ice, or the salt over the water. */
export const footing = (x, y, z) => { const h = carry(x, y, z); return h < TOP && inLake(x, y, z) ? TOP : h; };
/** Is it salt that carries her there? */
export const onSalt = (d) => inLake(d.x, d.y, d.z) && heightTo(d.x, d.y, d.z) < TOP;

const X = new V(0, 0, 1).addScaledVector(MID, -MID.z).normalize(), Z = new V().crossVectors(MID, X), ring = (n) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, -99)), step = ring(STEPS), tap = ring(TAPS); let s = 0, t = 0;
export const saltUniforms = { uStep: { value: step }, uTap: { value: tap }, uKeepA: { value: new THREE.Vector4(0, 0, 0, 0) }, uKeepB: { value: new V() } };
/** A ring that starts at a place on the ball. The one of a step is small and soon gone; the one of a tap runs across the whole lake, `RUN` meters in a second. */
export const RUN = 16;
export const stepRing = (b) => step[s++ % STEPS].set(b.x, b.y, b.z, shared.uTime.value);
export const tapRing = (b) => tap[t++ % TAPS].set(b.x, b.y, b.z, shared.uTime.value);
/** What the two of them have drawn together stays in the salt: rings around one place and around another, `k` of them so far (0 to 1). */
export const keepRings = (a, b, k) => { saltUniforms.uKeepA.value.set(a.x, a.y, a.z, k); saltUniforms.uKeepB.value.copy(b); };

const vec = (v) => `vec3(${v.x.toFixed(7)}, ${v.y.toFixed(7)}, ${v.z.toFixed(7)})`;
export const GLSL_SALT = /* glsl */`
uniform vec4 uStep[${STEPS}], uTap[${TAPS}], uKeepA; uniform vec3 uKeepB;
bool inLake(vec3 up){ return up.x > 0. && dot(up, ${vec(MID)}) > ${COS.toFixed(7)}; }
vec2 hash2(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz)*q.zy); }
/* plates, as salt breaks when it dries: how far it is to the next seam, and which plate this is */
vec2 plate(vec2 p){ vec2 c = floor(p), f = p - c; float a = 9., b = 9., id = 0.; for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { vec2 o = vec2(float(i), float(j)), h = hash2(c + o), r = o + .5 + (h - .5)*.86 - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = h.x; } else if (d < b) b = d; } return vec2(sqrt(b) - sqrt(a), id); }
/* a ring that has run for some time: how the surface leans there (along r), and how much of it glitters */
vec2 run(float l, float age, float speed, float wide, float many){ float x = (l - age*speed)/wide; if (abs(x) > 2.4) return vec2(0.); float e = exp(-x*x); return vec2(sin(x*many)*e, e); }
float keptN;
/* n: which way the surface points, x: how much it glitters, y: how much salt stands up out of the film, z: how thick it is under it */
vec3 salt(vec3 b, vec3 up, float deep, float d, inout vec3 n){
  vec2 p = vec2(dot(b, ${vec(X)}), dot(b, ${vec(Z)})); float px = max(length(dFdx(p)), length(dFdy(p)))*.7, big = texture2D(uNoise, p*.011).r, mid = texture2D(uNoise, p*.083).g, fine = texture2D(uNoise, p*.71).b; vec2 bend = (vec2(mid, texture2D(uNoise, p.yx*.083).r) - .5)*.9; vec2 c = plate((p + bend)*.44); float grain = texture2D(uNoise, p*2.9).g;
  float w = .020 + .055*mid*mid*2. + .03*(fine - .5), seam = smoothstep(w + px, w*.2, c.x)*w/(w + px*.8)*(.35 + 1.1*grain), glow = 0., rim = smoothstep(.20, .02, deep + (fine - .5)*.14 + (mid - .5)*.16); vec3 lean = vec3(0.);
  for (int i = 0; i < ${STEPS}; i++) { float age = uTime - uStep[i].w; if (age < 2.6) { vec3 r = b - uStep[i].xyz; float l = length(r); vec2 k = run(l, age, 2.5, .24, 4.2)*(1. - age/2.6)/(1. + l*.35); lean += r/max(l,.03)*k.x*.20; glow += k.y*.55; } }
  for (int i = 0; i < ${TAPS}; i++) { float age = uTime - uTap[i].w; if (age < 13.) { /* it has to be clearly seen when it arrives on the far shore */ vec3 r = b - uTap[i].xyz; float l = length(r); vec2 k = run(l, age, ${RUN.toFixed(1)}, .9 + age*.07, 4.6)*smoothstep(13., 8., age)/(1. + l*.004); lean += r/max(l,.03)*k.x*.17; glow += k.y*.85; } }
  keptN = 0.; float up1 = max(seam*.8, rim); if (uKeepA.w > 0.) { float a = distance(b, uKeepA.xyz), q = distance(b, uKeepB), near = smoothstep(1.9, .5, (a + q)/max(distance(uKeepA.xyz, uKeepB), 1.) - .35)*smoothstep(uKeepA.w*9.5, uKeepA.w*9.5 - 2., min(a, q)); if (near > 0.) { vec2 o = vec2(a, q) + (mid - .5)*.30 + (fine - .5)*.045, k = abs(fract(o/.44) - .5)*.44; float g = .003 + .034*smoothstep(.25, .75, grain)*(.35 + 1.1*fine), m = g + px; k = smoothstep(vec2(m), vec2(g*.2), k)*g/m*exp(-vec2(a, q)*.13)*1.5; keptN = near*clamp((k.x + k.y)*1.25, 0., 1.); up1 = max(up1, keptN); } }
  n = normalize(n + lean*smoothstep(90., 12., d)); return vec3(glow, clamp(up1, 0., 1.), .30 + .34*big + .30*mid*mid);
}`;
