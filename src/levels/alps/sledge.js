import * as THREE from 'three';
import { clamp, smooth, wrapAngle } from '../../core/util.js';
import { Kit } from '../../world/kit.js';
import { Glide } from './glide.js';
import { puff } from './toys.js';
import { sledge } from './hut.js';
import { PLACES } from './layout.js';

const V = THREE.Vector3, SEAT = 0.25, tmp = new V();

/** The hermit's sledge, at the top of the slope down to the lake. It steers a little, stops for nothing, and is back in its place once nobody is looking. */
export class Sledge extends Glide {
  exit = 'Hop off';
  constructor(level) {
    super(level, 'sledge', { wide: 0.3, tall: 0.42, drag: 0.3, steer: 1.5 }); const k = new Kit(null); sledge(k, level.hut.woods, level.M); this.group = k.finish(level.scene).group; this.group.rotation.order = 'YXZ';
    this.col = level.physics.addCylinder({ x: 0, z: 0, r: 0.3, top: 0, bottom: 0, tag: 'nocam' }); this.body = new V(); this.seat = new V(); this.#home();
  }
  get at() { return this.body || super.at; }
  #home() { const h = PLACES.sledge; this.body.set(h.x, this.level.heightAt(h.x, h.z), h.z); this.v.set(0, 0, 0); this.head = h.yaw; this.roll = 0; this.speed = 0; this.away = false; this.#settle(); }
  /** Lies still, and can be stood on. */
  #settle() { const P = this.body, H = this.level.terrain.heightAt, s = Math.sin(this.head) * 0.45, c = Math.cos(this.head) * 0.45; this.tilt = -Math.atan2(H(P.x + s, P.z + c) - H(P.x - s, P.z - c), 0.9); this.col.t0 = P.y + SEAT - 0.03; this.col.b0 = P.y - 0.3; this.level.physics.move(this.col, P.x, P.z); this.col.on = true; this.still = true; this.#show(); }
  #show() { const g = this.group; g.position.copy(this.body); g.rotation.set(this.tilt, this.head, this.roll); }
  markers() { return [{ pos: tmp.copy(this.body).setY(this.body.y + 0.4).clone(), label: 'A sledge' }]; }
  target(p) { return this.still && !(this.rest > 0) && p.pos.distanceTo(this.body) < 1.35 ? { pos: tmp.copy(this.body).setY(this.body.y + 0.3), label: 'Ride the sledge', range: 1.35, act: () => this.ride(p) } : null; }

  ride(p) { this.still = false; this.col.on = false; this.away = true; this.t = 0; this.from = p.pos.clone(); this.x0 = this.body.x; p.attach(this); p.model.group.rotation.order = 'YXZ'; this.game.audio.jump(); }
  control(dt, p, input, mv) {
    const G = this.game, before = this.t; this.t += dt; const u = smooth(0, 0.42, this.t);
    if (u >= 1) { if (before < 0.42 || !this.off0) { this.off0 = true; this.start(this.head, 4.2); G.audio.whump(0.5); G.audio.trill(); puff(G.particles, this.body, 14, 0.5, 0.35); if (!this.told) { this.told = true; G.hud.hint('A and D to steer. Space to hop off', 4); } } this.slide(dt, mv); }
    this.#show(); this.group.updateMatrixWorld(); this.group.localToWorld(this.seat.set(0, SEAT, -0.06)); if (u < 1) { p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.3; } else p.pos.copy(this.seat);
    const m = p.model.group; m.rotation.x = this.tilt * u; m.rotation.z = this.roll * u; p.yaw += wrapAngle(this.head - p.yaw) * (1 - Math.exp(-14 * dt)); p.pose = u < 1 ? 'rise' : this.speed > 7.5 || !this.on ? 'loaf' : 'sit'; p.hostSpeed = 0; p.speed = u < 1 ? 0 : this.speed; p.happy = 1; p.vel.set(this.v.x, 0, this.v.z);
    // Down one side of the lake and out at the other
    if (!this.crossed && this.x0 < PLACES.lake.x - 20 && this.body.x > PLACES.lake.x + PLACES.lake.rx * 0.72) { this.crossed = true; G.award('lake'); G.audio.gain(5); this.earn(4, 'All the way across the lake', p.pos); }
    const hop = this.t > 0.8 && input.hit('jump'); if (!(u >= 1 && this.slow > 0.45) && !hop && !this.thrown) return true;
    p.vel.set(this.v.x * 0.8, hop || this.thrown ? 6 : 2.6, this.v.z * 0.8); if (hop) { G.audio.jump(); p.vel.x += Math.cos(this.head) * 1.6; p.vel.z -= Math.sin(this.head) * 1.6; } return false;
  }
  flew(secs) { if (secs > 0.45) this.game.hud.pop(0, 'The sledge can fly', this.cat.pos); }
  struck(k) { if (k > 6) { this.thrown = true; this.game.audio.meow(0.7); this.game.hud.pop(0, 'The sledge stopped, but the cat did not', this.cat.pos); } }
  groove(P, h, speed, dt) { for (const s of [-0.17, 0.17]) this.level.trail.dent(P.x + Math.cos(h) * s, P.z - Math.sin(h) * s, 0.035, 0.12 + speed * dt * 0.6, h, 0.9); }
  released(p) {
    const m = p.model.group; m.rotation.x = m.rotation.z = 0; if (this.thrown) p.model.dusted = 0.8; this.thrown = this.off0 = false; this.rest = 1; this.t = 0; this.crossed = false; const d = this.d; if (d < 6) return; this.level.deeds.add('sledge'); this.earn(clamp(Math.round(d / 11), 1, 5), this.tally('by sledge', 7), p.pos);
  }
  update(dt) {
    const p = this.cat; this.rest -= dt; if (p.host === this || (this.still && !this.away)) return;
    // Without the cat it goes on by itself until it has had enough
    if (!this.still) { this.slide(dt); if (this.slow > 0.3) { this.v.set(0, 0, 0); this.roll = 0; this.#settle(); } else this.#show(); return; }
    const h = PLACES.sledge, cam = this.game.camera, look = cam.getWorldDirection(tmp), unseen = (a) => { const dx = a.x - cam.position.x, dz = a.z - cam.position.z, d = Math.hypot(dx, dz); return d > 14 && (d > 70 || (dx * look.x + dz * look.z) / d < 0.35); }; if (unseen(this.body) && unseen(h)) this.#home();
  }
}
