import * as THREE from 'three';
import { rng } from '../../core/util.js';
import { shared } from '../../world/materials.js';

// The crystals in the hollow: their shapes, and how light sits in them. They are solid and not see-through for the graphics card. What one seems to see inside is worked out from where one looks at them.

const V = THREE.Vector3, a = new V(), b = new V(), c = new V(), n = new V();

/** One crystal along y, from 0 to `len`: `sides` faces that are not all equally wide, narrow slanted edges between them that catch the light, and a pointed end (`tip`, how long). Gives lists of corners: place, normal, and how much of an edge it is. */
export function prism({ r = 0.2, len = 1, sides = 6, tip = 0.4, tip2 = 0, edge = 0.1, seed = 1, plain = false } = {}, out = { p: [], n: [], e: [] }, M = null) {
  const q = rng(seed), C = Array.from({ length: sides }, (_, i) => { const w = ((i + (q() - 0.5) * 0.42) / sides) * Math.PI * 2, k = r * (0.86 + q() * 0.28); return [Math.sin(w) * k, Math.cos(w) * k]; }), ring = []; for (let i = 0; i < sides; i++) { const o = C[i]; if (plain) { ring.push([o[0], o[1]]); continue; } for (const j of [-1, 1]) { const s = C[(i + j + sides) % sides]; ring.push([o[0] + (s[0] - o[0]) * edge, o[1] + (s[1] - o[1]) * edge]); } }
  const m = ring.length, lean = [(q() - 0.5) * r * 0.7, (q() - 0.5) * r * 0.7], lift = ring.map((_, i) => tip * 0.42 * (q.last = plain || i % 2 === 0 ? q() : q.last)), end = (k, t, y0) => { const P = ring.map(([x, z], i) => new V(x, y0 + (k > 0 ? -1 : 1) * lift[i], z)), A = new V(lean[0] * k, y0 + k * t, lean[1] * k); return { P, A }; }, top = end(1, tip, len - tip), low = tip2 ? end(-1, tip2, tip2) : { P: ring.map(([x, z]) => new V(x, 0, z)), A: new V(0, 0, 0) };
  const tri = (x, y, z, e) => { n.copy(y).sub(x).cross(c.copy(z).sub(x)); if (n.lengthSq() < 1e-14) return; n.normalize(); if (M) { for (const v of [x, y, z]) { a.copy(v).applyMatrix4(M); out.p.push(a.x, a.y, a.z); } n.transformDirection(M); } else for (const v of [x, y, z]) out.p.push(v.x, v.y, v.z); for (let i = 0; i < 3; i++) { out.n.push(n.x, n.y, n.z); out.e.push(e, x === low.A || y === low.A || z === low.A ? 0 : 1); } };
  for (let i = 0; i < m; i++) { const j = (i + 1) % m, e = plain || i % 2 ? 0 : 1; tri(low.P[i], low.P[j], top.P[j], e); tri(low.P[i], top.P[j], top.P[i], e); tri(top.P[i], top.P[j], top.A, e); if (tip2) tri(low.P[j], low.P[i], low.A, e); } return out;
}
export const geometry = ({ p, n: N, e }) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(e, 2)); return g; };
/** A bunch of them that grows out of one spot, about as high as 1. */
export function bunch(seed, { count = 9, wide = 0.5, plain = false, thin = 0.13 } = {}) { const q = rng(seed), o = { p: [], n: [], e: [] }, M = new THREE.Matrix4(), T = new THREE.Quaternion(), Y = new V(0, 1, 0); for (let i = 0; i < count; i++) { const w = i * 2.4 + q(), d = Math.sqrt(i / count) * wide, s = i ? 0.35 + q() * 0.55 * (1 - d * 0.5) : 1; b.set(Math.sin(w) * d * 0.75, 1, Math.cos(w) * d * 0.75).normalize(); T.setFromUnitVectors(Y, b); M.compose(a.set(Math.sin(w) * d * 0.42, -0.14, Math.cos(w) * d * 0.42).clone(), T, new V(1, 1, 1)); prism({ r: thin * (0.55 + s * 0.6) * (0.7 + q() * 0.6), len: s * 1.14, tip: thin * (1 + q()), seed: seed * 31 + i, plain }, o, M); } return geometry(o); }

/** Shared by everything in the hollow that shines by itself for a moment: up to eight lights that move or come and go, each a place and how far it reaches, and its color. */
export const glows = { uGa: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 1)) }, uGc: { value: Array.from({ length: 8 }, () => new V()) }, uFog: { value: new THREE.Vector4(0.02, 0.03, 0.035, 0.012) }, uSee: { value: new V() }, uTime: shared.uTime, uNoise: shared.uNoise };
export const GLSL_GLOWS = /* glsl */`
uniform vec4 uGa[8]; uniform vec3 uGc[8]; uniform vec4 uFog; uniform vec3 uSee; uniform float uTime; uniform sampler2D uNoise;
vec3 glowAt(vec3 p, vec3 n, float wrap){ vec3 c = vec3(0.); for (int i = 0; i < 8; i++) { vec3 d = uGa[i].xyz - p; float q = dot(d, d), r = uGa[i].w; if (q > r*r*9.) continue; float k = r*r/(q + r*r*.12)*pow(max(1. - q/(r*r*9.), 0.), 2.); c += uGc[i]*k*max((dot(n, d)/sqrt(q + 1e-4) + wrap)/(1. + wrap), 0.); } return c; }
vec3 dim(vec3 c, vec3 p){ return mix(uFog.rgb, c, exp(-distance(p, uSee)*uFog.w)); }
vec4 tri(vec3 p, vec3 w){ return texture2D(uNoise, p.zy)*w.x + texture2D(uNoise, p.xz)*w.y + texture2D(uNoise, p.xy)*w.z; }`;

/**
 * `aLight` (many at once) or uLight: the light that falls on it. `aTone`: its own color, and how much light it carries inside. Everything is counted in meters of the hollow's own group.
 * A crystal that carries light is brightest along its edges and in its flaws, because there the light finds a way out.
 */
export const crystalMaterial = () => new THREE.ShaderMaterial({ uniforms: { ...glows, uRing: { value: 0 } }, fog: false,
  vertexShader: `attribute vec2 edge; varying vec3 vP, vN, vL, vA; varying vec2 vE; varying float vS; varying vec4 vTone; varying vec3 vLight;
    #ifdef USE_INSTANCING
    attribute vec4 aTone; attribute vec3 aLight;
    #else
    uniform vec4 uTone; uniform vec3 uLight;
    #endif
    void main(){ mat4 m = mat4(1.); vec4 tn; 
    #ifdef USE_INSTANCING
      m = instanceMatrix; vTone = aTone; vLight = aLight;
    #else
      vTone = uTone; vLight = uLight;
    #endif
      vec4 p = m*vec4(position, 1.); vP = p.xyz; vN = mat3(m)*normal; vA = normalize(m[1].xyz); vS = length(m[1].xyz); vL = position*vS + fract(m[3].xyz*.37)*17.; vE = vec2(edge.x, position.y); gl_Position = projectionMatrix*modelViewMatrix*p; }`,
  fragmentShader: `varying vec3 vP, vN, vL, vA; varying vec2 vE; varying float vS; varying vec4 vTone; varying vec3 vLight; ${GLSL_GLOWS}
    void main(){ vec3 n = normalize(vN), v = normalize(uSee - vP), w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; float side = 1. - abs(dot(n, vA));
      /* fine steps across the long faces, as they grow */ float s = tri(vec3(vL.x*.35, vL.y*3.1, vL.z*.35), w).g - .5, s2 = tri(vL*.9, w).r - .5; n = normalize(n + vA*s*.20*side + (vec3(s2, s, -s2))*.07);
      float f = max(dot(n, v), 0.), fr = .045 + .955*pow(1. - f, 5.); vec3 t = refract(-v, n, .66), r = reflect(-v, n);
      /* three looks into it, deeper and deeper: thin veils, and cracks that are only seen when they lie flat to the eye */
      float veil = 0., flaw = 0., k = 1.; for (int i = 0; i < 3; i++) { vec3 q = vL + t*(.07 + float(i)*.17)*min(1., vS); float a = texture2D(uNoise, q.xy*.42 + q.z*.31).r, b = texture2D(uNoise, q.zy*vec2(1.3,.55) + q.x*.4).g; veil += smoothstep(.50, .74, a*.6 + b*.45)*k; vec3 pl = normalize(vec3(.62, .35 + float(i)*.5, -.55 + float(i)*.45)); float g = fract(dot(q, pl)*2.1 + a*.5); flaw += smoothstep(.955, .985, g)*smoothstep(.35, .7, b)*k; k *= .62; }
      vec3 own = vTone.rgb, fall = vLight + glowAt(vP, n, .5); float carry = vTone.a;
      vec3 inside = own*own*(fall*.21*(.45 + .5*veil + 1.1*flaw) + carry*(.20 + .42*veil + .8*flaw + .55*vE.x + .35*pow(1. - f, 2.)));
      /* what it mirrors: the lighter upper half of the room, and the dark floor */ vec3 back = fall*mix(.06, .46, smoothstep(-.25, .8, r.y + s2*.4)) + own*carry*.25; vec3 c = inside*(1. - fr) + back*fr*1.2 + fall*own*vE.x*.10;
      gl_FragColor = vec4(dim(c, vP), 1.); }` });
