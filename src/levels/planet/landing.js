import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';
import { CameraRig } from '../../entities/player.js';
import { fetchModels, eye } from '../space/model.js';
import { SEAT, Tern } from '../space/tern.js';
import { Hatch } from './hatch.js';
import { Toy } from '../toy.js';
import { R, heightTo } from './ball.js';

// Tern 2 on the small world: how she comes down with the cat on board, how she stands there, and how she takes her up again. The other half of it is levels/space/world.js.

const V = THREE.Vector3, v = new V(), w = new V(), u = new V(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), O = new V(), Y = new V(0, 1, 0);
const DOWN = 7.2, OUT = 0.75, BLEND = 1.7, UP = 4.6;
/** The hatch, on the boat, the place behind it where she stands, and the one on the ground in front of it */
const HATCH = new V(-1.1, 0.05, -0.55), SILL = new V(-0.66, -0.44, -0.55), FOOT = new V(-2.7, 0, -0.2);

export class Landing extends Toy {
  constructor(level, make) {
    super(level, 'tern'); const P = level.parked; this.home = P; P.updateMatrix(); this.tern = new Tern({ make, scene: P }); this.tern.glow.value = 0.32; for (const a of this.tern.arms) a.high = true; this.hatch = new Hatch(this.tern); const g = (this.boat = this.tern.group); g.remove(this.tern.warm, this.tern.head, this.tern.head.target); level.things.kinds.shuttle.hidden = true; this.t = 0; this.mode = 'still'; this.free = false;
    // Where she gets out, and where one watches from: places on the ball
    const ground = (l, high) => { const p = l.clone().applyMatrix4(P.matrix).normalize(); return p.multiplyScalar(R + heightTo(p.x, p.y, p.z) + high); }; this.foot = ground(FOOT, 0); this.stands = [[-6.8, 6.2], [6.8, 6.2], [-6.8, -7], [6.8, -7]].map(([x, z]) => ground(new V(x, 0, z), 1.5)); this.stand = this.stands[0]; this.top = P.position.clone().addScaledVector(v.copy(P.position).normalize(), 1.4); this.#fly(1);
  }
  /** k: 0 up in the air, 1 on the ground */
  #fly(k) { const e = 1 - k, g = this.boat; g.position.set(0, 58 * e ** 1.9 + 1.2 * e, -120 * e ** 1.35); g.rotation.set(-0.16 * smooth(0.45, 0.8, k) * smooth(1, 0.86, k) + 0.32 * smooth(0.7, 0.1, k), 0.5 * e * e, 0.22 * Math.sin(e * 5) * e); }
  /** The same, upwards */
  #leave(k) { const g = this.boat; g.position.set(0, 1.6 * smooth(0, 0.35, k) + 66 * k ** 2.7, 120 * k ** 3.1); g.rotation.set(-0.42 * smooth(0.12, 0.6, k), -0.35 * k * k, 0.12 * Math.sin(k * 6) * (1 - k)); }
  /** A place on the boat, on the ball */
  #on(l, out) { return out.copy(l).applyQuaternion(this.boat.quaternion).add(this.boat.position).applyMatrix4(this.home.matrix); }
  /** Which way her nose points, for somebody who stands in the cat's world */
  #yaw() { const F = this.level.frame; this.#on(new V(0, 0, 3), v); this.#on(O, w); F.here(v, v); F.here(w, w); return Math.atan2(v.x - w.x, v.z - w.z); }

  /** She has come from up there */
  arrive() { this.mode = 'down'; this.t = 0; this.#fly(0); this.#watch(1); }
  /** The view belongs to this scene, and is handed back slowly. `k`: how much of it */
  #watch(k) { const rig = this.game.rig, cam = this.game.camera, L = this.level; this.hold = k; if (rig.seen) return; rig.seen = true; this.look = null; rig.update = (...a) => { CameraRig.prototype.update.apply(rig, a); if (this.hold <= 0) { delete rig.update; rig.seen = false; return; } const F = L.frame, h = smooth(0, 1, this.hold); this.#on(O, v); F.here(v, v); v.y += 0.4; (this.look ||= v.clone()).lerp(v, 1 - Math.exp(-7 * a[0])); F.here(this.stand, w); w.y = Math.max(w.y, L.heightAt(w.x, w.z) + 0.7); M.lookAt(w, this.look, Y); q.setFromRotationMatrix(M); cam.position.lerp(w, h); cam.quaternion.slerp(q, h); }; }
  markers() { return this.mode === 'still' ? [this.level.lead(this.top, 'Tern 2')] : []; }
  target(p) { if (p.host || this.mode !== 'still') return null; const at = this.level.frame.here(this.#on(HATCH, v), new V()); return p.pos.distanceTo(at) < 3.1 ? { pos: at, label: 'Climb in and fly up', range: 3.1, act: () => this.away() } : null; }
  away() { const p = this.cat, G = this.game; this.level.story.matti.boards(); this.mode = 'in'; this.t = 0; this.from = this.level.frame.ball(p.pos.x, p.pos.y, p.pos.z, new V()); p.attach(this); { const c = this.level.frame.ball(G.camera.position.x, G.camera.position.y, G.camera.position.z, new V()); this.stand = this.stands.reduce((a, b) => (a.distanceTo(c) < b.distanceTo(c) ? a : b)); } this.#watch(0.001); }

  control(dt, p) {
    const F = this.level.frame, G = this.game, A = G.audio; this.t += dt; const t = this.t; p.vel.set(0, 0, 0); p.speed = p.hostSpeed = 0; p.pose = 'sit'; const seat = () => { this.#on(v.copy(SEAT), u); F.here(u, p.pos); p.yaw = this.#yaw(); p.model.group.rotation.x = this.boat.rotation.x; };
    if (this.mode === 'down') {
      const k = clamp(t / DOWN, 0, 1), e = 1 - (1 - k) ** 2; this.#fly(e); this.#blow(dt, 0.35 + 0.65 * smooth(0.4, 0.9, k), this.boat.position.y); seat(); if (k >= 1 && !this.stood) { this.stood = true; A.whump(0.5); A.land(0.9); G.rig.shake = 0.12; this.#on(O, u); F.here(u, u); u.y -= 1.1; G.particles.dust(u, 26, this.level.dust); }
      if (t > DOWN + 0.35 && !this.hatch.want) { this.hatch.want = 1; A.whump(0.22); } if (t > DOWN + 1.15) { this.mode = 'out'; this.t = 0; this.#on(SILL, (this.from = new V())); A.jump(); } return true;
    }
    if (this.mode === 'out') { /* down from the hatch, and the view comes round behind her */
      const k = clamp(t / OUT, 0, 1); u.lerpVectors(this.from, this.foot, k); F.here(u, p.pos); p.pos.y += Math.sin(k * Math.PI) * 0.55; F.here(this.foot, v); this.#on(O, w); F.here(w, w); p.yaw = Math.atan2(v.x - w.x, v.z - w.z); p.pose = 'rise'; p.model.group.rotation.x = 0;
      if (k >= 1) { A.land(0.4); G.rig.snap(p); /* the view only comes closer, and does not swing around her */ F.here(this.stand, v); G.rig.yaw = Math.atan2(v.x - p.pos.x, v.z - p.pos.z); G.rig.pitch = 0.2; this.mode = 'back'; this.t = 0; p.peak = p.pos.y; return false; } return true;
    }
    if (this.mode === 'in') { const k = clamp((t - 0.45) / 0.7, 0, 1); if (!this.hatch.want) { this.hatch.want = 1; A.whump(0.22); } if (k > 0 && !this.sprung) { this.sprung = true; A.jump(); } this.#on(SILL, w); u.lerpVectors(this.from, w, k); F.here(u, p.pos); p.pos.y += Math.sin(k * Math.PI) * 0.6; F.here(w, w); p.yaw = Math.atan2(w.x - p.pos.x, w.z - p.pos.z) || p.yaw; p.pose = k > 0 ? 'rise' : 'stand'; this.hold = Math.max(0.001, k * 0.6); if (k >= 1) { this.mode = 'up'; this.t = 0; this.sprung = false; this.hatch.want = 0; A.whump(0.25); } return true; }
    if (this.mode === 'up') { const k = clamp((t - 0.7) / UP, 0, 1); this.#leave(k); this.hold = damp(this.hold, 1, 3, dt); this.#blow(dt, smooth(0, 0.6, t) * (1 - k * 0.6), this.boat.position.y); seat(); if (k > 0.72 && !this.dark) { this.dark = true; G.hud.fade(true, '#0a0c12'); } if (k >= 1 && !this.gone) { this.gone = true; try { sessionStorage.setItem('catexplorer.by', 'planet'); } catch { /* then she begins beside the ship */ } G.go('space'); } return true; }
    return false;
  }
  released(p) { p.model.group.rotation.x = 0; }
  /** The jets: dust, as long as the ground is near. No sound: engines are only heard on the ship */
  #blow(dt, k, high) { const G = this.game; if (high < 7 && k > 0.1 && (this.puff = (this.puff || 0) - dt) <= 0) { this.puff = 0.07; const s = this.t * 9; this.#on(O, u); this.level.frame.here(u, u); u.x += Math.sin(s) * 1.5; u.z += Math.cos(s * 1.3) * 2; u.y = this.level.heightAt(u.x, u.z) + 0.1; if (u.y > 0) G.particles.dust(u, 3, this.level.dust); } }
  update(dt) {
    const p = this.cat, G = this.game; if (this.mode === 'down' && this.t === 0 && p.host !== this) { if (G.state !== 'play') return; p.attach(this); } if (this.mode === 'back') { this.t += dt; if (this.t > 0.7) this.hatch.want = 0; this.hold = 1 - this.t / BLEND; if (this.t >= BLEND) this.mode = 'still'; } this.hatch.update(dt); this.tern.update(dt);
  }
}
/** Did she come from outside, just now? */
export function came() { try { const by = sessionStorage.getItem('catexplorer.by'); sessionStorage.removeItem('catexplorer.by'); return by === 'tern'; } catch { return false; } }
export { eye, fetchModels };
