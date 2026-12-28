import * as THREE from 'three';
import { clamp, damp, lerp, noise2, rng, smooth, TAU } from '../../../core/util.js';
import { patch, shared } from '../../../world/materials.js';
import { SEA } from '../layout.js';
import { site } from '../sites.js';
import { TownKit, boxGeo, faces, surface } from './parts.js';

// The pool in the garden behind Pirates Hideaway. Where it lies and its shape follow the map (OpenStreetMap) and the satellite picture: one wide deep part, a smaller one beside it, and a shallow one for children on the side of the lane, with trees next to it. A deck of brown boards at the far end.
// Local +x runs along the island like in the world, -z looks at the house. The ground under it is level, see `hidepool` in sites.js; the stones and the deck stand a hand above it and the water a little lower. How deep it is under the water is only worked out for the picture.

const V = THREE.Vector3, V4 = THREE.Vector4, tmp = new V(), RINGS = 6;
/** The middle of it, in the world. */
export const POOL = { x: -1465.7, z: 148 };
/** Over the ground: the water, the stones round it. */
export const WATER = 0.06, TOP = 0.155, HALF = 8;
/** Its three parts: x, z, how wide. They run into each other. */
const PARTS = [[0.9, -1.6, 3.9], [1.2, 3.1, 2.3], [-4.0, 1.9, 1.9]];
/** How far x, z is from the water, less than 0 is in it. */
export const off = (x, z) => { let f = 1e9; for (const [a, b, r] of PARTS) { const d = Math.hypot(x - a, z - b) - r, h = clamp(0.5 + (0.5 * (d - f)) / 1.7); f = f > 1e8 ? d : lerp(d, f, h) - 1.7 * h * (1 - h); } return f; };
/** How far out from the middle, in the direction a, the line lies on which `off` is d. */
const reach = (a, d) => { const s = Math.sin(a), c = Math.cos(a); let hi = 12, lo = 0; for (let r = 11; r > 0; r -= 0.1) if (off(s * r, c * r) < d) { lo = r; hi = r + 0.1; break; } for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (off(s * m, c * m) < d) lo = m; else hi = m; } return lo; };
/** The edge of the water in steps of the same length: x, z, the way out, the angle, how far along. */
export const EDGE = (() => {
  const raw = Array.from({ length: 720 }, (_, i) => { const a = (i / 720) * TAU, r = reach(a, 0); return [Math.sin(a) * r, Math.cos(a) * r]; }), at = [0]; for (let i = 0; i < 720; i++) { const p = raw[i], q = raw[(i + 1) % 720]; at.push(at[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  const all = at[720], n = Math.round(all / 0.21), out = []; for (let i = 0, j = 0; i < n; i++) { const s = (i / n) * all; while (at[j + 1] < s) j++; const t = (s - at[j]) / (at[j + 1] - at[j]), p = raw[j], q = raw[(j + 1) % 720], x = lerp(p[0], q[0], t), z = lerp(p[1], q[1], t), e = 0.02, gx = off(x + e, z) - off(x - e, z), gz = off(x, z + e) - off(x, z - e), l = Math.hypot(gx, gz); out.push({ x, z, nx: gx / l, nz: gz / l, a: Math.atan2(x, z), s }); } return out;
})();

const HEAD = /* glsl */`
varying vec3 vPool; varying vec3 vPoolEye; uniform sampler2D uNoise, uSd; uniform float uTime; uniform vec3 uSunW; uniform vec4 uRing[${RINGS}]; vec3 poolN;
float sdAt(vec2 p) { return texture2D(uSd, p/${(HALF * 2).toFixed(1)} + .5).r; }
float deepAt(vec2 p) { return mix(1.62, .34, smoothstep(.7, 3.5, dot(p, vec2(-.814, .581)))); }
float poolH(vec2 p) { return texture2D(uNoise, p*.21 + vec2(uTime*.021, -uTime*.013)).g + .55*texture2D(uNoise, p*.52 - vec2(uTime*.026, uTime*.019)).r; }
vec2 poolSlope(vec2 p) {
  float h = poolH(p); vec2 s = vec2(poolH(p + vec2(.05, 0.)) - h, poolH(p + vec2(0., .05)) - h)*.34;
  for (int i = 0; i < ${RINGS}; i++) { float age = uTime - uRing[i].z; if (age < 0. || age > 5.) continue; vec2 d = p - uRing[i].xy; float l = length(d) + 1e-4, front = age*.85, e = exp(-age*.8)*(1. - smoothstep(front - .05, front + .08, l))*exp(-max(front - l, 0.)*2.6); s += d/l*sin((l - front)*26.)*e*uRing[i].w; }
  return s;
}
/* Small square tiles, 25 mm, along the line of the water. u runs along the wall */
vec3 poolTile(float u, float y) { vec2 q = vec2(u, y)/.027, id = floor(q), f = min(fract(q), 1. - fract(q)); float r = fract(sin(dot(id, vec2(12.99, 78.23)))*43758.5), near = smoothstep(.5, .15, fwidth(q.x)); vec3 c = r < .30 ? vec3(.055, .20, .36) : r < .62 ? vec3(.10, .34, .50) : r < .88 ? vec3(.22, .50, .62) : vec3(.62, .74, .76); return mix(vec3(.17, .37, .49), mix(vec3(.52, .56, .55), c, smoothstep(.03, .09, min(f.x, f.y))), near); }`;
const INSIDE = /* glsl */`
{
  vec2 P = vPool.xz, sl = poolSlope(P); poolN = normalize(vec3(-sl.x, 1., -sl.y)); vec3 E = normalize(vPoolEye), rf = refract(-E, poolN, .752); float down = max(-rf.y, .05), l = max(length(rf.xz), 1e-4), t = deepAt(P)/down;
  for (int i = 0; i < 4; i++) t = deepAt(P + rf.xz*t)/down;
  float far = 0.; bool wall = sdAt(P + rf.xz*t) < .015; if (wall) { for (int i = 0; i < 7; i++) far += max(sdAt(P + rf.xz*far), 0.)/l; t = min(t, far); }
  vec3 H = vec3(P.x, 0., P.y) + rf*t; float sd = sdAt(H.xz), y = -H.y; vec2 n1 = texture2D(uNoise, H.xz*.19 + y*.13).rg, n2 = texture2D(uNoise, (H.xz + y*vec2(.7, .4))*1.7).rg;
  /* Plaster, rubbed pale, with the shadows of old stains, and a row of tiles under the edge */
  vec3 alb = vec3(.74, .84, .83)*(.86 + .20*n1.g + .10*(n2.r - .5)); alb = mix(alb, vec3(.50, .60, .56), smoothstep(.56, .78, n1.r*.6 + n2.g*.4)*.35);
  if (wall) { float a = atan(H.x, H.z)*5.; alb = mix(poolTile(a, y), alb, smoothstep(.115, .125, y)); }
  float D = deepAt(H.xz), corner = wall ? smoothstep(0., .30, D - y) : smoothstep(0., .34, sd); alb *= mix(.68, 1., corner);
  /* The sun comes down through the water at a slant, and the edge keeps it off the wall below */
  vec3 ls = refract(-uSunW, vec3(0., 1., 0.), .752); float k = y/max(-ls.y, .2); vec2 Q = H.xz - ls.xz*k; float lit = smoothstep(-.01, .10, sdAt(Q)); vec2 u = Q + poolSlope(Q)*.35;
  float nets = 1. - abs(texture2D(uNoise, u*.50 + uTime*.017).g + texture2D(uNoise, u*.61 - uTime*.021).r - 1.)*2., fine = 1. - abs(texture2D(uNoise, u*1.13 - uTime*.024).g + texture2D(uNoise, u*1.02 + uTime*.019).r - 1.)*2.; lit *= .86 + (.80*smoothstep(.74, 1., nets) + .30*smoothstep(.80, 1., fine))*smoothstep(.04, .5, y);
  vec3 gone = vec3(.40, .078, .070); vec3 col = alb*(lit*.70*exp(-gone*(t + k)) + .22*exp(-gone*(t + y*1.3))); col = mix(col, vec3(.045, .26, .31), 1. - exp(-t*.13));
  diffuseColor.rgb = col;
}`;

/** Flat stones of all shapes laid close together, sand in the joints. */
const FLAGS = `
  vec2 p = vP.xz*1.62, ip = floor(p), fp = fract(p), mr = vec2(0.), mg = vec2(0.); float md = 9.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), o = vec2(h1(ip+g), h1(ip+g+17.3))*.82+.09, r = g+o-fp; float d = dot(r,r); if (d < md) { md = d; mr = r; mg = g; } }
  float e = 9.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg+vec2(float(i), float(j)), o = vec2(h1(ip+g), h1(ip+g+17.3))*.82+.09, r = g+o-fp; if (dot(mr-r, mr-r) > .00001) e = min(e, dot(.5*(mr+r), normalize(r-mr))); }
  float id = h1(ip+mg+5.), id2 = h1(ip+mg+31.), px = fwidth(p.x+p.y); vec4 A = tri(vP*.31, w), B = tri(vP*1.6, w), C = tri(vP*6.7, w); float joint = 1. - smoothstep(.022, .042+px*.7, e+(B.g-.5)*.022); vec3 c = mix(vec3(.60,.53,.43), vec3(.76,.70,.60), id); c = mix(c, vec3(.66,.52,.42), smoothstep(.72,.95,id2)*.6); c *= .80+.22*B.g+.24*(C.g-.35); c = mix(c, c*vec3(.80,.78,.74), smoothstep(.52,.72,A.g)*.6);
  diffuseColor.rgb = mix(c, vec3(.70,.62,.49)*(.62+C.g*.5), joint)*vColor.rgb; relief = -joint*.006 + (B.g*.5+C.g*.5)*.0035 + (id-.5)*.002; sheen = .86 - (1.-joint)*B.r*.16;`;
/** The stones along the edge, rubbed round by wet feet. u runs along it. k: 1 is the row of tiles under them. */
const COPE = `
  float u = vT.x/.62, id = h1(vec2(floor(u), 3.)), e = min(fract(u), 1.-fract(u))*.62; vec4 B = tri(vP*1.9, w), C = tri(vP*8.1, w); float joint = 1.-smoothstep(.003, .008+fwidth(vT.x), e);
  if (k > .5) { vec2 q = vT/.027, i = floor(q), f = min(fract(q), 1.-fract(q)); float r = h1(i), near = smoothstep(.5, .15, fwidth(q.x)); vec3 c = r < .30 ? vec3(.055,.20,.36) : r < .62 ? vec3(.10,.34,.50) : r < .88 ? vec3(.22,.50,.62) : vec3(.62,.74,.76); diffuseColor.rgb = mix(vec3(.17,.37,.49), mix(vec3(.60,.62,.60), c, smoothstep(.03,.09,min(f.x,f.y))), near); relief = smoothstep(.02,.10,min(f.x,f.y))*.0008*near; sheen = .28; }
  else { diffuseColor.rgb = vColor.rgb*(.86+.10*id+.16*(B.g-.4)+.12*(C.g-.5)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42,.39,.33), joint*.75); relief = -joint*.004+C.g*.0012; sheen = .74+(C.r-.5)*.2; }`;

/** Rows of points, each a closed line of n, as a skin. cols: color and k of a row. uv: along, across. */
function skinOf(rows, len, cols) {
  const n = rows[0].length, P = [], U = [], C = [], I = []; rows.forEach((r, j) => { for (let i = 0; i <= n; i++) { const [x, y, z] = r[i % n]; P.push(x, y, z); U.push((i / n) * len, j ? U[(j - 1) * (n + 1) * 2 + i * 2 + 1] + Math.hypot(...[0, 1, 2].map((q) => r[i % n][q] - rows[j - 1][i % n][q])) : 0); C.push(...cols[j]); } }); for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals();
  /* where the line closes there must be no seam in the light */ const N = g.attributes.normal; for (let j = 0; j < rows.length; j++) { const a = j * (n + 1), b = a + n, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; for (const q of [a, b]) N.setXYZ(q, x / l, y / l, z / l); } return g;
}

/** Is there a board of the deck at x, z? */
const deck = (x, z) => x > -5.2 && x < 6.35 && z > (x < 0 ? 5 : 3.2) && z < 8.05 && off(x, z) > 1.28;

/** A chair to lie on, its foot at the water side. The back is up a little. */
function lounger(k, T, x, z, ry, cloth) {
  const c = Math.cos(ry), s = Math.sin(ry), wood = T.wood(0x9a6f45, 1), y = TOP, at = (a, b) => [x + a * c + b * s, z - a * s + b * c], bar = (m, w, h, d, a, yy, b, rx = 0) => { const [X, Z] = at(a, b), g = boxGeo(w, h, d, 1, true); g.rotateX(rx); k.add(m, g, X, y + yy, Z, 0, ry, 0); };
  for (const e of [-0.31, 0.31]) { bar(wood, 0.045, 0.07, 1.92, e, 0.27, 0); for (const b of [-0.82, 0.72]) bar(wood, 0.05, 0.25, 0.06, e, 0.125, b); }
  for (let i = 0; i < 13; i++) bar(wood, 0.60, 0.018, 0.075, 0, 0.312, -0.90 + i * 0.096); const up = 0.62, q = 0.35; for (let i = 0; i < 8; i++) { const d = 0.05 + i * 0.09; bar(wood, 0.60, 0.018, 0.072, 0, 0.312 + Math.sin(up) * d, q + Math.cos(up) * d, -up); }
  for (const e of [-0.27, 0.27]) bar(wood, 0.035, 0.05, 0.76, e, 0.29 + Math.sin(up) * 0.38, q + Math.cos(up) * 0.38, -up);
  const pad = (len, b, yy, rx) => { const g = new THREE.BoxGeometry(0.58, 0.07, len, 8, 3, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i) / 0.29, Y = p.getY(i) / 0.035, Z = p.getZ(i) / (len / 2), m = Math.max(Math.abs(X), Math.abs(Z)); p.setXYZ(i, p.getX(i) * (1 - 0.03 * Y * Y), p.getY(i) * (1 - 0.65 * smooth(0.78, 1, m)) + (Y > 0 ? 0.008 * Math.cos(Z * 9) : 0), p.getZ(i)); } g.computeVertexNormals(); g.rotateX(rx); const [X, Z] = at(0, b); k.add(cloth, g, X, y + yy, Z, 0, ry, 0); };
  pad(1.24, -0.28, 0.355, 0); pad(0.72, q + Math.cos(up) * 0.39 - 0.02, 0.355 + Math.sin(up) * 0.39 + 0.012, -up);
  { const [X, Z] = at(0, -0.28); k.solid(0.66, 1.26, X, Z, y + 0.385, y + 0.2, ry, 'nocam'); } for (let i = 0; i < 3; i++) { const [X, Z] = at(0, q + 0.1 + i * 0.19); k.solid(0.66, 0.2, X, Z, y + 0.42 + i * 0.13, y + 0.2, ry, 'nocam'); }
}
/** A round umbrella with eight fields. */
function umbrella(k, T, x, z) {
  const y = TOP, a = T.cloth(0xf2ede0), b = T.cloth(0x5f95a8), wood = T.wood(0x9a6f45, 1), h = 2.42, r = 1.42, n = 8, rows = [[0.05, 0.02], [0.35, -0.10], [0.7, -0.24], [1, -0.42]], P = (i, [u, d]) => { const w = (i / n) * TAU + 0.2; return [Math.sin(w) * r * u, y + h + d, Math.cos(w) * r * u]; };
  k.add(wood, new THREE.CylinderGeometry(0.022, 0.024, h + 0.06, 14), x, y + h / 2, z); k.add(T.all.stone || T.lime(0xb9b2a4, 0.06), new THREE.CylinderGeometry(0.25, 0.27, 0.09, 28), x, y + 0.045, z); k.add(wood, new THREE.SphereGeometry(0.038, 12, 9), x, y + h + 0.06, z); k.solid(0.12, 0.12, x, z, y + 1.4, y - 0.1, 0, 'nocam'); k.solid(0.5, 0.5, x, z, y + 0.09, y - 0.1, 0, 'nocam');
  for (let i = 0; i < n; i++) {
    const list = [], mid = (q) => { const u = P(i, q), v = P(i + 1, q); return [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2 - 0.045 * q[0], (u[2] + v[2]) / 2]; }; for (let j = 0; j < 3; j++) { const A = rows[j], B = rows[j + 1]; list.push([P(i, A), P(i, B), mid(B), mid(A)], [mid(A), mid(B), P(i + 1, B), P(i + 1, A)]); } const L = rows[3], M = mid(L), p = P(i, L), q = P(i + 1, L), d = (v, e) => [v[0] * 1.004, v[1] - e, v[2] * 1.004]; list.push([p, d(p, 0.10), d(M, 0.145), M], [M, d(M, 0.145), d(q, 0.10), q]); k.add(i % 2 ? a : b, faces(list), x, 0, z);
    k.beam(wood, [x + P(i, rows[0])[0], P(i, rows[0])[1] - 0.03, z + P(i, rows[0])[2]], [x + P(i, L)[0] * 0.98, P(i, L)[1] - 0.012, z + P(i, L)[2] * 0.98], 0.014);
  }
}

export class Pool {
  /** The edge of the water on the map. */
  get outline() { return EDGE.map((e) => [POOL.x + e.x, POOL.z + e.z]); }
  constructor(level, T) {
    const S = site('hidepool'), y0 = SEA + S.y; this.level = level; this.game = level.game; this.y = y0 + WATER; this.k = 0; this.n = 0; this.pos = new V(POOL.x, this.y, POOL.z); const k = new TownKit(level.physics, { x: POOL.x, y: y0, z: POOL.z }), len = EDGE.length * 0.21, group = new THREE.Group(); group.position.set(POOL.x, y0, POOL.z); level.scene.add(group);
    // The stones along the edge, and under them a row of tiles down into the water
    const pale = [0.80, 0.76, 0.68, 0], tile = [1, 1, 1, 1], line = (o, y) => EDGE.map((e) => [e.x + e.nx * o, y, e.z + e.nz * o]), cope = surface('poolcope', {}, COPE), flags = surface('poolflags', {}, FLAGS), show = (g, m, cast) => { const q = new THREE.Mesh(g, m); q.castShadow = !!cast; q.receiveShadow = true; group.add(q); return q; };
    cope.shadowSide = flags.shadowSide = THREE.DoubleSide; show(skinOf([line(0, -0.12), line(0, TOP - 0.042)], len, [tile, tile]), cope); show(skinOf([line(0, TOP - 0.042), line(-0.030, TOP - 0.038), line(-0.042, TOP - 0.020), line(-0.030, TOP - 0.004), line(0.0, TOP), line(0.30, TOP), line(0.306, TOP - 0.02)], len, Array(7).fill(pale)), cope, true);
    // Flat stones all round, and the edge of them down to the soil
    const wide = EDGE.map((e, i) => { const r = reach(e.a, 1.45 + 0.22 * (noise2(Math.sin(e.a) * 2.2 + 5, Math.cos(e.a) * 2.2 + 5) - 0.5)); return [Math.sin(e.a) * r, Math.cos(e.a) * r]; }), inner = line(0.298, TOP - 0.004), row = (t, y) => inner.map(([x, , z], i) => [lerp(x, wide[i][0], t), y, lerp(z, wide[i][1], t)]), one = [1, 1, 1, 0]; show(skinOf([row(0, TOP - 0.004), row(0.33, TOP - 0.005), row(0.66, TOP - 0.005), row(0.97, TOP - 0.006), row(1, TOP - 0.02), row(1.004, -0.15)], len, Array(6).fill(one)), flags, true);
    // The deck: boards side by side, cut off where the stones begin
    const R = rng(41), step = 0.142, board = (a, b, z, m, first, last) => { /* where it meets the stones it is sawn along the curve */ const g = boxGeo(b - a - 0.005, 0.034, step - 0.007, 1, true), p = g.attributes.position, mid = (a + b) / 2, curved = (x) => off(x, z) < 1.5; for (let i = 0; i < p.count; i++) { const right = p.getX(i) > 0; if (!(right ? last && curved(b) : first && curved(a))) continue; const Z = z + p.getZ(i); let q = right ? b - 0.4 : a + 0.4; for (let n = 0; n < 90 && off(q, Z) > 1.30; n++) q += right ? 0.01 : -0.01; p.setX(i, q - mid); } k.add(m, g, mid, TOP + 0.002 - 0.017, z); }; for (let z = 3.3; z < 8.0; z += step) { let a = null; for (let x = -5.3; x <= 6.45; x += 0.04) { const on = deck(x, z); if (on && a === null) a = x; if (!on && a !== null) { let from = a; const to = x - 0.02; while (to - from > 0.12) { const l = Math.min(to - from, from === a ? R.range(1.4, 3.6) : 3.6), end = to - from - l < 0.4 ? to : from + l, tone = [0xb88a60, 0xab7e56, 0xc09468, 0xa3764f][(R() * 4) | 0]; board(from, end, z, T.wood(tone, 1), from === a, end === to); from = end; } a = null; } } }
    k.box(T.wood(0x9c6c44, 1), 11.5, 0.17, 0.026, 0.56, 0.02, 8.02, { solid: false });
    this.#walk(k); const sand = T.cloth(0xe8e0cd), blue = T.cloth(0x7fb0bd); lounger(k, T, -3.05, 6.45, 0.10, sand); lounger(k, T, -1.35, 6.62, -0.06, sand); umbrella(k, T, -2.2, 7.35); lounger(k, T, 4.85, 6.35, -0.62, blue);
    this.#pots(k, T); k.finish(level.scene);
    this.#water(group); this.#path(level, T);
  }
  /** What she walks on: a grid of small squares, those side by side taken together. */
  #walk(k) {
    const c = 0.2, nx = 74, nz = 84, x0 = -7.6, z0 = -7.9, on = new Uint8Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + 0.5) * c, z = z0 + (j + 0.5) * c, f = off(x, z); on[j * nx + i] = f > -0.03 && (f < 1.42 || deck(x, z)) ? 1 : 0; }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (!on[j * nx + i]) continue; let w = 1, d = 1; while (i + w < nx && on[j * nx + i + w]) w++; grow: while (j + d < nz) { for (let q = 0; q < w; q++) if (!on[(j + d) * nx + i + q]) break grow; d++; } for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) on[(j + b) * nx + i + a] = 0; k.solid(w * c, d * c, x0 + (i + w / 2) * c, z0 + (j + d / 2) * c, TOP, -0.3, 0, 'nocam'); }
  }
  /** Two big clay pots by the deck. */
  #pots(k, T) { for (const [x, z, s] of [[-4.75, 7.45, 1], [6.0, 4.35, 0.86]]) { const g = new THREE.LatheGeometry([[0, 0], [0.15, 0], [0.17, 0.02], [0.225, 0.30], [0.235, 0.36], [0.255, 0.365], [0.255, 0.41], [0.225, 0.41], [0.215, 0.36], [0, 0.35]].map((q) => new THREE.Vector2(q[0] * s, q[1] * s)), 36); k.add(T.lime(0xb5694a, 0.02), g, x, TOP, z); k.solid(0.44 * s, 0.44 * s, x, z, TOP + 0.4 * s, TOP - 0.1, 0, 'nocam'); } }
  #water(group) {
    const N = 128, D = new Uint16Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) D[j * N + i] = THREE.DataUtils.toHalfFloat(-off(((i + 0.5) / N - 0.5) * HALF * 2, ((j + 0.5) / N - 0.5) * HALF * 2)); const sd = new THREE.DataTexture(D, N, N, THREE.RedFormat, THREE.HalfFloatType); sd.minFilter = sd.magFilter = THREE.LinearFilter; sd.needsUpdate = true;
    const u = (this.u = { uNoise: shared.uNoise, uTime: shared.uTime, uSunW: shared.uSun, uSd: { value: sd }, uRing: { value: Array.from({ length: RINGS }, () => new V4(0, 0, -99, 0)) } });
    const mat = patch(new THREE.MeshStandardMaterial({ roughness: 0.05, envMap: this.level.env, envMapIntensity: 1 }), { key: 'pool', uniforms: u, vertHead: 'varying vec3 vPool; varying vec3 vPoolEye;', vert: { begin_vertex: 'vPool = position; vPoolEye = cameraPosition - (modelMatrix*vec4(position, 1.)).xyz;' }, fragHead: HEAD, frag: { color_fragment: INSIDE, normal_fragment_maps: 'normal = normalize((viewMatrix*vec4(poolN, 0.)).xyz);' } });
    const s = new THREE.Shape(EDGE.map((e) => new THREE.Vector2(e.x + e.nx * 0.02, -(e.z + e.nz * 0.02)))), m = (this.mesh = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), mat)); m.position.y = WATER; m.receiveShadow = true; group.add(m);
    // Petals of the bougainvillea that the wind has brought. They drift, and gather along the edge
    const R = rng(77), g = new THREE.PlaneGeometry(1, 0.8, 4, 4).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * 2, z = p.getZ(i) * 2.5, w = Math.sqrt(Math.max(0, 1 - 0.8 * x * x)); p.setXYZ(i, p.getX(i), 0.20 * x * x + 0.12 * z * z, p.getZ(i) * w); } g.computeVertexNormals();
    const n = 26, L = (this.petals = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), n)), C = new THREE.Color(); this.spots = Array.from({ length: n }, (_, i) => { const e = EDGE[(R() * EDGE.length) | 0], d = i % 3 ? R.range(0.05, 0.4) : R.range(0.5, 2.4); L.setColorAt(i, C.setRGB(...(i % 5 ? [0.62, 0.05, 0.25] : [0.70, 0.20, 0.36])).multiplyScalar(R.range(0.75, 1.15))); return [e.x - e.nx * d, e.z - e.nz * d, R() * TAU, R.range(0.028, 0.046)]; }); L.frustumCulled = false; L.receiveShadow = true; group.add(L); this.#drift();
  }
  #drift() { const t = shared.uTime.value, L = this.petals, M = (this.m4 ||= new THREE.Matrix4()), Q = (this.q4 ||= new THREE.Quaternion()), E = (this.eu ||= new THREE.Euler()), s3 = (this.s3 ||= new V()); this.spots.forEach(([x, z, a, s], i) => { M.compose(tmp.set(x + Math.sin(t * 0.11 + i) * 0.05, WATER + 0.004, z + Math.cos(t * 0.09 + i * 2.1) * 0.05), Q.setFromEuler(E.set(0, a + Math.sin(t * 0.06 + i) * 0.7, 0)), s3.setScalar(s)); L.setMatrixAt(i, M); }); L.instanceMatrix.needsUpdate = true; }
  /** Stepping stones from the stair behind the house to the pool. */
  #path(level, T) {
    const R = rng(9), H = level.terrain.heightAt, A = [-1461.7, 130.7], B = [-1464.2, 141.0], k = new TownKit(level.physics, {}), n = 13; for (let i = 0; i < n; i++) { const t = i / (n - 1), x = lerp(A[0], B[0], t) + Math.sin(t * 3.1) * 0.55 + (i % 2 ? 0.16 : -0.16), z = lerp(A[1], B[1], t), y = H(x, z), c = 9, turn = R() * TAU, r = R.range(0.27, 0.34), pts = Array.from({ length: c }, (_, q) => { const a = turn + ((q + R.range(-0.25, 0.25)) / c) * TAU, l = r * R.range(0.86, 1.12); return new THREE.Vector2(Math.cos(a) * l * 1.18, Math.sin(a) * l); }), g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.10, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.014, bevelSegments: 2 }); g.rotateX(-Math.PI / 2); k.add(T.lime([0xcdbfa6, 0xc4b59b, 0xd6cab3][i % 3], 0.05), g, x, y - 0.075, z); k.solid(r * 1.7, r * 1.5, x, z, y + 0.035, y - 0.2, 0, 'nocam'); }
    k.finish(level.scene);
  }
  /** A ring that runs outward from there. */
  ring(x, z, s = 0.10) { this.u.uRing.value[(this.k = (this.k + 1) % RINGS)].set(x - POOL.x, z - POOL.z, shared.uTime.value, s); }
  /** How deep the water is over somebody's paws there. null: nowhere near it. */
  depth(q) { const x = q.x - POOL.x, z = q.z - POOL.z; if (Math.abs(x) > HALF || Math.abs(z) > HALF) return null; return off(x, z) < -0.08 && q.y < this.y + 0.09 ? 0.6 : null; }
  /** She is in it. One splash, and she paddles to the nearest edge by herself, climbs out and shakes. */
  catch(p) {
    const f = Math.min(4.2, Math.max(1.6, Math.hypot(p.vel.x, p.vel.z))) / (Math.hypot(p.vel.x, p.vel.z) || 1); this.t = 0; this.state = 'glide'; this.n++; this.vx = p.vel.x * f; this.vz = p.vel.z * f; this.pat = 0.2;
    p.attach(this); p.happy = 0; const G = this.game; G.audio.splash(); G.particles.splash(tmp.set(p.pos.x, this.y + 0.05, p.pos.z), 46); this.ring(p.pos.x, p.pos.z, 0.26); this.level.later(0.25, () => G.audio.meow(1.1)); if (this.n < 3) G.hud.hint('Cats do not do water!', 2.4);
  }
  /** The nearest place where she can climb out. */
  #edge(p) {
    const x = p.pos.x - POOL.x, z = p.pos.z - POOL.z, ph = this.level.physics; let best = null, bd = 1e9; for (const e of EDGE) { const d = Math.hypot(e.x - x, e.z - z); if (d >= bd) continue; const X = POOL.x + e.x + e.nx * 0.62, Z = POOL.z + e.z + e.nz * 0.62; if (ph.solid(X, this.y + 0.4, Z, 0.2)) continue; bd = d; best = e; } this.out = best || EDGE[0]; this.v = 0.6;
  }
  control(dt, p) {
    const G = this.game; this.t += dt; if (this.state === 'glide') {
      // As far as the run carries her, but not into the other side
      const k = Math.exp(-2.6 * dt), x = p.pos.x + this.vx * dt, z = p.pos.z + this.vz * dt; this.vx *= k; this.vz *= k; if (off(x - POOL.x, z - POOL.z) < -0.35 || this.t < 0.12) { p.pos.x = x; p.pos.z = z; } p.pos.y = damp(p.pos.y, this.y - 0.27, 11, dt); p.pose = 'walk'; p.hostSpeed = 4.4; p.grounded = false; if ((this.pat -= dt) < 0) { this.pat = 0.16; this.ring(p.pos.x, p.pos.z, 0.12); G.particles.splash(tmp.copy(p.pos).setY(this.y + 0.03), 5); }
      if (this.t > 0.75) { this.state = 'swim'; this.t = 0; this.#edge(p); } return true;
    }
    const e = this.out; if (this.state === 'swim') {
      const tx = POOL.x + e.x - e.nx * 0.12, tz = POOL.z + e.z - e.nz * 0.12, dx = tx - p.pos.x, dz = tz - p.pos.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz); p.yaw += Math.atan2(Math.sin(a - p.yaw), Math.cos(a - p.yaw)) * (1 - Math.exp(-7 * dt)); this.v = damp(this.v, 1.9, 2.5, dt); const s = Math.min(d, this.v * dt); if (d > 1e-3) { p.pos.x += (dx / d) * s; p.pos.z += (dz / d) * s; }
      p.pos.y = damp(p.pos.y, this.y - 0.25 + Math.sin(this.t * 9) * 0.012, 13, dt); p.pose = 'walk'; p.hostSpeed = 3.4; p.grounded = false; if ((this.pat = (this.pat || 0) - dt) < 0) { this.pat = 0.26; this.ring(p.pos.x, p.pos.z, 0.10); G.audio.hiss({ f0: 900, f1: 2200, t: 0.13, g: 0.07, q: 0.6 }); G.particles.splash(tmp.copy(p.pos).setY(this.y + 0.03), 3); }
      if (d < 0.05 || this.t > 6) { this.state = 'hop'; this.t = 0; (this.from ||= new V()).copy(p.pos); G.audio.jump(); G.particles.splash(tmp.copy(p.pos).setY(this.y + 0.05), 10); } return true;
    }
    if (this.state === 'hop') { const u = clamp(this.t / 0.42), X = POOL.x + e.x + e.nx * 0.62, Z = POOL.z + e.z + e.nz * 0.62, y = this.y - WATER + TOP; p.yaw += Math.atan2(Math.sin(Math.atan2(e.nx, e.nz) - p.yaw), Math.cos(Math.atan2(e.nx, e.nz) - p.yaw)) * (1 - Math.exp(-12 * dt)); p.pos.set(lerp(this.from.x, X, u), lerp(this.from.y, y, smooth(0, 0.8, u)) + Math.sin(u * Math.PI) * 0.16, lerp(this.from.z, Z, u)); p.pose = 'rise'; p.hostSpeed = 0; if (u >= 1) { this.state = 'shake'; this.t = 0; this.shook = false; } return true; }
    const t = this.t, g = p.model.group; p.pose = 'stand'; p.hostSpeed = 0; p.grounded = true; const k = smooth(0.15, 0.35, t) * smooth(1.25, 1.0, t); g.rotation.z = Math.sin(t * 46) * 0.2 * k; if (k > 0.3) { for (let i = 0; i < 3; i++) { const a = Math.random() * TAU, s = 1.4 + Math.random() * 1.8; G.particles.emit({ x: p.pos.x, y: p.pos.y + 0.3, z: p.pos.z, vx: Math.cos(a) * s, vy: 0.8 + Math.random() * 1.6, vz: Math.sin(a) * s, g: -9, life: 0.6, size: 0.035 + Math.random() * 0.03, r: 0.9, gr: 0.95, b: 1, a: 0.8 }); } if (!this.shook) { this.shook = true; G.audio.rustle(0.3); } }
    if (t > 1.35) { g.rotation.z = 0; p.vel.set(0, 0, 0); p.safe.copy(p.pos); p.wet = 1.6; return false; } return true;
  }
  released(p) { p.model.group.rotation.z = 0; p.grounded = true; }
  update(dt) {
    const p = this.game.player, d = Math.hypot(p.pos.x - POOL.x, p.pos.z - POOL.z); if (d > 60) return; this.#drift(); if (d > 14 || p.host || this.game.state !== 'play') return; if (this.depth(p.pos) !== null && p.vel.y <= 0.5) this.catch(p);
  }
}

export const buildPool = (level, mats) => new Pool(level, mats);
