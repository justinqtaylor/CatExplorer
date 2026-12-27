import * as THREE from 'three';
import { rng, lerp, noise2, TAU } from '../core/util.js';
import { GLSL_WIND, patch, seeThrough, shared } from '../world/materials.js';
import { GLSL_SCAN } from './surfaces.js';
import { photo } from './state.js';

// Plants made of photographed leaves. A leaf shines on the side the sun is on, and glows yellow-green on the other.

const V = THREE.Vector3, UP = new V(0, 1, 0), v = (x, y, z) => new V(x, y, z), BASE = import.meta.env.BASE_URL + 'photo/leaf_', CUT = 0.4;

/** Smaller copies of a leaf picture that cover as much as the big one, so that thin twigs do not fade away with distance. `bloom`: flowers count for more than leaves, or pink and green would turn into brown. */
function shrink(px, S, soft, bloom) {
  const out = [{ data: px, width: S, height: S }], solid = (d, t) => { let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > t) n++; return n / (d.length / 4); }, want = solid(px, CUT * 255);
  for (let s = S; s > 1;) {
    const h = s >> 1, a = out[out.length - 1].data, b = new Uint8Array(h * h * 4), hist = new Uint32Array(256); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) { const i = (y * 2 * s + x * 2) * 4, j = i + s * 4, o = (y * h + x) * 4; for (let k = 0; k < 4; k++) b[o + k] = (a[i + k] + a[i + 4 + k] + a[j + k] + a[j + 4 + k] + 2) >> 2; hist[b[o + 3]]++;
      if (bloom) { let W = 0, r = 0, g = 0, l = 0; for (const q of [i, i + 4, j, j + 4]) { const w = 1 + 2.2 * Math.min(1, Math.max(0, (a[q] - a[q + 1]) / 60)); W += w; r += a[q] * w; g += a[q + 1] * w; l += a[q + 2] * w; } b[o] = r / W; b[o + 1] = g / W; b[o + 2] = l / W; } }
    let t = 255, n = 0; while (t > 1 && (n += hist[t]) / (h * h) < want) t--; const k = Math.min(soft ? 1.25 : 3, (CUT * 255) / t); out.push({ data: b, width: h, height: h, k }); s = h;
  }
  // The cover is only made stronger at the end: each step above has to start from the true picture
  for (const m of out) if (m.k && m.k !== 1) for (let i = 3; i < m.data.length; i += 4) m.data[i] = Math.min(255, m.data[i] * m.k); return out;
}
const pixels = async (url) => { const b = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none' }), S = b.width, c = new OffscreenCanvas(S, S), g = c.getContext('2d', { willReadFrequently: true }); g.scale(1, -1); g.drawImage(b, 0, -S); b.close(); return [g.getImageData(0, 0, S, S).data, S]; };
const texture = (mips, aniso, color) => { const m = mips[0], t = new THREE.DataTexture(m.data, m.width, m.height, THREE.RGBAFormat); t.mipmaps = mips; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; if (color) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

const NAMES = ['grape', 'cas', 'scrub0', 'scrub1', 'scrub2', 'oleander', 'bougain'], TEX = {};
export async function loadLeaves(aniso) {
  await Promise.all(NAMES.map(async (n) => { const [[c, S], [m]] = await Promise.all([pixels(`${BASE}${n}_c.avif`), pixels(`${BASE}${n}_n.avif`)]), rgba = new Uint8Array(c.length); for (let i = 0; i < c.length; i += 4) { rgba[i] = c[i]; rgba[i + 1] = c[i + 1]; rgba[i + 2] = c[i + 2]; rgba[i + 3] = m[i + 2]; if (n === 'oleander' && c[i] > c[i + 1] + 25) rgba[i + 1] *= 0.78; }
    const nt = new THREE.DataTexture(new Uint8Array(m), S, S, THREE.RGBAFormat); nt.generateMipmaps = true; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.magFilter = THREE.LinearFilter; nt.anisotropy = 2; nt.needsUpdate = true; TEX[n] = { map: texture(shrink(rgba, S, n === 'cas', n === 'oleander'), aniso, true), normal: nt }; }));
}

const WIND = (amount) => `
  #ifdef USE_INSTANCING
    vec2 wAt = (modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xz;
  #else
    vec2 wAt = modelMatrix[3].xz;
  #endif
  { float hgt = max(position.y, 0.); vec2 w = windAt(wAt + position.xz*.6); transformed.xz += w*hgt*${amount.toFixed(4)}; float fl = sin(uTime*5.3 + position.x*7. + position.y*9. + position.z*8.)*(.4+length(w)); transformed += normal*fl*${(amount * 0.35).toFixed(4)}; }`;
/** true: the light falls on the far side of this leaf and comes through it. */
const LEAF_NORMAL = (tex, crown) => `
  float faceDirection = 1.; vec3 lfC = normalize(vNormal), lfG = normalize(cross(dFdx(-vViewPosition), dFdy(-vViewPosition))); if (dot(lfG, vViewPosition) < 0.) lfG = -lfG;
  ${tex ? 'vec2 lfT = (texture2D(uLeafN, vMapUv).xy-.50196)*2.; vec3 lfN = bent(-vViewPosition, lfG, vMapUv, lfT);' : 'vec3 lfN = lfG;'}
  vec3 normal = normalize(lfN + lfC*${crown.toFixed(2)}); vec3 nonPerturbedNormal = lfC; float lfS = dot(normal, normalize((viewMatrix*vec4(uSun,0.)).xyz)); bool lfThrough = lfS < 0.; if (lfThrough) normal = -normal;`;

/** A material for thin green things. `map`: one of the pictures above, or nothing for shapes that carry their own colours. */
export function leaf(name, { sway = 0.02, crown = 0.7, rough = 0.48, through = [1.35, 1.45, 0.42], mul = [1, 1, 1], colors = true, soft = false, shine = 0.5 } = {}) {
  const t = name && TEX[name], m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: colors, roughness: rough, envMapIntensity: 0.9, ...(t ? { map: t.map, alphaTest: CUT, alphaToCoverage: true } : {}) }); m.color.setRGB(...mul); m.shadowSide = THREE.DoubleSide; m.defines = { ...m.defines, PHOTO_LEAF: '' };
  const done = patch(m, { key: `leaf${!!t}${sway}${crown}${through}${soft}${shine}`, uniforms: { uTime: shared.uTime, uSun: shared.uSun, ...(t ? { uLeafN: { value: t.normal } } : {}) }, vertHead: GLSL_WIND + ' uniform vec3 uSun;', vert: { begin_vertex: WIND(sway) }, vertReplace: { shadowmap_vertex: '#ifdef USE_SHADOWMAP\n worldPosition.xyz += uSun*.32;\n#endif\n#include <shadowmap_vertex>' }, fragHead: `uniform vec3 uSun; ${t ? 'uniform sampler2D uLeafN;' : ''} ${GLSL_SCAN.slice(GLSL_SCAN.indexOf('float lum('))}`,
    fragReplace: { normal_fragment_begin: LEAF_NORMAL(t, crown), ...(soft ? { alphatest_fragment: `{ vec2 w = fwidth(vMapUv)*1024.; float lod = log2(max(max(w.x,w.y),1.)), h = fract(sin(dot(floor(vMapUv*256.), vec2(12.9898,78.233)))*43758.5453); float sharp = smoothstep(.35, .35+max(fwidth(diffuseColor.a),.01), diffuseColor.a); diffuseColor.a = clamp(mix(sharp, diffuseColor.a*1.12 + (h-.5)*.30*step(.04,diffuseColor.a), smoothstep(.4, 2., lod)), 0., 1.); if (diffuseColor.a < .05) discard; }` } : {}) }, frag: { ...(t ? { map_fragment: '#ifndef DEPTH_PACKING\n diffuseColor.a *= smoothstep(.25,.95,length(vViewPosition)); // leaves right in front of the lens thin out\n#endif' } : {}), lights_fragment_end: `if (lfThrough) { reflectedLight.directDiffuse *= vec3(${through.map((x) => x.toFixed(3)).join(',')}); reflectedLight.directSpecular *= 0.; } reflectedLight.directSpecular *= ${shine.toFixed(2)}; reflectedLight.indirectSpecular *= .55;` } }); return t ? seeThrough(done) : done;
}
/** Bark from a scan: 9 is grooved, 8 the rings of a palm. The picture is laid along the uv, one unit being one metre. */
export function bark(layer, mul = [1, 1, 1], scale = 1) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.6 }); m.color.setRGB(...mul); m.defines = { ...m.defines, USE_UV: '' };
  return patch(m, { key: 'bark' + layer + scale, uniforms: photo.town, fragHead: GLSL_SCAN + ' vec2 bkN;', frag: { color_fragment: `{ vec2 q = vUv*${scale.toFixed(3)}; Scan s = scan(q, ${layer.toFixed(1)}); bkN = s.n; diffuseColor.rgb *= s.c*${(1 / photo.means[layer]).toFixed(2)}*(.6+.8*s.h); }`, normal_fragment_maps: 'normal = bent(-vViewPosition, normal, vUv, bkN*1.3);' } });
}

const bag = () => ({ p: [], n: [], u: [], c: [], i: [] }), build = (o) => { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', o.p, 3], ['normal', o.n, 3], ['uv', o.u, 2], ['color', o.c, 3]]) if (a.length) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(o.i); return g; };
/** A round stem along a line of points, with a bark uv in metres. */
function tube(o, pts, r0, r1, sides, wob = 0, pow = 1) {
  const n = pts.length, base = o.p.length / 3, d = v(), a = v(1, 0, 0), b = v(); let len = 0; for (let j = 0; j < n; j++) {
    d.subVectors(pts[Math.min(n - 1, j + 1)], pts[Math.max(0, j - 1)]).normalize(); b.crossVectors(d, a).normalize(); a.crossVectors(b, d).normalize(); if (j) len += pts[j].distanceTo(pts[j - 1]); const r = lerp(r0, r1, (j / (n - 1)) ** pow);
    for (let i = 0; i <= sides; i++) { const t = (i / sides) * TAU, k = r * (1 + wob * (noise2(Math.cos(t) * 1.6 + 9, Math.sin(t) * 1.6 + len * 0.9 + 5) - 0.5) * 2), x = Math.cos(t), y = Math.sin(t); o.p.push(pts[j].x + (a.x * x + b.x * y) * k, pts[j].y + (a.y * x + b.y * y) * k, pts[j].z + (a.z * x + b.z * y) * k); o.n.push(a.x * x + b.x * y, a.y * x + b.y * y, a.z * x + b.z * y); o.u.push((i / sides) * Math.max(0.25, TAU * r0), len); }
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < sides; i++) { const k = base + j * (sides + 1) + i, m = k + sides + 1; o.i.push(k, k + 1, m, k + 1, m + 1, m); }
}

/** Beach casuarina: an open, wispy tree with two or three leaders. Long thin limbs go up and out, and grey-green threads hang from all of them. */
export function casuarina(seed, { h = 8, wind = 0.12 } = {}) {
  const R = rng(seed), W = bag(), L = bag(), spots = [], on = (line, t) => { const f = Math.min(t, 0.9999) * (line.length - 1), i = Math.floor(f); return line[i].clone().lerp(line[i + 1], f - i); };
  const leader = (from, dir, len, rad, first, count) => {
    const N = 13, w1 = R() * 9, w2 = R() * 9, line = [from], d = dir.clone(); for (let j = 1; j <= N; j++) { d.x += wind * 0.16 + (noise2(j * 0.45 + w1, 1) - 0.5) * 0.26; d.z += (noise2(j * 0.45 + w2, 7) - 0.5) * 0.26; d.y += 0.07; d.normalize(); line.push(line[j - 1].clone().addScaledVector(d, len / N)); } tube(W, line, rad, 0.012, rad > 0.1 ? 14 : 9, 0.16, 0.8);
    let a = R() * TAU; for (let i = 0; i < count; i++) {
      const t = lerp(first, 0.98, ((i + R.range(-0.3, 0.3)) / count + 0.02) ** 0.9), full = h * 0.30 * (0.35 + 0.9 * Math.sin(Math.min(1, (t - first) / (1 - first) * 0.75 + 0.22) * Math.PI)) * R.range(0.55, 1.25), el = lerp(0.35, 1.05, t) + R.range(-0.25, 0.25); a += 2.39996 + R.range(-0.5, 0.5); const p0 = on(line, t), e = v(Math.cos(a) * Math.cos(el) + wind * 1.4, Math.sin(el), Math.sin(a) * Math.cos(el)).normalize(), limb = [p0], S = 7; for (let j = 1; j <= S; j++) { e.y -= 0.035 + 0.02 * j / S; e.x += wind * 0.14 + R.range(-0.13, 0.13); e.z += R.range(-0.13, 0.13); e.normalize(); limb.push(limb[j - 1].clone().addScaledVector(e, full / S)); }
      tube(W, limb, 0.007 + full * 0.0095, 0.005, 6, 0.1); for (let s = 0.42; s < 1.02; s += 0.20 / full) spots.push([on(limb, s), s, e, line]);
      const subs = 2 + Math.round(full * 1.9); for (let k = 0; k < subs; k++) { const s = lerp(0.28, 0.92, (k + R()) / subs), q = on(limb, s), sa = a + (k % 2 ? 1 : -1) * R.range(0.4, 1.2), l = full * (0.60 - 0.34 * s) * R.range(0.6, 1.3), g = v(Math.cos(sa) * 0.8 + wind, R.range(0.1, 0.9), Math.sin(sa) * 0.8).normalize(), twig = [q]; for (let j = 1; j <= 4; j++) { g.y -= 0.07; g.normalize(); twig.push(twig[j - 1].clone().addScaledVector(g, l / 4)); } tube(W, twig, 0.0085, 0.004, 5); for (let u = 0.3; u < 1.01; u += 0.20 / l) spots.push([on(twig, u), Math.max(s, u * 0.9), g.clone(), line]); }
    } return line; };
  const main = leader(v(0, -0.25, 0), v(wind * 0.4, 1, R.range(-0.08, 0.08)).normalize(), h * 1.02, h * 0.0175, 0.30, 22); const forks = 2 + (seed % 2); for (let i = 0; i < forks; i++) { const a = i * TAU / forks + R.range(-0.5, 0.5) + 0.8; leader(on(main, 0.20 + 0.11 * i), v(Math.cos(a) * 0.62 + wind, 1, Math.sin(a) * 0.62).normalize(), h * R.range(0.52, 0.68), h * 0.0095, 0.24, 13); }
  for (const [p, out, d, line] of spots) {
    const s = R.range(0.50, 1.02), wide = R.range(0.34, 0.72), flip = R() < 0.5 ? -1 : 1, cut = R.range(0, 0.22), a = R() * TAU, x = v(Math.cos(a), 0, Math.sin(a)), down = v(d.x * 0.55 + wind * 0.5 + R.range(-0.2, 0.2), -1, d.z * 0.55 + R.range(-0.2, 0.2)).normalize(); x.addScaledVector(down, -x.dot(down)).normalize(); const f = v().crossVectors(x, down), c = on(main, Math.min(0.98, (p.y + 0.4) / h)), n = v(p.x - c.x, 0.35 + 0.5 * p.y / h, p.z - c.z).normalize(), k = lerp(0.55, 1.05, out) * R.range(0.85, 1.12), b = L.p.length / 3;
    for (let j = 0; j <= 2; j++) for (const e of [-0.5, 0.5]) { const q = p.clone().addScaledVector(x, e * s * wide * 1.25).addScaledVector(down, j / 2 * s - 0.03).addScaledVector(f, (j === 1 ? 0.10 : 0) * s); L.p.push(q.x, q.y, q.z); L.n.push(n.x, n.y, n.z); L.u.push(0.5 + e * flip * (0.55 + wide * 0.62), 1 - cut * 0.5 - (j / 2) * (0.86 - cut * 0.5)); L.c.push(k, k, k * 0.98); } for (let j = 0; j < 2; j++) { const q = b + j * 2; L.i.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  }
  return { wood: build(W), leaf: build(L) };
}

/** A bush of branch pictures that stand out from its middle. */
export function bush(seed, { w = 1.7, h = 0.8, cards = 36, size = 0.6, up = 0.55 } = {}) {
  const R = rng(seed), L = bag(), c = v(0, h * 0.1, 0); for (let i = 0; i < cards; i++) {
    const y = (i + 0.5) / cards, a = i * 2.39996 + R.range(-0.4, 0.4), r = Math.sqrt(1 - y * y * 0.92), dir = v(Math.cos(a) * r, y * 0.9 + 0.12, Math.sin(a) * r), f = R.range(0.12, 0.55), s = size * R.range(0.75, 1.2), p = v(dir.x * w * 0.5 * f, dir.y * h * f * 0.9, dir.z * w * 0.5 * f), d = v(dir.x * w * 0.5, dir.y * h + up * h * 0.5, dir.z * w * 0.5).normalize(), x = v().crossVectors(d, UP); if (x.lengthSq() < 0.01) x.set(1, 0, 0); x.normalize().applyAxisAngle(d, R.range(-0.9, 0.9)); const q0 = v().crossVectors(x, d), b = L.p.length / 3, n = v();
    for (let j = 0; j <= 2; j++) for (const e of [-0.5, 0.5]) { const t = j / 2, q = p.clone().addScaledVector(d, t * s).addScaledVector(x, e * s).addScaledVector(q0, -0.10 * s * t * t); q.y -= 0.10 * s * t * t; n.subVectors(q, c).setY(Math.max(0.1, q.y - c.y) + 0.12).normalize(); const k = lerp(0.52, 1.06, Math.min(1, t * 0.75 + f * 0.45)); L.p.push(q.x, Math.max(0.02, q.y), q.z); L.n.push(n.x, n.y, n.z); L.u.push(e + 0.5, t); L.c.push(k, k, k); } for (let j = 0; j < 2; j++) { const q = b + j * 2; L.i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  return build(L);
}

/** Sea grape, leaf by leaf: round plates as wide as a hand on stiff stems, held to the light on the outside of the bush. */
export function grape(seed, { w = 2.8, h = 1.6, leaves = 1150 } = {}) {
  const R = rng(seed), L = bag(), W = bag(), o = seed * 7.3, dome = (y, a) => { const r = Math.sqrt(Math.max(0, 1 - y * y)), b = 0.70 + 0.44 * noise2(Math.cos(a) * r * 1.5 + o, Math.sin(a) * r * 1.5 + y * 1.7 + o); return v(Math.cos(a) * r * w * 0.5 * b, (y * b + 0.04) * h, Math.sin(a) * r * w * 0.5 * b); };
  for (let i = 0; i < 15; i++) { const e = dome(R.range(0.15, 0.95), i * 2.39996), s = v(e.x * 0.12, -0.1, e.z * 0.12), m = s.clone().lerp(e, 0.5).add(v(R.range(-0.15, 0.15), 0.12, R.range(-0.15, 0.15))); tube(W, new THREE.CatmullRomCurve3([s, m, e]).getPoints(7), R.range(0.012, 0.024), 0.005, 6, 0.1); }
  for (let i = 0; i < leaves; i++) {
    const y = R() ** 0.9 * 0.98, a = R() * TAU, deep = R() < 0.3 ? R.range(0.6, 0.86) : R.range(0.86, 1.04), p = dome(y, a).multiplyScalar(deep), out = v(p.x / (w * w), p.y / (h * h) * 0.6 + 0.02, p.z / (w * w)).normalize(), n = out.clone().addScaledVector(UP, 0.35).add(v(R.range(-0.62, 0.62), R.range(-0.4, 0.5), R.range(-0.62, 0.62))).normalize(), d = UP.clone().multiplyScalar(0.7).add(v(R.range(-0.9, 0.9), R.range(-0.3, 0.5), R.range(-0.9, 0.9))).addScaledVector(out, 0.5); d.addScaledVector(n, -d.dot(n)).normalize(); const x = v().crossVectors(d, n), s = R.range(0.115, 0.215), cell = R(), cx = cell < 0.42 ? 0 : cell < 0.75 ? 1 : cell < 0.94 ? 0 : 1, cy = cell < 0.75 ? 1 : 0, cup = R.range(0.02, 0.2), k = lerp(0.42, 1.06, (deep - 0.6) / 0.44) * lerp(0.7, 1, Math.min(1, y * 2.5)) * R.range(0.88, 1.1), b = L.p.length / 3, no = v();
    for (let j = 0; j <= 2; j++) for (let m = 0; m <= 2; m++) { const q = p.clone().addScaledVector(d, (j / 2 - 0.35) * s).addScaledVector(x, (m / 2 - 0.5) * s).addScaledVector(n, (Math.abs(m - 1) * cup - (j === 2 ? cup * 0.9 : 0)) * s); no.copy(out).addScaledVector(n, 0.5).normalize(); L.p.push(q.x, Math.max(0.03, q.y), q.z); L.n.push(no.x, no.y, no.z); L.u.push((cx + 0.008 + (m / 2) * 0.984) / 2, (cy + 0.008 + (j / 2) * 0.984) / 2); L.c.push(k, k, k); } for (let j = 0; j < 2; j++) for (let m = 0; m < 2; m++) { const q = b + j * 3 + m; L.i.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
  }
  return { leaf: build(L), wood: build(W) };
}

/** A coconut palm with a ringed stem and long glossy feathers. */
export function palm(seed, h = 6.5) {
  const R = rng(seed), W = bag(), L = bag(), bend = v(R.range(-0.5, 0.5), 0, R.range(-0.9, -0.3)), line = []; for (let j = 0; j <= 46; j++) { const t = j / 46; line.push(v(bend.x * t * t * 1.6, h * t, bend.z * t * t * 1.6)); } const top = line[46]; { const o = bag(), n = line.length; tube(o, line, 1, 1, 20); for (let j = 0; j < n; j++) { const t = j / (n - 1), r = lerp(0.15, 0.095, Math.min(1, t * 1.3)) + Math.max(0, 0.09 - t) * 1.5 + 0.004 * Math.sin(j * 2.7); for (let i = 0; i <= 20; i++) { const k = (j * 21 + i) * 3; for (const [a, c] of [[0, line[j].x], [1, line[j].y], [2, line[j].z]]) o.p[k + a] = c + (o.p[k + a] - c) * r; o.u[(j * 21 + i) * 2] = i / 20; } } Object.assign(W, o); }
  const quad = (a, b, c, d, n, k0, k1) => { const s = L.p.length / 3; for (const q of [a, b, c, d]) { L.p.push(q.x, q.y, q.z); L.n.push(n.x, n.y, n.z); } L.c.push(...k0, ...k0, ...k1, ...k1); L.i.push(s, s + 1, s + 2, s, s + 2, s + 3); }, at = (p, d, t) => p.clone().addScaledVector(d, t);
  const frond = (yaw, pitch, l, dry) => {
    const f = v(Math.cos(yaw), 0, Math.sin(yaw)), s = v(-f.z, 0, f.x), n = 84, drop = R.range(0.55, 0.9) + (dry ? 0.5 : 0), rib = (t) => at(at(top, f, l * t * Math.cos(pitch) * (1 - 0.18 * t * t)), UP, l * (t * Math.sin(pitch) - drop * t * t)), k = R.range(0.8, 1.15), g0 = dry ? [0.20 * k, 0.13 * k, 0.055 * k] : [0.052 * k, 0.098 * k, 0.020 * k], g1 = dry ? [0.34 * k, 0.235 * k, 0.11 * k] : [0.115 * k, 0.175 * k, 0.034 * k], stalk = dry ? g1 : [0.26 * k, 0.25 * k, 0.075 * k], up = v(0, 1, 0).addScaledVector(f, 0.3).normalize(), roll = R.range(-0.35, 0.35); let p = rib(0);
    for (let i = 1; i <= n; i++) { const t = i / n, q = rib(t), wd = 0.026 * (1 - t) + 0.003; quad(at(p, s, -wd), at(p, s, wd), at(q, s, wd), at(q, s, -wd), up, stalk, stalk);
      if (t > 0.14) { const d = q.clone().sub(p).normalize(), len = l * 0.25 * Math.sin(Math.min(1, t * 1.12 + 0.05) * Math.PI * 0.88) ** 0.65 * R.range(0.86, 1.1); for (const e of [-1, 1]) { if (R() < 0.05) continue; const o2 = s.clone().multiplyScalar(e * 0.8).addScaledVector(d, R.range(0.45, 0.65)).addScaledVector(UP, R.range(0.0, 0.28) + e * roll).normalize(), u = d.clone().multiplyScalar(0.0125), sag = dry ? 1 : R.range(0.25, 0.75), nn = v(0, 1, 0).addScaledVector(s, e * 0.35); let a = q, wa = 0.7; for (let j = 1; j <= 4; j++) { const z = j / 4, b = at(at(q, o2, len * z), UP, -len * sag * z * z), wb = z < 0.3 ? 1 : 1 - (z - 0.25) / 0.78; quad(at(a, u, -wa), at(a, u, wa), at(b, u, wb), at(b, u, -wb), nn, j < 2 ? g0 : g1, g1); a = b; wa = wb; } } } p = q; }
  };
  for (let i = 0; i < 19; i++) { const f = i / 19; frond(i * 2.39996, lerp(1.25, -0.1, f ** 0.85), R.range(2.3, 2.95), false); } for (let i = 0; i < 5; i++) frond(i * 1.3 + 0.5, R.range(-0.7, -0.35), R.range(1.6, 2.1), true);
  const nuts = Array.from({ length: 9 }, (_, i) => { const a = R() * TAU; return { x: top.x + Math.cos(a) * 0.2, y: top.y - 0.12 - R() * 0.22, z: top.z + Math.sin(a) * 0.2, ripe: i % 3 === 0 }; }); return { wood: build(W), leaf: build(L), nuts, top };
}
