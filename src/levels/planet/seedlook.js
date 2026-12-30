import * as THREE from 'three';
import { rng, smooth } from '../../core/util.js';
import { lit } from './air.js';

// How the tall seed heads look, the pale flowers that come from them, and the moths these bring. All of it is made here, without a file, because it has to open and close:
// every corner has two places, one in the open plant and one in the closed one, and a plant says when it begins to open (`birth`, on the clock of the level). Open is the plain shape, so that the shadow is right as well.

const V = THREE.Vector3, UP = new V(0, 1, 0), TAU = Math.PI * 2;
/** What a corner belongs to (tone.y). Leaf, petal, middle of a flower, stem, sepal of a seed head, wing and body of a moth */
const LEAF = 0, PETAL = 1, MIDDLE = 2, STEM = 3, SEPAL = 4, WING = 5, BODY = 6;
/** How tall the plant of a seed head is, and how large the globe on it */
export const TALL = 0.78, GLOBE = 0.098;

/** Collects thin sheets: f(u, v, open) says where a sheet is for u and v from 0 to 1, once open (1) and once closed (0). */
class Sheets {
  constructor() { this.a = { position: [], normal: [], pos2: [], nor2: [], tone: [], uv: [] }; this.ix = []; }
  add(n, m, f, { kind = 0, shade = () => 1, own = 0, sway = () => 0, u0 = 0, u1 = 1 } = {}) {
    const A = this.a, at0 = A.position.length / 3, a = new V(), b = new V(), c = new V(), d = new V(), e = 0.02; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
      const u = i / n, v = j / m; for (const [o, p, q] of [[1, 'position', 'normal'], [0, 'pos2', 'nor2']]) { const P = (x, y, w) => w.fromArray(f(x, y, o)); P(Math.min(1, u + e), v, a).sub(P(Math.max(0, u - e), v, b)); const w = Math.max(v, 0.04); /* at a point all of them would be the same */ P(u, Math.min(1, w + e), c).sub(P(u, w - e, d)); a.cross(c).normalize(); if (!(a.lengthSq() > 0.5)) a.copy(UP); A[q].push(a.x, a.y, a.z); A[p].push(...f(u, v, o)); }
      A.tone.push(shade(v, u), kind, own, sway(v, u)); A.uv.push(u0 + (u1 - u0) * u, v); } const w = n + 1; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const q = at0 + j * w + i; this.ix.push(q, q + 1, q + w, q + 1, q + w + 1, q + w); } return this;
  }
  done() { const g = new THREE.BufferGeometry(); for (const k in this.a) g.setAttribute(k, new THREE.Float32BufferAttribute(this.a[k], k === 'tone' ? 4 : k === 'uv' ? 2 : 3)); g.setIndex(this.ix); g.computeBoundingSphere(); return g; }
}
const turn = (x, z, w) => [x * Math.cos(w) + z * Math.sin(w), z * Math.cos(w) - x * Math.sin(w)];

/** One little umbrella with its ray and its seed, standing on the middle of the globe and pointing along d. uv: around it and out along it; below 0 is the ray, below -1 the seed. */
function umbrella(S, d, base, own, sides, rings, sway, R = GLOBE) {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d), shut = new V(d.x * 0.16, 1, d.z * 0.16).normalize(), q2 = new THREE.Quaternion().setFromUnitVectors(UP, shut), p = new V(), long = R * (0.94 + 0.12 * own), to = (x, y, z, o) => { p.set(x, y, z).applyQuaternion(o ? q : q2); return [base.x + p.x, base.y + p.y, base.z + p.z]; };
  // The net: a bowl that opens outward, its hairs longer than the ray that holds it. Closed, all of them lie together like a brush
  S.add(sides, rings, (u, v, o) => { const w = u * TAU, r = (o ? 0.44 : 0.055) * long * v ** 0.85, y = o ? long * (0.58 + 0.42 * v ** 1.7) : long * (0.85 + 0.62 * v); return to(Math.cos(w) * r, y, Math.sin(w) * r, o); }, { kind: 1, own, sway: () => sway, u1: 1 });
  const flat = own * 9; S.add(1, 1, (u, v, o) => { const x = (u - 0.5) * 0.0034, y = o ? long * (0.05 + 0.54 * v) : long * (0.05 + 0.82 * v); return to(x * Math.cos(flat), y, x * Math.sin(flat), o); }, { kind: 0, own, sway: () => sway });
}
/** Directions spread evenly over a ball, without the lowest part, where the sepals are */
const spread = (n, low = -0.72) => Array.from({ length: n }, (_, i) => { const y = 1 - ((i + 0.5) / n) * (1 - low), w = i * 2.39996, r = Math.sqrt(1 - y * y); return new V(Math.cos(w) * r, y, Math.sin(w) * r); });

/** A seed head: { green: stalk, leaves and sepals, fluff: the globe }. `cut`: without its foot, as she carries it: 0 is where her teeth are. `fine`: how much of it, `afar`: the same one with a fifth of the triangles in its globe */
export function seedHead(seed, { cut = false, fine = 1, afar = false } = {}) {
  const r = rng(seed), G = new Sheets(), F = new Sheets(), tall = cut ? 0.27 : TALL * (0.86 + r() * 0.28), bx = (r() - 0.5) * (cut ? 0.05 : 0.16), bz = (r() - 0.5) * (cut ? 0.05 : 0.16), foot = cut ? -0.075 : 0, line = (t) => [bx * t * t, foot + (tall - foot) * t, bz * t * t], swing = (t) => (cut ? 0 : t * t), sides = fine > 0.6 ? 6 : 4;
  G.add(sides, cut ? 4 : 7, (u, v) => { const [x, y, z] = line(v), w = u * TAU, k = 0.0044 - 0.0012 * v + 0.0034 * smooth(0.82, 1, v); return [x + Math.cos(w) * k, y, z + Math.sin(w) * k]; }, { kind: STEM, sway: swing, shade: (v) => (cut ? 1 : 0.45 + 0.55 * smooth(0, 0.4, v)), own: r() });
  const top = new V(...line(1)), n = fine > 0.6 ? 9 : 6; for (let i = 0; i < n; i++) { const w = (i / n) * TAU + r() * 0.3, l = 0.078 + r() * 0.022, down = 1.75 + r() * 0.5; // sepals: folded down under the open globe, and shut around it like a bud
    G.add(1, 4, (u, v, o) => { const half = (u - 0.5) * 0.0145 * (1 - v ** 2.2) * (0.55 + 0.45 * Math.min(1, v * 4)); let x, y; if (o) { const a = lerpA(1.1, down, v); x = 0.007 + Math.sin(a) * l * v * (1 - 0.1 * v); y = Math.cos(a) * l * v; } else { x = 0.007 + 0.0125 * Math.sin(Math.min(1, v * 1.12) * Math.PI * 0.86); y = l * 1.12 * v; } const [X, Z] = turn(x, half, w); return [top.x + X, top.y + y, top.z + Z]; }, { kind: SEPAL, sway: () => swing(1), own: r(), shade: (v) => 0.7 + 0.3 * v }); }
  if (!cut) for (let i = 0; i < (fine > 0.6 ? 6 : 4); i++) { const w = r() * TAU, l = 0.24 + r() * 0.2, up = 0.05 + r() * 0.16, bow = 1.2 + r() * 0.8; // leaves like long grass
    G.add(1, 5, (u, v) => { const a = 0.25 + v * bow, x = 0.004 + l * (v * Math.sin(a) * 0.72), y = up * 0.4 + l * v * Math.cos(a * 0.72) * 0.9, half = (u - 0.5) * 0.015 * (1 - v) ** 0.6, [X, Z] = turn(x, half, w); return [line(0.1)[0] + X, y, line(0.1)[2] + Z]; }, { kind: STEM, sway: (v) => v * v * 0.35, own: r(), shade: (v) => 0.5 + 0.5 * v }); }
  const N = Math.round(46 * (fine > 0.6 ? 1 : 0.6)), all = spread(N); for (let i = 0; i < N; i++) { const d = all[i]; d.x += (r() - 0.5) * 0.16; d.y += (r() - 0.5) * 0.12; d.z += (r() - 0.5) * 0.16; umbrella(F, d.normalize(), top, r(), afar ? 5 : fine > 0.6 ? 9 : 6, fine > 0.6 && !afar ? 3 : 1, swing(1)); }
  return { green: G.done(), fluff: F.done(), top };
}
const lerpA = (a, b, v) => a + (b - a) * Math.min(1, v * 2.2);
/** A single one that flies: its ray hangs down from 0 */
export function flyer() { const S = new Sheets(); umbrella(S, new V(0, 1, 0), new V(0, -0.58 * GLOBE, 0), 0.5, 9, 3, 0); return S.done(); }

/** What grows in a pawprint: a few small flowers with five petals, close together, and leaves that lie on the moss */
export function speedwell(fine) {
  const S = new Sheets(), all = [[0, 0.004, 0.062, 0.040], [0.052, 0.020, 0.040, 0.032], [-0.034, 0.046, 0.048, 0.034], [-0.030, -0.046, 0.034, 0.030]]; for (const [i, [x0, z0, h, R]] of all.entries()) {
    const lean = 4.5, at = (x, y, z) => [x0 * (1 + y * lean) + x, h + y, z0 * (1 + y * lean) + z]; S.add(1, 1, (u, v) => [x0 * (0.3 + 0.7 * v) + (u - 0.5) * 0.005, h * v, z0 * (0.3 + 0.7 * v) + (u - 0.5) * 0.004], { kind: STEM, sway: (v) => v * v * 0.35, shade: (v) => 0.5 + 0.5 * v });
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + i; S.add(fine ? 2 : 1, fine ? 2 : 1, (u, v, o) => { const s = (u - 0.5) * 2, wide = 0.56 * smooth(-0.2, 0.5, v) * R * (o ? 1 : 0.5), e = o ? 0.20 + 0.25 * v * (1 - v) : 1.38, [X, Z] = turn(0.001 + Math.cos(e) * R * v, s * wide, a); return at(X, Math.sin(e) * R * v + (k % 2) * 0.0015, Z); }, { kind: PETAL, own: k / 5, sway: () => 0.35, shade: (v) => (k % 2 ? 1 : 0.88) * (0.75 + 0.25 * v) }); }
    S.add(fine ? 5 : 3, 1, (u, v) => { const a = u * TAU, k = (1 - v) * R * 0.20; return at(Math.cos(a) * k, 0.004 + v * 0.004, Math.sin(a) * k); }, { kind: MIDDLE, sway: () => 0.35 }); }
  for (const a of [0.6, 2.4, 3.9, 5.2]) S.add(1, 1, (u, v) => { const [X, Z] = turn(0.010 + v * 0.060, (u - 0.5) * 0.044, a); return [X, 0.014 + v * 0.008, Z]; }, { kind: LEAF, own: 0.6, shade: (v) => 0.6 + 0.4 * v }); return S.done();
}

/** A tuft of the pale flowers: divided leaves that close over the ground, and above them flowers on stems of their own, leaning the way the light comes from (+z) */
export function tuft(seed, fine) {
  const r = rng(seed), S = new Sheets(), many = fine ? 7 : 5; for (let i = 0; i < many; i++) { const w = i * 2.4 + r(), out = 0.02 + r() * 0.09, h = 0.055 + r() * 0.045, own = r(), foot = turn(out, 0, w); // each leaf is three times three lobes
    for (let k = -1; k <= 1; k++) { const a = w + k * 0.95 + (r() - 0.5) * 0.2, l = (k ? 0.072 : 0.088) * (0.85 + r() * 0.3), dip = 0.25 + r() * 0.35; S.add(2, fine ? 2 : 1, (u, v) => { const wide = 0.027 * smooth(-0.15, 0.25, v), side = (u - 0.5) * 2, [X, Z] = turn(v * l * (1 - 0.12 * Math.abs(side) * v), side * wide, a); return [foot[0] + X, h + 0.010 * Math.abs(side) + v * 0.016 - dip * v * v * 0.055, foot[1] + Z]; }, { kind: LEAF, own, shade: (v) => 0.55 + 0.45 * v, sway: () => 0.10 }); } }
  for (let i = 0; i < 2; i++) { const w = r() * TAU, d = 0.03 + r() * 0.08, [x0, z0] = turn(d, 0, w), h = 0.125 + r() * 0.055, lean = 0.45 + r() * 0.55, aside = (r() - 0.5) * 0.9, R = 0.036 + r() * 0.010, own = r(), n = 6 + (r() < 0.3 ? 1 : 0), axis = new V(Math.sin(aside) * Math.sin(lean), Math.cos(lean), Math.cos(aside) * Math.sin(lean)), q = new THREE.Quaternion().setFromUnitVectors(UP, axis), shut = new THREE.Quaternion().setFromUnitVectors(UP, new V(axis.x * 0.3, 1, axis.z * 0.3).normalize()), p = new V(), at = (x, y, z, o) => { p.set(x, y, z).applyQuaternion(o ? q : shut); return [x0 + axis.x * 0.03 + p.x, h + p.y, z0 + axis.z * 0.03 + p.z]; };
    S.add(1, fine ? 3 : 1, (u, v) => { const k = v * v; return [x0 + axis.x * 0.03 * k + (u - 0.5) * 0.0036, h * v - 0.004 * (1 - k), z0 + axis.z * 0.03 * k + (u - 0.5) * 0.002]; }, { kind: STEM, own, sway: (v) => v * v * 0.35, shade: (v) => 0.5 + 0.5 * v });
    for (let k = 0; k < n; k++) { const a = (k / n) * TAU + r() * 0.12, l = R * (0.93 + r() * 0.14), cup = 0.16 + r() * 0.16; S.add(fine ? 2 : 1, fine ? 2 : 1, (u, v, o) => { const s = (u - 0.5) * 2, wide = 0.40 * smooth(-0.25, 0.35, v) * R * (o ? 1 : 0.62), e = o ? cup + 0.35 * v * (1 - v) : 1.38 - 0.35 * v, x = 0.002 + Math.cos(e) * l * v * (1 - 0.06 * s * s * v), y = Math.sin(e) * l * v + (o ? 0.10 : -0.25) * s * s * wide + (k % 2) * 0.0012, [X, Z] = turn(x, s * wide, a); return at(X, y, Z, o); }, { kind: PETAL, own, sway: () => 0.35, shade: (v, u) => (0.45 + 0.55 * smooth(0.05, 0.6, v)) * (1 - 0.35 * Math.abs(u * 2 - 1) ** 2 * (1 - 0.5 * v)) * (k % 2 ? 1 : 0.86) }); }
    S.add(fine ? 8 : 5, 1, (u, v, o) => { const a = u * TAU, k = (1 - v) * R * 0.40; return at(Math.cos(a) * k, 0.0055 + v * R * 0.10, Math.sin(a) * k, o); }, { kind: MIDDLE, own, sway: () => 0.35 }); }
  return S.done();
}
/** A moth, wings level. They beat in the shader */
export function moth() { const S = new Sheets(); for (const s of [-1, 1]) { /* a long fore wing that sweeps back, and a round hind wing behind it */ S.add(1, 5, (u, v) => [s * (0.002 + v * 0.026 - 0.005 * u * v), 0.001, 0.009 - 0.010 * v * v - u * (0.005 + 0.011 * Math.sin(Math.min(1, v * 1.05) * 2.7))], { kind: WING }); S.add(2, 4, (u, v) => { const a = 0.25 + u * 1.25, l = 0.020 * v * (0.85 + 0.15 * Math.sin(u * Math.PI)); return [s * (0.001 + Math.cos(a) * l), 0, 0.001 - Math.sin(a) * l]; }, { kind: WING, own: 0.4 }); } S.add(3, 2, (u, v) => { const w = u * TAU, k = 0.0036 * Math.sin((0.12 + v * 0.8) * Math.PI); return [Math.cos(w) * k, Math.sin(w) * k, 0.014 - 0.030 * v]; }, { kind: BODY }); return S.done(); }

// ---- What they are made of ----
/** The same for both materials: how far each plant has opened, how it moves in the wind, and that it bends away from the cat. uForm: does it grow out of the ground (0, 1), how much the wind moves it, how much light it has kept. */
const OPEN = /* glsl */`float age = uTime - birth - tone.z*1.6; vOpen = smoothstep(0., 3.4, age - uForm.x*1.1); `;
const VERT_HEAD = 'attribute vec3 pos2, nor2; attribute vec4 tone; attribute float birth; varying vec4 vTone; varying vec2 vU; varying float vOpen, vPulse; uniform float uTime; uniform vec4 uForm; uniform vec3 uCatB, uCatW;';
const VERT = /* glsl */`vTone = tone; vU = uv; vPulse = exp(-max(age - 2.5, 0.)*.22)*step(-900., birth); transformed = mix(pos2, position, vOpen);
  if (tone.y > 4.5 && uForm.x < 0.) transformed.y += abs(position.x)*sin(uTime*31. + instanceMatrix[3].x*7.)*1.25;
  if (uForm.x > 0.) transformed *= smoothstep(0., 1.7, uTime - birth);
  { mat4 toB = uToBall*toW; vec3 root = toB[3].xyz, d = root - uCatB, n = normalize(root); float q = uTime*1.25 + dot(root, vec3(.21,.17,.19)), up = dot(d, n); transformed.xz += vec2(sin(q) + .45*sin(q*2.6 + 1.), .7*cos(q*.83) + .3*sin(q*3.1))*tone.w*uForm.y;
    if (uForm.x > 0. && abs(up) < .4) { d -= n*up; d -= uCatW*clamp(dot(d, uCatW), -.22, .22); float l = length(d), k = smoothstep(.27, .07, l); if (k > 0.) { float s2 = dot(toB[0].xyz, toB[0].xyz); vec3 away = transpose(mat3(toB))*(d/max(l, .01))/s2*sqrt(s2); transformed.xz += away.xz*k*.10*smoothstep(0., .06, position.y); transformed.y *= 1. - .62*k; } } }`;
const uniforms = (form, cat) => ({ uForm: { value: new THREE.Vector4(...form) }, uCatB: cat.at, uCatW: cat.way });
const HEAD = 'varying vec4 vTone; varying vec2 vU; varying float vOpen, vPulse; vec3 through; uniform vec4 uForm;';
/** By day one does not see that they glow */
const GLOW = 'float dark_ = 1. - dayAt(lE); ';

/** What the sheets are cut to (above 0 is inside): leaves in three parts with teeth, round petals, and stamens around the middle of a flower */
const CUT = /* glsl */`
float lobe(vec2 p, vec2 a, vec2 b, float w){ vec2 d = b - a; float t = clamp(dot(p - a, d)/dot(d, d), 0., 1.); return w*1.95*pow(t + .002, .5)*pow(1. - t, .55)*(.80 + .20*abs(fract(t*4.6)*2. - 1.)) - length(p - a - d*t); }
float leafCut(vec2 u){ vec2 p = vec2(abs(u.x*2. - 1.)*.33, u.y); return max(max(lobe(p, vec2(0., .02), vec2(0., 1.), .088), lobe(p, vec2(0., .16), vec2(.285, .80), .066)), p.y < .4 ? .014 - p.x : -1.); }
float petalCut(vec2 u){ float s = abs(u.x*2. - 1.), t = max(u.y - .60, 0.)/.40; return .97*pow(clamp(u.y*1.5 + .06, 0., 1.), .6)*sqrt(max(0., 1. - t*t)) - s; }
float stamenCut(vec2 u, out float tip){ float x = u.x*17., f = (fract(x) - .5)*.37, r = .10 + .22*fract(sin(floor(x)*78.2)*437.5); tip = .085 - length(vec2(f*max(.4, 1. - u.y), u.y - r)); return max(max(tip, u.y - .62), u.y > r ? .022 - abs(f) : -1.); }`;
/** Stalks, leaves, flowers, moths. `blue`: the small ones that grow in her tracks */
export const greenMaterial = (form, cat, blue) => lit(new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide, alphaToCoverage: true }), blue ? 'speedwell' : 'bloom', { uniforms: uniforms(form, cat), vertHead: VERT_HEAD, norm: `${OPEN} objectNormal = normalize(mix(nor2, normal, vOpen));`, vert: VERT, head: HEAD + CUT,
  color: `{ int kind = int(vTone.y + .5); float own = vTone.z, v = vU.y, s = abs(vU.x*2. - 1.), cut = 1., tip = 0.; vec3 c; if (kind == ${LEAF}) { cut = leafCut(vU); c = mix(vec3(.040,.115,.048), vec3(.105,.225,.080), v*.7 + own*.3)*(.86 + .22*smoothstep(.0, .5, s)); c = mix(c, vec3(.13,.21,.10), smoothstep(.16, .0, s)*.4); }
    else if (kind == ${PETAL}) { cut = petalCut(vU); float vein = .5 + .5*cos(vU.x*44.); c = ${blue ? 'mix(vec3(.86,.88,.90), vec3(.36,.53,.93), smoothstep(.16, .46, v))' : 'mix(vec3(.58,.66,.42), vec3(.84,.83,.79), smoothstep(.02, .34, v))'}*(1. - .12*vein*smoothstep(1., .3, v)); if (!gl_FrontFacing) c *= vec3(.95,.86,.88); } else if (kind == ${MIDDLE}) { cut = stamenCut(vU, tip); c = v > .62 ? mix(vec3(.30,.38,.09), vec3(.46,.54,.17), smoothstep(.62, .9, v)) : tip > 0. ? vec3(.80,.60,.10) : vec3(.70,.68,.42); }
    else if (kind == ${STEM}) c = mix(vec3(.105,.175,.060), vec3(.215,.235,.110), v*.8 + own*.2); else if (kind == ${SEPAL}) c = mix(vec3(.165,.245,.095), vec3(.30,.235,.140), v*v); else if (kind == ${WING}) c = mix(vec3(.56,.50,.40), vec3(.80,.76,.66), smoothstep(.2, .9, v))*(.70 + .30*smoothstep(.02, .10, abs(v - .62)))*(own > .2 ? 1.12 : .92); else c = vec3(.40,.34,.26);
    if (kind < ${STEM}) { float e = clamp(cut/max(fwidth(cut), 1e-4) + .5, 0., 1.); if (e < .04) discard; diffuseColor.a = e; } diffuseColor.rgb = max(c*mix(.42, 1., vTone.x), vec3(.003)); through = c*(kind == ${PETAL} ? vec3(.42,.42,.36) : vec3(.80,.95,.45)); }`, thin: 'through',
  after: `{ ${GLOW} float k = vTone.y > .5 && vTone.y < 1.5 ? 1. : vTone.y > 1.5 && vTone.y < 2.5 ? .8 : vTone.y < .5 && uForm.x > 0. ? .045 : vTone.y > 4.5 ? 1. : 0.; gl_FragColor.rgb += vec3(1.,.80,.52)*dark_*vOpen*k*uForm.z*(.35 + .65*vTone.x)*(1. + 8.*vPulse); }\n` });

/** The globes, and what flies away from them: nets of fine hairs, which one sees through. Close by they are lines, from further away the average of them. */
export const fluffMaterial = (form, cat) => { const m = lit(new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide, transparent: true, depthWrite: false }), 'fluff', { uniforms: uniforms(form, cat), vertHead: VERT_HEAD, norm: `${OPEN} objectNormal = normalize(mix(nor2, normal, vOpen));`, vert: VERT,
  head: `${HEAD} float lines(float x, float w, float mean){ float f = fwidth(x), d = abs(fract(x) - .5); return mix(1. - smoothstep(w, w + f*1.2, d), mean, smoothstep(.35, .9, f)); }`,
  color: `{ float v = vU.y, own = vTone.z, a; vec3 c = mix(vec3(.76,.65,.46), vec3(.94,.89,.76), v); if (vTone.y < .5) { a = 1. - smoothstep(.25, .5, abs(vU.x - .5)); c = mix(vec3(.30,.20,.12), vec3(.66,.52,.34), smoothstep(.0, .35, v)); a *= .9; } else { float n = 24., wide = .035 + .10*(1. - v), hair = lines(vU.x*n + own*7., wide, .22 + .2*(1. - v)), net = lines(vU.x*n*1.5 + v*7., .05, .16)*lines(vU.x*n*1.5 - v*7. + .3, .30, .7); a = max(hair*mix(.95, .42, v), net*.42*smoothstep(0., .25, v)*smoothstep(1., .55, v)); a = mix(a*1.7, a, vOpen)*smoothstep(1., .80, v*(.90 + .10*fract(sin(floor(vU.x*n + own*7. + .5)*12.9)*43758.5))); }
    diffuseColor.rgb = c; diffuseColor.a = clamp(a, 0., 1.)*uForm.w; through = c*vec3(2.3,1.75,1.05); }`, thin: 'through', bump: 'normal = normalize(mix(normal, normalize(vUpV), .45));',
  after: `{ ${GLOW} gl_FragColor.rgb += vec3(1.,.74,.42)*dark_*vOpen*uForm.z*(vTone.y < .5 ? .8 : 1.); }\n` }); m.forceSinglePass = true; return m; };
