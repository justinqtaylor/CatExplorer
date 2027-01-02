import * as THREE from 'three';
import { clamp, damp, lerp, rng, smooth, TAU } from '../../../core/util.js';
import { makeOrb } from '../../../entities/orb.js';
import { LAMP, lamp } from '../../../world/lamp.js';
import { groundMaterial, edge, noise } from './ground.js';
import { Crowd, fetchAll, skin } from './stock.js';
import { plantSkin, SHAPES } from './plants.js';
import { pace, rest } from './pace.js';
import { piece } from './reef.js';
import { U, wet } from './water.js';
import { Animals, LIVE } from './deeplife.js';
import { Lure } from './lure.js';
import { Tern3 } from './tern3.js';

// Below the edge of the reef. At about 36 meters the light is gone, and without a lamp of her own she cannot go on. With the orb from the caverns of the small world (entities/orb.js) she can: it goes round her bubble, and what it shines on has its colors back.
// Down there is a floor of pale mud, and on it and above it those who live in the dark: deeplife.js. The fish without a light: lure.js. What should not be there: tern3.js.
// None of it is fetched before somebody comes down here who has the orb.

const V3 = THREE.Vector3, a = new V3(), b = new V3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new V3(0, 1, 0);
/** How deep she gets without a light, and from where on it counts as deep */
export const DARK = -36, DEEP = -43;
/** The mud at the foot of the wall. It falls away slowly, out to sea */
export const floorAt = (x, z) => -66.5 - 0.085 * clamp(edge(x) - 8 - z, 0, 70) + 1.5 * noise(x * 0.045, z * 0.045, 11) + 0.42 * noise(x * 0.16, z * 0.16, 4) + 0.10 * noise(x * 0.6, z * 0.6, 2);
const OUT = 66, WIDE = 78;

export class Deep {
  constructor(dive) {
    this.dive = dive; this.game = dive.game; this.on = this.ready = false; this.pos = new V3(); this.lag = new V3(); this.a = this.t = this.k = this.say = this.tone = 0; this.rocks = []; this.seen = {}; this.group = new THREE.Group(); this.group.visible = false; dive.scene.add(this.group);
    this.orb = makeOrb(); this.orb.visible = false; dive.scene.add(this.orb);
  }
  /** Is the orb burning? */
  get lit() { const G = this.game; return !!G.orb?.on && G.pockets.has('orb'); }
  /** Is she down there, where it is dark? */
  get down() { return this.dive.on && this.dive.float.c.y < DEEP; }

  // ---- It is made while she is still up at the reef, in small pieces
  load() { return (this.making ||= this.#make().catch((e) => { this.making = null; console.warn(e); })); }
  async #make() {
    const D = this.dive, Q = D.Q, F = D.files, g = this.group, T = await fetchAll(LIVE); this.ground(g, F, Q); await rest(); for (const k of Object.values(T)) { await rest(); this.game.renderer.initTexture(k.map); this.game.renderer.initTexture(k.relief); }
    await this.#grow(g, F, Q); await rest(); this.animals = new Animals(this, T, Q); await rest(); this.lure = new Lure(this, T, Q); await rest(); this.tern = new Tern3(this); await this.tern.load(); await rest(); await D.warm(g); this.ready = true;
  }
  ground(g, F, Q) {
    const nx = Q ? 190 : 110, nz = Q ? 130 : 80, w = nx + 1, P = new Float32Array(w * (nz + 1) * 3), C = new Uint8Array(w * (nz + 1) * 4), ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx * 2 - 1) * (WIDE + 24), z = edge(x) + 2 - (j / nz) * (OUT + 34), o = j * w + i; P.set([x, floorAt(x, z), z], o * 3); const h = noise(x * 0.3, z * 0.3, 5); C.set([0, Math.round((0.47 + 0.10 * h) * 255), Math.round((noise(x * 0.1, z * 0.1) * 0.5 + 0.5) * 255), 0], o * 4); if (i < nx && j < nz) ix.push(o, o + 1, o + w, o + 1, o + w + 1, o + w); }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(P, 3)); s.setAttribute('aG', new THREE.BufferAttribute(C, 4, true)); s.setIndex(ix); s.computeVertexNormals(); const m = new THREE.Mesh(s, groundMaterial(F.ground)); m.receiveShadow = true; g.add(m);
  }
  /** Blocks that have come down from the wall, and what grows in the dark: sea lilies, and corals that need no sun and are pale for it */
  async #grow(g, F, Q) {
    const R = rng(91), D = this.dive, T = D.things, put = { reefa: [], reefb: [], reefc: [] }, tint = { reefa: [], reefb: [], reefc: [] }, C = THREE.Color, clear = (x, z, r) => (r > 0.6 ? [...KEEP, ...ISO.map(([u, v]) => [u, v, 3.2])] : KEEP).every(([u, v, k]) => Math.hypot(x - u, z - edge(u) + v) > k + r), at = (near, far, r = 0.5) => { for (let i = 0; i < 30; i++) { const x = (R() * 2 - 1) * 62, z = edge(x) - near - R() ** 1.4 * (far - near); if (clear(x, z, r)) return [x, floorAt(x, z), z]; } return [60, -70, -60]; };
    for (let i = 0; i < (Q ? 64 : 34); i++) { const [x, y, z] = at(8, i % 3 ? 20 : 58, 1.5), s = R.range(0.35, i % 3 ? 1.5 : 0.8), k = ['reefa', 'reefb', 'reefc'][i % 3]; q.setFromAxisAngle(a.set(R() - 0.5, R() * 0.4, R() - 0.5).normalize(), R() * 0.38).multiply(new THREE.Quaternion().setFromAxisAngle(UP, R() * TAU)); put[k].push(M.compose(b.set(x, y + s * 0.02, z), q, a.set(s, s * (i % 3 ? 1.35 : 1.9), s)).clone()); tint[k].push(new C().setRGB(1.25, 1.17, 1.05).multiplyScalar(R.range(0.7, 1.2))); this.rocks.push([x, y, z, s * 1.05]); }
    const skinOf = piece(F.ground); this.crowds = []; for (const k in put) { await rest(); this.crowds.push(new Crowd(g, T[k].lods, skin(T[k], { ...skinOf, key: 'block', side: THREE.DoubleSide, paint: skinOf.paint + 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.35,.5,.15))), diffuseColor.rgb, .25);' }), put[k], { steps: [6, 15, 34], cast: false, tint: tint[k], name: 'd' + k })); }
    const grow = (n, near, far, s0, s1) => Array.from({ length: n }, () => { const [x, y, z] = at(near, far), s = R.range(s0, s1); return M.compose(a.set(x, y - 0.03, z), q.setFromAxisAngle(UP, R() * TAU), b.set(s, s, s)).clone(); }), hue = (l, n) => Array.from({ length: n }, () => new C().setRGB(...l[Math.floor(R() * l.length)]).multiplyScalar(R.range(0.8, 1.25)));
    for (const [k, n, s0, s1, soft, thin, l] of [['rod', Q ? 70 : 34, 0.55, 1.25, 0.10, 0, [[0.62, 0.42, 0.30], [0.66, 0.58, 0.46]]], ['fan', Q ? 54 : 24, 0.6, 1.5, 0.10, 0.45, [[0.62, 0.19, 0.08], [0.60, 0.50, 0.36], [0.55, 0.30, 0.28]]]]) { await rest(); this.crowds.push(new Crowd(g, SHAPES[k](), plantSkin(F.plants, k, soft, thin), grow(n, 9, 52, s0, s1), { steps: [8, 18, 34], cast: false, tint: hue(l, n), name: 'd' + k })); }
    await rest(); const n = Q ? 46 : 22; this.crowds.push(new Crowd(g, [lily(Q ? 1 : 0), lily(0)], wet(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), { key: 'lily', vert: '', bend: '{ float h = max(position.y, 0.); float w = uwT*.5 + instanceMatrix[3].x*1.7; transformed.x += h*h*.09*sin(w); transformed.z += h*h*.07*cos(w*.8); }' }), grow(n, 12, 58, 0.8, 1.45), { steps: [9, 30], cast: false, tint: hue([[0.95, 0.80, 0.36], [0.86, 0.46, 0.34], [0.92, 0.88, 0.80]], n), name: 'lily' }));
  }

  // ---- What is solid, and how far she may go
  far(x, y, z) {
    if (!this.ready || y > -45) return 99; let d = (y - floorAt(x, z)) * 0.93; if (d < 4) for (const [u, v, w, r] of this.rocks) { const c = Math.hypot(x - u, (y - v) * 1.15, z - w) - r; if (c < d) d = c; } return Math.min(d, this.tern.far(x, y, z));
  }
  /** For hold() in reef.js. Without a light she goes no deeper, and where it has gone out she comes up again slowly */
  room(c, v) { const on = this.lit && this.ready; if (!on && c.y < DARK + 1.5) { if (v.y < 0) v.y *= 1 - smooth(DARK + 1.5, DARK - 0.3, c.y); if (c.y < DARK - 0.6) v.y = Math.max(v.y, 1.5); } return { low: -200, out: on || c.y < DEEP ? lerp(24, OUT - 8, smooth(-36, -52, c.y)) : 24 }; }

  // ---- In and out
  arrive() { this.a = 0; this.k = this.lit ? 0.01 : 0; this.lure?.arrive(); this.wait = 3; }
  away() { LAMP.uLamp.value.w = 0; U.uwOrb.value.w = 0; this.orb.visible = false; this.k = 0; this.dive.bubble.U.uOrb.value.w = 0; this.lure?.away(); }
  /** It is in the lists from now on, see list.js */
  #known() { const G = this.game, L = this.dive.level; if (!G.noted('deep')) G.note('deep'); this.dive.known(true); if (L.log) L.log.all = null; }

  update(dt) {
    const D = this.dive, G = this.game, c = D.float.c; this.t += dt; if (this.making && !this.ready) pace.frame(this.t); if (G.pockets.has('orb') && !this.making && (this.wait -= dt) < 0) this.load(); this.dark = smooth(-26, -44, c.y); this.#light(dt); const cam = G.camera.position, on = this.ready && cam.y < -33; this.group.visible = on;
    // Too dark
    this.say = Math.max(0, this.say - dt); if (!this.lit && c.y < DARK + 0.5 && c.z < edge(c.x) + 3 && !this.say) { this.say = 7; G.hud.hint('Too dark to continue', 3.5); G.audio.tone({ f: 92, f1: 70, t: 0.9, g: 0.05, a: 0.15, wet: 1 }); }
    if (!on) { if (this.ready) this.lure.idle(dt); return; } if (this.down && !this.known) { this.known = true; this.#known(); }
    for (const k of this.crowds) k.update(G.camera); this.animals.update(dt, D.float, cam); this.lure.update(dt, D.float, cam); this.tern.update(dt, D.float, cam);
    // Everything small down here glows when it is stirred up
    if (this.down && D.float.speed > 1.7 && (this.spark = (this.spark || 0) - dt) < 0) { this.spark = 0.035; const F = D.float, r = () => Math.random() - 0.5; G.particles.emit({ x: c.x - F.v.x * 0.12 + r() * 1.3, y: c.y - F.v.y * 0.12 + r() * 1.3, z: c.z - F.v.z * 0.12 + r() * 1.3, vx: r() * 0.2, vy: r() * 0.2, vz: r() * 0.2, drag: 1, life: 0.5 + Math.random() * 0.7, size: 0.012 + Math.random() * 0.016, r: 0.12, gr: 0.75, b: 1.0, a: 0.9 }); }
    if (this.down && (this.tone -= dt) < 0) { this.tone = 11 + Math.random() * 12; const f = 38 + Math.random() * 22; G.audio.tone({ f, f1: f * (0.8 + Math.random() * 0.4), t: 5, g: 0.05, a: 1.6, wet: 1 }); }
  }
  /** The orb goes round the bubble here, because inside there would be no room for it. */
  #light(dt) {
    const D = this.dive, G = this.game, F = D.float, c = F.c, P = this.pos, B = D.bubble.U.uOrb.value, u = this.orb.material.uniforms; this.k = clamp(this.k + (this.lit && D.on ? dt / 0.6 : -dt / 0.4)); if (this.k <= 0) { U.uwOrb.value.w = LAMP.uLamp.value.w = B.w = 0; this.orb.visible = false; return; }
    this.a += dt * 0.95; this.lag.lerp(a.copy(F.v).multiplyScalar(-0.07), 1 - Math.exp(-5 * dt)); let r = F.size + 0.36; const y = 0.20 + 0.16 * Math.sin(this.t * 0.9); a.set(Math.sin(this.a) * r, y, Math.cos(this.a) * r).add(this.lag); const s = D.far(c.x + a.x, c.y + a.y, c.z + a.z); if (s < 0.12) a.multiplyScalar(Math.max(0.3, 1 - (0.12 - s) / r)); this.o ||= a.clone(); this.o.lerp(a, 1 - Math.exp(-9 * dt)); P.copy(c).add(this.o);
    const ex = G.renderer.toneMappingExposure, k = smooth(0, 1, this.k), pulse = 1 + 0.035 * Math.sin(this.t * 2.3) + 0.02 * Math.sin(this.t * 5.1); this.orb.visible = true; this.orb.position.copy(P); u.uS.value.set(0.62, 0.075 * (0.4 + 0.6 * k)); u.uA.value = k; u.uLum.value = lerp(0.85, 1.25, this.dark) * pulse / ex; u.uT.value = this.t; const w = k * pulse * lerp(0.22, 1, this.dark); U.uwOrb.value.set(P.x, P.y, P.z, 4.4 * w); B.set(P.x, P.y, P.z, 0.35 * w);
    // Her own fur knows the light of the orb from everywhere else
    if (lamp.on) { LAMP.uLamp.value.set(P.x, P.y, P.z, 4.6); const l = 1.5 * w; LAMP.uLampC.value.set(l, l * 0.74, l * 0.44); if (!this.open) { this.open = true; } lamp.walls.fill(255); LAMP.uLampW.value.needsUpdate = true; }
    if ((this.glint = (this.glint || 0) - dt) < 0 && k > 0.9) { this.glint = 0.16; const r = () => Math.random() - 0.5; G.particles.emit({ x: P.x + r() * 0.07, y: P.y + r() * 0.07, z: P.z + r() * 0.07, vx: r() * 0.12, vy: r() * 0.12, vz: r() * 0.12, life: 0.5 + Math.random() * 0.6, size: 0.014, r: 1.1, gr: 0.86, b: 0.42, a: 0.7 }); }
  }
}
/** Where the floor stays free: x, how far out from the edge, how wide. The fish, and the thing that should not be there */
export const FISH = [9, 19], SWARM = [37, 27], WRECK = [-27, 37], /* the isopods: x, out, size */ ISO = [[2, 13, 1.1], [14, 27, 0.9], [-16, 24, 1], [-24, 31, 1.15], [30, 20, 0.95]], KEEP = [[...FISH, 3], [...SWARM, 3], [...WRECK, 7.5]];

/** A sea lily: an animal on a stalk, related to the starfish, with its arms bent back against the current like an umbrella. */
function lily(fine) {
  const P = [], C = [], X = [], col = (k) => C.push(k, k, k), H = 0.62, n = fine ? 16 : 10, m = fine ? 9 : 5; let o = 0; for (let i = 0; i <= 6; i++) for (let j = 0; j < 5; j++) { const y = (i / 6) * H, w = j / 5 * TAU, r = 0.011 - 0.003 * (i / 6) + (i % 2) * 0.0015; P.push(Math.cos(w) * r + 0.03 * Math.sin(y * 4), y, Math.sin(w) * r); col(0.75); if (i < 6) { const k = i * 5 + j, l = i * 5 + (j + 1) % 5; X.push(k, k + 5, l, l, k + 5, l + 5); } } o = P.length / 3; const x0 = 0.03 * Math.sin(H * 4);
  for (let k = 0; k < n; k++) { const w = (k / n) * TAU, s = Math.sin(w), c = Math.cos(w), at = (t) => { const r = 0.02 + 0.24 * Math.sin(t * 1.9) * (1 - 0.18 * t), y = H + 0.02 + 0.17 * t - 0.17 * t * t * t; return [x0 + c * r, y, s * r]; }; for (let i = 0; i < m; i++) { const A = at(i / m), B = at((i + 1) / m), t = (i + 0.5) / m, l = 0.050 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)), g = 0.0032; // the arm, and on both sides of it the small feathers it catches its food with
      P.push(A[0] - s * g, A[1], A[2] + c * g, A[0] + s * g, A[1], A[2] - c * g, B[0] - s * g, B[1], B[2] + c * g, B[0] + s * g, B[1], B[2] - c * g); for (let j = 0; j < 4; j++) col(1); X.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); o += 4;
      for (const e of [-1, 1]) for (let j = 0; j < (fine ? 3 : 1); j++) { const u = (j + 0.5) / (fine ? 3 : 1), h = fine ? 0.0045 : 0.012, p = [0, 1, 2].map((d) => A[d] + (B[d] - A[d]) * u), v = [0, 1, 2].map((d) => B[d] - A[d]), L = Math.hypot(...v); P.push(p[0] - v[0] / L * h, p[1] - v[1] / L * h, p[2] - v[2] / L * h, p[0] + v[0] / L * h, p[1] + v[1] / L * h, p[2] + v[2] / L * h, p[0] - s * l * e + v[0] / L * 0.018, p[1] + 0.012 + v[1] / L * 0.018, p[2] + c * l * e + v[2] / L * 0.018); col(0.9); col(0.9); col(0.62); X.push(o, o + 1, o + 2); o += 3; } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(X); g.computeVertexNormals(); return g;
}
