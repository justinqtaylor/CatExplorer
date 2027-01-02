import * as THREE from 'three';
import { clamp, lerp, rng, smooth } from '../../core/util.js';
import { CAT_SCALE } from '../../entities/catModel.js';
import { Toy } from '../toy.js';
import { Frame, R, apart, at, heightTo, lean, noise3 } from './ball.js';
import { coverAt } from './cover.js';
import { BIG, SUN } from './hours.js';
import { RoundPhysics } from './physics.js';
import { GLOBE, fluffMaterial, flyer, greenMaterial, moth, seedHead, tuft } from './seedlook.js';

// Flowers in the dark. The tall seed heads open only in sunlight, and fill with it. Where it is always night the same plants stand there too, but no morning has ever come to them, and they are shut.
// She takes an open one along in her mouth, on her own feet or on a back. Where it is dark she shakes it off: wherever a seed comes down, pale flowers open, for good, and shut seed heads close by open as well.
// It is she who chooses the place. All of them are written down (`#write`), so the night keeps every patch that she has made.

const V = THREE.Vector3, UP = new V(0, 1, 0), v = new V(), w = new V(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), OPEN = -1e3, SHUT = 1e9;
/** Where they stand (meters straight ahead from the start, and to the left), and what stands next to it. In the sun they are open. */
const STANDS = [{ at: [24.5, 8], n: 16, name: 'The seed heads near the shuttle' }, { at: [487.5, -7.5], n: 11, name: 'The seed heads by the standing stones' }, { at: [1296, -42], n: 11, name: 'The night by the round stones' }, { at: [970, -8.5], n: 9, name: 'The night by the stone steps' }, { at: [1137.5, 35.6], n: 9, name: 'The night by the balanced rock' }];
/** From here on it is dark enough (the sine of the height of the sun), how large a patch is, how many tufts stand in it, how far two patches have to be apart, and how many there can be: all of them are saved, and each one takes 3 ms when the level is loaded */
const DARK = -0.2, WIDE = 3.3, TUFTS = 460, APART = 4.5, MOST = 100, SEEDS = 46, FAR = 85;
const dark = (d) => d.dot(SUN) < DARK;
/** The place `x` meters to the left and `z` ahead of another, ahead being the way to something in the sky */
function near(d, to, x, z) { const t = new V().copy(to).addScaledVector(d, -to.dot(d)).normalize(), l = new V().crossVectors(d, t); return new V().copy(d).addScaledVector(t, Math.tan(z / R)).addScaledVector(l, Math.tan(x / R)).normalize(); }
const ground = (d, up = 0, out = new V()) => out.copy(d).multiplyScalar(R + heightTo(d.x, d.y, d.z) + up);

/** One kind of plant, many times over: `birth` says for each when it opens */
function crowd(g, mat, n, cast) { const own = new THREE.BufferGeometry(); for (const k in g.attributes) own.setAttribute(k, g.attributes[k]); own.setIndex(g.index); own.setAttribute('shade', new THREE.InstancedBufferAttribute(new Float32Array(n * 2).fill(1), 2)); own.setAttribute('birth', new THREE.InstancedBufferAttribute(new Float32Array(n).fill(OPEN), 1)); const m = new THREE.InstancedMesh(own, mat, n); m.castShadow = !!cast; m.receiveShadow = true; return m; }

export class Seeds extends Toy {
  exit = null; stands = true;
  constructor(level) {
    super(level, 'seeds'); const G = this.game, cat = { at: level.meadow.cat, way: level.meadow.way }; this.done = G.noted('seeds'); this.begun = this.done || this.activity.got > 0; this.t = this.rest = 0; this.has = null; this.patches = []; this.group = new THREE.Group(); level.globe.add(this.group); this.fine = !!level.photo;
    this.mats = { green: greenMaterial([0, 0.05, 0.05, 1], cat), fluff: fluffMaterial([0, 0.05, 0.16, 0.8], cat), tuft: greenMaterial([1, 0.045, 0.012, 1], cat), moth: greenMaterial([-1, 0, 0.03, 1], cat) }; this.heads = [1, 2, 3].map((s) => { const h = seedHead(s * 7, { fine: this.fine ? 1 : 0.5 }); if (this.fine) h.afar = seedHead(s * 7, { afar: true }).fluff; return h; }); this.tufts = [0, 1].map((far) => [11, 12].map((s) => tuft(s, !far)));
    this.stands_ = STANDS.map((s, i) => this.#stand(s, i)); { const c = seedHead(5, { cut: true, fine: this.fine ? 1 : 0.5 }), g = (this.mine = new THREE.Group()), all = [crowd(c.green, this.mats.green, 1, true), crowd(c.fluff, this.mats.fluff, 1)]; for (const m of all) { m.setMatrixAt(0, M.identity()); g.add(m); } this.top = c.top; this.shades = all.map((m) => m.geometry.attributes.shade); }
    this.fly = crowd(flyer(), this.mats.fluff, SEEDS); this.fly.visible = false; this.moths = crowd(moth(), this.mats.moth, 9); this.moths.visible = this.fly.frustumCulled = this.moths.frustumCulled = false; this.group.add(this.fly, this.moths);
    for (const k of G.progress.notes) if (/^bloom\w+$/.test(k)) { const n = parseInt(k.slice(5), 36); if (n >= 0) this.#keep(this.#bloom(at(Math.floor(n / 1700) / 2, ((n % 1700) - 850) / 2), OPEN), OPEN); }
    level.log.add({ id: 'planet:seeds', title: 'Flowers in the dark', from: 'The seed heads near the shuttle', act: 'seeds', about: 'The tall seed heads only open in sunlight, and they fill up with it. The same plants grow on the other side of this world, but it\u2019s always night there, so they\u2019ve never opened.', begun: () => this.begun, done: () => this.done, next: () => this.#next(), marks: () => this.#marks().map(({ pos, label }) => ({ x: pos.x, y: pos.y, z: pos.z, near: 9, label })) });
    // Hana would like one for the garden on the ship (ship/pale.js)
    level.log.add({ id: 'planet:pale', title: 'A seed head for Hana', from: 'Hana', quiet: true, about: 'The pale flowers here only open where it\u2019s always night. Hana would like some for the empty bed in the garden on the ship.', begun: () => this.wanted || (this.packed && G.noted('pale_ask')), done: () => this.packed, next: () => (this.has ? 'Get into the shuttle with the seed head in your mouth' : 'Take one of the open seed heads with you into the shuttle. They\u2019re in the sun, and the nearest ones are close to where you landed'), marks: () => { const C = level.compass, S = this.stands_[0]; return [this.has ? { ...C.place(level.landing.top, 1.6, 'tern', new V()), near: 4, label: 'Tern 2' } : { ...C.place(S.d, 1.2, S.name, new V()), near: 3, label: S.name }]; } });
    if (this.patches.length && !this.done) { this.done = this.begun = true; G.note('seeds'); } // she left before it was over
    // The one that came to the first flowers lives there from now on
    if (this.done && this.patches[0]) level.herd.settle(level.herd.night, near(this.patches[0].d, BIG, 5, 3));
  }

  // ---- The plants ----
  #stand(s, i) {
    const r = rng(40 + i), d = at(...s.at), S = { ...s, d, sun: !dark(d), plants: [], r: 0 }; for (let k = 0; k < s.n; k++) { const a = k * 2.4 + r() * 0.5, m = 0.25 + 2.3 * Math.sqrt(k / s.n) + r() * 0.25, e = near(d, SUN, Math.sin(a) * m, Math.cos(a) * m); S.plants.push({ d: e, v: k % 3, size: lerp(0.78, 1.6, r() ** 1.3), yaw: r() * 6.283, tip: [(r() - 0.5) * 0.16, (r() - 0.5) * 0.16], birth: S.sun ? OPEN : SHUT, gone: 0, grown: 1 }); }
    S.sets = this.heads.map((h, j) => { const n = S.plants.filter((p) => p.v === j).length; const m = crowd(h.fluff, this.mats.fluff, n); m.near = m.far = m.geometry; if (h.afar) { const { shade, birth } = m.near.attributes; m.far = h.afar.clone().setAttribute('shade', shade).setAttribute('birth', birth); } return [crowd(h.green, this.mats.green, n, true), m]; }); this.group.add(...S.sets.flat()); this.#lay(S); return S;
  }
  /** Writes down where each of them is, and how far it has grown again */
  #lay(S) { const n = [0, 0, 0]; for (const p of S.plants) { const i = n[p.v]++, e = p.d, y = ground(e, -0.01, w), k = Math.max(1e-4, p.size * p.grown); q.setFromUnitVectors(UP, e).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(p.tip[0], p.yaw, p.tip[1]))); M.compose(y, q, v.setScalar(k)); for (const m of S.sets[p.v]) { m.setMatrixAt(i, M); m.geometry.attributes.shade.setXY(i, coverAt(e.x, e.y, e.z, 2), coverAt(e.x, e.y, e.z, 3)); m.geometry.attributes.birth.setX(i, p.birth); } p.top = v.copy(this.heads[p.v].top).multiplyScalar(p.size).applyQuaternion(q).add(w).clone(); } for (const m of S.sets.flat()) { m.boundingSphere = null; m.instanceMatrix.needsUpdate = m.geometry.attributes.shade.needsUpdate = m.geometry.attributes.birth.needsUpdate = true; } }

  /** A patch of flowers around a place. `birth`: when the first ones open. Nothing at all if there is no room for most of them; one that was saved always comes back. */
  #bloom(d, birth) {
    const F = new Frame().put(d), ph = new RoundPhysics(F, this.level.things), n = this.fine ? TUFTS : TUFTS >> 1, r = rng(Math.floor(Math.abs(d.x * 9973 + d.y * 7919 + d.z * 6113) * 100)), up = new V(), here = new V(), L = [], s0 = d.x * 40 + d.z * 25;
    for (let i = 0; i < n; i++) { const a = i * 2.39996 + r() * 0.5, k = Math.sqrt((i + 0.5) / n), edge = 0.86 + 0.42 * noise3(Math.sin(a) * 1.7 + s0, Math.cos(a) * 1.7, s0), m = WIDE * k * edge * (0.94 + r() * 0.12), e = near(d, BIG, Math.sin(a) * m, Math.cos(a) * m), h = heightTo(e.x, e.y, e.z); if (h < 0.14 || lean(e, up).dot(e) < 0.72) continue; F.here(ground(e, 0, w), here); if (ph.ground(here.x, here.z, here.y + 0.8).col) continue;
      q.setFromUnitVectors(UP, w.copy(up).lerp(e, 0.4).normalize()); const to = v.copy(BIG).applyQuaternion(q.clone().invert()), yaw = Math.atan2(to.x, to.z) + (r() - 0.5) * 1.5, s = lerp(0.85, 1.35, r()) * (1 - 0.35 * smooth(0.75, 1, k)); q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw)); L.push({ m, d: e, v: i % 2, mat: new THREE.Matrix4().compose(ground(e, -0.012, w), q, v.setScalar(s)), birth: birth === OPEN ? OPEN : birth + 0.6 + m * 1.1 + r() * 1.6 }); }
    if (L.length < (birth === OPEN ? 1 : n * 0.3)) return null; const p = { d, L, birth, high: ground(d).length() - R, at: ground(d, 0.1) }; p.sets = [0, 1].map((far) => [0, 1].map((k) => { const own = L.filter((t) => t.v === k), m = crowd(this.tufts[far][k], this.mats.tuft, Math.max(1, own.length)); own.forEach((t, i) => { m.setMatrixAt(i, t.mat); m.geometry.attributes.shade.setXY(i, coverAt(t.d.x, t.d.y, t.d.z, 2), coverAt(t.d.x, t.d.y, t.d.z, 3)); t.put = (b) => { m.geometry.attributes.birth.setX(i, b); m.geometry.attributes.birth.needsUpdate = true; }; (t.all ||= []).push(t.put); t.put(t.birth); }); m.visible = false; this.group.add(m); return m; })); return p;
  }
  /** From now on it belongs to the night, and the shut seed heads close by have had their morning too. */
  #keep(p, birth) { if (!p) return; this.patches.push(p); for (const S of this.stands_) if (!S.sun && apart(S.d, p.d) < 13) { S.lit = true; for (const o of S.plants) if (o.birth === SHUT) o.birth = birth === OPEN ? OPEN : birth + 4 + apart(o.d, p.d) * 0.35; this.#lay(S); } }
  #write(d) { const a = Math.round(((Math.atan2(d.z, d.y) * R + Math.PI * 2 * R) % (Math.PI * 2 * R)) * 2), l = Math.round(Math.asin(d.x) * R * 2) + 850; this.game.note('bloom' + (a * 1700 + l).toString(36)); }

  // ---- What she can do ----
  /** She has shaken it off, and somebody is on the way to the flowers: then the card sends her nowhere else */
  get packed() { return this.game.pockets.has('seedhead'); }
  get wanted() { const G = this.game; return G.noted('pale_ask') && !G.noted('pale_in') && !this.packed; }
  /** She is getting into the shuttle with one in her mouth: it comes along */
  #packs() { const G = this.game, L = this.level, m = L.landing?.mode; if ((m !== 'in' && m !== 'up') || this.packed || G.noted('pale_in')) return; const asked = this.wanted; this.#drop(); G.keep('seedhead'); if (asked) L.log.ended('planet:pale'); }
  get waits() { return !!this.show && !this.done; }
  /** The nearest ones first: the card names them, and the mark leads to them */
  get #nearest() { const L = this.level; return this.stands_.filter((S) => (this.has ? !S.sun && !S.lit : S.sun)).sort((a, b) => apart(a.d, L.top) - apart(b.d, L.top)); }
  #next() { const S = this.#nearest[0], by = S ? ' ' + S.name.replace(/^The (seed heads|night) /, '') : ''; return this.waits ? 'Stay with the flowers for a while' : !this.has ? `Take one of the open seed heads with you. They\u2019re in the sun${by}` : dark(this.level.top) || !S ? 'Shake it out wherever you\u2019d like flowers' : `Carry it to where it\u2019s always night. The nearest night is${by === ' by the round stones' ? ' behind the place where you began,' : ''}${by}`; }
  #marks() { const C = this.level.compass, s = this.show; return this.waits ? [{ pos: C.place(s.plan.d, 0.8, s, new V()), label: 'The new flowers' }] : this.#nearest.map((S) => ({ pos: C.place(S.d, 1.2, S.name, new V()), label: S.name })); }
  markers() { return this.#marks(); }
  /** Which plant is close by? The one she looks at counts more. */
  #close() { let best = null, bd = 1.05; for (const S of this.stands_) { if (apart(this.level.top, S.d) > 6) continue; for (const o of S.plants) { if (o.gone > 0 || o.grown < 0.95) continue; const p = this.cat.pos, h = this.level.frame.here(ground(o.d, 0, v), v), x = h.x - p.x, z = h.z - p.z, m = Math.hypot(x, z) - 0.25 * (Math.sin(this.cat.yaw) * x + Math.cos(this.cat.yaw) * z) / (Math.hypot(x, z) || 1); if (m < bd) { bd = m; best = { S, o }; } } } return best; }
  target(p) {
    if (p.host || this.rest > 0 || !p.grounded) return null; const L = this.level, F = L.frame;
    if (this.has) { const night = dark(L.top); if (!night && p.speed > 0.2) return null; /* not by accident on the way */ const pos = p.model.noseWorld(new V()); return { pos, label: night ? 'Shake it out' : 'Let it go', range: 1, weight: night ? 0.9 : 2.2, act: () => this.shake() }; }
    if (p.model.held) return null; const c = this.#close(); if (!c) return null; const open = c.o.birth < L.time - 3.4, pos = F.here(v.copy(c.o.top), new V()); pos.y = Math.min(pos.y, p.pos.y + 0.75); return { pos, label: open ? 'Take a seed head' : 'Sniff at it', range: 1.4, act: () => (open ? this.take(c.S, c.o) : this.sniff(c.o)) };
  }
  #begin() { if (this.begun || this.wanted) return; /* first Hana's, and this one after it */ this.begun = true; this.level.log.began('planet:seeds'); }
  sniff(o) { const p = this.cat, h = this.level.frame.here(v.copy(o.top), v); p.yaw = Math.atan2(h.x - p.pos.x, h.z - p.pos.z); this.rest = 1; this.game.audio.hiss({ f0: 1900, f1: 1300, t: 0.09, g: 0.05 }); this.game.audio.hiss({ f0: 1900, f1: 1300, t: 0.09, g: 0.05, delay: 0.17 }); this.game.hud.hint('It\u2019s shut. These only open in sunlight, and here it\u2019s always night', 5); this.#begin(); }
  take(S, o) {
    const p = this.cat, h = this.level.frame.here(v.copy(o.top), v); p.yaw = Math.atan2(h.x - p.pos.x, h.z - p.pos.z); o.gone = 50; o.grown = 0; this.#lay(S); this.has = p.model; this.mine.scale.setScalar(1 / CAT_SCALE); p.model.carry(this.mine); this.swing = { x: 0, z: 0, vx: 0, vz: 0 }; this.#hold(0); this.rest = 0.6; this.game.audio.rustle(0.16); this.#begin(); const first = !this.took; this.took = true; if (this.wanted) this.level.log.follow('planet:pale'); if (!this.done && first) this.earn(4, 'A seed head full of light', p.pos); if (this.wanted) this.game.hud.hint('Get into the shuttle with it, and it comes along to Hana', 6); else if (first || !this.done) this.game.hud.hint(dark(this.level.top) ? 'Click to shake it out wherever you\u2019d like flowers' : 'Carry it to where it\u2019s always night, and shake it out there', 6); this.said = dark(this.level.top);
  }
  /** Crosswise in her mouth, the globe beside her cheek. It swings a little when she runs. */
  #hold(dt) { const m = this.mine, s = this.swing, p = this.cat, g = this.shades; if (dt) { const v0 = Math.min(p.speed, 12); s.vx += (-v0 * 0.035 - s.x) * 60 * dt - s.vx * 6 * dt; s.vz += (Math.sin(this.level.time * (5 + v0)) * v0 * 0.010 - s.z) * 70 * dt - s.vz * 7 * dt; s.x += s.vx * dt; s.z += s.vz * dt; } m.position.set(0.004, -0.015, 0.110); m.rotation.set(0.10 + s.x, 0, -1.24 + s.z, 'YXZ'); const d = this.level.top, a = coverAt(d.x, d.y, d.z, 2), b = coverAt(d.x, d.y, d.z, 3); for (const o of g) if (o.getX(0) !== a || o.getY(0) !== b) { o.setXY(0, a, b); o.needsUpdate = true; } }

  /** She shakes her head, and the wind takes them. Moving on ends it early: what flies flies. */
  shake() {
    const p = this.cat, L = this.level, night = dark(L.top), G = this.game; this.plan = null;
    if (night) { if (this.patches.length >= MOST) { this.rest = 1; return G.hud.hint('You\u2019ve planted all the flowers the night has room for', 5); } if (this.patches.some((o) => apart(o.d, L.top) < APART)) { this.rest = 1; return G.hud.hint('There are already flowers here, so look for a place that\u2019s still dark', 4); } const d = near(L.top, L.frame.ballWay(Math.sin(p.yaw), 0, Math.cos(p.yaw), v), 0, 1.1); this.plan = this.#bloom(d, L.time + 1.9); if (!this.plan) { this.rest = 1; return G.hud.hint('There\u2019s no room for flowers here, so look for open, dry ground', 4); } }
    this.hold = 0; this.loose = false; p.attach(this); G.audio.rustle(0.2);
  }
  control(dt, p, input, mv) {
    const t = (this.hold += dt); p.vel.set(0, 0, 0); p.speed = p.hostSpeed = 0; p.pose = 'stand'; const k = smooth(0, 0.15, t) * (1 - smooth(0.75, 1, t)); this.swing.z = Math.sin(t * 30) * 0.5 * k; p.yaw += Math.cos(t * 30) * 0.035 * k; if (t > 0.35 && !this.loose) this.#release(); return t < 1.05 && !(this.loose && mv.mag > 0.4);
  }
  /** Something else has called her away before they were loose: then she still has it. */
  released(p) { this.rest = 0.8; if (!this.loose && this.plan) { for (const m of this.plan.sets.flat()) { m.removeFromParent(); m.geometry.dispose(); } this.plan = null; } }
  #release() {
    const p = this.cat, L = this.level, F = L.frame, G = this.game, r = Math.random; this.loose = true; const from = this.mine.localToWorld(v.copy(this.top)), c = F.ball(from.x, from.y, from.z, new V()); this.#drop(); G.audio.hiss({ f0: 1400, f1: 3600, t: 0.7, g: 0.09, q: 0.7 });
    const plan = this.plan, S = (this.air = { t: 0, plan, list: [] }), up = c.clone().normalize(), ahead = F.ballWay(Math.sin(p.yaw + 0.5), 0, Math.cos(p.yaw + 0.5), new V()); const spots = plan ? [...plan.L].sort(() => r() - 0.5) : null;
    for (let i = 0; i < SEEDS; i++) { const a = r() * 6.283, z = r() * 1.7 - 0.7, l = Math.sqrt(1 - Math.min(1, z * z)), out = near(up, ahead, Math.sin(a) * l, Math.cos(a) * l).sub(up).multiplyScalar(R).addScaledVector(up, z), spot = spots && spots[i % spots.length], to = spot ? ground(spot.d, 0.10) : ground(near(up, ahead, (r() - 0.5) * 16, 22 + r() * 22), 4 + r() * 7), flat = to.distanceTo(c), long = plan ? 2.2 + flat * 0.75 + r() * 1.8 : 7 + r() * 4; S.list.push({ a: c.clone().addScaledVector(out, GLOBE * 0.9), out, to, long, wait: r() * 0.35, high: plan ? 0.35 + r() * 0.9 : 0, own: r() * 6.283, spot }); if (spot) for (const put of spot.all) put(L.time + long - 0.5); }
    this.fly.visible = true; this.#seeds(0); if (!plan) { if (!this.told) { this.told = true; G.hud.hint('It\u2019s too light here for the pale flowers. They only open where it\u2019s always night', 6); } return; } this.#keep(plan, L.time + 1.5); this.#write(plan.d); this.show = { t: 0, plan, first: this.patches.length === 1 || !this.done, step: 0 };
  }
  #drop() { if (this.has?.held === this.mine) this.has.carry(null); this.has = null; }

  // ---- What happens then ----
  /** The seeds on their way: out in all directions, a little up, and down where their flower will be */
  #seeds(dt) {
    const S = this.air; if (!S) return; S.t += dt; let left = 0; S.list.forEach((s, i) => { const t = S.t - s.wait, k = clamp(t / s.long), burst = 1 - Math.exp(-Math.max(0, t) * 3.2), e = smooth(0.04, 1, k); w.copy(s.a).addScaledVector(s.out, 0.42 * burst * (1 - e)); w.lerp(s.to, e); const up = v.copy(w).normalize(); w.addScaledVector(up, s.high * Math.sin(Math.PI * Math.min(1, k * 1.05)) * (1 - 0.3 * k)); const sway = (1 - k) * 0.10 * burst; q.setFromUnitVectors(UP, up); w.add(new V(Math.sin(t * 2.1 + s.own) * sway, 0, Math.cos(t * 1.7 + s.own * 2) * sway).applyQuaternion(q)); q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t * 2.3 + s.own) * 0.35, s.own + t * 0.6, Math.cos(t * 1.9 + s.own) * 0.35))); const size = k >= 1 ? 1e-4 : S.plan ? 1.25 * (1 - smooth(0.93, 1, k)) : 1.25 * (1 - smooth(0.7, 1, k)); if (k < 1) left++; this.fly.setMatrixAt(i, M.compose(w, q, v.setScalar(Math.max(1e-4, size)))); }); this.fly.instanceMatrix.needsUpdate = true; if (!left) { this.air = null; this.fly.visible = false; }
  }
  /** The flowers open, moths come, and an animal of the night that has never seen anything like it. It feeds there, and then it goes to her. */
  #after(dt) {
    const s = this.show; if (!s) return; const G = this.game, H = this.level.herd, t = (s.t += dt), d = s.plan.d;
    if (s.step === 0 && t > 5.5) { s.step = 1; [0, 1, 2].forEach((i) => G.audio.tone({ f: [392, 494, 587][i], t: 1.8, g: 0.035, delay: i * 0.35, wet: 1, a: 0.3 })); if (this.done) { if (this.activity.got < this.activity.cap) this.earn(3, 'More flowers in the night', this.cat.pos); s.step = 9; } else { this.earn(this.patches.length > 1 ? 3 : 8, 'Flowers in the night', this.cat.pos); G.hud.hint('These flowers stay open for good', 6); } this.#call(d, !s.first); }
    if (s.step === 1 && (s.guest?.called?.eating || t > 45)) { s.step = 2; this.done = true; this.level.log.ended('planet:seeds'); /* before the last points, or the log forgets which one she was following */ const k = this.activity; this.earn(Math.max(6, Math.min(8, k.cap - k.got)), 'Somebody likes them', this.cat.pos); G.note('seeds'); G.hud.hint('It\u2019s never seen flowers like these, and from now on it\u2019ll stay near them', 7); }
    if (s.step > 1 && t > 60) this.show = null;
  }
  /** It comes from the other side of the flowers, where one can see it, and never stands between her and the camera. If it is behind the camera, it is put where it comes from the right side: nobody can see that. */
  #call(d, again) {
    const H = this.level.herd, F = this.level.frame, c = this.game.camera.position, eye = F.ball(c.x, c.y, c.z, new V()), out = new V().copy(d).multiplyScalar(R).sub(eye), side = new V(), deep = near(d, out, 0, 1).sub(d).normalize(), left = near(d, out, 1, 0).sub(d).normalize(), away = (a) => apart(H.spot(a, 0).normalize(), d), turn = (a) => { side.copy(H.spot(a, 0)).normalize().sub(d); return Math.atan2(side.dot(left), side.dot(deep)); };
    const free = H.list.filter((a) => a !== H.rider && !a.mother && !a.child && !a.called), close = free.filter((a) => away(a) < 40).sort((a, b) => away(a) - away(b)); let a = H.night; if (a === H.rider || (again && away(a) > FAR)) a = close[0]; if (!a) return; if (away(a) > FAR || (Math.abs(turn(a)) > 1.9 && away(a) > 9)) H.bring(a, (i) => near(d, out, ((i * 7) % 23) - 11, 50 + (i % 5) * 3), d);
    [a, close.find((o) => o !== a)].forEach((o, i) => { if (!o) return; const w1 = clamp(turn(o), -1.15, 1.15) + (i ? (turn(a) > turn(o) ? -0.6 : 0.6) : 0), spot = (m) => near(d, out, Math.sin(w1) * m, Math.cos(w1) * m); H.visit(o, spot(2.2), spot(-3)); }); if (this.show) this.show.guest = a;
  }
  /** Moths flutter over the nearest patch, a moment after it has opened */
  #flutter(dt) {
    let p = null, bd = 30; for (const o of this.patches) { const m = apart(o.d, this.level.top); if (m < bd && this.level.time - o.birth > 7) { bd = m; p = o; } } this.moths.visible = !!p; if (!p) return; const t = this.level.time; if (this.over !== p) { this.over = p; this.k = 0; } this.k = Math.min(1, this.k + dt / 6); q.setFromUnitVectors(UP, p.d); const base = new THREE.Quaternion().copy(q), a = new V(), b = new V();
    for (let i = 0; i < 9; i++) { const place = (s, out) => { const w1 = s * (0.55 + (i % 4) * 0.13) + i * 2.1, r1 = WIDE * (0.35 + 0.4 * Math.sin(s * 0.21 + i * 1.7) ** 2), x = Math.sin(w1) * r1 + 0.18 * Math.sin(s * 3.7 + i), z = Math.cos(w1 * 0.83 + i) * r1 + 0.16 * Math.cos(s * 4.3 + i * 2), y = 0.24 + 0.16 * Math.sin(s * 1.3 + i * 1.9) + 0.07 * Math.sin(s * 5.1 + i) + (1 - this.k) * (1.6 + i * 0.2); out.set(x, 0, z).applyQuaternion(base).addScaledVector(p.d, R).normalize(); return ground(out, y, out); }; place(t, a); place(t + 0.05, b); const f = b.sub(a), up = w.copy(a).normalize(); f.addScaledVector(up, -f.dot(up)).normalize(); M.makeBasis(v.crossVectors(up, f), up, f).setPosition(a); this.moths.setMatrixAt(i, M.scale(v.setScalar(1.35))); } this.moths.instanceMatrix.needsUpdate = true;
  }

  update(dt) {
    const p = this.cat, L = this.level, eye = this.game.camera.position, e = L.frame.ball(eye.x, eye.y, eye.z, new V()); this.rest = Math.max(0, this.rest - dt);
    // The other cat has taken over, or somebody else has put something into her mouth
    if (this.has && this.has.held !== this.mine) { this.has = null; } else if (this.has && this.has !== p.model) { this.has.carry(null); if (p.model.held) this.has = null; else { this.has = p.model; p.model.carry(this.mine); } } if (this.has) this.#packs(); if (this.has) { this.#hold(dt); const night = dark(L.top); if (night && !this.said && !this.done) this.game.hud.hint(p.host ? 'It\u2019s dark enough here. Get off and shake it out wherever you like' : 'It\u2019s dark enough here. Click to shake it out wherever you like', 6); this.said = night; }
    this.#seeds(dt); this.#after(dt); this.#flutter(dt); if ((this.t -= dt) > 0) return; this.t = 0.2;
    const far = L.things.low ? 60 : 130; for (const S of this.stands_) { const m = apart(S.d, L.top), on = m < far; for (const o of S.sets.flat()) { o.visible = on && o.count > 0; if (o.far) o.geometry = m < 24 ? o.near : o.far; } if (S.sun && m < 14 && !this.shown && this.wanted) { this.shown = true; L.log.follow('planet:pale'); this.game.hud.hint('These are the seed heads that Hana would like', 5); } if (S.sun && !this.begun && !this.wanted && m < 7) { this.#begin(); this.game.hud.hint('These seed heads are open, and full of light. Where it\u2019s always night they\u2019re shut', 6); }
      let laid = false; for (const o of S.plants) { if (o.gone > 0 && (o.gone -= 0.2) <= 0 && m < 9) o.gone = 1; /* not while she looks */ else if (o.gone <= 0 && o.grown < 1) { o.grown = Math.min(1, o.grown + 0.02); laid = true; } } if (laid) this.#lay(S); }
    for (const o of this.patches) { const m = o.at.distanceTo(e), n = m < (L.things.low ? 0 : 8.5) ? 0 : 1; o.sets.forEach((s, k) => s.forEach((c) => { c.visible = m < far * 1.3 && k === n; })); }
  }
}
