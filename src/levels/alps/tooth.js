import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, wrapAngle, TAU } from '../../core/util.js';
import { Kit } from '../../world/kit.js';
import { scatter } from '../../world/plants.js';
import { Ibex } from '../../entities/wild.js';
import { Stance } from '../../entities/stance.js';
import { halo } from '../farm/cottage.js';
import { Toy } from '../toy.js';
import { tower } from './nature.js';
import { paints } from './bits.js';
import { HUT_Y, PLACES, TOOTH_UP } from './layout.js';

const V = THREE.Vector3, tmp = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), rnd = (a, b) => a + (b - a) * Math.random();

/** The rock tower: beds of stone piled up like plates, each [radius, height]. It leans a little. */
const PLATES = [[4.7, 1.2], [4.3, 1.1], [4.35, 1.25], [3.7, 1.0], [3.4, 1.3], [3.45, 1.0], [2.9, 1.25], [2.65, 1.1], [2.7, 1.2], [2.25, 1.0], [2.05, 1.3], [2.1, 1.05], [1.75, 1.15]];
export const TOP = PLATES.reduce((s, p) => s + p[1], 0), lean = (y) => [y * 0.055 + Math.sin(y * 0.5) * 0.12, -y * 0.03];
const radius = (y) => { let h = 0; for (const [r, d] of PLATES) { h += d; if (y <= h) return r; } return PLATES.at(-1)[0]; };
/** Steps that go round it, from the end of the path to just under the top. */
export const STEPS = (() => { const R = rng(41), list = []; let a = 2.75; for (let y = 0.62; y < TOP - 0.55; y += R.range(0.8, 0.94)) { const r = Math.max(radius(y), radius(y - 0.5)) + 0.28, [lx, lz] = lean(y), s = lerp(1.75, 1.35, y / TOP); list.push({ x: Math.cos(a) * r + lx, z: Math.sin(a) * r + lz, y, s, a }); a += (1.42 + R() * 0.16) / (r + 0.1); } return list; })();

/** The Tooth: something to climb, somebody who lives there, and a hollow of deep snow at the bottom of the long way down. */
export class Tooth extends Toy {
  constructor(level) {
    super(level, 'summit'); this.paid = {}; const L = level, T = PLACES.tooth; this.o = new V(T.x, HUT_Y + TOOTH_UP, T.z); this.#rock(); this.#top(); this.#shelter();
    this.ibex = new Ibex({ env: L.env }); this.b = { x: 85.4, z: -66.6, yaw: -2.2, v: 0, home: new V(85.4, 0, -66.6), t: 5, shy: 0, near: 0 }; this.ibex.group.rotation.order = 'YXZ'; L.scene.add(this.ibex.group); this.b.col = L.physics.addCylinder({ x: this.b.x, z: this.b.z, r: 0.42, top: 0, bottom: 0, tag: 'nocam' });
  }
  once(key, points, label, pos) { if (this.paid[key]) return false; this.paid[key] = true; this.earn(points, label, pos); return true; }
  markers() { return [this.paid.book ? null : { pos: new V(this.o.x, this.o.y + TOP + 1.4, this.o.z), label: 'The Tooth' }, this.paid.nose ? null : { pos: new V(this.b.x, this.b.y + 1.2, this.b.z), label: 'Somebody with horns' }].filter(Boolean); }

  #rock() {
    const L = this.level, O = this.o, R = rng(7), rock = [[], [], []], ph = L.physics; let y = -0.55;
    PLATES.forEach(([r, h], i) => { const d = i ? h : h + 0.55; y += d; const [lx, lz] = lean(y - d / 2), x = O.x + lx, z = O.z + lz; ph.addCylinder({ x, z, r: r * 0.99, top: O.y + y, bottom: O.y + y - d, tag: 'rock' }); if (i === PLATES.length - 1) this.topAt = new V(x, O.y + y, z); });
    // One needle with columns round it, some broken off level: those are the STEPS. It follows PLATES and lean()
    const shape = tower(1, { high: TOP / 10, steps: STEPS.map((q) => ({ x: q.x / 10, y: q.y / 10, z: q.z / 10, a: q.a, r: q.s * 0.043 })) }), at = [{ x: O.x, y: O.y, z: O.z, s: 10 }]; L.scene.add(scatter(shape.rock, L.treeMats.rock, at), scatter(shape.snow, L.treeMats.snow, at)); for (const m of L.scene.children.slice(-2)) m.userData.wall = true; // big like a tree, but the camera has to stay out of it
    for (const [i, q] of STEPS.entries()) { const x = O.x + q.x, z = O.z + q.z; ph.addCylinder({ x, z, r: 0.43 * q.s, top: O.y + q.y, bottom: O.y + q.y - 3, tag: 'nocam' }); }
  }
  /** A wooden cross, wired down against the wind, with a tin box for the book. */
  #top() {
    const L = this.level, P = paints(L), t = this.topAt, k = new Kit(L.physics, { x: t.x, y: t.y, z: t.z - 0.75, yaw: 0.12 }); k.box(P.dark, 0.17, 2.75, 0.15, 0, -0.2, 0, { solid: false }); k.box(P.dark, 1.5, 0.16, 0.14, 0, 1.72, 0, { solid: false }); for (const [w, d, x, y] of [[0.24, 0.24, 0, 2.55], [1.52, 0.17, 0, 1.88]]) k.add(P.snow, new THREE.BoxGeometry(w, 0.055, d), x, y + 0.02, 0); for (const s of [-1, 1]) k.beam(P.steel, [s * 0.05, 1.7, 0], [s * 1.05, -0.05, 0.1], 0.012); for (const s of [-1, 1]) k.beam(P.dark, [s * 0.42, 1.76, 0], [0, 1.32, 0], 0.07);
    k.box(P.steel, 0.3, 0.2, 0.12, 0, 0.42, 0.14, { solid: false }); k.box(P.red, 0.24, 0.026, 0.09, 0, 0.62, 0.14, { solid: false }); k.cylinder(0, 0, 0.13, 2.5, -0.3, 'nocam'); k.finish(L.scene); this.box = k.world(0, 0.5, 0.2);
  }
  /** Three walls, a roof and dry hay, for whoever is caught out up here. */
  #shelter() {
    const L = this.level, S = PLACES.shelter, y = L.terrain.heightAt(S.x, S.z), P = paints(L), k = new Kit(L.physics, { x: S.x, y, z: S.z, yaw: S.yaw }), log = (a, b, r = 0.1) => { const A = new V(...a), B = new V(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), 12); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), B.clone().sub(A).normalize())); k.add(L.hutWood || P.wood, g, (A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); };
    for (let i = 0; i < 9; i++) { const h = -0.15 + i * 0.19, back = h < 1.25; if (back) log([-1.55, h, -1.05], [1.55, h, -1.05]); for (const s of [-1, 1]) if (h < 1.6) log([s * 1.4, h + 0.09, -1.2], [s * 1.4, h + 0.09, h < 1.15 ? 1.0 : 0.95 - (h - 1.15) * 2.2]); } for (const s of [-1, 1]) log([s * 1.4, -0.3, 1.02], [s * 1.4, 1.95, 1.02], 0.085); log([-1.6, 1.98, 1.02], [1.6, 1.98, 1.02], 0.085); log([-1.6, 1.36, -1.08], [1.6, 1.36, -1.08], 0.085);
    const pitch = Math.atan2(0.62, 2.1), roof = (m, w, t, d, h) => k.add(m, new THREE.BoxGeometry(w, t, d, 16, 1, 12), 0, h, 0.02, pitch, 0, 0); for (let i = 0; i < 11; i++) k.add(P.wood, new THREE.BoxGeometry(0.31, 0.04, 2.95), -1.6 + i * 0.32, 1.78, 0.02, -pitch, 0, 0.012 * (i % 3 - 1)); const s = new THREE.BoxGeometry(3.7, 0.3, 3.05, 26, 2, 20), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 1.85, z = p.getZ(i) / 1.525, e = Math.max(Math.abs(x), Math.abs(z)), up = p.getY(i) > 0.05; p.setXYZ(i, p.getX(i) * (up ? 0.97 : 1), up ? 0.13 * (1 - smooth(0.72, 1, e) * 0.9) + Math.sin(p.getX(i) * 2.1) * 0.025 + Math.sin(p.getZ(i) * 3 + 1) * 0.02 : p.getY(i) < -0.05 ? -0.1 : p.getY(i), p.getZ(i) * (up ? 0.97 : 1)); } s.computeVertexNormals(); k.add(P.snow, s, 0, 1.94, 0.02, -pitch, 0, 0);
    k.add(L.M.hayIn || L.M.hay, new THREE.SphereGeometry(1, 30, 14, 0, TAU, 0, Math.PI / 2).scale(1.2, 0.16, 0.85), 0, -0.02, -0.1); k.solid(3.1, 0.2, 0, -1.05, 1.5, -0.4); for (const q of [-1.4, 1.4]) k.solid(0.2, 2.2, q, -0.1, 1.5, -0.4); k.solid(3.5, 2.9, 0, 0.02, [1.52, 2.34], [1.32, 2.0]);
    k.add(P.dark, new THREE.CylinderGeometry(0.055, 0.055, 0.15, 10), 1.05, 1.62, 0.8); this.lamp = halo(L, k.world(1.05, 1.62, 0.8), 0.7); k.finish(L.scene); L.nooks.push({ x: S.x, z: S.z, y, r: 1.35, name: 'The shelter' }); this.hay = k.world(0, 0.12, 0); this.sy = S.yaw;
  }

  target(p) {
    if (p.pos.distanceTo(this.box) < 1.35) return { pos: this.box, label: 'Read the summit book', range: 1.35, act: () => this.#read(p) }; const b = this.b, d = Math.hypot(b.x - p.pos.x, b.z - p.pos.z);
    if (d < 1.75 && b.near > 0.8 && !b.shy) return { pos: new V(b.x, b.y + 0.75, b.z), label: 'Say hello, politely', range: 1.75, act: () => { p.yaw = Math.atan2(b.x - p.pos.x, b.z - p.pos.z); b.bow = 3.2; this.game.audio.trill(); p.happy = 3; this.level.later(1.1, () => { this.game.particles.hearts(tmp.set(b.x, b.y + 1, b.z), 5); if (!this.once('nose', 4, 'The ibex bows', tmp)) this.game.hud.pop(0, 'Old friends', tmp); }); } };
    return null;
  }
  #read(p) {
    const G = this.game, L = this.level; p.yaw = Math.atan2(this.box.x - p.pos.x, this.box.z - p.pos.z); G.audio.rustle(0.15); const again = G.pockets.has('pin');
    G.found({ icon: 'pin', title: again ? 'The summit book' : 'You found a summit pin!', text: again ? 'Your paw print is still on the last page. Somebody has written under it: “Good Büsi.”' : 'There is a pin in the box for everybody who gets this far, and you sign the book with a paw. The entry before yours is eleven years old: “Windy, but good cheese. I think I will stay. U.”', then: () => { G.keep('pin'); this.once('book', 4, 'Signed with a paw', this.box); L.later(1.4, () => { if (!this.paid.dive) G.hud.hint('It is a long way down. But that hollow on the sunny side looks soft', 5); }); } });
  }

  update(dt) {
    const p = this.cat, L = this.level, G = this.game, d = Math.hypot(p.pos.x - this.o.x, p.pos.z - this.o.z); if (d > 60) { this.ibex.group.visible = d < 130; return; } this.ibex.group.visible = true;
    if (d < 13 && !this.told && G.state === 'play') { this.told = true; G.hud.banner('The Tooth', '2,158 metres', 'There are ledges all the way round', 3.5); }
    if (p.grounded && !p.host && p.pos.y > this.topAt.y - 0.2 && Math.hypot(p.pos.x - this.topAt.x, p.pos.z - this.topAt.z) < 1.9 && this.once('top', 5, 'On top of everything', p.pos)) { G.audio.fanfare(); G.particles.sparkle(p.pos, 30); p.happy = 4; }
    if (p.lastLanding?.drop > 9 && !p.lastLanding.col && p.host?.id === 'powder') this.once('dive', 3, 'From the very top!', p.pos); this.lamp.material.opacity = 0.35 + 0.5 * L.weather.amount;
    this.#ibex(dt, p);
  }
  /** Shy of anybody who runs. Whoever comes slowly may come close. */
  #ibex(dt, p) {
    const b = this.b, L = this.level, H = L.terrain.heightAt, dx = p.pos.x - b.x, dz = p.pos.z - b.z, d = Math.hypot(dx, dz), slow = p.speed < 5; b.t -= dt; b.bow = Math.max(0, (b.bow || 0) - dt); let want = 0, pose = 'stand', a = b.yaw;
    if (d < 5.5 && !slow && !b.shy && !b.bow && !p.host) { b.shy = 3.2; b.away = Math.atan2(-dx, -dz) + rnd(-0.5, 0.5); this.game.audio.hiss({ f0: 900, f1: 500, t: 0.22, g: 0.14, q: 1.2 }); if (!this.scared) { this.scared = true; this.game.hud.hint('That was too fast. Horns do not like surprises, so walk', 4); } } b.shy = Math.max(0, b.shy - dt); b.near = d < 3 && !b.shy ? b.near + dt : 0;
    const hx = b.home.x - b.x, hz = b.home.z - b.z, off = Math.hypot(hx, hz); if (b.shy > 0) { a = off > 9 ? Math.atan2(hx, hz) : b.away; want = 4.6 * smooth(0, 0.8, b.shy); } else if (off > 1.2 && d > 4) { a = Math.atan2(hx, hz); want = 1.1; } else if (d < 9) a = Math.atan2(dx, dz); else if (b.t < 0) { b.t = rnd(7, 16); b.rest = Math.random() < 0.45; }
    if (d > 10 && b.rest && !want) pose = 'lie'; if (L.weather.amount > 0.6 && !want) pose = 'lie'; if (b.bow > 0) pose = 'bow'; b.v = damp(b.v, want, 4, dt); b.yaw = dampAngle(b.yaw, a, want > 2 ? 4 : 1.3, dt); b.x += Math.sin(b.yaw) * b.v * dt; b.z += Math.cos(b.yaw) * b.v * dt; b.y = H(b.x, b.z); L.physics.move(b.col, b.x, b.z); b.col.t0 = b.y + 1.0; b.col.b0 = b.y - 0.4;
    const S = (b.stand ||= new Stance(L, 0.325, 0.4, 0.1, { sink: 0.02, up: 0.5, reach: 0.3 })).update(dt, b.x, b.y, b.z, b.yaw, { moved: b.v * dt, lying: pose === 'lie' }), g = this.ibex.group; g.position.set(b.x, S.y, b.z); g.rotation.set(S.pitch, b.yaw, S.roll); this.ibex.update(dt, { soles: S.soles, speed: b.v, pose, look: d < 14 ? tmp.copy(p.pos).setY(p.pos.y + 0.35) : null, chew: b.v < 0.2 && !b.bow });
    if (b.v > 0.5 && (b.step = (b.step || 0) - b.v * dt) < 0) { b.step = 0.33; b.odd = !b.odd; const k = b.odd ? 0.12 : -0.12; L.trail.dent(b.x + Math.cos(b.yaw) * k, b.z - Math.sin(b.yaw) * k, 0.05, 0.065, b.yaw, 0.9); }
  }
}
