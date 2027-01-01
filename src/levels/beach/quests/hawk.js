import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { makeFish } from '../../../entities/animals.js';
import { makeOsprey } from '../../../entities/shorebirds.js';
import { makeFrigate } from '../../../entities/frigate.js';
import { SEA, outAt } from '../layout.js';
import { seaward } from '../island.js';
import { TownKit } from '../town/parts.js';
import { stickNest } from '../sticks.js';
import { Quest } from './quest.js';

// North Bay: an osprey with its nest on a pole, and a frigatebird that lets it do the fishing and then takes the fish away from it. The fish falls down, and somebody who stands underneath can catch it. She puts it down, and the hawk comes and takes it to its nest after all.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random(), POLE = { x: 905, z: 215 }, HIGH = 7.2, WANT = 3, FALL = 1.95;

export class Hawk extends Quest {
  constructor(level) {
    super(level, 'hawk'); const y = level.heightAt(POLE.x, POLE.z), k = new TownKit(level.physics, { x: POLE.x, y, z: POLE.z, yaw: 0.4 }), c = level.town.mats.c, R = rng(12), S = level.scene;
    // An old power pole with a platform on it, and a great heap of sticks on that
    k.add(c.pole, new THREE.CylinderGeometry(0.10, 0.135, HIGH + 0.6, 12), 0, HIGH / 2 - 0.3, 0); k.cylinder(0, 0, 0.15, HIGH, -1).tag = 'nocam'; k.box(c.weathered, 1.1, 0.05, 1.1, 0, HIGH, 0, { solid: false }); for (const s of [-1, 1]) { k.beam(c.weathered, [-0.52, HIGH - 0.05, s * 0.4], [0.52, HIGH - 0.05, s * 0.4], 0.08); k.beam(c.weathered, [0, HIGH - 0.62, 0], [0, HIGH - 0.08, s * 0.42], 0.06); }
    stickNest(level, POLE.x, y + HIGH + 0.05, POLE.z, 0.36, 12); k.finish(S); level.fade(k.group, 0, 700);
    this.nest = new V(POLE.x, y + HIGH + 0.42, POLE.z); const [sx, sz] = seaward(POLE.x, POLE.z); this.sea = new V(sx, 0, sz); let d = 0; while (d < 400 && outAt(POLE.x + sx * d, POLE.z + sz * d) < 38) d += 4; this.spot = new V(POLE.x + sx * d, SEA, POLE.z + sz * d);
    this.osprey = Object.assign(makeOsprey(), { pos: this.nest.clone(), v: new V(), yaw: 1.2 }); this.osprey.group.scale.setScalar(1.12); this.frigate = Object.assign(makeFrigate(), { pos: this.nest.clone().add(new V(20, 16, 0)), v: new V(), yaw: 0 }); this.frigate.group.scale.setScalar(1.15); S.add(this.osprey.group, this.frigate.group);
    this.fish = makeFish(); this.fish.group.visible = false; S.add(this.fish.group); this.fishAt = 'none'; this.from = new V(); this.shade = new THREE.Mesh(new THREE.CircleGeometry(0.34, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1c140c, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.shade.renderOrder = 2; this.shade.visible = false; S.add(this.shade);
    this.state = 'nest'; this.t = 5; this.n = 0; this.a = 0; this.land = new V();
  }
  markers() { return this.done ? [] : [{ pos: this.nest, label: 'A fish hawk' }]; }
  /** Fly there: turns, leans into it, and speeds up or slows down gently. */
  #fly(b, to, speed, dt, o = {}) {
    const dx = to.x - b.pos.x, dy = to.y - b.pos.y, dz = to.z - b.pos.z, l = Math.hypot(dx, dy, dz) || 1, s = Math.min(speed, l * 1.7 + 0.6), k = o.k || 1.8; b.v.x = damp(b.v.x, (dx / l) * s, k, dt); b.v.y = damp(b.v.y, (dy / l) * s, k, dt); b.v.z = damp(b.v.z, (dz / l) * s, k, dt); b.pos.addScaledVector(b.v, dt); const f = Math.hypot(b.v.x, b.v.z); if (f > 0.3) { const w = Math.atan2(b.v.x, b.v.z), turn = wrapAngle(w - b.yaw); b.yaw = dampAngle(b.yaw, w, 4, dt); b.bank = damp(b.bank || 0, clamp(-turn * 1.5, -0.7, 0.7), 3, dt); } b.nose = damp(b.nose || 0, o.level ? 0 : clamp(-Math.atan2(b.v.y, Math.max(f, 1)) * 0.8, -0.6, 1.3), 4, dt);
    b.group.position.copy(b.pos); b.group.rotation.set(b.nose, b.yaw, b.bank || 0, 'YXZ'); return l;
  }
  #cry(n = 6, g = 0.035) { for (let i = 0; i < n; i++) this.game.audio.tone({ f: 2500 + i * 60, f1: 2100, t: 0.12, g, delay: i * 0.17, wet: 1 }); }
  update(dt) {
    const far = this.far, O = this.osprey, F = this.frigate, near = far < 95, seen = far < 420; O.group.visible = F.group.visible = seen; if (!seen) return; dt = Math.min(dt, 0.05); const T = this.level.time, p = this.cat; this.t -= dt; this.greet(38, 'A fish hawk, and a frigatebird that would like its fish');
    // The black one goes round and round without a beat of its wings, unless there is something to take
    const chase = this.state === 'home' && this.t < 14.5; if (this.state !== 'grab') { if (chase) tmp.copy(O.pos).addScaledVector(O.v, 0.25).setY(O.pos.y + 0.9); else { this.a += dt * 0.27; tmp.set(this.nest.x + this.sea.x * 16 + Math.cos(this.a) * 19, this.nest.y + 9 + Math.sin(T * 0.23) * 2.4, this.nest.z + this.sea.z * 16 + Math.sin(this.a) * 19); } this.#fly(F, tmp, chase ? 16 : 7.5, dt, { k: chase ? 2.8 : 1.6 }); F.pose(dt, { beat: chase ? 1 : 0, open: chase ? 1 : 0.15 }); }
    const to = (n, t) => { this.state = n; this.t = t; };
    if (this.state === 'nest') { O.pos.copy(this.nest); O.v.set(0, 0, 0); O.bank = O.nose = 0; const a = Math.atan2(p.pos.x - O.pos.x, p.pos.z - O.pos.z); if (far < 30) O.yaw = dampAngle(O.yaw, a, 1, dt); O.group.position.copy(O.pos); O.group.rotation.set(0, O.yaw, 0, 'YXZ'); O.pose(dt, { yaw: far < 40 ? clamp(wrapAngle(a - O.yaw), -1.2, 1.2) : Math.sin(T * 0.3) }); if (this.t < 0) { if (near && this.fishAt === 'none' && this.game.state === 'play') { to('out', 30); if (far < 60) this.#cry(5); } else this.t = 2; } }
    // Out over the shallow water, there it stands still in the air for a moment, and then it falls
    else if (this.state === 'out') { tmp.copy(this.spot).setY(SEA + 13); O.pose(dt, { fly: 1, beat: 1 }); if (this.#fly(O, tmp, 15, dt) < 2.2) to('look', 1.7); }
    else if (this.state === 'look') { tmp.copy(this.spot).setY(SEA + 13 + Math.sin(T * 5) * 0.2); this.#fly(O, tmp, 3, dt, { level: true }); O.pose(dt, { fly: 1, beat: 1 }); if (this.t < 0) { to('dive', 5); O.v.set(this.sea.x * 2, 0, this.sea.z * 2); } }
    else if (this.state === 'dive') { O.v.y -= 11 * dt; O.pos.addScaledVector(O.v, dt); O.nose = damp(O.nose, 1.15, 6, dt); O.group.position.copy(O.pos); O.group.rotation.set(O.nose, O.yaw, 0, 'YXZ'); O.pose(dt, { fly: 0.45, beat: 0 }); const w = SEA + this.level.tide.y; if (O.pos.y < w + 0.2) { to('wet', 1.3); O.v.set(0, 0, 0); this.game.particles.burst(40, tmp.copy(O.pos).setY(w), () => { const a = rnd(0, TAU), v = rnd(0.3, 2.4); return { vx: Math.sin(a) * v, vy: rnd(1.6, 5.2), vz: Math.cos(a) * v, g: -10, life: rnd(0.6, 1.1), size: rnd(0.08, 0.22), r: 0.95, gr: 0.98, b: 1, a: 0.85 }; }); this.level.later(0.2, () => this.game.audio.hiss({ f0: 700, f1: 2400, t: 0.4, g: 0.10, q: 0.5, wet: 1 })); } }
    else if (this.state === 'wet') { O.pos.y = damp(O.pos.y, SEA + this.level.tide.y + 0.05, 5, dt); O.nose = damp(O.nose, 0, 5, dt); O.group.position.copy(O.pos); O.group.rotation.set(O.nose, O.yaw, 0, 'YXZ'); O.pose(dt, { fly: 0.8, beat: 1 }); if (this.t < 0) { to('home', 16); this.fishAt = 'claws'; this.fish.group.visible = true; this.#aim(); } }
    // Home with the fish, and the black one after it. Over the sand it has had enough, and lets go
    else if (this.state === 'home') { tmp.copy(this.drop).addScaledVector(this.sea, -3); O.pose(dt, { fly: 1, beat: 1 }); this.#fly(O, tmp, 12, dt, { k: 1.4 }); if (this.fishAt === 'claws') { const c = Math.cos(O.yaw), s = Math.sin(O.yaw); this.fish.group.position.set(O.pos.x + s * 0.06, O.pos.y - 0.10, O.pos.z + c * 0.06); this.fish.group.rotation.set(0, O.yaw, 0, 'YXZ'); if (O.pos.distanceTo(this.drop) < 3.6 || this.t < 0) { this.#cry(7, 0.05); this.fishAt = 'air'; this.air = 0; this.from.copy(this.fish.group.position); this.shade.position.copy(this.land); this.shade.visible = true; to('back', 20); if (!this.told) { this.told = true; this.game.hud.hint('It has dropped the fish! Be there when it comes down', 4); } } } }
    else if (this.state === 'back') { const l = O.pos.distanceTo(this.nest); tmp.copy(this.nest).setY(this.nest.y + Math.min(3, l * 0.2)); O.pose(dt, { fly: l < 1.4 ? 0.25 : 1, beat: 1 }); this.#fly(O, tmp, 7.5, dt, { k: 2.4 }); if (O.pos.distanceTo(this.nest) < 0.4 || this.t < 0) to('nest', this.done ? rnd(24, 40) : rnd(5, 8)); }
    else if (this.state === 'fetch') { tmp.copy(this.land).setY(this.land.y + 0.35); const l = O.pos.distanceTo(tmp); O.pose(dt, { fly: 1, beat: l < 3 ? 1 : 0.4 }); this.#fly(O, tmp, l < 2.5 ? 5 : 8, dt, { k: 2.8 }); }
    this.#fall(dt, p);
  }
  /** It has its fish back. */
  #home() { if (this.done) return; if (this.n >= WANT) this.finish('Three fish, and none for the thief', this.cat.pos); else this.game.hud.hint(this.n === 1 ? 'The hawk has its fish back, and it will go out again' : 'That is two that the thief did not get, and one more to go', 4.5); }
  /** Where on the sand this one will come down: on the side towards the sea, never far from the pole, and not where she already stands. */
  #aim() { const H = this.level.heightAt, p = this.cat.pos; for (let i = 0; i < 30; i++) { const a = Math.atan2(this.sea.x, this.sea.z) + rnd(-1.9, 1.9), d = rnd(3, 8.5), x = POLE.x + Math.sin(a) * d, z = POLE.z + Math.cos(a) * d; this.land.set(x, H(x, z) + 0.02, z); if (Math.hypot(x - p.x, z - p.z) > 3 && !this.level.physics.ground(x, z, 1e4).col) break; } this.drop = new V(this.land.x + this.sea.x * 4.5, this.land.y + 11, this.land.z + this.sea.z * 4.5); }
  #fall(dt, p) {
    const f = this.fish, g = f.group, S = this.shade, F = this.frigate, L = this.level, d = Math.hypot(p.pos.x - this.land.x, p.pos.z - this.land.z);
    if (this.fishAt === 'air') { const u = (this.air = Math.min(1, this.air + dt / FALL)); g.position.lerpVectors(this.from, this.land, u); g.position.y = lerp(this.from.y, this.land.y, u * u); g.rotation.set(u * 7, u * 3, 0, 'YXZ'); S.material.opacity = 0.10 + 0.32 * u; S.scale.setScalar(1.9 - u); const high = g.position.y - p.pos.y; if (d < 0.95 && high < 1.0 && high > -0.3 && !p.model.held) return this.#caught(p, true); if (u >= 1) { this.fishAt = 'sand'; this.lie = 0; L.game.audio.thud(); L.prints.dent(this.land.x, this.land.z, 0.2, 0.2, 0, 0.9); this.game.particles.dust(this.land, 8, [0.8, 0.74, 0.62]); this.state = 'grab'; this.t = 9; } }
    else if (this.fishAt === 'sand') { this.lie += dt; const k = Math.max(0, Math.sin(this.lie * 13)) * Math.exp(-this.lie * 0.7); g.position.copy(this.land); g.position.y += 0.03 + k * 0.10; g.rotation.set(0, 1 + this.lie * 0.6, Math.PI / 2 + Math.sin(this.lie * 13) * 0.3, 'YXZ'); S.material.opacity = 0.3; S.scale.setScalar(0.7); if (d < 0.75 && !p.host && !p.model.held && p.pos.y - this.land.y < 0.8) { this.state = 'back'; this.t = 20; return this.#caught(p, false); } }
    // The black one comes for what lies there, and does not even land
    if (this.state === 'grab') { const O = this.osprey; tmp2.copy(this.nest); O.pose(dt, { fly: O.pos.distanceTo(this.nest) < 1.4 ? 0.25 : 1, beat: 1 }); this.#fly(O, tmp2, 7.5, dt, { k: 2.4 }); if (this.fishAt === 'sand') { tmp.copy(this.land).setY(this.land.y + (this.lie < 0.9 ? 6 : 0.25)); F.pose(dt, { beat: 1, open: 1 }); this.#fly(F, tmp, 12, dt, { k: 3 }); if (F.pos.distanceTo(tmp.copy(this.land).setY(this.land.y + 0.25)) < 0.8 || this.t < 0) { this.fishAt = 'gone'; S.visible = false; F.v.y = 4; this.away = 5; this.game.hud.hint('Too late, it is a very quick thief', 3); } } else this.fishAt === 'gone' || (this.state = 'back'); }
    if (this.fishAt === 'gone') { g.position.copy(F.pos).setY(F.pos.y - 0.02); g.position.x += Math.sin(F.yaw) * 0.5; g.position.z += Math.cos(F.yaw) * 0.5; g.rotation.set(0, F.yaw + 1.57, 0, 'YXZ'); tmp.set(this.nest.x + this.sea.x * 40, this.nest.y + 14, this.nest.z + this.sea.z * 40); if (this.state === 'grab') { F.pose(dt, { beat: 1, open: 0.2 }); this.#fly(F, tmp, 11, dt); } if ((this.away -= dt) < 0) { g.visible = false; this.fishAt = 'none'; this.state = 'back'; this.t = 20; } }
    // She puts it down, and the one who has caught it comes and gets it
    if (this.hold > 0 && (this.hold -= dt) <= 0) { g.getWorldPosition(tmp2); if (p.model.held === g) p.model.carry(null); g.scale.setScalar(1); L.scene.add(g); this.from.copy(tmp2); const x = p.pos.x + Math.sin(p.yaw) * 0.75, z = p.pos.z + Math.cos(p.yaw) * 0.75; this.land.set(x, L.physics.ground(x, z, p.pos.y + 0.4).y + 0.04, z); this.lie = 0; this.fishAt = 'given'; this.wait = 12; }
    if (this.fishAt === 'given') { this.lie += dt; const O = this.osprey, u = clamp(this.lie / 0.3), k = u < 1 ? 0 : Math.max(0, Math.sin(this.lie * 13)); g.position.lerpVectors(this.from, this.land, u * u); g.position.y += k * 0.06; g.rotation.set(0, p.yaw + 1.2 * u, Math.PI / 2 + Math.sin(this.lie * 13) * 0.25, 'YXZ'); if (this.state === 'nest') { this.state = 'fetch'; this.#cry(3); } if ((this.wait -= dt) < 0 || (this.state === 'fetch' && O.pos.distanceTo(tmp.copy(this.land).setY(this.land.y + 0.35)) < 0.55)) { this.fishAt = 'feet'; this.state = 'back'; this.t = 14; O.v.y = Math.max(O.v.y, 3.2); this.game.audio.rustle(0.2); this.game.particles.dust(this.land, 8, [0.8, 0.74, 0.62]); } }
    if (this.fishAt === 'feet') { const O = this.osprey, c = Math.cos(O.yaw), q = Math.sin(O.yaw); g.position.set(O.pos.x + q * 0.06, O.pos.y - 0.10, O.pos.z + c * 0.06); g.rotation.set(0, O.yaw, 0, 'YXZ'); if (this.state === 'nest') { g.visible = false; this.fishAt = 'none'; this.#home(); } }
  }
  #caught(p, flying) {
    const g = this.fish.group; this.shade.visible = false; this.fishAt = 'mouth'; this.hold = 1.6; g.rotation.set(0, 0, 0); p.model.carry(g); g.rotation.set(0, Math.PI / 2, 0.1); g.position.z += 0.02; g.scale.setScalar(0.8); this.n++; p.happy = 2; this.game.audio.trill(); this.game.audio.gain(this.n); if (this.done) return;
    this.earn(flying ? 3 : 2, flying ? ['Out of the air', 'Right on the nose', 'Never touched the sand'][(this.n - 1) % 3] : 'Before the thief', p.pos);
  }
}
