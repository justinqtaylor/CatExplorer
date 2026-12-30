import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, noise2, rng, smooth, TAU, wrapAngle } from '../../core/util.js';
import { patch, shared, swayMaterial } from '../../world/materials.js';
import { flowerGeometries, scatter } from '../../world/plants.js';
import { Marmot } from '../../entities/marmot.js';
import { Toy } from '../toy.js';
import { POOL, WARM, shore, warmAt, warmOut, warmTop } from './layout.js';
import { butte, erratic, split, tuft } from './nature.js';
import { air } from './snow.js';

// The rock that stands by itself in the south. A warm spring comes up in the middle of it, so no snow stays on its top, and the marmots who live there have never needed to sleep through the winter.
// It is one leap for the donkeycorn, and too high for anybody else. Nothing in the game says so.

const V = THREE.Vector3, PI = Math.PI, tmp = new V(), rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** The rock is made 2 units high, and this is how many metres one of them is. */
const S = 14, HIGH = 1.93, TIP = 0.565, FOOT = 0.70;
/** From the middle of the top, in metres: x, z. */
const SLAB = { x: 0.95, z: -1.35, yaw: 0.35, hx: 0.80, hz: 0.52, up: 0.2 }, HOLE = { x: 3.95, z: -3.15, yaw: -0.92 }, CLEFT = { x: -4.0, z: 2.7, yaw: 2.16 };
const X = (u) => WARM.x + u, Z = (w) => WARM.z + w;
/** The rock is not round: how much farther out it reaches in the direction a, in units of its shape. */
const bulge = (a) => warmOut(a) / S;
/** How far out there is soil in that direction. */
const reach = (a) => (TIP + bulge(a) - 0.045) * S + 0.35 * Math.sin(a * 7 + 1) + 0.2 * Math.sin(a * 11);
/** The top of the rock, with the soil on it: a little lower where the stones of the rim begin. */
const soil = (x, z) => { const k = smooth(5.4, 8, warmAt(x, z)); return warmTop(x, z) + 0.03 - 0.30 * k * k; };

/** Turf, moss and soil. aEdge: how close to the snow on the rim. aWet: how close to the water. */
function ground(M) {
  const P = [], E = [], W = [], I = [], K = 128, J = 44; for (let j = 0; j <= J; j++) for (let i = 0; i <= K; i++) { const a = (i / K) * TAU, r = (j / J) * reach(a), x = X(Math.cos(a) * r), z = Z(Math.sin(a) * r), px = x - X(POOL[0]), pz = z - Z(POOL[1]), w = Math.hypot(px, pz) - shore(Math.atan2(pz, px)); P.push(x, soil(x, z) - 0.22 * smooth(0.97, 1, j / J), z); E.push(j / J); W.push(w); }
  for (let j = 0; j < J; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i, b = a + K + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(E, 1)); g.setAttribute('aWet', new THREE.Float32BufferAttribute(W, 1)); g.setIndex(I); g.computeVertexNormals();
  const m = patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), { key: 'warmground', uniforms: { uNoise: shared.uNoise }, vertHead: 'attribute float aEdge; attribute float aWet; varying float vEdge; varying float vWet; varying vec3 vP;', vert: { begin_vertex: 'vEdge = aEdge; vWet = aWet; vP = position;' }, fragHead: 'varying float vEdge; varying float vWet; varying vec3 vP; uniform sampler2D uNoise; float wH(vec2 p){ return texture2D(uNoise, p*1.7).g*.6 + texture2D(uNoise, p*6.3).r*.4; }',
    frag: { color_fragment: `
      vec4 n1 = texture2D(uNoise, vP.xz*.11), n2 = texture2D(uNoise, vP.xz*.57), n3 = texture2D(uNoise, vP.xz*2.3), n4 = texture2D(uNoise, vP.xz*7.9);
      vec3 turf = mix(vec3(.085,.125,.030), vec3(.225,.245,.080), smoothstep(.3,.7,n2.g*.6+n3.r*.4)), moss = mix(vec3(.090,.155,.022), vec3(.215,.295,.050), n3.g*.6+n4.r*.4), earth = mix(vec3(.050,.036,.025), vec3(.135,.105,.075), n4.g*.7+n3.b*.3);
      vec3 c = mix(turf, earth, smoothstep(.60,.70, n1.r*.35+n2.r*.45+n3.g*.2)); c = mix(c, moss, smoothstep(1.7,.2, vWet + (n2.g-.5)*1.6)); c = mix(c, earth*.55, smoothstep(.10,-.02, vWet));
      c *= .72 + .56*n4.g; float white = smoothstep(.86,.97, vEdge + (n2.g-.5)*.30 + (n1.b-.5)*.25 + (n3.r-.5)*.10); c = mix(c, vec3(.80,.85,.92), white); diffuseColor.rgb = c;`,
      normal_fragment_maps: `{ vec2 e = vec2(.02, 0.); float h = wH(vP.xz); vec3 b = vec3(h - wH(vP.xz+e), 0., h - wH(vP.xz+e.yx))*mix(1.5, .3, white); normal = normalize(normal + (viewMatrix*vec4(b, 0.)).xyz); }`, roughnessmap_fragment: 'roughnessFactor = mix(roughnessFactor, .45, smoothstep(.16,.0,vWet));' } });
  const q = new THREE.Mesh(g, m); q.receiveShadow = true; return q;
}
/** Clear, warm and not deep. Moss and brown stone on the bottom of it, and rings where the spring comes up. */
function water(env) {
  const P = [], D = [], I = [], K = 56, J = 9; for (let j = 0; j <= J; j++) for (let i = 0; i <= K; i++) { const a = (i / K) * TAU, r = shore(a) * (j / J) * 1.04; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); D.push(1 - j / J); } for (let j = 0; j < J; j++) for (let i = 0; i < K; i++) { const a = j * (K + 1) + i, b = a + K + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aDeep', new THREE.Float32BufferAttribute(D, 1)); g.setIndex(I); g.computeVertexNormals();
  return new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ roughness: 0.06, envMap: env, envMapIntensity: 0.9 }), { key: 'warmwater', uniforms: { uNoise: shared.uNoise, uTime: shared.uTime }, vertHead: 'attribute float aDeep; varying float vDeep; varying vec3 vQ;', vert: { begin_vertex: 'vDeep = aDeep; vQ = position;' }, fragHead: `varying float vDeep; varying vec3 vQ; uniform sampler2D uNoise; uniform float uTime;
      float wW(vec2 p){ float l = length(p - vec2(.15,-.1)); return texture2D(uNoise, p*.33 + uTime*vec2(.011,-.008)).g*.7 + texture2D(uNoise, p*.8 - uTime*vec2(.013,.016)).r*.4 + sin(l*24. - uTime*4.2)*.018*exp(-l*3.2); }`,
    frag: { color_fragment: `vec2 e = vec2(.03,0.); float w0 = wW(vQ.xz); vec2 sl = vec2(w0 - wW(vQ.xz+e), w0 - wW(vQ.xz+e.yx)); float d = smoothstep(0., .75, vDeep); vec2 b = vQ.xz + sl*(1.2 + d*2.5); vec4 a1 = texture2D(uNoise, b*.62), a2 = texture2D(uNoise, b*2.1);
      vec3 bed = mix(vec3(.060,.052,.034), vec3(.235,.185,.105), a1.g*.5+a2.r*.5); bed = mix(bed, vec3(.055,.095,.022), smoothstep(.48,.62,a1.r*.6+a2.g*.4)); float net = pow(1. - abs(texture2D(uNoise, b*.9 + uTime*.02).g + texture2D(uNoise, b*1.07 - uTime*.024).r - 1.), 9.); bed *= 1. + net*1.1*(1.-d*.5);
      diffuseColor.rgb = mix(bed, vec3(.020,.105,.098), d*.78);`, normal_fragment_maps: 'normal = normalize(normal + (viewMatrix*vec4(sl.x*2.2, 0., sl.y*2.2, 0.)).xyz);' } }));
}
/** Rock without snow on it, and with more lichen. */
const bare = (g, lichen = 0.7) => { const q = g.clone(), a = q.attributes.aLook; for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i), lichen, -1.6); return q; };
/** One crystal: six sides, a point, and a foot that stays in the rock. */
function prism(r, h, R) { const P = [], k = [0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 6) * TAU + R.range(-0.07, 0.07), d = r * R.range(0.85, 1.12); return [Math.cos(a) * d, Math.sin(a) * d]; }), top = k.map(() => h * R.range(0.70, 0.82)), tri = (...q) => q.forEach((p) => P.push(...p)); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, a = [k[i][0] * 0.94, 0, k[i][1] * 0.94], b = [k[j][0] * 0.94, 0, k[j][1] * 0.94], c = [k[i][0], top[i], k[i][1]], d = [k[j][0], top[j], k[j][1]]; tri(a, c, b, b, c, d, c, [r * 0.12, h, 0], d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); /* milky where it grew out of the rock, clear at the point */ const C = []; for (let i = 0; i < P.length; i += 3) { const t = smooth(0.05, 0.75, P[i + 1] / h); C.push(lerp(0.50, 0.30, t), lerp(0.47, 0.275, t), lerp(0.43, 0.25, t), lerp(0.94, 0.42, t)); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g; }
/** Two flowers of the high meadows: [gentian, edelweiss]. */
function flowers() {
  const paint = (g, f) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }, stem = (h) => paint(new THREE.CylinderGeometry(0.003, 0.004, h, 5, 1, true).translate(0, h / 2, 0), () => [0.09, 0.15, 0.04]);
  const leaf = (len, w, y, lift, a, f) => { const g = new THREE.PlaneGeometry(1, 1, 2, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5, s = p.getX(i) * 2, r = t * len; p.setXYZ(i, s * w * Math.sin(Math.min(1, t * 1.02) * PI * 0.86 + 0.24), y + lift * r - 0.9 * r * r / len * 0.35 + Math.abs(s) * w * 0.35, r); } g.rotateY(a); g.computeVertexNormals(); return paint(g, f); };
  const blue = (x, y, z) => { const r = Math.hypot(x, z) / 0.03; return [lerp(0.05, 0.030, clamp(r)), lerp(0.13, 0.050, clamp(r)), lerp(0.24, 0.32, clamp(r))]; }, cup = new THREE.CylinderGeometry(0.011, 0.0045, 0.034, 10, 1, true).translate(0, 0.055, 0), g = [stem(0.045), paint(cup, () => [0.03, 0.05, 0.19]), ...Array.from({ length: 5 }, (_, i) => leaf(0.030, 0.0105, 0.071, 0.35, (i / 5) * TAU, blue)), ...Array.from({ length: 5 }, (_, i) => leaf(0.045, 0.008, 0.008, 0.25, (i / 5) * TAU + 0.4, () => [0.07, 0.16, 0.03]))];
  const wool = (x, y, z) => { const r = clamp(Math.hypot(x, z) / 0.04), k = lerp(0.62, 0.86, r); return [k, k, k * 0.93]; }, e = [stem(0.10), ...Array.from({ length: 9 }, (_, i) => leaf(i % 2 ? 0.040 : 0.030, 0.0060, i % 2 ? 0.099 : 0.102, i % 2 ? 0.05 : 0.22, (i / 9) * TAU, wool)), ...[[0, 0], [0.008, 0], [-0.004, 0.007], [-0.004, -0.007]].map(([x, z]) => paint(new THREE.SphereGeometry(0.0052, 7, 5).translate(x, 0.105, z), () => [0.66, 0.56, 0.20])), ...Array.from({ length: 6 }, (_, i) => leaf(0.05, 0.005, 0.01, 0.4, (i / 6) * TAU, () => [0.22, 0.27, 0.17]))];
  return [mergeGeometries(g), mergeGeometries(e)];
}

export class Warm extends Toy {
  exit = 'Get up';
  constructor(level) {
    super(level, 'warm'); this.top = new V(WARM.x, WARM.y, WARM.z); this.rest = this.t = this.steam = 0; this.fright = 0; this.met = false; this.slab = new V(X(SLAB.x), 0, Z(SLAB.z)); this.slab.y = soil(this.slab.x, this.slab.z) + SLAB.up;
    this.view = { yaw: SLAB.yaw + 0.5, pitch: 0.2, dist: 2.7, look: this.slab.clone().setY(this.slab.y + 0.22) }; this.#build(level);
    // Three of them: two old ones and a young one. mouth: where the way down begins
    const s = Math.sin(HOLE.yaw), c = Math.cos(HOLE.yaw); this.mouth = new V(X(HOLE.x) + s * 0.55, 0, Z(HOLE.z) + c * 0.55); this.deep = new V(X(HOLE.x) - s * 0.25, 0, Z(HOLE.z) - c * 0.25); this.bed = new V(this.slab.x - 0.18 * Math.cos(SLAB.yaw), this.slab.y + 0.005, this.slab.z + 0.18 * Math.sin(SLAB.yaw)); this.snug = new V(this.slab.x + 0.27 * Math.cos(SLAB.yaw) + 0.10 * Math.sin(SLAB.yaw), 0, this.slab.z - 0.27 * Math.sin(SLAB.yaw) + 0.10 * Math.cos(SLAB.yaw));
    this.folk = [[2.75, -0.35, 0.5, 1.32], [2.35, 0.75, -0.5, 1.2], [3.25, 0.30, 0.1, 0.80]].map(([u, w, yaw, size], i) => { const m = new Marmot({ env: level.env }); m.group.scale.setScalar(size); m.group.rotation.order = 'YXZ'; m.group.visible = false; level.scene.add(m.group); const spot = new V(X(u), 0, Z(w)); return { m, i, size, spot, yaw0: yaw, pos: spot.clone(), yaw, v: 0, state: 'lie', t: 2 + i * 1.7, nap: i === 1, y: soil(spot.x, spot.z) }; });
  }
  #build(level) {
    const { scene, physics: ph } = level, R = rng(515), Q = level.treeMats, low = this.game.settings.quality === 'low', y0 = WARM.y + 0.10 - HIGH * S, add = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };
    // The rock itself. Its walls are too steep for anybody
    { const g = butte(3, { foot: FOOT, tip: TIP, high: HIGH, bulge }), at = [{ x: WARM.x, y: y0, z: WARM.z, s: S }]; for (const [q, m] of [[g.rock, Q.rock], [g.snow, Q.snow]]) { const o = scatter(q, m, at); o.userData.wall = true; scene.add(o); } for (let i = 0; i < 6; i++) for (let j = 0; j < 14; j++) { const a = (j / 14) * TAU, h = i ? HIGH - i * 0.33 : HIGH - 0.018, out = [0, 0.03, 0.05, 0.08, 0.10, 0.12][i], r = (FOOT + bulge(a) + out - ((FOOT - TIP) / HIGH) * h) * S - 2.6; ph.addCylinder({ x: WARM.x + Math.cos(a) * r, z: WARM.z + Math.sin(a) * r, r: 2.6, top: y0 + h * S, bottom: y0 + (h - 0.34) * S, tag: 'rock' }); } }
    add(ground(), false); const wx = X(POOL[0]), wz = Z(POOL[1]), wy = soil(wx, wz) + 0.02, pond = add(water(level.env), false); pond.position.set(wx, wy, wz); this.pond = pond.position;
    // Stones round the water, worn smooth, and a flat one to lie on
    const round = [1, 2, 3, 4].map((k) => bare(erratic(k + 20).rock, 0.9)), lists = [[], [], [], []]; for (let i = 0, a = 0; a < TAU - 0.12; i++) { const s = R.range(0.22, 0.40), r = shore(a) + 0.02 + s * 0.12; if (i % 9 !== 7) { const x = wx + Math.cos(a) * r, z = wz + Math.sin(a) * r; lists[i % 4].push({ x, y: soil(x, z) - s * 0.10, z, s, ry: R() * TAU, sy: R.range(0.6, 0.85) }); ph.addCylinder({ x, z, r: s * 0.36, top: soil(x, z) + s * 0.10, bottom: wy - 0.5, tag: 'nocam' }); } a += (s * 0.86) / r; }
    for (let i = 0; i < 26; i++) { const a = R() * TAU, r = reach(a) * R.range(0.68, 0.98), s = R.range(0.15, 0.6), x = X(Math.cos(a) * r), z = Z(Math.sin(a) * r); if (Math.hypot(x - X(HOLE.x), z - Z(HOLE.z)) < 1.8 || Math.hypot(x - X(CLEFT.x), z - Z(CLEFT.z)) < 1.4) continue; lists[i % 4].push({ x, y: soil(x, z) - s * 0.1, z, s, ry: R() * TAU }); if (s > 0.3) ph.addCylinder({ x, z, r: s * 0.4, top: soil(x, z) + s * 0.24, bottom: soil(x, z) - 0.5, tag: 'nocam' }); }
    lists.forEach((l, k) => scene.add(scatter(round[k], Q.rock, l)));
    { const f = erratic(7, { flat: true }), sy = (SLAB.up + 0.08) / Math.max(f.stand - 0.07, 0.3), m = add(new THREE.Mesh(bare(f.rock, 0.2), Q.rock)); m.position.set(this.slab.x, soil(this.slab.x, this.slab.z) - 0.08, this.slab.z); m.rotation.y = SLAB.yaw; m.scale.set(SLAB.hx * 2.25, sy, SLAB.hz * 2.35); ph.addBox({ x: this.slab.x, z: this.slab.z, hx: SLAB.hx, hz: SLAB.hz, yaw: SLAB.yaw, top: this.slab.y, bottom: this.slab.y - 0.6, tag: 'nocam' }); }
    // The burrow: a boulder, a dark way in under it, and the earth they have dug out
    { const x = X(HOLE.x), z = Z(HOLE.z), y = soil(x, z), s = Math.sin(HOLE.yaw), c = Math.cos(HOLE.yaw), b = add(new THREE.Mesh(bare(erratic(12).rock, 1), Q.rock)); b.position.set(x - s * 0.80, y - 0.14, z - c * 0.80); b.rotation.y = 1.1; b.scale.set(2.05, 1.45, 2.05); ph.addCylinder({ x: x - s * 0.83, z: z - c * 0.83, r: 0.74, top: y + 0.78, bottom: y - 1, tag: 'rock' });
      const dirt = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), { key: 'warmdirt', uniforms: { uNoise: shared.uNoise }, vertHead: 'varying vec3 vP;', vert: { begin_vertex: 'vP = position;' }, fragHead: 'varying vec3 vP; uniform sampler2D uNoise; float dH(vec2 p){ return texture2D(uNoise, p*1.9).g*.5 + texture2D(uNoise, p*5.7).r*.5; }', frag: { color_fragment: 'float d1 = texture2D(uNoise, vP.xz*.9).g, d2 = texture2D(uNoise, vP.xz*6.1).r, d3 = texture2D(uNoise, vP.xz*13.).g; diffuseColor.rgb = mix(vec3(.085,.062,.043), vec3(.255,.200,.145), d1*.45 + d2*.55); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36,.33,.29), smoothstep(.64,.70,d3)*.7) * (.55 + .7*d2);', normal_fragment_maps: '{ vec2 e = vec2(.008, 0.); float h = dH(vP.xz); normal = normalize(normal + (viewMatrix*vec4(vec3(h - dH(vP.xz+e), 0., h - dH(vP.xz+e.yx))*3., 0.)).xyz); }' } }), fan = new THREE.SphereGeometry(1, 34, 12, 0, TAU, 0, PI / 2), p = fan.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), h = p.getY(i), w = p.getZ(i), k = 1 + (noise2(u * 3 + 7, w * 3) - 0.5) * 0.5, dip = Math.exp(-((u / 0.30) ** 2) - ((w + 0.45) / 0.55) ** 2); p.setXYZ(i, u * 0.62 * k, h * 0.115 * (0.7 + 0.6 * noise2(u * 5, w * 5 + 3)) * (1 - 0.85 * dip), w * 0.66 * k); } fan.computeVertexNormals(); const e = add(new THREE.Mesh(fan, dirt), false); e.position.set(x + s * 0.42, y - 0.012, z + c * 0.42); e.rotation.y = HOLE.yaw;
      // Dark inside, and darker the farther in
      const cave = new THREE.SphereGeometry(1, 26, 16), v = cave.attributes.position, C = []; for (let i = 0; i < v.count; i++) { const k = smooth(0.2, 1.0, v.getZ(i)) * 0.6 + 0.02; C.push(0.09 * k, 0.062 * k, 0.045 * k); } cave.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const h = new THREE.Mesh(cave, new THREE.MeshBasicMaterial({ vertexColors: true })); h.position.set(x + s * 0.10, y + 0.05, z + c * 0.10); h.rotation.y = HOLE.yaw; h.scale.set(0.24, 0.19, 0.13); scene.add(h);
    }
    // A boulder that has split in two. What grew in the gap has had a long time for it
    { const x = X(CLEFT.x), z = Z(CLEFT.z), y = soil(x, z), g = split(5, { gap: 0.2 }), b = add(new THREE.Mesh(bare(g.rock, 0.8), Q.rock)), c = Math.cos(CLEFT.yaw), s = Math.sin(CLEFT.yaw), k = 1.9, R2 = rng(88), list = []; b.position.set(x, y - 0.10, z); b.rotation.y = CLEFT.yaw; b.scale.setScalar(k); for (const e of [-1, 1]) ph.addBox({ x: x + c * e * 0.54, z: z - s * e * 0.54, hx: 0.30, hz: 0.58, yaw: CLEFT.yaw, top: y + 0.95, bottom: y - 1, tag: 'rock' });
      const at = (u, w) => [x + u * c + w * s, z - u * s + w * c]; for (let i = 0; i < 19; i++) { const h = R2.range(0.09, 0.27) * (i < 4 ? 1.35 : 1), g1 = prism(h * R2.range(0.13, 0.19), h, R2), [px, pz] = at(R2.range(-0.13, 0.13), R2.range(-0.42, 0.40)); g1.rotateZ(R2.range(-0.55, 0.55)); g1.rotateX(R2.range(-0.5, 0.5)); g1.rotateY(R2() * TAU); g1.translate(px, y - 0.02, pz); list.push(g1); }
      const glassy = (this.glassy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.06, transparent: true, envMap: level.env, envMapIntensity: 1.5, side: THREE.DoubleSide, flatShading: true })); add(new THREE.Mesh(mergeGeometries(list), glassy)); const [lx, lz] = at(0, 0.74); this.loose = new V(lx, soil(lx, lz) + 0.035, lz); if (!this.game.pockets.has('quartz')) { const one = prism(0.034, 0.19, rng(4)); one.rotateZ(PI / 2 - 0.12); one.translate(0.09, 0, 0); this.quartz = add(new THREE.Mesh(one, glassy)); this.quartz.position.copy(this.loose); this.quartz.rotation.y = 0.7; } }
    // Grass, and what flowers here in December
    const off = (x, z) => { const u = x - wx, w = z - wz; return Math.hypot(u, w) - shore(Math.atan2(w, u)); }, open = (x, z) => { const a = x - this.slab.x, b = z - this.slab.z, c = Math.cos(SLAB.yaw), s = Math.sin(SLAB.yaw); return off(x, z) > 0.42 && warmAt(x, z) < reach(Math.atan2(z - WARM.z, x - WARM.x)) * 0.87 && (Math.abs(a * c - b * s) > SLAB.hx + 0.03 || Math.abs(a * s + b * c) > SLAB.hz + 0.03) && Math.hypot(x - X(HOLE.x) - Math.sin(HOLE.yaw) * 0.4, z - Z(HOLE.z) - Math.cos(HOLE.yaw) * 0.4) > 0.75 && Math.hypot(x - X(CLEFT.x), z - Z(CLEFT.z)) > 0.75; };
    const some = (n, most, f, need) => { const out = []; for (let i = 0; i < n * 14 && out.length < n; i++) { const a = R() * TAU, r = Math.sqrt(R()) * most, x = X(Math.cos(a) * r), z = Z(Math.sin(a) * r); if (!open(x, z) || !need(x, z)) continue; out.push({ x, y: soil(x, z) + 0.004, z, ry: R() * TAU, ...f() }); } return out; };
    const green = (g) => { g = g.clone(); const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * 0.50, c.getY(i) * 1.02, c.getZ(i) * 0.50); return g; }, blades = swayMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), 0.25, 'warmgrass');
    for (const k of [1, 2, 3]) scene.add(scatter(green(tuft(k)), blades, some(low ? 260 : 760, 7.0, () => ({ s: R.range(0.65, 1.25), sy: R.range(0.55, 1) }), (x, z) => noise2(x * 0.5 + 9, z * 0.5) > 0.30 + 0.25 * smooth(4.5, 7, warmAt(x, z))), { cast: false }));
    const bloom = swayMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), 0.2, 'warmbloom'), [gentian, star] = flowers(), F = flowerGeometries(), patchy = (o, q) => (x, z) => noise2(x * 0.7 + o, z * 0.7 + o) > q; for (const [g, n, s, q] of [[gentian, 150, [1.0, 1.5], patchy(20, 0.56)], [star, 90, [0.9, 1.35], patchy(50, 0.58)], [F.buttercup, 80, [0.4, 0.62], patchy(80, 0.54)]]) scene.add(scatter(g, bloom, some(low ? n >> 1 : n, 6.4, () => ({ s: R.range(...s) }), q), { cast: false }));
    air.uRoof.value[11].set(WARM.x, WARM.y + 9, WARM.z, 6.4);
  }
  /** Is somebody up here? There the cold does not count, see Warmth in weather.js */
  on(p) { return warmAt(p.x, p.z) < 8.4 && p.y > WARM.y - 1.2 && p.y < WARM.y + 14; }

  target(p) {
    if (p.host || this.rest > 0 || !this.on(p.pos)) return null;
    if (this.quartz && p.pos.distanceTo(this.loose) < 1.05) return { pos: this.loose, label: 'Take the crystal', range: 1.1, weight: -0.4, act: () => this.#take(p) };
    if (p.grounded && flat(p.pos, this.slab) < 1.15) return { pos: tmp.copy(this.slab).setY(this.slab.y + 0.12).clone(), label: 'Curl up on the warm rock', range: 1.3, weight: 0.1, act: () => { this.t = 0; this.from = p.pos.clone(); p.attach(this); } }; return null;
  }
  #take(p) { const G = this.game, q = this.quartz; p.yaw = Math.atan2(this.loose.x - p.pos.x, this.loose.z - p.pos.z); p.swat(); this.level.scene.remove(q); q.geometry.dispose(); this.quartz = null; G.audio.tone({ f: 2093, f1: 2085, t: 0.5, g: 0.05, wet: 1 }); G.audio.tone({ f: 3136, f1: 3130, t: 0.35, g: 0.025, wet: 1, delay: 0.05 }); G.found({ icon: 'quartz', title: 'You found a rock crystal!', text: 'It lay loose in front of a crack full of them. You can see your paw through it.', then: () => { G.keep('quartz'); G.particles.sparkle(p.pos, 24); } }); }

  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), u = smooth(0, 0.55, t), yaw = SLAB.yaw + 0.25; p.pos.lerpVectors(this.from, this.bed, u); p.pos.y += Math.sin(u * PI) * 0.1; p.yaw = t < 0.6 ? dampAngle(p.yaw, Math.atan2(this.bed.x - this.from.x, this.bed.z - this.from.z), 8, dt) : dampAngle(p.yaw, yaw, 4, dt); p.pose = t < 0.55 ? 'walk' : t < 1.8 ? 'stand' : t < 6 ? 'loaf' : 'sleep'; p.hostSpeed = t < 0.55 ? 0.8 : t < 1.8 ? 0.4 : 0; p.happy = Math.max(p.happy || 0, 1); p.model.purr = damp(p.model.purr || 0, t > 2.5 ? 1 : 0, 2, dt); if (was < 0.5 && t >= 0.5) this.game.audio.rustle(0.05);
    if ((t > 0.8 && (input.hit('jump') || input.hit('act'))) || (t > 1.2 && mv.mag > 0.5)) { const a = SLAB.yaw + PI / 2 + 1.2; p.vel.set(Math.sin(a) * 1.6, 2.2, Math.cos(a) * 1.6); return false; } return true;
  }
  released(p) { p.model.purr = 0; this.rest = 0.7; }

  // ---- The marmots
  #whistle(g) { const A = this.game.audio; for (const d of [0, 0.34]) A.tone({ f: 2950, f1: 2480, t: 0.17, g: 0.05 * g, a: 0.006, wet: 1, delay: d }); }
  /** What frightens them: something big that comes down out of the sky, and a cat in a hurry. */
  #scared(dt, p) {
    const c = this.level.corn, big = p.host && p.host === c, here = this.on(p.pos), fuss = here && ((big && (p.speed > 1 || c.air)) || (!p.host && p.speed > 3.6)); this.fright = fuss ? Math.max(this.fright, 5) : Math.max(0, this.fright - dt); if (fuss && !this.fled) { this.fled = true; this.#whistle(smooth(30, 4, p.pos.distanceTo(this.mouth))); const k = this.folk[0]; if (k.state !== 'in') { k.state = 'watch'; k.t = 1.1; } } if (!this.fright) this.fled = false;
  }
  #mungg(dt, k, p) {
    const m = k.m, H = (x, z) => { const a = x - this.slab.x, b = z - this.slab.z, c = Math.cos(SLAB.yaw), s = Math.sin(SLAB.yaw), y = soil(x, z); return Math.abs(a * c - b * s) < SLAB.hx - 0.04 && Math.abs(a * s + b * c) < SLAB.hz - 0.04 ? this.slab.y : y; }, sees = p.pos.distanceTo(k.pos); let pose = 'stand', look = null, want = 0, to = null; k.t -= dt;
    const cosy = k.i === 2 && p.host === this && this.t > 7, go = (q, v, then) => { const d = flat(k.pos, q); if (d < 0.07) { then(); return; } to = Math.atan2(q.x - k.pos.x, q.z - k.pos.z); want = Math.min(v, 0.35 + d * 3); };
    if (this.fright && !['in', 'watch', 'down', 'home'].includes(k.state)) k.state = 'home';
    if (k.state === 'in') { if (this.fright || k.t > 0) return m.group.visible = false; k.state = 'peep'; k.t = 2.4 + k.i * 0.8; k.pos.copy(this.deep); k.yaw = HOLE.yaw; k.y = soil(k.pos.x, k.pos.z); }
    if (k.state === 'peep') { /* first only its head */ tmp.lerpVectors(this.deep, this.mouth, 0.30); if (flat(k.pos, tmp) > 0.05) { to = HOLE.yaw; want = 0.4; } look = p.pos; if (k.t < 0) k.state = 'out'; }
    else if (k.state === 'out') go(this.mouth, 0.9, () => { k.state = 'go'; });
    else if (k.state === 'go') { const q = cosy ? this.snug : k.spot; go(q, 0.8, () => { k.state = cosy ? 'cosy' : 'lie'; k.t = rnd(4, 9); k.nap = Math.random() < 0.5; }); }
    else if (k.state === 'watch') { pose = 'up'; look = p.pos; if (k.t < 0) k.state = 'home'; }
    else if (k.state === 'home') go(this.mouth, 2.4, () => { k.state = 'down'; });
    else if (k.state === 'down') go(this.deep, 1.6, () => { k.state = 'in'; k.t = 3 + k.i * 1.6; });
    else if (k.state === 'cosy') { pose = k.t > 2 ? 'flat' : 'sleep'; k.yaw = dampAngle(k.yaw, SLAB.yaw - 0.75, 3, dt); if (p.host !== this) { k.state = 'go'; } else if (!this.met && this.t > 11) { this.met = true; if (!this.game.noted('alps_mungg')) { this.game.note('alps_mungg'); this.game.treat(5, 'Room for everybody', tmp.copy(this.slab).setY(this.slab.y + 0.5).clone()); } } }
    else { /* in the sun. Now and then one of them sits up and looks round */ if (k.t < 0) { k.up = !k.up && Math.random() < 0.6; k.nap = !k.up && Math.random() < 0.55; k.t = k.up ? rnd(2.5, 5) : rnd(6, 14); } pose = k.up ? 'up' : k.nap && sees > 1.4 ? 'sleep' : 'flat'; look = sees < 7 && !k.nap ? p.pos : null; k.yaw = dampAngle(k.yaw, k.yaw0, 2, dt); if (cosy) k.state = 'go'; }
    k.v = damp(k.v, to == null ? 0 : want, 8, dt); if (to != null) { k.yaw = dampAngle(k.yaw, to, 9, dt); const turn = Math.max(0.1, Math.cos(wrapAngle(to - k.yaw))); k.pos.x += Math.sin(k.yaw) * k.v * turn * dt; k.pos.z += Math.cos(k.yaw) * k.v * turn * dt; }
    k.y = damp(k.y, H(k.pos.x, k.pos.z), 12, dt); m.group.visible = true; m.group.position.set(k.pos.x, k.y, k.pos.z); m.group.rotation.y = k.yaw; m.update(dt, { speed: k.v / k.size, pose, look: look ? tmp.copy(look).setY(look.y + 0.2) : null });
  }

  update(dt) {
    if (this.rest > 0) this.rest -= dt; const p = this.cat, C = this.game.camera.position, far = Math.min(flat(C, this.top), flat(p.pos, this.top)); if (this.level.cave.k > 0.5) return;
    // From far away it is a thin white thread over the rock
    if (far < 190) { this.steam += dt * (3.5 + 3 * this.level.weather.amount); const P = this.game.particles, w = this.level.weather.wind; while (this.steam > 1) { this.steam--; const a = Math.random() * TAU, r = shore(a) * Math.sqrt(Math.random()) * 0.85; P.emit({ x: this.pond.x + Math.cos(a) * r, y: this.pond.y + 0.08, z: this.pond.z + Math.sin(a) * r, vx: rnd(-0.04, 0.12) + w * 1.6, vy: rnd(0.28, 0.5), vz: rnd(-0.05, 0.08) + w * 0.7, life: rnd(3.5, 6), size: 0.16, grow: 0.30, r: 0.94, gr: 0.97, b: 1.02, a: far > 25 ? 0.16 : 0.085 }); } }
    if (far > 95) { for (const k of this.folk) k.m.group.visible = false; return; } this.#scared(dt, p); for (const k of this.folk) this.#mungg(dt, k, p);
  }
}
