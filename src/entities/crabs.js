import * as THREE from 'three';
import { patch, shared, translucency } from '../world/materials.js';
import { clamp, damp, lerp, smooth, TAU } from '../core/util.js';
import { both, hex, mix, n, nearShade, RAISED, rig, through } from './plume.js';

// Ghost crabs and hermit crabs of Salt Cay. They look toward +z and stand at y = 0. Hard skin in pieces with a joint between each two, grains on the claws, bristles on the legs.

const cache = {}, once = (k, f) => (cache[k] ||= f()), V = (...a) => new THREE.Vector3(...a);
/** What a corner belongs to: hard skin with fine dots, a claw full of grains, a bristle, the eye. The three numbers after it: size of a dot in meters, how strong its color is, how much light comes through. */
const EYE = -1, PLAIN = 0, SKIN = 1, GRAIN = 2, HAIR = 3;
export const CELLS = `float hash3(vec3 p){ p = fract(p*.3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x + p.y + p.z)); }
    vec2 cells(vec3 x){ vec3 i = floor(x - .5); float d = 9., id = 0.; for (int k = 0; k < 8; k++) { vec3 g = i + vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1)), o = g + .3 + .4*vec3(hash3(g), hash3(g + 7.1), hash3(g + 13.7)); float l = distance(o, x); if (l < d) { d = l; id = hash3(g + 3.3); } } return vec2(d, id); }`;
const chitin = () => once('chitin', () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, envMapIntensity: 0.7 }), {
  key: 'chitin', uniforms: { uNoise: shared.uNoise, uSun: shared.uSun }, vertHead: 'attribute vec4 plume; attribute vec3 rim; varying vec4 vPl; varying vec3 vRim, vRest;', vert: { begin_vertex: 'vPl = plume; vRim = rim; vRest = position;' },
  fragHead: `varying vec4 vPl; varying vec3 vRim, vRest; uniform sampler2D uNoise; uniform vec3 uSun; float plH, wet;
    ${CELLS}
    ${RAISED}`,
  frag: {
    color_fragment: `plH = 0.; wet = .5; vec3 base = diffuseColor.rgb; float kind = vPl.x;
      if (kind > .5 && kind < 2.5) { float s = max(vPl.y, 1e-4), px = length(fwidth(vRest))/s, near = smoothstep(.9,.35,px); vec2 c = cells(vRest/s); float big = kind > 1.5 ? .30 + .22*c.y : .16 + .16*c.y, dot1 = smoothstep(big, big*.55, c.x), blot = texture2D(uNoise, vRest.xz*2.3/max(s*60.,.05) + vRest.y*3.).r, fine = texture2D(uNoise, vRest.zx*9./max(s*60.,.05) + vRest.y*11.).g;
        diffuseColor.rgb = mix(base, vRim, clamp(dot1*vPl.z, 0., 1.)*mix(.35,1.,near))*(.80 + .28*blot + .14*fine); plH = (kind > 1.5 ? dot1*s*.34 : dot1*s*.10) * near + fine*s*.03; wet = kind > 1.5 ? .52 : .40 + .2*blot; }
      else if (kind > 2.5) { diffuseColor.rgb = mix(base, vRim, clamp(vPl.y, 0., 1.)); wet = .6; }
      else if (kind < -.5) { float a = texture2D(uNoise, vec2(vPl.y*.9, vPl.z*.12)).r; diffuseColor.rgb = base*(.5 + a); wet = .08; } diffuseColor.rgb = max(diffuseColor.rgb, 0.); // at the edge of a thin triangle a color can run out below zero`,
    normal_fragment_maps: 'if (plH > 0.) normal = raised(normal, -vViewPosition, plH);', roughnessmap_fragment: 'roughnessFactor = wet;',
    lights_fragment_end: translucency(0.35) + `
#if NUM_DIR_LIGHTS > 0
  if (vPl.x > .5) { vec3 sunV = normalize((viewMatrix*vec4(uSun, 0.)).xyz); float thin = vPl.x > 2.5 ? .5 : max(vPl.w, 0.), d = dot(normal, sunV); reflectedLight.directDiffuse += diffuseColor.rgb*sqrt(diffuseColor.rgb + .001)*directionalLights[0].color*RECIPROCAL_PI*thin*(.35*max(0., -d) + .25*(1. - abs(d))); } // the sun shines through the thin legs
#endif
`,
  },
}));

// ---- Pieces ----------------------------------------------------------------------------------------------------
/** A closed piece round a line. P: rows of [x, y, z, half height, half thickness]; up: the way its height goes. col(t, h, side) gives [color, dots, kind, size of a dot, strength, how thin]. W: its bone, or a function of t. scale: with it the material gets rows of scales, that big, instead of dots. */
export function tube(M, P, up, col, W, k = 10, m = 3, scale = 0) {
  const R = through(P, M.far ? 1 : m), Q = V(...up); let long = 0; if (M.far) k = Math.max(4, k >> 1); const at = R.map((r, i) => {
    if (i) long += Math.hypot(r[0] - R[i - 1][0], r[1] - R[i - 1][1], r[2] - R[i - 1][2]);
    const a = R[Math.max(0, i - 1)], b = R[Math.min(R.length - 1, i + 1)], T = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), U = Q.clone().addScaledVector(T, -Q.dot(T)).normalize(), S = V().crossVectors(U, T), t = i / (R.length - 1);
    return Array.from({ length: k }, (_, j) => { const g = (j / k) * TAU, s0 = Math.sin(g), c0 = Math.cos(g), s = s0 * r[4], c = c0 * r[3], [c1, c2, kind, size, amount, thin] = col(t, c0, s0); return M.v(r[0] + S.x * s + U.x * c, r[1] + S.y * s + U.y * c, r[2] + S.z * s + U.z * c, c1, c2, scale ? [kind, (Math.min(g, TAU - g) * (r[3] + r[4]) * 0.5) / scale, -long / scale, amount] : [kind, size, amount, thin], typeof W === 'function' ? W(t) : W); });
  });
  for (let i = 1; i < at.length; i++) for (let j = 0; j < k; j++) { const a = at[i - 1][j], b = at[i - 1][(j + 1) % k], c = at[i][j], d = at[i][(j + 1) % k]; M.ix.push(a, c, b, b, c, d); }
}
/** One piece of a leg from A to B: round at both ends, thickest where `belly` says. h, w: half height and half thickness at both ends. */
export const piece = (A, B, up, h, w, bow = 0, ends = [0.30, 0.45]) => [[0, ends[0]], [0.05, 0.72], [0.14, 0.98], [0.32, 1.08], [0.60, 1.05], [0.86, 1.0], [0.95, 0.86], [1, ends[1]]].map(([t, f]) => [...A.map((v, i) => lerp(v, B[i], t) + up[i] * bow * Math.sin(Math.PI * t)), lerp(h[0], h[1], t) * f, lerp(w[0], w[1], t) * f]);
/** Something that ends in a point: the last piece of a leg, a finger of a claw. */
export const spike = (A, B, up, h, w, bow) => [0, 0.06, 0.2, 0.42, 0.64, 0.82, 0.94, 1].map((t, i) => { const f = [0.45, 0.9, 1, 0.9, 0.68, 0.42, 0.2, 0.03][i]; return [...A.map((v, j) => lerp(v, B[j], t) + up[j] * bow * Math.sin(Math.PI * t)), h * f, w * f]; });
/** One bristle: a thin triangle from p along d. */
function hair(M, p, d, l, w, c, tip, W) { const D = V(...d).normalize(), S = V(n(p[0] * 9e3, p[2] * 9e3) - 0.5, n(p[1] * 9e3, p[2] * 7e3) - 0.5, n(p[2] * 9e3, p[0] * 5e3) - 0.5).cross(D).normalize(), N = [D.x, D.y, D.z, 0.75], i = [[-1, 0], [1, 0], [0, 1]].map(([s, t]) => { const q = M.v(p[0] + S.x * s * w + D.x * l * t, p[1] + S.y * s * w + D.y * l * t, p[2] + S.z * s * w + D.z * l * t, c, tip, [HAIR, t, 0, 0], W); M.nn.set(q, N); return q; }); M.ix.push(...i); }
/** Bristles along a piece: on its upper and lower edge and a few on its sides. */
function brush(M, P, up, { count, l, w, c, tip, edge = 0.75, from = 0.1, to = 0.95 }, W, seed) {
  if (M.far) return; const Q = V(...up); for (let i = 0; i < count; i++) {
    const r = (k) => n(i * 7.13 + seed * 3.1 + k * 17.7, k * 5.9 + seed), t = lerp(from, to, (i + r(1)) / count) * (P.length - 1), j = Math.min(P.length - 2, Math.floor(t)), f = t - j, a = P[j], b = P[j + 1], T = V(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), U = Q.clone().addScaledVector(T, -Q.dot(T)).normalize(), S = V().crossVectors(U, T);
    const g = r(2) < edge ? (r(3) < 0.6 ? 0 : Math.PI) + (r(4) - 0.5) * 1.1 : r(3) * TAU, cs = Math.cos(g), sn = Math.sin(g), h = lerp(a[3], b[3], f), k = lerp(a[4], b[4], f), p = [0, 1, 2].map((q) => lerp(a[q], b[q], f) + (U.getComponent(q) * cs * h + S.getComponent(q) * sn * k) * 0.94), d = [0, 1, 2].map((q) => U.getComponent(q) * cs + S.getComponent(q) * sn + T.getComponent(q) * (0.45 + r(5) * 0.5));
    hair(M, p, d, l * (0.55 + 0.6 * r(6)), w, c, tip, W);
  }
}
/** A leg of two parts lies in an upright plane: a from the hip to the knee, l from the knee to the tip. Angles above the horizon for a foot that is r out and y below the hip. */
const bend = (a, l, r, y) => { const d = clamp(Math.hypot(r, y), Math.abs(a - l) + 1e-4, (a + l) * 0.999), A = Math.atan2(y, r) + Math.acos(clamp((a * a + d * d - l * l) / (2 * a * d), -1, 1)); return [A, Math.atan2(y - a * Math.sin(A), r - a * Math.cos(A))]; };
/** The legs as numbers: where the hip is, which way it goes, how long, where it stands. */
export const limb = (L, s) => { const e = [s * Math.cos(L.az), 0, Math.sin(L.az)], [A, B] = bend(L.a, L.l, L.r, -L.hip[1]), hip = [s * L.hip[0], L.hip[1], L.hip[2]], P = (r, y) => [hip[0] + e[0] * r, hip[1] + y, hip[2] + e[2] * r], knee = P(L.a * Math.cos(A), L.a * Math.sin(A)); return { e, A, B, hip, P, knee, foot: P(L.r, -L.hip[1]) }; };
export const legBones = (Ls) => Ls.flatMap((L, i) => { const o = []; both((s, k) => { const q = limb(L, s); o.push([`leg${i}${k}`, 'body', q.hip], [`shin${i}${k}`, `leg${i}${k}`, q.knee]); }); return o; });
const Y = V(0, 1, 0), ax = V(), q1 = new THREE.Quaternion();
/** Puts the tip of a leg at x, y, z of the body. The foot stays where it is told to be, the knee follows. */
export function stand(b, i, k, L, x, y, z) {
  const s = k === 'l' ? 1 : -1, q = (L['at' + k] ||= limb(L, s)), dx = (x - q.hip[0]) * s, dz = z - q.hip[2], r = Math.hypot(dx, dz), az = Math.atan2(dz, dx), [A, B] = bend(L.a, L.l, Math.max(r, 0.01), y - q.hip[1]); ax.set(-q.e[2], 0, q.e[0]);
  const leg = b[`leg${i}${k}`], shin = b[`shin${i}${k}`]; leg.quaternion.setFromAxisAngle(Y, -s * (az - L.az)).multiply(q1.setFromAxisAngle(ax, A - q.A)); shin.quaternion.setFromAxisAngle(ax, B - A - q.B + q.A);
}

// ---- Ghost crab ------------------------------------------------------------------------------------------------
const GHOST = [[0.030, 0.42, 0.092, 0.132, 0.128], [-0.002, 0.10, 0.104, 0.144, 0.146], [-0.032, -0.24, 0.102, 0.142, 0.144], [-0.056, -0.66, 0.084, 0.120, 0.120]].map(([z, az, a, l, r], i) => ({ hip: [0.078 - (i === 3 ? 0.012 : 0), 0.056, z], az, a, l, r }));
const TONES = [
  { top: hex(0x9da394), side: hex(0xd2c492), low: hex(0xeae2c8), dot: hex(0x6f7672), leg: hex(0xd8b768), leg2: hex(0xba8a3c), tip: hex(0x5a3c1c), hair: hex(0xa87222), hair2: hex(0xf0cf86), claw: hex(0xefeade), claw2: hex(0xfffdf6) },
  { top: hex(0x8f8c80), side: hex(0xc5b795), low: hex(0xe6decb), dot: hex(0x5d5a52), leg: hex(0xcdb88c), leg2: hex(0xb0935c), tip: hex(0x55422c), hair: hex(0x94733c), hair2: hex(0xe6d2a4), claw: hex(0xeae4d8), claw2: hex(0xfdfaf2) },
  // The blue land crab, which lives beside the ponds and in the bush: slate blue, and one claw much bigger than the other
  { top: hex(0x4f6c8c), side: hex(0x7d93a8), low: hex(0xc3c6bf), dot: hex(0x36495f), leg: hex(0x6d87a2), leg2: hex(0x47607c), tip: hex(0x3b342c), hair: hex(0x3d3a38), hair2: hex(0x8b8272), claw: hex(0xb9c2ca), claw2: hex(0xeceee9) }];
/** Which claw is the big one: the left on one kind, the right on the other. */
const big = (kind, s) => (kind === 2 ? (s > 0 ? 1.62 : 0.82) : (kind ? -1 : 1) === s ? 1.22 : 0.86);
const ghostBones = () => { const B = [['body', null, [0, 0.065, 0]]]; both((s, k) => B.push(['arm' + k, 'body', [s * 0.078, 0.060, 0.040]], ['claw' + k, 'arm' + k, [s * 0.128, 0.068, 0.092]], ['tip' + k, 'claw' + k, [s * 0.112, 0.070, 0.134]], ['eye' + k, 'body', [s * 0.031, 0.092, 0.058]])); return [...B, ...legBones(GHOST)]; };
function ghost(M, kind) {
  const C = TONES[kind], far = M.far, K = far ? 16 : 36;
  // The back: a box with round edges, widest at the front corners. [z, half width, top, bottom]
  const rows = through([[-0.076, 0.040, 0.070, 0.050], [-0.072, 0.058, 0.082, 0.040], [-0.056, 0.074, 0.095, 0.032], [-0.028, 0.086, 0.103, 0.028], [0.004, 0.094, 0.106, 0.027], [0.032, 0.0975, 0.105, 0.029], [0.050, 0.097, 0.101, 0.033], [0.060, 0.094, 0.097, 0.037]], far ? 1 : 3), at = rows.map(([z, w, t, l], i) => Array.from({ length: K }, (_, j) => {
    const g = (j / K) * TAU, s = Math.sin(g), c = Math.cos(g), x = Math.sign(s) * Math.abs(s) ** 0.52 * w, m = lerp(l, t, 0.62), y = c > 0 ? m + c ** 0.62 * (t - m) * (1 - 0.10 * (x / w) ** 2) : m - Math.abs(c) ** 0.8 * (m - l), groove = c > 0.5 ? 0.0022 * Math.exp(-(((Math.abs(x) - 0.030 - Math.max(0, z) * 0.2) / 0.006) ** 2)) * smooth(-0.06, -0.03, z) * smooth(0.05, 0.02, z) : 0;
    const up = smooth(0.0, 0.75, c), blot = n(x * 55 + kind * 9, z * 55) * 0.7 + n(x * 190, z * 190) * 0.3, rim = smooth(0.70, 0.98, Math.abs(x) / w) * 0.55 + smooth(0.040, 0.060, z) * 0.35; let col = mix(C.low, C.side, smooth(-0.5, 0.15, c)); col = mix(col, C.top, up * clamp(1.05 - rim - smooth(0.52, 0.75, blot) * 0.7)); return M.v(x, y - groove, z, col, mix(col, up > 0.5 ? C.dot : C.side, 0.6), [SKIN, 0.0046, 0.55, 0.10], ['body', 1]);
  })); for (let i = 1; i < at.length; i++) for (let j = 0; j < K; j++) { const a = at[i - 1][j], b = at[i - 1][(j + 1) % K], c = at[i][j], d = at[i][(j + 1) % K]; M.ix.push(a, c, b, b, c, d); }
  { const c = M.v(0, 0.060, -0.0775, C.side, C.dot, [SKIN, 0.0046, 0.3, 0.1], ['body', 1]); for (let j = 0; j < K; j++) M.ix.push(c, at[0][j], at[0][(j + 1) % K]); }
  // The face: two long hollows for the eyes, a narrow brow between them, and below it the white plates over the mouth
  const NX = far ? 10 : 40, NY = far ? 5 : 18, face = []; for (let i = 0; i <= NY; i++) { const v = i / NY; face.push(Array.from({ length: NX + 1 }, (_, j) => {
    const u = (j / NX) * 2 - 1, a = Math.abs(u), w = lerp(0.0965, 0.052, smooth(0.35, 1, v) * 0.9), x = u * w, y = lerp(0.0985 - 0.004 * a, 0.033 + 0.010 * a ** 3, v), X = Math.abs(x), hole = smooth(1, 0.45, Math.hypot((X - 0.049) / 0.036, (y - 0.081) / 0.0125)), brow = Math.exp(-((X / 0.011) ** 2)) * smooth(0.060, 0.074, y) * 0.004, plate = smooth(0.030, 0.027, X) * smooth(0.031, 0.036, y) * smooth(0.070, 0.063, y), seam = plate * (Math.exp(-((X / 0.0011) ** 2)) + 0.5 * Math.exp(-(((X - 0.0165 - (y - 0.05) * 0.25) / 0.0011) ** 2)) + Math.exp(-(((y - 0.0525 + X * 0.18) / 0.0011) ** 2)) * smooth(0.018, 0.014, X) * 0.3), lines = (1 - plate) * smooth(0.068, 0.060, y) * smooth(0.5, 0.8, Math.sin(X * 520 + y * 260)) * smooth(0.028, 0.034, X);
    const z = 0.0625 - 0.010 * a ** 4 - smooth(0.6, 1, v) * 0.010 - hole * 0.013 + brow + plate * 0.0052 - seam * 0.0022 + lines * 0.0007; let c = mix(C.side, C.low, smooth(0.066, 0.045, y) * 0.8); c = mix(c, mix(C.side, C.leg2, 0.75), hole * 0.85); c = mix(c, C.claw, plate * 0.65); c = mix(c, C.leg2, clamp(seam) * 0.6 + lines * 0.25); return M.v(x, y, z, c, mix(c, C.leg2, 0.5), [SKIN, 0.0036, 0.35, 0.10], ['body', 1]); })); }
  for (let i = 1; i <= NY; i++) for (let j = 0; j < NX; j++) M.ix.push(face[i - 1][j], face[i][j], face[i - 1][j + 1], face[i - 1][j + 1], face[i][j], face[i][j + 1]);
  both((s, k) => {
    const W = ['body', 1], skin = (c, d = C.leg2, amount = 0.35, thin = 0.5, size = 0.0042) => [c, d, SKIN, size, amount, thin]; tube(M, spike([s * 0.090, 0.0955, 0.050], [s * 0.0975, 0.0995, 0.0675], [0, 1, 0], 0.0034, 0.0042, 0), [0, 1, 0], () => skin(C.side), W, 6, 1);
    // Eyes: a short stalk, and on it a tall dark drop
    const E = ['eye' + k, 1]; tube(M, [[s * 0.031, 0.088, 0.057, 0.0050, 0.0050], [s * 0.032, 0.100, 0.060, 0.0046, 0.0046], [s * 0.0335, 0.110, 0.0625, 0.0058, 0.0058]], [0, 0, 1], () => skin(C.side), E, 8, 1); const eye = [0, 0.08, 0.22, 0.42, 0.62, 0.80, 0.93, 1].map((t) => [s * lerp(0.0332, 0.0362, t), lerp(0.106, 0.146, t), lerp(0.0615, 0.0665, t), 0.0092 * Math.sqrt(Math.max(0.0004, 1 - (t * 2 - 1) ** 2)) * (1.05 - 0.12 * t), 0.0092 * Math.sqrt(Math.max(0.0004, 1 - (t * 2 - 1) ** 2)) * (1.05 - 0.12 * t)]); tube(M, eye, [0, 0, 1], (t, c, d) => [mix(hex(0x1d1512), hex(0x0a0808), t), [0, 0, 0], EYE, Math.atan2(d, c), t, 0], E, 12, 2);
    // Legs
    GHOST.forEach((L, i) => {
      const q = limb(L, s), A = ['leg' + i + k, 1], B = ['shin' + i + k, 1], up = [0, 1, 0], P = (r, y) => q.P(r, y), dir = [Math.cos(q.A), Math.sin(q.A)], nr = [-dir[1], dir[0]], low = [Math.cos(q.B), Math.sin(q.B)], out = [-low[1], low[0]], on = (t, o = 0) => P(L.a * dir[0] + low[0] * L.l * t + out[0] * o, L.a * dir[1] + low[1] * L.l * t + out[1] * o), N = [q.e[0] * nr[0], nr[1], q.e[2] * nr[0]], O = [q.e[0] * out[0], out[1], q.e[2] * out[0]], f = [0.94, 1.04, 1, 0.84][i];
      tube(M, piece(P(-0.012, -0.006), P(L.a * 0.14 * dir[0], L.a * 0.14 * dir[1]), up, [0.0115 * f, 0.0105 * f], [0.0095, 0.0085]), up, () => skin(mix(C.leg, C.low, 0.5)), W, 8, 1);
      const thigh = piece(P(L.a * 0.08 * dir[0], L.a * 0.08 * dir[1]), P(L.a * dir[0], L.a * dir[1]), N, [0.0125 * f, 0.0115 * f], [0.0070, 0.0066], 0.0035); tube(M, thigh, N, (t, c) => skin(mix(mix(C.low, C.leg, smooth(0, 0.45, t)), C.leg2, smooth(0.2, 1, c) * 0.35 + smooth(0.88, 1, t) * 0.3)), A, 10, 2);
      const wrist = piece(on(-0.05, 0.001), on(0.24, 0.0085), O, [0.0100 * f, 0.0092 * f], [0.0072, 0.0066], 0.003), hand = piece(on(0.20, 0.0078), on(0.62, 0.0095), O, [0.0098 * f, 0.0082 * f], [0.0058, 0.0050], 0.003), nail = spike(on(0.585, 0.0092), on(1, 0), O, 0.0068 * f, 0.0046, 0.0035);
      tube(M, wrist, O, (t, c) => skin(mix(C.leg, C.leg2, 0.15 + 0.35 * smooth(0, 1, c))), B, 10, 2); tube(M, hand, O, (t, c) => skin(mix(C.leg, C.leg2, 0.25 + 0.35 * smooth(0, 1, c))), B, 10, 2); tube(M, nail, O, (t, c) => skin(mix(mix(C.leg2, C.leg, Math.abs(c) * 0.4), C.tip, smooth(0.72, 0.92, t)), C.leg2, 0.2), B, 8, 1);
      const br = { l: 0.0125 * f, w: 0.00042, c: C.hair, tip: C.hair2 }; brush(M, thigh, N, { ...br, count: 34, l: 0.008, from: 0.35, edge: 0.95 }, A, i + s); brush(M, wrist, O, { ...br, count: 26, edge: 0.7 }, B, i + s + 9); brush(M, hand, O, { ...br, count: 84, edge: 0.7 }, B, i + s + 19); brush(M, nail, O, { ...br, count: 66, l: 0.0085, to: 0.80, edge: 0.6 }, B, i + s + 29);
    });
    // Claws: a yellow arm, then the white hand, flat and full of grains, with two long fingers. One is clearly the bigger
    const g = big(kind, s), A = ['arm' + k, 1], H = ['claw' + k, 1], T = ['tip' + k, 1], up = [0, 1, 0], c0 = [s * 0.128, 0.068, 0.092], F = (x, y, z) => [c0[0] + (s * x - c0[0]) * g, c0[1] + (y - c0[1]) * g, c0[2] + (z - c0[2]) * g], grain = (c, amount = 0.8) => [c, C.claw2, GRAIN, 0.0052 * g, amount, 0.12];
    const upper = piece([s * 0.070, 0.056, 0.036], [s * 0.128, 0.068, 0.078], up, [0.0120, 0.0135], [0.0105, 0.0120], 0.004); tube(M, upper, up, (t, c) => skin(mix(mix(C.low, C.leg, 0.6), C.leg2, smooth(0.3, 1, c) * 0.3), C.claw, 0.3), A, 10, 2); brush(M, upper, up, { count: 26, l: 0.007, w: 0.0004, c: C.hair, tip: C.hair2, edge: 0.95, from: 0.3 }, A, 40 + s);
    tube(M, piece([s * 0.129, 0.070, 0.074], F(0.126, 0.067, 0.108), up, [0.0125, 0.0145 * g], [0.0115, 0.0130 * g], 0.003), up, (t) => { const c = mix(C.leg, C.claw, smooth(0.3, 0.9, t)); return [c, C.claw2, GRAIN, 0.0050, 0.5, 0.2]; }, H, 10, 2);
    const palm = [[0.1275, 0.066, 0.100, 0.0100, 0.0070], [0.126, 0.066, 0.106, 0.0170, 0.0108], [0.122, 0.0655, 0.118, 0.0215, 0.0130], [0.116, 0.0640, 0.132, 0.0228, 0.0130], [0.110, 0.0610, 0.144, 0.0200, 0.0112], [0.106, 0.0585, 0.152, 0.0140, 0.0085], [0.103, 0.0570, 0.156, 0.0060, 0.0040]].map(([x, y, z, h, w]) => [...F(x, y, z), h * g, w * g]); tube(M, palm, [0, 1, 0.35], (t, c) => grain(mix(C.claw, C.side, smooth(0.25, 0, t) * 0.4 + smooth(-0.6, -1, c) * 0.25)), H, 14, 2);
    const low1 = spike(F(0.1085, 0.0475, 0.142), F(0.083, 0.0375, 0.192), up, 0.0098 * g, 0.0078 * g, -0.0045 * g), top1 = spike(F(0.1105, 0.0715, 0.140), F(0.082, 0.0405, 0.195), up, 0.0095 * g, 0.0075 * g, 0.0105 * g); tube(M, low1, up, (t) => grain(C.claw, 0.6 * (1 - t)), H, 10, 2); tube(M, top1, up, (t) => grain(C.claw, 0.6 * (1 - t)), T, 10, 2);
    if (!far) { for (let i = 0; i < 6; i++) { const t = 0.22 + i * 0.12, j = t * 7, a = low1[Math.floor(j)], z = 0.0022 * g * (i % 2 ? 0.7 : 1.1); tube(M, spike([a[0], a[1] + a[3] * 0.75, a[2]], [a[0], a[1] + a[3] + z * 1.6, a[2] + 0.001], [1, 0, 0], z, z, 0), [1, 0, 0], () => grain(C.claw2, 0), H, 5, 1); } for (let i = 0; i < 9; i++) { const j = 1 + (i / 8) * 4, a = palm[Math.floor(j)], b = palm[Math.min(6, Math.floor(j) + 1)], f = j % 1, p = [0, 1, 2, 3].map((q) => lerp(a[q], b[q], f)); tube(M, spike([p[0], p[1] + p[3] * 0.86, p[2] + p[3] * 0.3], [p[0], p[1] + p[3] + 0.0045 * g, p[2] + p[3] * 0.35 + 0.0035 * g], [1, 0, 0], 0.0024 * g, 0.0024 * g, 0), [1, 0, 0], () => grain(C.claw2, 0), H, 5, 1); } }
  });
  return M;
}
/** A ghost crab: pale as the sand it lives in, with eyes on stalks. kind: 0 yellowish, 1 gray. */
export function makeCrab(kind = 0) {
  const { group, b } = rig('gcrab' + kind, ghostBones(), (M) => ghost(M, kind), { mid: 0.07, reach: 0.34, near: 6, mat: chitin, shade: nearShade }); let ph = Math.random() * 9, up = 0, tuck = 0, clock = Math.random() * 9;
  const me = { group,
    /** s: { v: sideways speed, raise: claws up, snip: 1 while pinching, tuck: legs and claws pulled in } */
    pose(dt, s) {
      up = damp(up, s.raise || 0, 9, dt); tuck = damp(tuck, s.tuck || 0, 14, dt); clock += dt; const v = s.v || 0, w = Math.min(1, Math.abs(v) * 2.5), step = 0.030 + 0.020 * Math.min(1, Math.abs(v)); ph += dt * Math.min(46, 2 + (Math.abs(v) * Math.PI) / (2 * step)) * Math.sign(v || 1);
      const y = Math.abs(Math.sin(ph)) * 0.005 * w + up * 0.020 - tuck * 0.030, tilt = -up * 0.22; b.body.position.y = 0.065 + y; b.body.rotation.set(tilt, 0, Math.sin(ph) * 0.03 * w);
      GHOST.forEach((L, i) => both((d, k) => { const q = (L['at' + k] ||= limb(L, d)), a = ph + (i * 0.5 + (d > 0 ? 0 : 0.25) + (i % 2) * 0.12) * TAU, lift = Math.max(0, Math.sin(a)) * 0.030 * w, x = lerp(q.foot[0], q.hip[0], tuck * 0.40) - Math.cos(a) * step * w, z = lerp(q.foot[2], q.hip[2], tuck * 0.35); stand(b, i, k, L, x, lift - y + tuck * 0.004 + tilt * z, z); }));
      const wave = Math.sin(clock * 2.1) * 0.10 * up; for (const [k, d] of [['l', 1], ['r', -1]]) { b['arm' + k].rotation.set(-up * 0.85 + wave * d, d * (up * 0.40 - tuck * 0.45), 0); b['claw' + k].rotation.set(-up * 0.35 + Math.sin(clock * 0.8 + d) * 0.04, d * (-0.35 * tuck + up * 0.12), 0); b['tip' + k].rotation.x = -(0.05 + up * 0.45) * (1 - (s.snip || 0)) - 0.05 * Math.max(0, Math.sin(clock * 0.7 + d)); b['eye' + k].rotation.set(0, 0, -d * tuck * 1.25); }
    } };
  me.pose(0, {}); return me;
}

// ---- Hermit crab -----------------------------------------------------------------------------------------------
/** The houses. grow: how much wider each turn is than the one before; rise: how far it climbs; mid, w, h: middle, half width and half height of the turn; lean: how far the mouth looks down along the shell; axis: where the point of the shell goes; dress(a, b, s): bumps on the outside. */
const HOUSES = [
  // West Indian top shell, black and cream, heavy and worn at the point
  { size: 0.053, turns: 4.6, grow: 1.86, rise: 0.92, mid: 0.52, w: 0.50, h: 0.50, lean: 0.75, axis: [-0.34, 0.86, -0.50], dress: (a, b) => 0.022 * (n(a * 3.1, b * 1.6) - 0.5) + 0.018 * Math.max(0, Math.sin(a * 11 + b)) * smooth(0.2, 1.2, b) },
  // An old turban, bleached by the sun
  { size: 0.050, turns: 4.4, grow: 1.95, rise: 1.02, mid: 0.50, w: 0.53, h: 0.55, lean: 0.55, axis: [-0.50, 0.62, -0.62], dress: (a, b) => 0.034 * (n(a * 2.3 + 9, b * 2.1) - 0.5) + 0.012 * Math.sin(b * 11) + 0.03 * Math.exp(-(((b - 1.0) / 0.35) ** 2)) * Math.max(0, Math.sin(a * 8)) },
  // A rock shell, brown, with ribs and a spout
  { size: 0.042, turns: 5.4, grow: 1.62, rise: 1.75, mid: 0.44, w: 0.46, h: 0.66, lean: 0.25, spout: 0.95, axis: [-0.66, 0.34, -0.66], dress: (a, b) => (0.10 * Math.max(0, Math.sin(a * 7.5)) ** 1.5 + 0.02 * Math.sin(b * 16)) * smooth(-2.3, -1.2, b) * smooth(2.2, 1.4, b) },
  // A chestnut turban with rows of beads
  { size: 0.049, turns: 4.8, grow: 1.84, rise: 1.16, mid: 0.49, w: 0.50, h: 0.52, lean: 0.55, axis: [-0.46, 0.66, -0.60], dress: (a, b) => { const k = Math.cos(b * 5 + 0.4); return 0.030 * Math.max(0, k) * (0.5 + 0.5 * Math.sin(a * 22 + Math.round(b * 0.8) * 1.7)) + 0.05 * Math.exp(-(((b - 0.95) / 0.22) ** 2)) * Math.max(0, Math.sin(a * 9)) ** 2; } }];
/** One shell, wound round its axis. The mouth comes to `at` and looks along `look`. uv: turn and place across it, for the material. */
function house(kind, far, at = [0.001, 0.030, 0.020], look = [0, -0.84, 0.54]) {
  const H = HOUSES[kind], A = TAU * H.turns, k = Math.log(H.grow) / TAU, S = far ? 9 : 24, step = far ? 0.55 : 0.17, P = [], q = [], ix = [], D = V(...look).normalize(), X = V(...H.axis).normalize(), T = D.clone().addScaledVector(X, -D.dot(X)).normalize(), R = V().crossVectors(X, T), v = V(), tan = Math.tan(H.lean);
  const put = (a, b, off, pull, inside) => { const f = smooth(A - 2.2, A, a), cb = Math.cos(b), sb = Math.sin(b), r = 1 + (inside ? 0 : H.dress(a, b)) + off, w = H.w * r, h = H.h * r * (H.spout && sb < 0 ? 1 + H.spout * Math.exp(-(((b + 1.75) / 0.42) ** 2)) * smooth(A - 5, A - 0.5, a) : 1), cx = cb * w, cy = sb * h, turn = a + f * (cy * tan) / (H.mid + Math.max(0.15, cx + 0.3)) - pull, s = Math.exp((turn - A) * k) * H.size, rad = Math.max(0.004 * (1 + sb), H.mid + cx) * s, y = (cy - H.rise) * s, g = turn - A; v.set(0, 0, 0).addScaledVector(R, Math.cos(g) * rad).addScaledVector(T, Math.sin(g) * rad).addScaledVector(X, y); P.push(v.x, v.y, v.z); q.push(a, b, kind, inside ? 1 : 0); };
  const rows = []; let a = 0; while (a < A) { rows.push([a, 0, 0, 0]); a += step * lerp(2.4, 1, smooth(0, A * 0.6, a)); } rows.push([A, 0, 0, 0], [A, 0.035, 0, 0], [A, 0.02, -0.03, 0], [A, -0.07, -0.02, 1], [A, -0.10, 0.10, 1], [A, -0.10, 0.45, 1], [A, -0.10, 1.0, 1], [A, -0.10, 1.7, 1]);
  rows.forEach((r) => { for (let j = 0; j <= S; j++) put(r[0], (j / S) * TAU - Math.PI, r[1], r[2], r[3]); }); for (let i = 1; i < rows.length; i++) for (let j = 0; j < S; j++) { const c = (i - 1) * (S + 1) + j, d = c + S + 1; ix.push(c, d, c + 1, c + 1, d, d + 1); }
  // Move the middle of the mouth to its place, then see how low the shell reaches
  const m = V(), o = (rows.length - 5) * (S + 1); for (let j = 0; j < S; j++) m.add(v.fromArray(P, (o + j) * 3)); m.multiplyScalar(1 / S); let low = 9; for (let i = 0; i < P.length; i += 3) { P[i] += at[0] - m.x; P[i + 1] += at[1] - m.y; P[i + 2] += at[2] - m.z; low = Math.min(low, P[i + 1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('coil', new THREE.Float32BufferAttribute(q, 4)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < rows.length; i++) { const c = i * (S + 1), d = c + S; v.set(N.getX(c) + N.getX(d), N.getY(c) + N.getY(d), N.getZ(c) + N.getZ(d)).normalize(); N.setXYZ(c, v.x, v.y, v.z); N.setXYZ(d, v.x, v.y, v.z); } g.userData.low = low; return g;
}
const houseSkin = () => once('house', () => patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, envMapIntensity: 0.7 }), {
  key: 'house', uniforms: { uNoise: shared.uNoise }, vertHead: 'attribute vec4 coil; varying vec4 vCo; varying vec3 vRest;', vert: { begin_vertex: 'vCo = coil; vRest = position;' }, fragHead: `varying vec4 vCo; varying vec3 vRest; uniform sampler2D uNoise; float plH, wet;
    ${RAISED}`,
  frag: {
    color_fragment: `{ float a = vCo.x, b = vCo.y, kind = vCo.z; vec3 r3 = vRest*9., c; vec2 w = texture2D(uNoise, vec2(a*.07, b*.09)).rg - .5; float big = texture2D(uNoise, r3.xy + r3.z*.7).r, mid = texture2D(uNoise, r3.zy*3.1 + r3.x*2.).g, fine = texture2D(uNoise, r3.xz*9. + r3.y*7.).r, near = smoothstep(.02,.004, length(fwidth(vRest))), old = smoothstep(14.,4.,a), grow = texture2D(uNoise, vec2(a*1.9, b*.05 + .3)).g; plH = 0.; wet = .55;
      if (kind < .5) { // black flames on cream, spots on the underside, the point worn to a pale gray
        float under = smoothstep(-.5,-1.3,b)*step(-2.8,b), zig = sin(a*9.5 + sin(b*4.2 + a*1.3)*1.5 + w.x*9.) + (mid - .5)*1.5 + (big - .5)*1.6, black = smoothstep(-.30,-.02, zig + .42), spots = smoothstep(.02,.22, sin(a*19. + w.x*14.)*sin(b*8. + w.y*12.) + (mid - .5)*.9 - .15); black = mix(black, spots, under); c = mix(mix(vec3(.62,.55,.34), vec3(.50,.47,.27), big), vec3(.020,.018,.016), black*.96);
        c = mix(c, mix(vec3(.40,.38,.33), vec3(.62,.58,.50), mid), clamp(old*.95 + smoothstep(.70,.85,fine)*.25 + smoothstep(.66,.8,mid)*.18, 0., 1.)); plH = (fine*.00022 + mid*.0006 + grow*.0002)*near; wet = mix(.62,.40,black) + .1*fine; }
      else if (kind < 1.5) { c = mix(vec3(.66,.58,.45), vec3(.80,.74,.62), big); float pit = smoothstep(.40,.26,fine)*smoothstep(.35,.55,big), stain = smoothstep(.52,.75,mid); c = mix(c, vec3(.36,.24,.13), pit*.75); c = mix(c, vec3(.52,.40,.26), stain*.55); c *= .86 + .22*grow; plH = (fine*.0006 + mid*.0009 - pit*.0005)*near; wet = .9; }
      else if (kind < 2.5) { float cord = sin(b*42. + w.y*2.), rib = max(0., sin(a*7.5)); c = mix(vec3(.20,.115,.060), vec3(.50,.36,.22), clamp(rib*.6 + mid*.7 - .15, 0., 1.)); c = mix(c, vec3(.60,.50,.38), smoothstep(.55,.8,big)*.5); c *= (.80 + .20*cord*near)*(.80 + .4*grow); plH = (cord*.00035 + fine*.0003 + grow*.0005)*near; wet = .78; }
      else { float band = sin(b*10. + w.y*2.), bead = sin(a*22. + b*3.); c = mix(vec3(.25,.105,.038), vec3(.48,.25,.10), clamp(mid*.8 + .25*band*bead, 0., 1.)); c = mix(c, vec3(.70,.60,.42), smoothstep(.15,.5, sin(a*13. + sin(b*3.)*1.6 + w.x*12.)*.55 + (mid - .5)*1.3 + (big - .5)*.8 - .22 + .25*band)*.80); c = mix(c, vec3(.55,.50,.42), old*.5); plH = (band*.0003 + fine*.00025 + grow*.0002)*near; wet = .48; }
      float in1 = vCo.w; vec3 pearl = kind < .5 ? vec3(.66,.66,.58) : kind < 1.5 ? vec3(.74,.68,.58) : kind < 2.5 ? vec3(.60,.42,.34) : vec3(.70,.64,.56); c = mix(c, pearl*(.85 + .2*mid), smoothstep(.2,.9,in1)); wet = mix(wet, .28, in1); plH *= 1. - in1; diffuseColor.rgb = c; }`,
    normal_fragment_maps: 'if (plH > 0.) normal = raised(normal, -vViewPosition, plH);', roughnessmap_fragment: 'roughnessFactor = wet;',
  },
}));

const LEGS = [[0.040, 0.70, 0.031, 0.040, 0.052], [0.030, 0.12, 0.032, 0.042, 0.055]].map(([z, az, a, l, r]) => ({ hip: [0.011, 0.019, z], az, a, l, r }));
const RED = { leg: hex(0xa65c3c), leg2: hex(0x80382a), low: hex(0xc9966c), dot: hex(0x45201a), tip: hex(0x241614), claw: hex(0x553039), claw2: hex(0x98686c), hair: hex(0x7a4f30), hair2: hex(0xdcb888), body: hex(0x93604a) };
const hermitBones = () => { const B = [['body', null, [0, 0.022, 0.030]], ['trunk', 'body', [0, 0.024, 0.030]]]; both((s, k) => B.push(['arm' + k, 'body', [s * 0.011, 0.020, 0.042]], ['hand' + k, 'arm' + k, [s * 0.020, 0.021, 0.056]], ['eye' + k, 'body', [s * 0.004, 0.031, 0.044]], ['horn' + k, 'body', [s * 0.0085, 0.028, 0.046]])); return [...B, ...legBones(LEGS)]; };
function hermit(M) {
  const C = RED, up = [0, 1, 0], skin = (c, amount = 0.8, size = 0.0022, thin = 0.14) => [c, C.dot, SKIN, size, amount, thin], W = ['trunk', 1];
  tube(M, [[0, 0.022, -0.012, 0.010, 0.010], [0, 0.023, 0.002, 0.0125, 0.0120], [0, 0.0245, 0.020, 0.0125, 0.0115], [0, 0.0255, 0.036, 0.0105, 0.0105], [0, 0.0260, 0.046, 0.0070, 0.0080], [0, 0.0260, 0.050, 0.0025, 0.0035]], up, (t, c) => skin(mix(C.body, C.leg2, smooth(-0.2, 0.8, c) * 0.6)), W, 14, 2);
  both((s, k) => {
    const E = ['eye' + k, 1], O = ['horn' + k, 1]; tube(M, [[s * 0.0035, 0.030, 0.042, 0.0026, 0.0018], [s * 0.0042, 0.034, 0.047, 0.0024, 0.0016], [s * 0.0052, 0.040, 0.053, 0.0021, 0.0017], [s * 0.0058, 0.0435, 0.0565, 0.0024, 0.0021]], up, () => skin(C.body, 0.5), E, 8, 1); tube(M, [0, 0.2, 0.5, 0.8, 1].map((t) => { const r = 0.0027 * Math.sqrt(Math.max(0.003, 1 - (t * 2 - 1) ** 2)); return [s * lerp(0.0057, 0.0062, t), lerp(0.0425, 0.0480, t), lerp(0.0555, 0.0610, t), r, r]; }), up, (t, c, d) => [mix(hex(0x2a1a14), hex(0x080606), t), [0, 0, 0], EYE, Math.atan2(d, c), t, 0], E, 10, 2);
    // Feelers: a long pair that sweeps to the sides, a short bent pair in the middle
    M.stick([[s * 0.0075, 0.027, 0.044, 0.0022], [s * 0.011, 0.030, 0.052, 0.0018], [s * 0.014, 0.034, 0.058, 0.0013], [s * 0.022, 0.044, 0.071, 0.0006], [s * 0.034, 0.050, 0.086, 0.0005], [s * 0.050, 0.047, 0.100, 0.0004], [s * 0.066, 0.036, 0.110, 0.0003]], mix(C.leg2, C.tip, 0.35), O, M.far ? 3 : 5); M.stick([[s * 0.0025, 0.028, 0.046, 0.0012], [s * 0.0035, 0.036, 0.060, 0.0009], [s * 0.0045, 0.047, 0.070, 0.0008], [s * 0.0050, 0.046, 0.076, 0.0009], [s * 0.0052, 0.042, 0.079, 0.0004]], C.leg, O, M.far ? 3 : 5);
    LEGS.forEach((L, i) => {
      const q = limb(L, s), A = ['leg' + i + k, 1], B = ['shin' + i + k, 1], dir = [Math.cos(q.A), Math.sin(q.A)], low = [Math.cos(q.B), Math.sin(q.B)], out = [-low[1], low[0]], on = (t, o = 0) => q.P(L.a * dir[0] + low[0] * L.l * t + out[0] * o, L.a * dir[1] + low[1] * L.l * t + out[1] * o), N = [q.e[0] * -dir[1], dir[0], q.e[2] * -dir[1]], U = [q.e[0] * out[0], out[1], q.e[2] * out[0]];
      const thigh = piece(q.P(-0.004, 0), q.P(L.a * dir[0], L.a * dir[1]), N, [0.0062, 0.0056], [0.0040, 0.0038], 0.0012), wrist = piece(on(-0.06), on(0.27, 0.0022), U, [0.0052, 0.0050], [0.0038, 0.0036], 0.001), hand = piece(on(0.22, 0.002), on(0.63, 0.0028), U, [0.0052, 0.0045], [0.0036, 0.0031], 0.001), nail = spike(on(0.59, 0.0028), on(1, 0), U, 0.0042, 0.0032, 0.0018);
      tube(M, thigh, N, (t, c) => skin(mix(C.low, C.leg, smooth(0, 0.6, t) * 0.7 + smooth(0, 1, c) * 0.3)), A, 10, 2); tube(M, wrist, U, (t, c) => skin(mix(C.leg, C.leg2, smooth(-0.2, 1, c) * 0.6)), B, 10, 2); tube(M, hand, U, (t, c) => skin(mix(C.leg, C.leg2, smooth(-0.3, 1, c) * 0.7)), B, 10, 2); tube(M, nail, U, (t, c) => skin(mix(mix(C.leg2, C.leg, smooth(0, -1, c) * 0.6), C.tip, smooth(0.66, 0.86, t))), B, 8, 1);
      const br = { w: 0.00016, c: C.hair, tip: C.hair2 }; brush(M, thigh, N, { ...br, count: 16, l: 0.0030, from: 0.4 }, A, i + s + 60); brush(M, wrist, U, { ...br, count: 18, l: 0.0032, edge: 0.6 }, B, i + s + 70); brush(M, hand, U, { ...br, count: 34, l: 0.0034, edge: 0.6 }, B, i + s + 80); brush(M, nail, U, { ...br, count: 26, l: 0.0028, to: 0.8, edge: 0.6 }, B, i + s + 90);
    });
    // The left claw is big, smooth and purple: it is also the door. The right one is half as big and rough
    const g = s > 0 ? 1 : 0.68, Aa = ['arm' + k, 1], Hh = ['hand' + k, 1], o = [s * 0.020, 0.021, 0.056], F = (x, y, z) => [o[0] + (s * x - o[0]) * g, o[1] + (y - o[1]) * g, o[2] + (z - o[2]) * g], c1 = s > 0 ? C.claw : C.leg2, c2 = s > 0 ? C.claw2 : C.low, grain = (c, size = 0.0030) => [c, c2, s > 0 ? SKIN : GRAIN, size, s > 0 ? 0.55 : 0.7, 0.1];
    tube(M, piece([s * 0.008, 0.019, 0.034], [s * 0.020, 0.022, 0.055], up, [0.0065, 0.0085 * g], [0.0055, 0.0065 * g], 0.001), up, (t) => skin(mix(C.leg, c1, t * 0.7)), Aa, 10, 2);
    const palm = [[0.0205, 0.0215, 0.0540, 0.0050, 0.0040], [0.0205, 0.0215, 0.0575, 0.0105, 0.0072], [0.0200, 0.0205, 0.0650, 0.0140, 0.0092], [0.0185, 0.0195, 0.0730, 0.0138, 0.0088], [0.0170, 0.0185, 0.0790, 0.0105, 0.0070], [0.0160, 0.0180, 0.0825, 0.0045, 0.0035]].map(([x, y, z, h, w]) => [...F(x, y, z), h * g, w * g]); tube(M, palm, [0, 1, 0.2], (t, c) => grain(mix(c1, c2, smooth(0.3, -0.9, c) * 0.35 + smooth(0.6, 1, t) * 0.2)), Hh, 16, 2); brush(M, palm, [0, 1, 0.2], { count: s > 0 ? 26 : 34, l: 0.0024, w: 0.00016, c: C.hair, tip: C.hair2, edge: 0.95 }, Hh, 110 + s);
    tube(M, spike(F(0.0168, 0.0235, 0.0755), F(0.0105, 0.0150, 0.0950), up, 0.0062 * g, 0.0060 * g, 0.0045 * g), up, (t) => grain(mix(c1, C.tip, smooth(0.6, 0.9, t))), Hh, 10, 2); tube(M, spike(F(0.0172, 0.0120, 0.0750), F(0.0108, 0.0125, 0.0935), up, 0.0052 * g, 0.0056 * g, -0.0022 * g), up, (t) => grain(mix(mix(c1, c2, 0.35), C.tip, smooth(0.6, 0.9, t))), Hh, 10, 2);
  });
  return M;
}
/** A hermit crab with its house on its back. `pose(dt, v, want)`; v is the speed. Without `want` it comes out to walk and slowly pulls itself in when it stands; with it, 0 to 1 is how far out it should be, and it goes in fast. Inside, the big claw is the door. kind: 0 top shell, 1 bleached turban, 2 rock shell, 3 chestnut turban. */
export function makeHermit(kind = 0) {
  const group = new THREE.Group(), { group: crab, b } = rig('hermit', hermitBones(), hermit, { mid: 0.03, reach: 0.14, near: 4, mat: chitin, shade: nearShade }), shell = new THREE.Group(), skin = (far) => { const m = new THREE.Mesh(once('house' + kind + far, () => house(kind, far)), houseSkin()); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = nearShade(); shell.add(m); return m; }, away = skin(true), low = away.geometry.userData.low; let near = null; group.add(crab, shell);
  let ph = Math.random() * 9, out = 0, clock = Math.random() * 9; const me = { group, get out() { return out; },
    pose(dt, v, want) {
      out = want === undefined ? damp(out, v > 0.01 ? 1 : 0, v > 0.01 ? 3 : 9, dt) : damp(out, want, want > out ? 7 : 16, dt); clock += dt; const c = shared.uCat.value, e = group.matrixWorld.elements, on = !shared.low && Math.hypot(e[12] - c.x, e[13] - c.y, e[14] - c.z) < 4.5; if (on && !near) near = skin(false); if (near) near.visible = on; away.visible = !on;
      const w = smooth(0, 0.05, v) * out, step = 0.013, size = group.scale.x || 1; ph += dt * Math.min(34, (v * Math.PI) / (2 * step * size)); const bob = Math.abs(Math.sin(ph)) * 0.0016 * w, o = smooth(0.05, 0.6, out), late = smooth(0.35, 1, out); shell.position.set(0, -low + out * 0.006 + bob, 0); shell.rotation.set(0, 0, Math.sin(ph) * 0.03 * w); crab.position.set(0, (-low + bob) * (1 - out * 0.7), -0.056 * (1 - out));
      LEGS.forEach((L, i) => both((d, k) => { const q = (L['at' + k] ||= limb(L, d)), a = ph + (i * 0.5 + (d > 0 ? 0 : 0.5)) * TAU, lift = Math.max(0, Math.sin(a)) * 0.010 * w; b[`leg${i}${k}`].scale.setScalar(Math.max(0.001, o)); stand(b, i, k, L, lerp(q.hip[0], q.foot[0], 0.45 + 0.55 * late), lift + (1 - late) * 0.012 - crab.position.y, lerp(q.hip[2] + 0.012, q.foot[2], late) - Math.cos(a) * -step * w); }));
      b.trunk.scale.setScalar(Math.max(0.001, o)); both((d, k) => { const door = 1 - late; b['eye' + k].scale.setScalar(Math.max(0.001, o)); b['horn' + k].scale.setScalar(Math.max(0.001, o)); b['horn' + k].rotation.set(Math.sin(clock * 1.7 + d) * 0.12, Math.sin(clock * 1.1 + d * 2) * 0.16, 0); b['arm' + k].rotation.set(-0.10 * w * Math.sin(ph + d) - door * 0.1, -d * door * (d > 0 ? 0.55 : 0.9), 0); b['hand' + k].rotation.set(door * 0.35, -d * door * 0.55, 0); if (d < 0) b['arm' + k].scale.setScalar(Math.max(0.001, o)); });
    } };
  me.pose(0, 0); return me;
}
