import * as THREE from 'three';
import { clamp, damp, dampAngle, noise2, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';
import { DECK } from './plan.js';
import { place } from './furnish.js';
import PLAN from './garden.json';

// The bed in which nothing grows yet. Its soil is raked, and it is the only one in the garden where a cat may dig: the earth flies, a hole stays with a heap behind it, and so do the prints of all paws.
// How high the soil lies is a picture of its own (red: meters, green: how freshly it was turned), 2.4 mm to a dot. The shader of the garden lifts the flat sheet of garden.py by it. Hana's earthworms live in here as well. Nothing ever happens to them.

const V = THREE.Vector3, PI = Math.PI, a = new V(), b = new V(), M = new THREE.Matrix4(), rnd = (l, h) => l + (h - l) * Math.random(), Y = DECK.garden.y;
const BOX_ = PLAN.things.find((o) => o.id === 'soft'), W = BOX_.size[0] - 0.07, D = BOX_.size[2] - 0.07, BASE = BOX_.size[1] - 0.032, AT = place(BOX_.on, 'garden'), YAW = AT.yaw, S = Math.sin(YAW), C = Math.cos(YAW); // told from the middle of the bed: x along the wall, z away from the shaft
export const BED = { ...BOX_, wide: W, deep: D, high: BASE };
export const world = (x, y, z, out = new V()) => out.set(AT.x + C * x + S * z, Y + y, AT.z - S * x + C * z), local = (p, out) => { const x = p.x - AT.x, z = p.z - AT.z; return out.set(C * x - S * z, p.y - Y, S * x + C * z); };
const NX = 1024, NZ = 512, SX = NX / W, SZ = NZ / D, SPADE = [0.94, 0.25], DEEP = -0.095, HEAP = 0.066;
const SAY = { dig: ['You\u2019ve got soil on your nose. That bed\u2019s all yours, nothing\u2019s planted there yet.', 'Did you dig that hole? Good, I\u2019ve been meaning to do something with that bed for weeks.'], worm: ['Did you meet one of my earthworms? They do most of the work in here.', 'There are earthworms in that bed. I brought the first ones on board in a lunch box.'] };
export const CARD = () => ({ id: 'dig', name: 'The empty bed', hint: 'Dig in the empty bed. It\u2019s behind the apple tree in the garden, at the outer wall, with a small spade in it', cap: 2, got: 0 });

/** What stops her there (set by garden.js), and the picture */
export const bed = { box: null }; const PIC = { value: null };
/** The soil of this bed in the shader of the garden: where it is lifted, which way it leans, and that it is darker where it was turned */
export function turned(m) {
  Object.assign(m.uniforms, { uDig: PIC, uBed: { value: new THREE.Vector4(AT.x, AT.z, S, C) } }); const box = `vec2(${W.toFixed(3)}, ${D.toFixed(3)})`;
  m.vertexShader = m.vertexShader.replace('void main(){', 'uniform sampler2D uDig; uniform vec4 uBed; varying vec2 vDig;\nvoid main(){').replace('vN = normal;', `vN = normal; vDig = vec2(-9.); { vec2 d = vP.xz - uBed.xy, q = vec2(uBed.w*d.x - uBed.z*d.y, uBed.z*d.x + uBed.w*d.y)/${box}; if (max(abs(q.x), abs(q.y)) < .502 && abs(vP.y - ${(Y + BASE).toFixed(3)}) < .03) { vDig = q + .5; vP.y += textureLod(uDig, vDig, 0.).r; } }`);
  m.fragmentShader = m.fragmentShader.replace('void main(){', 'uniform sampler2D uDig; uniform vec4 uBed; varying vec2 vDig;\nvoid main(){').replace('vec3 N = normalize(vN);', `vec3 N = normalize(vN); float sDug = 0., sLow = 0.; if (vDig.x > -.5) { vec2 e = vec2(${(1 / NX).toFixed(6)}, ${(1 / NZ).toFixed(6)})*1.3; vec4 h = vec4(texture2D(uDig, vDig + vec2(e.x, 0.)).r, texture2D(uDig, vDig - vec2(e.x, 0.)).r, texture2D(uDig, vDig + vec2(0., e.y)).r, texture2D(uDig, vDig - vec2(0., e.y)).r); vec2 g = vec2(h.x - h.y, h.z - h.w)/(2.*e*${box})*(1. - smoothstep(3., 9., dist)); N = normalize(vec3(-(uBed.w*g.x + uBed.z*g.y), 1., uBed.z*g.x - uBed.w*g.y)); vec4 q = texture2D(uDig, vDig); sDug = q.g; vec2 o = vec2(.024)/${box}, i = o*.42; // what is lower than the soil around it gets less light
    float m = (texture2D(uDig, vDig + o).r + texture2D(uDig, vDig - o).r + texture2D(uDig, vDig + vec2(o.x, -o.y)).r + texture2D(uDig, vDig - vec2(o.x, -o.y)).r)*.25 - q.r, c = (texture2D(uDig, vDig + vec2(i.x, 0.)).r + texture2D(uDig, vDig - vec2(i.x, 0.)).r + texture2D(uDig, vDig + vec2(0., i.y)).r + texture2D(uDig, vDig - vec2(0., i.y)).r)*.25 - q.r; sLow = clamp(m*34. + c*60., -.35, .62) + .42*(1. - smoothstep(-.085, -.005, q.r)); }`)
    .replace('vec3 n = N;', 'al *= mix(vec3(1.), vec3(.50, .45, .42), min(sDug, 1.))*clamp(1. - sLow, .16, 1.35); vec3 n = N;'); return m;
}

const N_CLODS = 110;
export class Soil extends Toy {
  constructor(level) { super(level, 'dig'); this.done = this.game.noted('dig_done'); this.exit = 'Stop'; this.stands = true; this.rest = 0; this.n = 0; this.tells = []; this.head = new V(); this.view = null; this.wait = 0; }
  /** The raked soil: low at the boards, with the furrows of a rake, and here and there a lump. In steps, because she may be playing meanwhile */
  async lay(rest) {
    const H = (this.H = new Float32Array(NX * NZ)), T = (this.T = new Uint16Array(NX * NZ * 2)); for (let j = 0; j < NZ; j++) { if (j % 32 === 0) await rest(); const z = (j + 0.5) / SZ; for (let i = 0; i < NX; i++) H[j * NX + i] = this.#raked((i + 0.5) / SX, z); }
    this.R = H.slice(); await rest(); for (let i = 0; i < H.length; i++) T[i * 2] = THREE.DataUtils.toHalfFloat(H[i]); const t = (PIC.value = new THREE.DataTexture(T, NX, NZ, THREE.RGFormat, THREE.HalfFloatType)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; this.game.renderer.initTexture(t); await rest();
  }
  #raked(x, z) { const e = Math.min(x, z, W - x, D - z), l = noise2(x * 5.1, z * 5.1), s = noise2(x * 27, z * 27), g = noise2(x * 83 + 7, z * 83); return 0.013 + 0.012 * (1 - Math.exp(-e / 0.17)) + 0.0075 * Math.cos((x + 0.05 * l + 0.012 * s) * 2 * PI / 0.082) * smooth(0.02, 0.1, e) * (0.55 + 0.45 * l) + 0.010 * (l - 0.5) + 0.0055 * (s - 0.5) + 0.0032 * (g - 0.5); }
  /** How high the soil is at a place in the bed, over the deck */
  high(x, z) { const i = clamp(Math.floor((x + W / 2) * SX), 0, NX - 1), j = clamp(Math.floor((z + D / 2) * SZ), 0, NZ - 1); return BASE + this.H[j * NX + i]; }
  /** Goes over all dots within r of (x, z). f(along, across, height, turned) gives the new height and leaves in this.g how turned it is; along is the way yaw looks */
  #stamp(x, z, r, yaw, f) {
    const { H, T } = this, X = x + W / 2, Z = z + D / 2, i0 = Math.max(0, Math.floor((X - r) * SX)), i1 = Math.min(NX - 1, Math.ceil((X + r) * SX)), j0 = Math.max(0, Math.floor((Z - r) * SZ)), j1 = Math.min(NZ - 1, Math.ceil((Z + r) * SZ)), s = Math.sin(yaw), c = Math.cos(yaw), half = THREE.DataUtils.toHalfFloat;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = (i + 0.5) / SX, pz = (j + 0.5) / SZ, dx = px - X, dz = pz - Z, k = j * NX + i, e = smooth(0.004, 0.05, Math.min(px, pz, W - px, D - pz)), old = H[k]; this.g = THREE.DataUtils.fromHalfFloat(T[k * 2 + 1]); const h = clamp(f(dx * s + dz * c, dx * c - dz * s, old), DEEP, HEAP); H[k] = old + (h - old) * e; T[k * 2] = half(H[k]); T[k * 2 + 1] = half(clamp(this.g)); } this.fresh = true;
  }
  /** One paw takes some of it away: long and narrow, toward her, and with a crumbly edge */
  #scoop(x, z, yaw, deep) { this.#stamp(x, z, 0.19, yaw, (u, v, h) => { const k = Math.exp(-((u / 0.078) ** 2) - (v / 0.044) ** 2), n = Math.random() - 0.5; this.g = Math.max(this.g, k * 1.25); return h - deep * k + n * 0.0045 * smooth(0.08, 0.4, k); }); }
  #heap(x, z, r, much) { this.#stamp(x, z, r * 2, 0, (u, v, h) => { const k = Math.exp(-(u * u + v * v) / (r * r)); this.g = Math.max(this.g, k * 0.9); return h + much * k * (0.7 + 0.6 * Math.random()); }); }
  /** The print of a paw, `w` as wide as half a paw: a pad and four toes, and a small rim around it. So trodden soil does not get lower and lower */
  dent(x, z, w = 0.02, l = w, yaw = 0, deep = 1) {
    local(a.set(x, Y, z), b); const X = b.x, Z = b.z; if (!this.H || Math.abs(X) > W / 2 - 0.02 || Math.abs(Z) > D / 2 - 0.02) return; const r = Math.min(w, 0.036), way = yaw - YAW, q = (this.high(X, Z) + this.high(X + 0.02, Z + 0.02) + this.high(X - 0.02, Z - 0.02) + this.high(X - 0.02, Z + 0.02)) / 4 - BASE; const hole = (u, v) => { let d = 1 - Math.hypot((u + 0.18 * r) / (0.62 * r), v / (0.78 * r)); for (const [f, s, e] of [[0.72, -0.62, 0.30], [0.98, -0.22, 0.33], [0.98, 0.22, 0.33], [0.72, 0.62, 0.30]]) d = Math.max(d, 1 - Math.hypot((u - f * r) / (e * r * 1.15), (v - s * r) / (e * r * 0.85))); return d; };
    this.#stamp(X, Z, r * 2, way, (u, v, h) => { const d = hole(u, v), k = smooth(-0.05, 0.5, d), rim = smooth(-0.7, -0.15, d) * (1 - k); this.g = Math.max(this.g, 0.45 * k); return h + (q - 0.0150 * Math.min(deep, 1) - h) * k * 0.92 + 0.0028 * rim; });
  }

  /** They come with the garden, see garden.js */
  join(group) {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); a.multiplyScalar(0.72 + 0.5 * noise2(a.x * 1.7 + 3.1 * a.y + 9, a.z * 1.7 + 5)); p.setXYZ(i, a.x, a.y, a.z); } g.computeVertexNormals();
    const m = (this.m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x8d6f56, roughness: 1, envMapIntensity: 0.2 }), N_CLODS)); m.name = 'crumbs'; m.frustumCulled = false; m.userData.noWall = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.boundingSphere = new THREE.Sphere(world(0, 0.4, 0), 3); this.clods = Array.from({ length: N_CLODS }, () => ({ p: new V(), v: new V(), q: new THREE.Quaternion().random(), w: new V().randomDirection(), r: 0, on: 0, t: 0 })); M.makeScale(0, 0, 0); for (let i = 0; i < N_CLODS; i++) m.setMatrixAt(i, M); m.count = 0; this.i = 0;
    // The earthworm: rings of six corners along a way through the soil, set anew in every picture
    const n = 26, k = 7, w = new THREE.BufferGeometry(), I = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < k; j++) { const c = i * k + j, d = i * k + ((j + 1) % k); I.push(c, c + k, d, d, c + k, d + k); } w.setIndex(I); w.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * k * 3), 3).setUsage(THREE.DynamicDrawUsage)); w.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * k * 3).fill(0.577), 3).setUsage(THREE.DynamicDrawUsage)); const col = new Float32Array(n * k * 3); for (let i = 0; i < n * k; i++) { const u = Math.floor(i / k) / (n - 1), s = u > 0.62 && u < 0.76 ? 1.35 : 1, c = Math.floor(i / k) % 2 ? 1 : 0.86; col.set([0.70 * s * c, 0.36 * s * c, 0.29 * s * c], i * 3); } w.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const o = (this.worm = new THREE.Mesh(w, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, envMapIntensity: 0.7 }))); o.name = 'earthworm'; o.frustumCulled = false; o.visible = false; o.userData.noWall = true; o.rings = [n, k]; group.add(m, o); this.on = true; if (bed.box) this.flat = bed.box.t0; this.level.trail ||= this; // the buddies ask for this before they leave a print, see follower.js
  }

  // ---- Digging
  /** Where she would stand and where the hole would be: in front of her if there is room, or as near to that as can be */
  #spot(p) {
    const q = local(p.pos, a), X = clamp(q.x, -W / 2 + 0.16, W / 2 - 0.16), Z = clamp(q.z, -D / 2 + 0.16, D / 2 - 0.16), yaw = p.yaw - YAW, inside = Math.abs(q.x) < W / 2 && Math.abs(q.z) < D / 2; for (const k of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5, PI]) { const y = yaw + k, x = X + Math.sin(y) * 0.36, z = Z + Math.cos(y) * 0.36; if (Math.abs(x) > W / 2 - 0.15 || Math.abs(z) > D / 2 - 0.15 || this.keeps?.(x) || Math.hypot(x - SPADE[0], z - SPADE[1]) < 0.26 || Math.hypot(X - SPADE[0], Z - SPADE[1]) < 0.2) continue; return { X, Z, x, z, yaw: y, inside }; } return null;
  }
  target(p) {
    if (p.host || !this.on || this.rest > 0 || !p.grounded || this.level.drift.phase !== 'way' || this.level.farewell?.on) return null; const q = local(p.pos, a); if (Math.abs(q.x) > W / 2 + 0.55 || Math.abs(q.z) > D / 2 + 0.55 || Math.abs(q.y - BASE) > 0.45) return null;
    const s = this.#spot(p); return s && { pos: world(s.x, BASE, s.z, (this.at ||= new V())), label: s.inside ? 'Dig here' : 'Dig in the empty bed', range: 1.6, weight: 0.1, act: () => this.start(p, s) };
  }
  start(p, s) { this.s = s; this.t = 0; this.paws = 0; this.side = 1; this.from = p.pos.clone(); this.to = world(s.X, 0, s.Z); this.hop = s.inside ? 0 : 0.42; this.game.hud.hush(); p.attach(this); if (this.hop) this.game.audio.jump(); }
  control(dt, p, input, mv) {
    const s = this.s, A = this.game.audio, go = this.hop || 0.2, t = (this.t += dt), u = smooth(0, go, t), dig = t - go - 0.05; this.to.y = Y + this.high(s.X, s.Z) - 0.012; p.pos.lerpVectors(this.from, this.to, u); if (this.hop) p.pos.y += Math.sin(u * PI) * 0.16; p.yaw = dampAngle(p.yaw, s.yaw + YAW, 13, dt); p.hostSpeed = 0; p.pose = this.hop && u < 1 ? 'rise' : 'stalk'; (p.gaze ||= new V()).copy(this.crawl && dig > 1.6 ? this.head : world(s.x, BASE - 0.02, s.z, a)); if (dig < 0) return true;
    // One paw after the other. What it takes away flies out behind her, and most of it ends up as a heap there
    if (dig < 2.1 && (this.paws -= dt) < 0) {
      this.paws = 0.15; this.side *= -1; p.model.startSwat(); const S_ = Math.sin(s.yaw), C_ = Math.cos(s.yaw), o = this.side * rnd(0.018, 0.05), f = rnd(-0.05, 0.06), x = s.x + S_ * f + C_ * o, z = s.z + C_ * f - S_ * o; this.#scoop(x, z, s.yaw + rnd(-0.25, 0.25), 0.020); for (let i = 0; i < 2; i++) { const r = rnd(0.36, 0.60), w = rnd(-0.13, 0.13) + rnd(-0.06, 0.06); this.#heap(s.x - S_ * (r + 0.1) + C_ * w, s.z - C_ * (r + 0.1) - S_ * w, rnd(0.024, 0.050), 0.014); } if (Math.random() < 0.6) this.#heap(s.x + C_ * this.side * rnd(0.10, 0.14), s.z - S_ * this.side * rnd(0.11, 0.16), 0.026, 0.011);
      A.hiss({ f0: 620 + Math.random() * 420, f1: 300, t: 0.13, g: 0.13, q: 0.7 }); A.hiss({ f0: 2600, f1: 1500, t: 0.05, g: 0.025, q: 0.8 }); for (let i = 0; i < 6; i++) this.#throw(world(x, BASE + 0.03, z, a), s.yaw + YAW + PI + rnd(-0.45, 0.45), rnd(0.9, 2.3), rnd(0.9, 1.9));
    }
    if (dig > 1.0 && !this.found) { this.found = true; this.n++; if (this.n % 4 === 2) this.#wake(s); }
    if (dig > 2.1 && !this.paid) { this.paid = true; if (!this.done) { this.done = true; this.game.note('dig_done'); this.earn(2, 'The best soil on board', world(s.x, BASE + 0.3, s.z, a)); } this.#tell('dig'); }
    if (mv.mag < 0.2) this.open = true; const stays = this.crawl && this.crawl.t < 9; if (stays && dig > 1.9) this.#nears(dt); return !(dig > 0.3 && (input.hit('jump') || (this.open && mv.mag > 0.4))) && (dig < 2.5 || stays); // if somebody has turned up in the hole, she looks at it for a moment
  }
  /** What Hana will say about it when she comes near, each of them once */
  #tell(k) { if (!this.game.noted('told_' + k) && !this.tells.includes(k)) this.tells[k === 'dig' ? 'unshift' : 'push'](k); }
  released(p) { p.gaze = null; this.view = null; this.rest = 0.25; this.found = this.paid = this.open = false; p.vel.set(0, 0, 0); }

  // ---- What flies
  #throw(p, yaw, v, up) { const o = this.clods[this.i]; this.i = (this.i + 1) % N_CLODS; o.p.copy(p); o.v.set(Math.sin(yaw) * v, up, Math.cos(yaw) * v); o.r = 0.0022 + 0.0062 * Math.random() ** 2.6; o.on = 1; o.t = 0; o.w.randomDirection(); this.m.count = Math.max(this.m.count, this.i || N_CLODS); }
  #crumbs(dt) {
    const g = this.level.drift.weight, ph = this.level.physics, turn = (this.turn ||= new THREE.Quaternion()); let moved = false; this.clods.forEach((o, i) => {
      if (!o.on) return; o.t += dt; if (o.on === 2) { if (g > 0.5) return; o.on = 3; o.v.set(rnd(-0.1, 0.1), rnd(0.08, 0.3), rnd(-0.1, 0.1)); o.t = 0; } /* without weight they rise, and the air takes them along to the grilles */ moved = true; if (o.on === 1) o.v.y -= 9.8 * g * dt; o.p.addScaledVector(o.v, dt); o.q.premultiply(turn.setFromAxisAngle(o.w, (o.on === 1 ? 9 : 0.8) * dt)); let r = o.r; if (o.on === 3) { r *= clamp(1 - o.t / 4); if (o.t > 4) o.on = 0; }
      else { local(o.p, b); const inside = Math.abs(b.x) < W / 2 && Math.abs(b.z) < D / 2, y = inside ? Y + this.high(b.x, b.z) : ph.ground(o.p.x, o.p.z, o.p.y + 0.06).y; if (o.p.y < y + r * 0.4) { o.p.y = y + r * 0.4; if (o.v.y < -0.7 && !inside) { o.v.y *= -0.22; o.v.x *= 0.5; o.v.z *= 0.5; } else { o.on = 2; o.v.set(0, 0, 0); } } else if (o.t > 5) o.on = 3; } M.compose(o.p, o.q, b.setScalar(Math.max(r, 1e-6))); this.m.setMatrixAt(i, M); }); if (moved) this.m.instanceMatrix.needsUpdate = true;
  }

  // ---- Who lives in it
  /** The view for that: over the hole, from the side where there is no wall */
  #close() { const c = this.crawl; return { look: world(c.x + Math.sin(c.yaw) * 0.13, BASE + 0.07, c.z + Math.cos(c.yaw) * 0.13), yaw: c.from + YAW, pitch: 0.66, dist: 1.0, fov: 38, dip: 0, soft: true }; }
  /** And how the camera gets there: from where it is now, without haste. Or it would jump, because a view of its own counts at once */
  #nears(dt) { const R = this.game.rig, to = (this.near_ = this.view ? this.near_ : { ...this.#close(), t: 0, at: R.focus.clone(), far: R.dist }), k = smooth(0, 1.5, (to.t += dt)); this.view ||= { ...to, look: new V() }; this.view.look.lerpVectors(to.at, to.look, k); this.view.dist = to.far + (to.dist - to.far) * k; }
  /** It has been woken up. It comes out of the hole, looks for another place, and goes back in there */
  #wake(s) {
    // It goes to the side from which one looks at it, away from her nose, and stays in the bed
    const from = [1.75, -1.75, 2.2, -2.2, 1.3, -1.3].map((k) => [Math.cos(s.yaw + k) + (Math.abs(k) - 1.75) * 0.1, k]).sort((k, l) => k[0] - l[0])[0][1], ok = (w) => Math.abs(s.x + Math.sin(w) * 0.42) < W / 2 - 0.05 && Math.abs(s.z + Math.cos(w) * 0.42) < D / 2 - 0.05, way = [0.75, 1.1, 0.4, 1.5, 0, 1.9, -0.6, -1.2, 2.4, PI].map((k) => s.yaw + k * Math.sign(from)).find(ok) ?? s.yaw + PI; this.crawl = { t: 0, x: s.x, z: s.z, yaw: way, from: s.yaw + from, s: 0 }; this.worm.visible = true; this.game.note('dig_worm'); this.#tell('worm'); }
  #crawls(dt) {
    const c = this.crawl, o = this.worm, [n, k] = o.rings, P = o.geometry.attributes.position, N = o.geometry.attributes.normal, L = 0.125, OUT = 0.27, p = local(this.cat.pos, b), near = !this.cat.host && Math.hypot(p.x - c.x, p.z - c.z) < 0.3; c.t += dt; const beat = 0.55 + 0.45 * Math.sin(c.t * 5.2); c.s += dt * (near ? 0.14 : 0.074) * beat; if (c.s > OUT + L + 0.06 || this.level.drift.weight < 0.5) { this.crawl = null; o.visible = false; return; }
    /** Its way: up out of the ground, in soft bends across it, and down again */
    const at = (s, out) => { const w = 0.016 * Math.sin(s * 42) * smooth(0, 0.05, s), sn = Math.sin(c.yaw), cs = Math.cos(c.yaw), x = c.x + sn * s + cs * w, z = c.z + cs * s - sn * w, up = s < 0 ? s * 1.6 : s > OUT ? (OUT - s) * 1.6 : 0; return world(x, this.high(x, z) + 0.0022 + up, z, out); }; const q = (this.q3 ||= [new V(), new V(), new V(), new V(), new V()]), [f, g, e, x, y] = q;
    for (let i = 0; i < n; i++) { const u = i / (n - 1), s = c.s - L * (1 - u); at(s, f); at(s + 0.004, g); e.copy(g).sub(f).normalize(); x.crossVectors(e, y.set(0, 1, 0)).normalize(); y.crossVectors(x, e); const r = 0.0044 * Math.min(1, 0.35 + 5 * Math.min(u, 1 - u)) * (1 + 0.16 * Math.sin(u * 17 - c.t * 9)) * (u > 0.62 && u < 0.76 ? 1.16 : 1) * (i === 0 || i === n - 1 ? 0.2 : 1); for (let j = 0; j < k; j++) { const w = (j / k) * 2 * PI, X = Math.cos(w), Z = Math.sin(w), d = i * k + j; N.setXYZ(d, x.x * X + y.x * Z, x.y * X + y.y * Z, x.z * X + y.z * Z); P.setXYZ(d, f.x + N.getX(d) * r, f.y + N.getY(d) * r, f.z + N.getZ(d) * r); } } P.needsUpdate = N.needsUpdate = true; this.head.copy(f);
  }

  /** Where the cat puts her paws in the soft soil something stays of it */
  #prints(p) {
    this.paws4 ||= ['fFootL', 'fFootR', 'hFootL', 'hFootR'].map((n) => ({ b: p.model.bones[n], h: n[0] === 'h', at: new V(), last: new V(1e6, 0, 0) })); p.model.group.updateMatrixWorld(true);
    for (const k of this.paws4) { k.b.localToWorld(k.at.set(0, k.h ? -0.085 : -0.042, 0.02)); const h = k.at.y - p.pos.y, d = k.at.distanceTo(k.last), land = h < 0.052 && !k.down; if (h > 0.062) k.down = false; else if (h < 0.052) k.down = true; if (k.down && d > (land ? 0.09 : 0.4)) { k.last.copy(k.at); this.dent(k.at.x + Math.sin(p.yaw) * 0.015, k.at.z + Math.cos(p.yaw) * 0.015, 0.024, 0.024, p.yaw, 1); } }
  }
  update(dt) {
    if (!this.on) return; this.rest -= dt; const L = this.level, p = this.cat, C_ = L.crew, H = C_.hana, q = local(p.pos, a), over = Math.abs(q.x) < W / 2 + 0.05 && Math.abs(q.z) < D / 2 + 0.05 && Math.abs(q.y - BASE) < 0.6;
    // She stands on the soil as it is, in the hole and on the heap
    if (bed.box) { const on = over && L.drift.weight > 0.9 ? Y + (this.high(q.x, q.z) + this.high(q.x + 0.09, q.z) + this.high(q.x - 0.09, q.z) + this.high(q.x, q.z + 0.09) + this.high(q.x, q.z - 0.09)) / 5 - 0.010 : this.flat; bed.box.t0 = damp(bed.box.t0, on, 9, dt); } if (over && p.grounded && !p.host && L.drift.weight > 0.9) this.#prints(p);
    if (this.fresh && (this.wait -= dt) <= 0) { this.wait = 0.05; this.fresh = false; PIC.value.needsUpdate = true; } if (this.crawl) this.#crawls(dt); this.#crumbs(dt);
    // When she comes by again, Hana has seen where she has been
    if (this.tells.length && H && H.near < 6.5 && C_.free && !p.host && this.game.noted('met_hana') && (this.gap = (this.gap || 0) - dt) <= 0) { const k = this.tells.shift(); this.gap = 14; this.game.note('told_' + k); C_.remark('hana', SAY[k][C_.grave ? 1 : 0]); }
  }
  markers() { return this.done || !this.on ? [] : [this.level.lead(world(0, 0.6, 0), 'The empty bed behind the apple tree, with a small spade in it')]; }
}
