import * as THREE from 'three';
import { damp, dampAngle, smooth } from '../../../core/util.js';
import { Toy } from '../../toy.js';
import { spot } from '../stalls.js';
import { arc, mesh } from '../tries.js';
import { makeSheep } from '../goods.js';
import { stuff } from '../matter.js';
import { CORNERS } from './words.js';

// Behind the closed huts: eight small things that nobody shows her. Each is found once, by going there, and she can come back to it as often as she likes. They are kept as cor_window, cor_bowl and so on.

const V = THREE.Vector3, V2 = THREE.Vector2, PI = Math.PI, a = new V(), b = new V(), lathe = (P, n = 28) => new THREE.LatheGeometry(P.map(([x, y]) => new V2(x, y)), n), facing = (p, at) => Math.atan2(at.x - p.x, at.z - p.z);

export class Corners extends Toy {
  constructor(level) {
    super(level, 'corners'); const M = level.world.mark, h = (i) => { const [x, z, yaw, w, d, high] = M.shops[i]; return { x, y: 0, z, yaw, w, d, high }; }, on = (v, up = 0) => { v.y = level.physics.ground(v.x, v.z, 6).y + up; return v; }, low = (v) => { v.y = level.heightAt(v.x, v.z); return v; }, lie = (v) => { v.y = level.world.snowAt(v.x, v.z); return v; }; /* a paw sinks in a little, a bowl does not */ this.exit = 'Get up'; this.list = []; this.t = 0; this.rest = 0;
    const add = (key, seat, look, view, o = {}) => this.list.push({ key, seat, look, view, yaw: facing(seat, look), range: 1.35, ...o });
    { const m = h(12), s = on(spot(m, 0.38, 0, -m.d / 2 - 0.22)); add('window', s, spot(m, 0.35, 1.38, -m.d / 2), { yaw: m.yaw + PI + 0.75, pitch: 0.12, dist: 1.9, look: spot(m, 0.4, 1.2, -m.d / 2 - 0.1) }, { pose: 'stand', tune: true }); }
    { const m = h(13), s = low(spot(m, -0.55, 0, -m.d / 2 - 0.62)); add('bowl', s, spot(m, -0.05, 0.1, -m.d / 2 - 0.5), { yaw: m.yaw + PI + 0.8, pitch: 0.62, dist: 1.5, look: spot(m, 0.05, 0.42, -m.d / 2 - 0.5) }, { bowl: this.#bowl(lie(spot(m, -0.05, 0, -m.d / 2 - 0.52)), m) }); }
    { const m = h(4), s = low(spot(m, 0.12, 0, -m.d / 2 - 1.0)); add('birds', s, spot(m, 0.12, m.high - 0.25, -m.d / 2 - 0.1), { yaw: m.yaw + PI + 0.25, pitch: -0.3, dist: 1.3, look: spot(m, 0.16, 1.86, -m.d / 2 - 0.3) }, { birds: this.#birds(m), quiet: true }); }
    { const C = M.merry, w = 0.1, m = { x: C.x + 2.92 * Math.sin(w), y: 0, z: C.z + 2.92 * Math.cos(w), yaw: w + PI / 2 }, s = spot(m, 0, 1.02, -0.09); add('horse', s, spot(m, 0, 1.5, 2), { yaw: m.yaw - 2.2, pitch: 0.12, dist: 2.9, look: spot(m, 0, 1.25, 0) }, { from: 0.34, range: 1.6 }); }
    { const m = h(14), s = low(spot(m, 0.35, 0, m.d / 2 + 0.78)); add('ice', s, spot(m, 0.2, 0.85, m.d / 2 + 0.34), { yaw: m.yaw - 0.65, pitch: 0.1, dist: 2.0, look: spot(m, 0.15, 0.6, m.d / 2 + 0.5) }, { ice: this.#ice(m), taps: true }); }
    { const G = { x: 71.74, y: 0, z: 19.88, yaw: 2.845 }, s = low(spot(G, 0, 0, 0.50)); add('vent', s, spot(G, 0, 0.2, 3), { yaw: G.yaw + 0.55, pitch: 0.2, dist: 2.3, look: spot(G, 0, 0.3, 0.6) }, { warm: this.#vent(G), pose: 'loaf' }); }
    { const m = h(7), s = on(spot(m, 0.14, 0, 0.35)); add('view', s, new V(58, 2, -30), { yaw: 0.05, pitch: 0.16, dist: 3.1, look: s.clone().add(new V(0, 0.5, 0)) }, { range: 1.2, high: true }); }
    { const [x, z] = [76.45, 5.75], s = low(new V(x, 0, z)), t = lie(new V(77.0, 0, 6.15)); add('heap', s, t, { yaw: 3.3, pitch: 0.34, dist: 2.1, look: s.clone().add(new V(0.4, 0.62, 0.25)) }, { dig: this.#lost(t) }); }
    for (const k of this.list) { k.say = CORNERS[k.key]; k.view.dip = 0.2; }
  }
  has(k) { return this.game.noted('cor_' + k); }
  /** Three points for each, once and for all. The ball of the children counts as well */
  pay(k, label, pos) { if (this.has(k)) return; this.game.note('cor_' + k); this.earn(3, label, pos); }
  #bowl(p, m) {
    const L = this.level, o = new THREE.Group(), clay = stuff(19, { color: 0x6b7f92, gloss: 0.6, scale: 1.4 }), milk = new THREE.MeshStandardMaterial({ color: 0xfaf6ee, roughness: 0.25, emissive: 0x2c2a26 }), cloth = stuff(24, { color: 0x7c3b35, gloss: 0, scale: 3, relief: 1.3 }), wood = stuff(4, { color: 0x9a7045, gloss: 0.2, scale: 1 }); o.position.copy(p); o.rotation.y = m.yaw; L.scene.add(o);
    o.add(mesh(lathe([[0.001, 0.006], [0.055, 0.006], [0.062, 0], [0.066, 0.004], [0.082, 0.036], [0.085, 0.05], [0.081, 0.051], [0.076, 0.036], [0.056, 0.012], [0.001, 0.012]]), clay), mesh(new THREE.CircleGeometry(0.0745, 28).rotateX(-PI / 2), milk, [0, 0.034, 0]));
    // A crate on its side with a blanket in it, open towards the wall it stands by
    const c = new THREE.Group(); c.position.set(0.72, 0, 0.04); c.rotation.y = 0.12; o.add(c); const W = 0.62, H = 0.42, D = 0.44; for (const y of [0.012, H]) for (let i = 0; i < 4; i++) c.add(mesh(new THREE.BoxGeometry(W, 0.016, D / 4 - 0.012), wood, [0, y, -D / 2 + (i + 0.5) * (D / 4)])); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) c.add(mesh(new THREE.BoxGeometry(0.016, H / 4 - 0.012, D), wood, [s * (W / 2 - 0.008), 0.02 + (i + 0.5) * (H / 4), 0])); for (let i = 0; i < 4; i++) c.add(mesh(new THREE.BoxGeometry(W, H / 4 - 0.012, 0.014), wood, [0, 0.02 + (i + 0.5) * (H / 4), D / 2 - 0.007]));
    const g = new THREE.PlaneGeometry(0.58, 0.52, 26, 22).rotateX(-PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x / 0.29, z / 0.26); P.setY(i, 0.05 + 0.055 * smooth(0.45, 0.95, r) + 0.012 * Math.sin(x * 31 + z * 17) * Math.sin(z * 27) - (z < -0.2 ? (-0.2 - z) * 0.9 : 0)); } g.computeVertexNormals(); cloth.side = THREE.DoubleSide; c.add(mesh(g, cloth, [0, 0, -0.03])); const q = spot({ ...m, x: p.x, z: p.z }, 0.72, 0, 0.04, a); L.physics.addBox({ x: q.x, z: q.z, hx: W / 2, hz: D / 2, yaw: m.yaw + 0.12, bottom: p.y, top: p.y + H }); return { milk: o.children[1] };
  }
  /** Sparrows on the beam under the eaves, with their feathers fluffed up against the cold */
  #birds(m) {
    const L = this.level, back = stuff(24, { color: 0x6d4a2e, gloss: 0, scale: 6, relief: 0.8 }), belly = new THREE.MeshStandardMaterial({ color: 0x9a8f80, roughness: 1 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c1512, roughness: 0.6 }), cap = new THREE.MeshStandardMaterial({ color: 0x5b4334, roughness: 1 }), y = m.high - 0.36, z = -m.d / 2 - 0.085, beam = mesh(new THREE.BoxGeometry(1.1, 0.035, 0.05), stuff(4, { color: 0x6a4a30, gloss: 0.2, scale: 1 })); spot(m, 0.16, y, z, beam.position); beam.rotation.y = m.yaw; L.scene.add(beam);
    return Array.from({ length: 5 }, (_, i) => { const o = new THREE.Group(), s = new THREE.SphereGeometry(1, 18, 14); o.add(mesh(s.clone().scale(0.037, 0.040, 0.043), back, [0, 0.043, 0.004]), mesh(s.clone().scale(0.034, 0.036, 0.036), belly, [0, 0.040, -0.010]), mesh(s.clone().scale(0.021, 0.020, 0.022), cap, [0, 0.082, -0.012 + (i % 2) * 0.012]), mesh(new THREE.BoxGeometry(0.018, 0.005, 0.045), back, [0, 0.030, 0.056], [-0.35, 0, 0]), mesh(new THREE.ConeGeometry(0.0055, 0.013, 8), dark, [(i % 2) * 0.008, 0.079, -0.038 + (i % 2) * 0.012], [-PI / 2, 0, 0])); if (i % 2) for (const q of [-1, 1]) o.add(mesh(s.clone().scale(0.003, 0.001, 0.003), dark, [q * 0.0185, 0.084, -0.012])); spot(m, 0.12 + (i - 2) * 0.088 + (i > 2 ? 0.05 : 0), y + 0.016, z, o.position); o.rotation.y = m.yaw + (i % 3 - 1) * 0.35; L.scene.add(o); return { o, y: o.position.y, p: i * 1.7 }; });
  }
  /** Icicles along the edge of the counter. The long ones are deep */
  #ice(m) {
    const L = this.level, ice = new THREE.MeshPhysicalMaterial({ color: 0xcfe0ee, roughness: 0.08, transparent: true, opacity: 0.62, clearcoat: 1 }); return [0.11, 0.17, 0.09, 0.21, 0.14, 0.07, 0.18].map((l, i) => { const g = lathe([[0.0125, 0], [0.011, -l * 0.18], [0.0075, -l * 0.45], [0.0045, -l * 0.75], [0.0008, -l]], 10), P = g.attributes.position; for (let j = 0; j < P.count; j++) { const y = P.getY(j), k = 1 + 0.10 * Math.sin(y * 240 + i); P.setX(j, P.getX(j) * k); P.setZ(j, P.getZ(j) * k); } g.computeVertexNormals(); const o = new THREE.Mesh(g, ice); spot(m, -0.34 + i * 0.155 + (i % 2) * 0.02, 0.925, m.d / 2 + 0.325, o.position); L.scene.add(o); return { o, l, sway: 0 }; });
  }
  /** The grating over a cellar window, with warm air coming up */
  #vent(G) { const L = this.level, iron = new THREE.MeshStandardMaterial({ color: 0x23211f, metalness: 0.6, roughness: 0.6 }), o = new THREE.Group(); spot(G, 0, 0, 0.52, o.position); o.position.y = L.heightAt(o.position.x, o.position.z) + 0.012; o.rotation.y = G.yaw; const glow = mesh(new THREE.PlaneGeometry(0.74, 0.38).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a1c08 }), [0, 0.001, 0]); o.add(glow); for (const s of [-1, 1]) o.add(mesh(new THREE.BoxGeometry(0.80, 0.022, 0.03), iron, [0, 0.008, s * 0.2]), mesh(new THREE.BoxGeometry(0.03, 0.022, 0.40), iron, [s * 0.385, 0.008, 0])); for (let i = 0; i < 13; i++) o.add(mesh(new THREE.BoxGeometry(0.012, 0.014, 0.38), iron, [-0.33 + i * 0.055, 0.010, 0])); L.scene.add(o); return o.position; }
  #lost(p) { const o = makeSheep(true); /* the snow around it throws light back that the grid in the air does not have so far out */ o.traverse((k) => { if (k.isMesh && k.material.emissive) { k.material.emissive.copy(k.material.color); k.material.emissiveIntensity = 0.05; } }); o.position.copy(p); o.scale.setScalar(1.7); this.level.scene.add(o); const k = { o, down: p.y - 0.11, up: p.y + 0.012 }; o.rotation.set(0.7, 0.6, 0.5); o.position.y = k.down + 0.045; if (this.has('heap')) this.#found(k); return k; }
  #found(k) { k.o.position.y = k.up; k.o.rotation.set(0, 0.6, 0); k.done = true; }

  target(p) {
    if (this.rest > 0) return null; let best = null, bd = 1e9; for (const k of this.list) { const d = Math.hypot(p.pos.x - k.seat.x, p.pos.z - k.seat.z); if (d > k.range || d > bd || (k.high ? p.pos.y < k.seat.y - 1.1 : p.pos.y > k.seat.y + 0.9) || p.pos.y < (k.from || 0) - 0.05) continue; bd = d; best = k; } return best && { pos: best.seat, label: best.say.ask, range: best.range, weight: 0.35, act: () => this.sit(p, best) };
  }
  markers() { return this.list.filter((k) => !this.has(k.key)).map((k) => ({ pos: k.look.distanceTo(k.seat) < 3 && k.key !== 'vent' ? k.look : k.seat, label: k.say.sign })); }
  sit(p, k) { this.k = k; this.view = k.view; this.from = p.pos.clone(); this.t = 0; this.level.errand.rest(p, this); p.attach(this); this.game.audio.jump(); this.game.hud.hush(); }
  control(dt, p, input, mv) {
    const k = this.k, was = this.t, t = (this.t += dt), A = this.game.audio, far = k.seat.distanceTo(this.from), T = 0.5 + far * 0.12; if (t < T) { arc(this.from, k.seat, smooth(0, T - 0.05, t), 0.12 + Math.abs(k.seat.y - this.from.y) * 0.3, p.pos); p.pose = 'rise'; } else if (was < T) { p.pos.copy(k.seat); A.land(0.3); }
    p.yaw = dampAngle(p.yaw, k.yaw, 7, dt); if (t > T) p.pose = k.pose && t > T + 0.5 ? k.pose : 'sit'; if (k.key !== 'view' && k.key !== 'vent' && k.key !== 'horse') (p.gaze ||= new V()).copy(k.look); const s = t - T, w = s - dt, at = (q) => w < q && s >= q;
    if (at(k.dig ? 2.1 : 0.9)) { this.pay(k.key, k.say.gain, k.seat); this.game.hud.hint(k.say.tell, 7); p.happy = 2; }
    if (k.bowl && s > 0.4 && s < 5) { p.pose = 'stalk'; if (Math.floor(s * 3.2) !== Math.floor(w * 3.2)) A.hiss({ f0: 1900, f1: 2600, t: 0.05, g: 0.035 }); } else if (k.bowl && s > 5) { p.pose = 'loaf'; p.gaze = null; p.model.purr = damp(p.model.purr || 0, 1, 1.5, dt); }
    if (k.warm && s > 1) p.model.purr = damp(p.model.purr || 0, 1, 1.5, dt);
    if (k.dig && !k.dig.done && s > 0.3) { p.pose = 'stalk'; if (Math.floor(s * 5) !== Math.floor(w * 5)) { p.swat(); this.game.particles.burst(5, k.look, () => ({ vx: -Math.sin(p.yaw) * (0.5 + Math.random()) + (Math.random() - 0.5) * 0.5, vy: 0.8 + Math.random() * 0.8, vz: -Math.cos(p.yaw) * (0.5 + Math.random()) + (Math.random() - 0.5) * 0.5, g: -5, drag: 1, life: 0.6, size: 0.04, r: 0.6, gr: 0.64, b: 0.72, a: 0.7 })); } k.dig.o.position.y = damp(k.dig.o.position.y, k.dig.up, 1.6, dt); if (s > 2) this.#found(k.dig); }
    if (k.taps && ((s > 0.7 && input.hit('act')) || at(0.8))) { const n = (this.tap = ((this.tap ?? -1) + 1) % k.ice.length), i = k.ice[n]; p.swat(); (p.gaze ||= new V()).copy(i.o.position); i.sway = 1; const f = 2350 * (0.09 / i.l) ** 0.55; for (const [m, g, l] of [[1, 0.05, 0.9], [2.76, 0.018, 0.4], [5.4, 0.008, 0.2]]) A.tone({ f: f * m, t: l, g, wet: 1, a: 0.002 }); if (s > 6 && !this.told) { this.told = true; this.game.hud.hint('Click for the next one, or walk off', 4); } }
    if (t > T + 0.3 && (input.hit('jump') || mv.mag > 0.4)) { const o = mv.mag > 0.4 ? Math.atan2(mv.x, mv.z) : k.yaw + PI; p.vel.set(Math.sin(o) * 2, 2.4, Math.cos(o) * 2); p.yaw = o; return false; } return true;
  }
  released(p) { this.rest = 0.7; p.gaze = null; p.model.purr = 0; this.k = null; }
  update(dt) {
    this.rest = Math.max(0, this.rest - dt); const p = this.cat, t = this.level.time; for (const k of this.list) {
      const d = p.pos.distanceTo(k.seat); if (d > 14) continue; if (k.birds) for (const q of k.birds) q.o.scale.setScalar(1 + 0.018 * Math.sin(t * 2.6 + q.p)); if (k.ice) for (const q of k.ice) { q.sway = Math.max(0, q.sway - dt * 0.9); q.o.rotation.z = Math.sin(t * 34) * 0.05 * q.sway; }
      if (k.warm && Math.random() < dt * 7) this.game.particles.emit({ x: k.warm.x + (Math.random() - 0.5) * 0.6, y: k.warm.y + 0.04, z: k.warm.z + (Math.random() - 0.5) * 0.3, vx: 0.04, vy: 0.3 + Math.random() * 0.15, vz: (Math.random() - 0.5) * 0.06, drag: 0.4, life: 1.8 + Math.random(), size: 0.09, grow: 0.24, r: 0.36, gr: 0.32, b: 0.28, a: 0.035 });
      // A radio behind the window, hardly to be heard
      if (k.tune && d < 5 && this.game.state === 'play' && (this.wait = (this.wait ?? 1) - dt) < 0) { const S = [0, 2, 4, 5, 7, 9, 11, 12], n = this.note_ = ((this.note_ ?? 3) + [1, -1, 2, -2, 1, 3, -3][Math.floor(Math.random() * 7)] + 8) % 8; this.wait = [0.32, 0.32, 0.64][Math.floor(Math.random() * 3)]; this.game.audio.tone({ f: 392 * 2 ** (S[n] / 12), t: 0.45, g: 0.012 * (1 - d / 5.5), type: 'triangle', a: 0.02, wet: 0.6 }); }
    }
  }
}
