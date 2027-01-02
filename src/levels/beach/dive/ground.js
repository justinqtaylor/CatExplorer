import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core/util.js';
import { wet } from './water.js';

// The bottom of the sea off the town: sand that slopes down from the shore, the reef with its sandy lanes, and the edge where all of it breaks off into the deep. -z is out to sea, y = 0 is the surface.
// All of it is one solid body, `solid(x, y, z)`: below zero inside, above it about how far away it is. What is drawn, what she bumps into and what keeps the camera out come from the same numbers.

const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1; };
/** Soft noise from -1 to 1. */
export function noise(x, y, z = 0) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = x - X, b = y - Y, c = z - Z, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), w = c * c * (3 - 2 * c), k = (i, j) => lerp(hash(X + i, Y + j, Z), hash(X + i, Y + j, Z + 1), w);
  return lerp(lerp(k(0, 0), k(1, 0), u), lerp(k(0, 1), k(1, 1), u), v);
}
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };

/** Where the reef breaks off. */
export const edge = (x) => -40 + 4.5 * Math.sin(x * 0.055 + 0.6) + 2.4 * Math.sin(x * 0.13 + 2);
/** Coral heads that stand on the sand by themselves: x, z, how wide, how high. */
export const HEADS = [[-15, 6, 4.6, 3.6], [-24, -3, 3.4, 2.6], [30, 12, 3.6, 2.7], [9, 21, 2.6, 1.7], [-6, 25, 2.2, 1.5], [41, -6, 5, 4], [-37, 14, 4.2, 3]];
const sandAt = (x, z) => -13.4 + 9.6 * smooth(22, 70, z) + 0.5 * smooth(-10, 10, z) + noise(x * 0.06, z * 0.06) * 0.35 - 0.02 * Math.max(0, -10 - z);
/** 1 on the reef, 0 on the sand beside it and in the lanes between its ridges. */
export function reefAt(x, z) {
  const on = smooth(-7, -14, z + noise(x * 0.09, 3.3) * 5 + 2.5 * noise(x * 0.3, z * 0.3)); if (on <= 0) return 0;
  const lane = Math.abs(((x + 4 + 3.5 * noise(z * 0.07, 9.1)) / 19 + 400.5) % 1 - 0.5) * 19; return on * lerp(smooth(0.9, 3.1, lane + 0.5 * noise(x * 0.5, z * 0.5, 4)), 1, smooth(9, 1, z - edge(x)) * 0.55);
}
export function heightAt(x, z) {
  let h = sandAt(x, z); const r = reefAt(x, z); if (r > 0) h += r * (2.3 + 1.5 * noise(x * 0.10, z * 0.10, 7) + 0.8 * noise(x * 0.27, z * 0.27, 2) + 0.38 * noise(x * 0.8, z * 0.8, 5));
  for (const [a, b, w, t] of HEADS) { const d = Math.hypot(x - a, z - b); if (d < w * 1.5) { const q = d / (w * 1.12) + 0.16 * noise(x * 0.6, z * 0.6, a), k = clamp(1 - q * q); h += t * (k * k * (3 - 2 * k)) * (1 + 0.16 * noise(x * 0.9, z * 0.9, 1)); } } return h;
}
const face = (x, y) => edge(x) + (y + 12) * 0.13 + 1.9 * noise(x * 0.13, y * 0.16, 1) + 1.15 * noise(x * 0.34, y * 0.42, 5) + 0.4 * noise(x * 1.0, y * 1.1, 8) + 1.3 * smooth(0.25, 0.75, noise(x * 0.05, y * 0.24, 3)); // with ledges, and caves under them
export const solid = (x, y, z) => { const a = y - heightAt(x, z), b = face(x, y) - z; return smax(a, b, 2.2); };
/** Which way is out. */
export function out(x, y, z, v, e = 0.12) { return v.set(solid(x + e, y, z) - solid(x - e, y, z), solid(x, y + e, z) - solid(x, y - e, z), solid(x, y, z + e) - solid(x, y, z - e)).normalize(); }
/** The distance is only about right where the ground is steep. This is closer to the truth. */
const g = new THREE.Vector3();
export function away(x, y, z) { const d = solid(x, y, z); if (d > 4) return d * 0.6; const e = 0.1, l = Math.hypot(solid(x + e, y, z) - d, solid(x, y + e, z) - d, solid(x, y, z + e) - d) / e; return d / Math.max(0.8, l); }

const BOX = { x: 105, back: 66, deep: 74 };
/** The drawn ground, in pieces. `fine`: about how many centimeters between two points in the middle. `rest()`: is there time for the next small piece of work? See pace.js. */
export async function makeGround(q, tex, rest) {
  const nx = [250, 280, 360][q], top = [148, 168, 215][q], side = [96, 124, 170][q], ns = top + side, P = new Float32Array((nx + 1) * (ns + 1) * 3), C = new Float32Array((nx + 1) * (ns + 1) * 3), spread = (t, k) => Math.sinh(t * k) / Math.sinh(k);
  for (let i = 0; i <= nx; i++) { await rest(); const x0 = spread((i / nx) * 2 - 1, 1.5) * BOX.x, e = edge(x0); for (let j = 0; j <= ns; j++) {
    let x = x0, y, z; const o = (i * (ns + 1) + j) * 3; if (j <= top) { const t = 1 - j / top; z = e + 0.2 + spread(t, 1.9) * (BOX.back - e); y = heightAt(x, z); } else { const t = (j - top) / side; y = heightAt(x, e) - 0.35 - spread(t, 1.5) * BOX.deep; z = face(x, y); }
    // Onto the body: the edge is round, and the wall has a relief of its own
    if (Math.abs(j - top) < (q + 1) * 14) for (let k = 0; k < 5; k++) { const d = solid(x, y, z); if (Math.abs(d) < 0.01) break; out(x, y, z, g); const s = clamp(-d, -0.6, 0.6) * 0.8; y += g.y * s; z += g.z * s; }
    P[o] = x; P[o + 1] = y; P[o + 2] = z; const r = Math.max(j > top ? 1 : reefAt(x, z), ...(z > -12 ? HEADS.map(([a, b, w]) => smooth(1.08, 0.86, Math.hypot(x - a, z - b) / w)) : [0])); C[o] = r; C[o + 2] = noise(x * 0.3, y * 0.3, z * 0.3) * 0.5 + 0.5;
  } }
  const w = ns + 1, ix = new Uint32Array(nx * ns * 6); let n = 0; for (let i = 0; i < nx; i++) { if (i % 30 === 0) await rest(); for (let j = 0; j < ns; j++) { const a = i * w + j, b = a + 1, c = a + w, d = c + 1; ix[n++] = a; ix[n++] = c; ix[n++] = b; ix[n++] = b; ix[n++] = c; ix[n++] = d; } }
  const N = new Float32Array(P.length); for (let t = 0; t < n; t += 3) { if (t % 24000 === 0) await rest(); const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, ux = P[c] - P[b], uy = P[c + 1] - P[b + 1], uz = P[c + 2] - P[b + 2], wx = P[a] - P[b], wy = P[a + 1] - P[b + 1], wz = P[a + 2] - P[b + 2], x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; }
  for (let o = 0; o < N.length; o += 3) { if (o % 60000 === 0) await rest(); const l = Math.sqrt(N[o] * N[o] + N[o + 1] * N[o + 1] + N[o + 2] * N[o + 2]) || 1; N[o] /= l; N[o + 1] /= l; N[o + 2] /= l; }
  // Hollows are darker: how far a point lies below its neighbors
  for (let i = 0; i <= nx; i++) { if (i % 4 === 0) await rest(); for (let j = 0; j <= ns; j++) { const o = (i * w + j) * 3; let s = 0, m = 0; for (const [a, b] of [[2, 0], [-2, 0], [0, 2], [0, -2], [4, 0], [-4, 0], [0, 4], [0, -4]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u > nx || v > ns) continue; const p = (u * w + v) * 3, x = P[p] - P[o], y = P[p + 1] - P[o + 1], z = P[p + 2] - P[o + 2]; s += (x * N[o] + y * N[o + 1] + z * N[o + 2]) / (Math.hypot(x, y, z) || 1); m++; } C[o + 1] = clamp(1 - (s / m) * 1.7, 0.25, 1.15); } }
  const group = new THREE.Group(), mat = groundMaterial(tex), I = 6, J = 5; for (let a = 0; a < I; a++) for (let b = 0; b < J; b++) { await rest();
    const i0 = Math.round((a / I) * nx), i1 = Math.round(((a + 1) / I) * nx), j0 = Math.round((b / J) * ns), j1 = Math.round(((b + 1) / J) * ns), W = j1 - j0 + 1, m = (i1 - i0 + 1) * W, p = new Float32Array(m * 3), h = new Int8Array(m * 4), c = new Uint8Array(m * 4), x = new (m > 65535 ? Uint32Array : Uint16Array)((i1 - i0) * (j1 - j0) * 6); let k = 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const o = (i * w + j) * 3, t = ((i - i0) * W + j - j0); for (let d = 0; d < 3; d++) { p[t * 3 + d] = P[o + d]; h[t * 4 + d] = Math.round(N[o + d] * 127); c[t * 4 + d] = Math.round(clamp(C[o + d] * (d === 1 ? 0.8 : 1)) * 255); } }
    for (let i = 0; i < i1 - i0; i++) for (let j = 0; j < j1 - j0; j++) { const q0 = i * W + j; x[k++] = q0; x[k++] = q0 + W; x[k++] = q0 + 1; x[k++] = q0 + 1; x[k++] = q0 + W; x[k++] = q0 + W + 1; }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(p, 3)); s.setAttribute('normal', new THREE.BufferAttribute(h, 4, true)); s.setAttribute('aG', new THREE.BufferAttribute(c, 4, true)); s.setIndex(new THREE.BufferAttribute(x, 1)); const o = new THREE.Mesh(s, mat); o.receiveShadow = true; group.add(o);
  }
  return group;
}

/** What a spot of rock looks like: photos of a real reef laid on from three sides, and on them, near by, what grows on every bit of it (crust: a factor on the color, .3 changes nothing). Also for the edges of the scanned pieces, so that they run into the ground. */
export const ROCK = `uniform sampler2D tR, tRN, tC, tCN;
  vec4 tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.zy)*w.x + texture2D(t, p.xz)*w.y + texture2D(t, p.xy)*w.z; }
  /* The relief: which way it tips the surface, and how high it is */
  vec4 triN(sampler2D t, vec3 p, vec3 w){ vec3 a = texture2D(t, p.zy).xyz, b = texture2D(t, p.xz).xyz, c = texture2D(t, p.xy).xyz; a.xy = a.xy*2. - 1.; b.xy = b.xy*2. - 1.; c.xy = c.xy*2. - 1.; return vec4(vec3(0., a.y, a.x)*w.x + vec3(b.x, 0., b.y)*w.y + vec3(c.x, c.y, 0.)*w.z, a.z*w.x + b.z*w.y + c.z*w.z); }
  vec3 sides(vec3 n0){ vec3 f = whole(cross(dFdx(vUW), dFdy(vUW)), n0); f *= dot(f, n0) < 0. ? -1. : 1.; vec3 w = pow(abs(mix(n0, f, .55)), vec3(5.)); return w/(w.x + w.y + w.z); }
  vec3 rock(vec3 p, vec3 w, float hue, out vec4 nr){
    float l = length(vUW - cameraPosition), near = smoothstep(16., 5., l); vec3 c = tri(tR, p/2.05, w).rgb, k = tri(tC, p/.9 + .21, w).rgb/.30; float big = tri(tR, p.zxy/9.7 + .37, w.zxy).g*4.2;
    c *= mix(vec3(1.), k, .35 + .5*near)*(.55 + big*.75); c = mix(c, c*vec3(1.35,.86,.95), smoothstep(.55, .8, hue)*.7); c = mix(c, c*vec3(.75,1.08,.62), smoothstep(.45, .2, hue)*.7);
    nr = triN(tRN, p/2.05, w)*vec4(vec3(1.15), 1.); vec4 n2 = triN(tCN, p/.9 + .21, w); nr.xyz += n2.xyz*(.35 + .75*near); nr.w = nr.w*.6 + n2.w*.4; return c*1.35; }`;
export const rockMaps = ({ reef, reefN, crust, crustN }) => ({ tR: { value: reef }, tRN: { value: reefN }, tC: { value: crust }, tCN: { value: crustN } });

/** Sand with the ripples of the swell, and the living skin of the reef. */
export function groundMaterial(F) {
  return useNormal(wet(new THREE.MeshStandardMaterial({ roughness: 0.95 }), {
    key: 'ground', uniforms: { ...rockMaps(F), tS: { value: F.sand }, tSN: { value: F.sandN } }, vert: 'attribute vec4 aG; varying vec4 vG; varying vec3 vN0;', bend: 'vG = aG; vN0 = normal;',
    frag: `varying vec4 vG; varying vec3 vN0; uniform sampler2D tS, tSN; vec3 gN; ${ROCK}`,
    paint: `{ vec3 n0 = normalize(vN0), w = sides(n0), p = vUW; float on = max(vG.x, smoothstep(.86, .62, n0.y));
#ifdef UW_FINE
      // The knobs and hollows move against each other when the eye moves: a few steps along the line of sight until it meets the rock
      { vec3 v = vUW - cameraPosition; float l = length(v); v /= l; float c = -dot(v, n0); if (on > .2 && l < 7. && c > .05) { vec3 t = (v + n0*c)/max(c, .32), m = step(w.yzx, w)*step(w.zxy, w); vec2 u = m.x > .5 ? p.zy : m.y > .5 ? p.xz : p.xy, s = m.x > .5 ? t.zy : m.y > .5 ? t.xz : t.xy, gx = dFdx(u), gy = dFdy(u); float deep = .085*smoothstep(7., 4., l), d = 0., h = 0., d0 = 0., h0 = 1.;
        for (int i = 0; i < 6; i++) { d = (float(i) + 1.)/6.; vec2 q = u + s*deep*d; h = textureGrad(tRN, q/2.05, gx/2.05, gy/2.05).b*.62 + textureGrad(tCN, q/.9 + .21, gx/.9, gy/.9).b*.38; if (1. - h <= d) break; d0 = d; h0 = h; }
        float a = 1. - h0 - d0, b = d - 1. + h; p += t*deep*mix(d0, d, clamp(a/max(a + b, 1e-3), 0., 1.)); } }
#endif
      vec4 rn; vec3 reefC = rock(p, w, vG.z, rn);
      // Two layers of ripples turned against each other, so that the eye finds no pattern in them
      p = vUW; vec2 sq = p.xz, sa = sq/2.05, sb = mat2(.88,-.47,.47,.88)*sq/2.9 + .4; float half_ = smoothstep(.35, .65, texture2D(tR, sq/27.).g*2.6), amp = smoothstep(.72, .95, n0.y)*(.45 + .75*texture2D(tR, sq/31. + .2).g*2.4);
      vec3 sandC = mix(texture2D(tS, sa).rgb, texture2D(tS, sb).rgb, half_)*(.93 + .16*texture2D(tR, sq/13. + .6).g*2.4);
      float k = smoothstep(.32, .60, on + (rn.w*1.6 - .5)*.35); diffuseColor.rgb = mix(sandC, reefC, k)*mix(1., vG.y*1.25, .35 + .5*k);
      vec2 na = texture2D(tSN, sa).xy*2. - 1., nb = texture2D(tSN, sb).xy*2. - 1.; nb = nb*mat2(.88,-.47,.47,.88); vec2 ss = mix(na, nb, half_)*amp*.75; vec3 ns = normalize(n0 + vec3(ss.x, 0., ss.y)); vec3 nr = normalize(n0 + rn.xyz - n0*dot(rn.xyz, n0)); gN = normalize(mix(ns, nr, k)); }`,
  }));
}
export const useNormal = (m) => { const f = m.onBeforeCompile; Object.defineProperty(m, 'onBeforeCompile', { value: (s) => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(gN, 0.)).xyz);'); }, configurable: true, writable: true }); return m; };
