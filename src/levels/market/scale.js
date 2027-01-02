import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth } from '../../core/util.js';
import { recall } from '../../core/pockets.js';
import { makeHock } from '../hock.js';
import { Toy } from '../toy.js';
import { TRIES } from './lines.js';
import { stuff } from './matter.js';
import { spot } from './stalls.js';
import { arc, mesh, Seller } from './tries.js';

// The stall with the smoked meat, and its old scale with two pans. She sits down on the one pan and says what goes onto the other, by looking at it, until the two are level. Whoever manages that gets the ham hock, once. What it is good for turns up much later, see levels/ship/ham.js, and nobody says a word about it here.
// How much she weighs is counted in small iron weights, and it isn't the same for the two cats. Without the ham hock it never works out.

const V = THREE.Vector3, PI = Math.PI, UP = new V(0, 1, 0), a = new V(), b = new V(), c = new V(), d = new V();
/** Where it stands: in front of the closed hut whose sign says AFUMATURI (wide/words.js). See mark.shops, [x, z, yaw, ...] */
export const SHOP = 9;
const TOP = 0.8, DEEP = 0.38, LONG = 0.96, AT = 2.72, PIVOT = TOP + 0.76, ARM = 0.52, HANG = 0.60, PAN = 0.215, CATS = { cali: 7, tabby: 8 }, STEP = 0.055, MOST = 0.19;
const GOODS = [{ id: 'iron', name: 'the small weight', n: 1, x: -0.235, lift: 0.03, on: [0.11, 0.09] }, { id: 'ring', name: 'the sausage', n: 2, x: -0.10, lift: 0.02, on: [-0.08, 0.06] }, { id: 'slab', name: 'the bacon', n: 3, x: 0.085, lift: 0.022, on: [0.07, -0.08] }, { id: 'hock', name: 'the ham hock', n: 4, x: 0.235, lift: 0.055, on: [-0.06, -0.06] }];
const frame = (level) => { const [x, z, yaw] = level.world.mark.shops[SHOP]; return { x, y: 0, z, yaw }; };
/** What stops a cat there, and where the one who sells stands. This has to be known before the people at the market look for their ways */
export function smokeStall(level) {
  const m = frame(level), ph = level.physics, box = (x, z, hx, hz, top, bottom = 0) => { const p = spot(m, x, 0, z, a); ph.addBox({ x: p.x, z: p.z, hx, hz, yaw: m.yaw, top, bottom, tag: 'nocam' }).foot = 'hard'; }; box(0, AT, LONG, DEEP, TOP); for (const s of [-1, 1]) box(s * 0.99, AT - DEEP - 0.06, 0.04, 0.04, 2.2); box(0, AT, 0.03, 0.03, PIVOT, TOP);
  const p = spot(m, 0, 0, AT - DEEP - 0.36, a); level.world.mark.smoke = { x: p.x, y: level.heightAt(p.x, p.z) * 0.7, z: p.z, yaw: m.yaw };
}

const tube = (pts, r, n = 24, k = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, k);
/** A ring of smoked sausage, tied at both ends */
function makeRing(R = 0.062) { const o = new THREE.Group(), P = []; for (let i = 0; i <= 26; i++) { const t = 0.35 + (i / 26) * 5.6; P.push(new V(Math.sin(t) * R * (1 + 0.06 * Math.sin(t * 3)), 0.003 * Math.sin(t * 5), Math.cos(t) * R)); } const g = tube(P, 0.0165, 60, 12), p = g.attributes.position, C = []; for (let i = 0; i < p.count; i++) { const s = 0.8 + 0.3 * Math.sin(p.getX(i) * 190 + p.getZ(i) * 150) * Math.sin(p.getY(i) * 400 + p.getX(i) * 90); C.push(0.27 * s, 0.068 * s, 0.032 * s); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }), cord = new THREE.MeshStandardMaterial({ color: 0xc2ab7d, roughness: 0.95 }); o.add(mesh(g, skin)); for (const k of [P[0], P.at(-1)]) o.add(mesh(new THREE.SphereGeometry(0.0155, 12, 8), skin, k.toArray()), mesh(new THREE.TorusGeometry(0.0075, 0.0025, 6, 12), cord, k.clone().add(k === P[0] ? new V(-0.013, 0, 0.007) : new V(0.013, 0, 0.007)).toArray())); return o; }
/** A slab of smoked bacon: rind below, fat, and two stripes of meat */
function makeSlab() { const W = 0.17, H = 0.040, D = 0.085, g = new THREE.BoxGeometry(W, H, D, 26, 10, 12), p = g.attributes.position, C = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = y / H + 0.5 + 0.06 * Math.sin(x * 46 + 1) + 0.04 * Math.sin(z * 70), side = Math.abs(x) > W / 2 - 1e-4 || Math.abs(z) > D / 2 - 1e-4, q = 1 - 0.13 * (Math.abs(x) / (W / 2)) ** 6 * (Math.abs(z) / (D / 2)) ** 2; p.setXYZ(i, x * q, y * (1 - 0.1 * (Math.abs(x) / (W / 2)) ** 4) + 0.003 * Math.sin(x * 40), z * q); const n = 0.9 + 0.14 * Math.sin(x * 310) * Math.sin(z * 270 + y * 500), t = k < 0.14 ? [0.20, 0.075, 0.03] : !side ? [0.34, 0.13, 0.055] : (k > 0.36 && k < 0.52) || (k > 0.70 && k < 0.84) ? [0.36, 0.09, 0.062] : [0.68, 0.55, 0.41]; C.push(t[0] * n, t[1] * n, t[2] * n); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })); }
const makeIron = () => mesh(new THREE.LatheGeometry([[0.0005, 0], [0.026, 0], [0.028, 0.003], [0.028, 0.034], [0.024, 0.038], [0.010, 0.040], [0.008, 0.045], [0.0125, 0.052], [0.011, 0.060], [0.0005, 0.063]].map(([x, y]) => new THREE.Vector2(x, y - 0.03)), 26), new THREE.MeshStandardMaterial({ color: 0x3c3d40, metalness: 0.75, roughness: 0.45 }));
const MAKE = { iron: makeIron, ring: makeRing, slab: makeSlab, hock: makeHock };
/** How it lies there */
const LIE = { hock: (o, y) => o.rotation.set(0, y, PI / 2, 'YXZ'), ring: (o, y) => o.rotation.set(0, y, 0), slab: (o, y) => o.rotation.set(0, y + 0.3, 0), iron: (o) => o.rotation.set(0, 0, 0) };

export class Scale extends Toy {
  constructor(level) {
    super(level, 'tries'); const m = (this.m = frame(level)), g = (this.g = new THREE.Group()); g.position.set(m.x, 0, m.z); g.rotation.y = m.yaw; level.scene.add(g); this.exit = 'Hop down'; this.range = 1.9; this.stage = ''; this.rest = 0; this.tilt = this.turn = 0; this.n = 3; this.t = 0; this.left = 0;
    this.man = new Seller(level, 'smoke'); this.head = this.man.p.pos.clone().setY(this.man.p.pos.y + 1.6); this.yaw = m.yaw + 0.42; this.out = m.yaw; this.view = { yaw: m.yaw + 0.05, pitch: 0.24, dist: 2.5, dip: 0.1, look: spot(m, -0.04, TOP - 0.10, AT - 0.05) }; this.seat = new V(); this.#table(g); this.#scale(g);
    this.goods = GOODS.map((k) => { const o = MAKE[k.id](); o.traverse((q) => { if (q.isMesh) q.castShadow = true; }); g.add(o); const r = { ...k, o, in: false, home: new V(k.x, TOP + 0.012 + k.lift, AT - 0.14), to: new V(), from: new V(), go: 1 }; o.position.copy(r.home); LIE[k.id](o, 0.2); return r; }); this.#hangs(0);
  }
  #table(g) {
    const wood = stuff(4, { color: 0xa98158, gloss: 0.05, scale: 1.2 }), dark = stuff(6, { color: 0x8a6a4a, gloss: 0.05, scale: 1 }), box = (w, h, e, x, y, z, k = wood, r) => { const o = mesh(new THREE.BoxGeometry(w, h, e), k, [x, y, z], r); o.receiveShadow = true; g.add(o); }; for (let i = 0; i < 5; i++) box(LONG * 2, 0.028, DEEP * 0.4 - 0.004, 0, TOP - 0.014, AT - DEEP + (i + 0.5) * DEEP * 0.4);
    for (const s of [-1, 1]) { for (const q of [-1, 1]) box(0.055, TOP, 0.055, s * (LONG - 0.12), TOP / 2 - 0.01, AT + q * (DEEP - 0.07), dark, [q * 0.06, 0, 0]); box(0.04, 0.05, DEEP * 1.8, s * (LONG - 0.12), TOP - 0.055, AT, dark); box(0.07, 2.2, 0.07, s * 0.99, 1.1, AT - DEEP - 0.06, dark); } box(2.14, 0.06, 0.06, 0, 2.17, AT - DEEP - 0.06, dark);
    const cloth = stuff(13, { color: 0x9c3b34, gloss: 0, scale: 3 }), linen = stuff(13, { color: 0xd8ccb0, gloss: 0, scale: 3 }); box(LONG * 2 + 0.02, 0.17, 0.006, 0, TOP - 0.075, AT + DEEP + 0.004, cloth); box(LONG * 2 + 0.022, 0.02, 0.008, 0, TOP - 0.145, AT + DEEP + 0.004, linen); box(0.62, 0.006, 0.17, 0, TOP + 0.004, AT - 0.14, linen);
    const steel = new THREE.MeshStandardMaterial({ color: 0x8f9194, metalness: 0.8, roughness: 0.4 }), add = (o, x, y, z, r = 0) => { o.position.set(x, y, z); o.rotation.y = r; o.traverse((q) => { q.userData.noWall = true; }); g.add(o); return o; }, z = AT - DEEP - 0.02, hook = tube([new V(0, 0.03, -0.01), new V(0, 0.02, 0.012), new V(0, -0.012, 0.014), new V(0, -0.02, 0), new V(0, -0.006, -0.01)], 0.0025, 14, 6);
    /* to the left and right of whoever stands there, so that the face stays free */ this.spares = [-0.84, -0.64, 0.62, 0.82].map((x, i) => { add(mesh(hook, steel), x, 2.13, z); return add(makeHock(), x, 2.115 - 0.155, z, i * 1.7); }); for (const x of [-0.44, 0.44]) { add(mesh(hook, steel), x, 2.13, z); for (let i = 0; i < 2; i++) { const r = add(makeRing(0.075), x + i * 0.012, 2.035 - i * 0.006, z + i * 0.03); r.rotation.set(PI / 2, 0, PI + i * 0.3); } }
  }
  #scale(g) {
    const brass = new THREE.MeshStandardMaterial({ color: 0xb08a45, metalness: 0.85, roughness: 0.34, side: THREE.DoubleSide }), iron = new THREE.MeshStandardMaterial({ color: 0x35373b, metalness: 0.6, roughness: 0.5 }), T = (P, n = 30) => new THREE.LatheGeometry(P.map(([x, y]) => new THREE.Vector2(x, y)), n), base = new THREE.Group(); base.position.set(0, TOP, AT); g.add(base);
    base.add(mesh(T([[0.0005, 0.028], [0.03, 0.028], [0.05, 0.02], [0.085, 0.012], [0.09, 0], [0.0005, 0]]), iron), mesh(T([[0.014, 0.02], [0.018, 0.05], [0.010, 0.09], [0.010, 0.60], [0.016, 0.63], [0.010, 0.67], [0.008, 0.77], [0.0005, 0.785]], 20), iron), mesh(new THREE.TorusGeometry(0.07, 0.003, 6, 24, PI), brass, [0, 0.60, 0.012], [0, 0, PI]));
    const beam = (this.beam = new THREE.Group()); beam.position.set(0, PIVOT, AT + 0.006); g.add(beam); beam.add(mesh(tube([new V(-ARM, 0, 0), new V(-ARM * 0.6, 0.035, 0), new V(0, 0.018, 0), new V(ARM * 0.6, 0.035, 0), new V(ARM, 0, 0)], 0.0085, 40), brass), mesh(new THREE.SphereGeometry(0.018, 16, 12), brass), mesh(new THREE.ConeGeometry(0.0055, 0.15, 10), iron, [0, -0.085, 0.010], [PI, 0, 0])); for (const s of [-1, 1]) beam.add(mesh(new THREE.SphereGeometry(0.012, 12, 8), brass, [s * ARM, 0, 0]));
    const chain = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 6), dish = T([[0.0005, 0], [PAN * 0.7, 0.004], [PAN * 0.93, 0.018], [PAN, 0.034], [PAN * 1.015, 0.034], [PAN * 0.94, 0.014], [PAN * 0.7, -0.001], [0.0005, -0.005]], 40);
    this.pans = [-1, 1].map((s) => { const o = new THREE.Group(); g.add(o); const e = mesh(dish, brass, [0, -HANG, 0]); e.receiveShadow = true; o.add(e, mesh(new THREE.TorusGeometry(0.014, 0.0025, 6, 16), brass, [0, -0.014, 0])); for (let i = 0; i < 3; i++) { const t = PI / 2 + PI + (i * 2 * PI) / 3, p = new V(Math.cos(t) * PAN, -HANG + 0.032, Math.sin(t) * PAN), q = new V(0, -0.026, 0), k = mesh(chain, iron, p.clone().add(q).multiplyScalar(0.5).toArray()); k.scale.y = p.distanceTo(q); k.quaternion.setFromUnitVectors(UP, q.clone().sub(p).normalize()); o.add(k); } o.traverse((q) => { q.userData.noWall = true; if (q.isMesh) q.castShadow = true; }); return { o, s }; }); this.#hangs(0);
  }
  /** Where beam, pans and goods are now */
  #hangs(dt) {
    this.beam.rotation.z = this.tilt; for (const { o, s } of this.pans) { o.position.set(s * ARM * Math.cos(this.tilt), PIVOT + s * ARM * Math.sin(this.tilt), AT + 0.006); o.rotation.z = -this.turn * 0.10 * s; o.rotation.x = damp(o.rotation.x, 0, 2, dt); } const Z = this.pans[1].o.position; for (const k of this.goods || []) if (k.in && k.go >= 1) k.o.position.copy(this.#lies(k, b)); const Q = this.pans[0].o.position; this.g.localToWorld(this.seat.set(Q.x, Q.y - HANG + 0.006, Q.z)); return Z;
  }
  #lies(k, out) { const q = this.pans[1].o.position; return out.set(q.x + k.on[0], q.y - HANG + 0.004 + k.lift + 0.02 * smooth(0.4, 1, Math.hypot(...k.on) / PAN), q.z + k.on[1]); }
  get lines() { return TRIES.smoke; }
  get load() { let n = 0; for (const k of this.goods) if (k.in) n += k.n; return n; }
  get weight() { return CATS[this.game.who] ?? CATS.cali; }
  /** She may have it if she hasn't got one, and hasn't given one away yet */
  get owed() { return !this.game.pockets.has('hock') && !recall('catexplorer_level_ship').some((t) => t.split('.').includes('+ham_in')); }
  get pick() { return this.goods[this.n]; }
  get clicks() { if (this.stage !== 'asks') return null; const k = this.pick; return k.in ? `Take ${k.name} off again` : `Put ${k.name} on the other side`; }
  markers() { return [{ pos: this.head, label: 'Something smells of smoke and meat' }]; }
  target(p) { return this.rest > 0 || this.stage || p.pos.distanceTo(this.seat) > this.range ? null : { pos: this.seat, label: 'Sit down on the scale', range: this.range, weight: 0.1, act: () => this.sit(p) }; }
  sit(p) { this.from = p.pos.clone(); this.t = 0; this.stage = 'hops'; this.won = null; this.level.errand.rest(p); p.attach(this); this.game.audio.jump(); this.game.hud.hush(); }
  clink(k = 1, f = 1320) { const A = this.game.audio; for (const [m, g, t] of [[1, 0.035, 0.4], [2.7, 0.018, 0.22], [5.1, 0.008, 0.1]]) A.tone({ f: f * m, t, g: g * k, a: 0.002, wet: 0.6 }); }

  /** From the table into the pan, or back: whoever sells there has it in hand on the way */
  #moves(k) { k.in = !k.in; k.go = 0; k.from.copy(k.o.position); this.busy = k; this.game.audio.rustle?.(0.1); }
  #carries(dt) {
    const k = this.busy; if (!k) return; const M = this.man; k.go = Math.min(1, k.go + dt / 0.75); const u = smooth(0.12, 0.92, k.go); if (k.in) this.#lies(k, d); else d.copy(k.home); arc(k.from, d, u, 0.16, k.o.position); LIE[k.id](k.o, 0.2 + (k.in ? u : 1 - u) * 0.9); if (k.go < 1) return; this.busy = null; if (k.in) { this.spin(-0.35); this.clink(0.7, 980 + k.n * 60); } else { this.game.audio.tone({ f: 190, f1: 130, t: 0.07, g: 0.07 }); } M.reach('L');
  }
  spin(k) { this.turn += k * 0.5; }
  /** The hand waits over what she is looking at */
  #hand(dt) {
    const M = this.man, want = this.stage === 'asks' && !this.busy ? this.pick : this.busy; if (!want || (this.stage !== 'asks' && !this.busy)) { if (this.hov) { this.hov = null; M.reach('L'); } return; } c.copy(want.o.position); c.y += want.lift + (this.busy ? 0.035 : 0.10 + 0.012 * Math.sin(this.t * 3)); c.z -= 0.10; this.g.localToWorld(c); if (!this.hov) this.hov = c.clone(); this.hov.lerp(c, 1 - Math.exp(-(this.busy ? 30 : 9) * dt)); a.set(Math.sin(this.m.yaw), -0.55, Math.cos(this.m.yaw)); b.set(Math.sin(this.m.yaw) * 0.5, 1, Math.cos(this.m.yaw) * 0.5); M.reach('L', this.hov, a, b);
  }
  control(dt, p, input, mv) {
    const was = this.t, t = (this.t += dt), at = (s) => was < s && t >= s, L = this.lines; if (this.stage === 'hops') { arc(this.from, this.seat, smooth(0, 0.5, t), 0.16 + Math.abs(this.seat.y - this.from.y) * 0.35, p.pos); p.pose = 'rise'; p.yaw = dampAngle(p.yaw, this.yaw, 9, dt); if (t < 0.6) return true; this.on = true; this.turn += 0.9; this.clink(1); this.game.audio.land(0.3); this.stage = 'greets'; this.t = 0; return true; }
    p.pos.copy(this.seat); p.yaw = dampAngle(p.yaw, this.yaw, 7, dt); const look = (p.gaze ||= new V()); p.pose = t < 0.2 && this.stage === 'greets' ? 'stand' : 'sit'; look.copy(this.head);
    if (this.stage === 'greets') { const first = !this.game.noted('scale'); if (at(0.5)) this.says(L.hop[first ? 0 : 1]); if (first ? at(3.6) || (t > 1 && input.hit('act')) : at(1.6)) { if (first) { this.says(L.how[0]); this.game.note('scale'); } this.game.hud.hint('A and D: look at something else. Click: put it on the scale', 7); this.stage = 'asks'; this.t = 0; } }
    else if (this.stage === 'asks') {
      this.g.localToWorld(look.copy(this.pick.o.position)); const x = input.move.x, push = Math.abs(x) > 0.5 ? Math.sign(x) : 0, step = push && push !== this.push ? push : Math.sign(input.zoom || 0); this.push = push; if (step && !this.busy) { /* right on the screen is to her left */ this.n = (this.n + step + 4) % 4; this.game.audio.tick(1); } if (input.hit('act') && !this.busy && t > 0.25) { p.swat(); this.#moves(this.pick); this.calm = 0; }
      const even = this.load === this.weight; this.calm = even && !this.busy ? (this.calm || 0) + dt : 0; if (this.calm > 0.6 && ((Math.abs(this.tilt) < 0.012 && Math.abs(this.turn) < 0.05) || this.calm > 2.6)) { this.stage = 'level'; this.t = 0; this.won = this.owed ? 'hock' : 'bite'; this.big = this.owed; this.clink(1, 1568); this.game.audio.tone({ f: 2093, t: 0.6, g: 0.03, wet: 1, delay: 0.09 }); this.game.hud.hint('', 0); return true; }
      const y = input.move.y; this.goes = Math.abs(y) > 0.6 && Math.abs(x) < 0.5 ? (this.goes || 0) + dt : 0; if (this.goes > 0.3) return this.off(p);
    } else if (this.stage === 'level') {
      p.happy = 2; p.model.purr = damp(p.model.purr || 0, 0.7, 2, dt); const big = this.big, k = this.goods[3]; if (at(0.3)) this.says(big ? (L.level[this.game.who] || L.level.any)[0] : L.again[0]); const s1 = big ? (this.talk || 2.4) + 0.9 : 1.2; if (t < 0.4) this.s1 = null; if (this.s1 == null && t >= 0.4) this.s1 = s1; const s = t - (this.s1 ?? 9), s0 = s - dt, on = (n) => s0 < n && s >= n; if (t > 0.3 && input.hit('jump')) return this.off(p); /* and she gets it all the same */ if (this.s1 == null) return true;
      if (big) { /* off the scale and over to her */ if (on(0.05)) { this.says(L.give[0]); k.from.copy(k.o.position); k.in = false; this.hold = 1; } if (this.hold) { const u = smooth(0.2, 1.5, s), m = this.#mouth(p, d); arc(k.from, m, u, 0.14, k.o.position); LIE.hock(k.o, 1.1 + u * 1.2); c.copy(k.o.position).add(a.set(0, 0.06, -0.09)); this.g.localToWorld(c); a.set(-0.6, -0.4, 0.6).applyAxisAngle(UP, this.m.yaw); b.set(0, 1, 0.3).applyAxisAngle(UP, this.m.yaw); this.man.reach('R', c, a, b); this.g.localToWorld(look.copy(k.o.position)); if (on(1.55)) { this.#gives(p); } } if (s > 1.6) { look.copy(this.head); if (s > 1.9 && (input.hit('act') || mv.mag > 0.4)) return this.off(p); } return true; }
      if (on(0.05)) { this.bit = makeBite(); this.g.add(this.bit); this.bit.visible = false; } if (this.bit) { const u = smooth(0.1, 0.9, s), m = this.#mouth(p, d); this.bit.visible = true; arc(b.set(0.1, TOP + 0.3, AT - 0.5), m, u, 0.1, this.bit.position); if (u < 1) { c.copy(this.bit.position).add(a.set(0, 0.02, -0.1)); this.g.localToWorld(c); a.set(-0.6, -0.2, 0.7).applyAxisAngle(UP, this.m.yaw); this.man.reach('R', c, a, UP); } else { this.man.reach('R'); const n = Math.floor((s - 0.95) / 0.34); if (n !== this.nib && n >= 0) { this.nib = n; this.bit.scale.setScalar(Math.max(0.05, 1 - n * 0.26)); this.game.audio.hiss({ f0: 1500, f1: 800, t: 0.05, g: 0.05 }); } if (n > 3) { this.g.remove(this.bit); this.bit = null; this.nib = null; p.happy = 3; this.stage = 'done'; this.t = 0; } } } return true;
    } else if (this.stage === 'done') { if (t > 0.2 && (input.hit('act') || mv.mag > 0.4)) return this.off(p); p.model.purr = damp(p.model.purr || 0, 0.7, 2, dt); }
    return input.hit('jump') ? this.off(p) : true;
  }
  /** In front of her mouth, in the frame of the stall */
  #mouth(p, out) { p.model.bones.head.localToWorld(out.set(0, -0.02, 0.12)); return this.g.worldToLocal(out); }
  /** From here on it is hers, whatever she does next */
  #gives(p) { const k = this.goods[3]; this.won = this.hold = null; this.man.reach('R'); k.o.visible = false; this.game.keep('hock'); this.game.note('hock'); this.game.audio.trill?.(); this.game.particles.sparkle(a.copy(p.pos).setY(p.pos.y + 0.4), 12, [2.2, 1.6, 0.8], 0.35); p.happy = 4; }
  says(line) { this.man.speak(line); this.talk = this.man.p.word; }
  off(p) { p.vel.set(Math.sin(this.out) * 2.2, 2.6, Math.cos(this.out) * 2.2); p.yaw = this.out; return false; }
  released(p) { if (this.won === 'hock') this.#gives(p); this.won = null; if (this.bit) this.g.remove(this.bit); this.bit = null; this.stage = ''; this.on = false; this.rest = 1; this.left = 0.8; p.gaze = null; p.model.purr = 0; this.man.reach('R'); this.turn -= 0.9; this.clink(0.6); }
  update(dt) {
    this.rest = Math.max(0, this.rest - dt); const near = this.cat.pos.distanceTo(this.seat); this.man.update(dt); if (near > 16 && !this.busy) return; if (!this.stage) this.t += dt;
    const k = clamp(((this.on ? this.weight : 0) - this.load) * STEP, -MOST, MOST), n = Math.ceil(dt / 0.02); for (let i = 0; i < n; i++) { const h = dt / n; this.turn += (26 * (k - this.tilt) - 2.6 * this.turn) * h; this.tilt += this.turn * h; if (Math.abs(this.tilt) > MOST + 0.02) { this.tilt = Math.sign(this.tilt) * (MOST + 0.02); this.turn *= -0.3; } }
    if (!this.stage && !this.busy && (this.left -= dt) < 0) { /* once she is gone, everything goes back to its place, and another hock down from its hook */ const o = this.goods.find((q) => q.in); if (o) { this.#moves(o); this.left = 0.25; } else if (!this.goods[3].o.visible && near > 3) { const h = this.goods[3]; h.in = false; h.go = 1; h.o.visible = true; h.o.position.copy(h.home); LIE.hock(h.o, 0.2); this.spares[1].visible = false; } } this.#carries(dt); this.#hangs(dt); this.#hand(dt);
  }
}
/** A slice, as big as her nose */
const makeBite = () => mesh(new THREE.BoxGeometry(0.026, 0.010, 0.02), new THREE.MeshStandardMaterial({ color: 0x8a3a2c, roughness: 0.5 }));
