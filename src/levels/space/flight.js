import * as THREE from 'three';
import { clamp, damp, smooth, wrapAngle } from '../../core/util.js';
import { EYE, OUT, SEAT } from './tern.js';
import { far } from './hull.js';
import { PLACE } from './world.js';

// How the shuttle is flown. She stops by herself when nobody steers, she gets slower the nearer something is, and nothing can break. The mouse turns her, W A S D, Space and C push her, Shift pushes harder, the wheel changes between the seat and a view from outside.

const V = THREE.Vector3, v = new V(), n = new V(), away = new V(), HALF = new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), Math.PI), E = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), look = new THREE.Quaternion();
const R = 1.55, NEAR = [0, 1.35, -1.35]; // the boat is as wide as three balls, one behind the other

export class Flight {
  constructor(level) { this.level = level; this.game = level.game; this.vel = new V(); this.pos = new V(); this.yaw = this.pitch = this.roll = 0; this.toYaw = this.toPitch = 0; this.out = this.want = 0; this.push = new V(); this.jolt = 0; this.eye = new V(); this.room = 50; }
  put(at, yaw, pitch = 0) { this.pos.copy(at); this.yaw = this.toYaw = yaw; this.pitch = this.toPitch = pitch; this.vel.set(0, 0, 0); this.#pose(); this.fresh = true; }
  /** Far away from the ship there is always a way back, with one key (rush.js) */
  get exit() { return this.level.rush?.lost ? ['B', 'Fly back to the Kittiwake'] : []; }
  get offers() { return !!this.level.rush?.lost; }
  get clicks() { return this.level.beam.label; }
  control(dt, p, input, mv) {
    const set = this.game.settings, L = this.level, T = L.tern; if (this.held) { this.held(dt, input); } else {
      this.toYaw -= input.lookX * 0.0019 * set.sens; this.toPitch = clamp(this.toPitch + input.lookY * 0.0016 * set.sens * (set.invert ? -1 : 1), -1.35, 1.35); if (input.zoom) this.want = input.zoom > 0 ? 1 : 0;
      this.yaw += clamp(wrapAngle(this.toYaw - this.yaw) * 4.2, -1.5, 1.5) * dt; this.pitch += clamp((this.toPitch - this.pitch) * 4.2, -1.3, 1.3) * dt; const m = input.move; this.push.set(-m.x, (input.is('jump') ? 1 : 0) - (input.is('stalk') ? 1 : 0), m.y); if (this.push.lengthSq() > 1) this.push.normalize();
      // The nearer something is, the slower: that is what makes it easy to stop in front of it
      const free = Math.max(0, this.room - 130), top = Math.min((input.is('sprint') ? 70 : 24) + free * (input.is('sprint') ? 0.42 : 0.10), (input.is('sprint') ? 7 : 3.2) + Math.max(0, this.room - 1) * (input.is('sprint') ? 0.62 : 0.34)) * (L.beam.has ? 0.7 : 1); v.copy(this.push).multiplyScalar(top).applyQuaternion(T.group.quaternion); const k = this.push.lengthSq() > 0.01 ? 1.5 : 1.15 + 1.2 * smooth(8, 1, this.room); this.vel.x = damp(this.vel.x, v.x, k, dt); this.vel.y = damp(this.vel.y, v.y, k, dt); this.vel.z = damp(this.vel.z, v.z, k, dt); }
    this.pos.addScaledVector(this.vel, dt); if (!this.level.rush.on) { this.#touch(dt); this.#edge(dt); } this.roll = damp(this.roll, clamp(-wrapAngle(this.toYaw - this.yaw) * 0.35 + this.push.x * -0.05, -0.22, 0.22), 3, dt); this.#pose();
    p.pos.copy(T.world(SEAT, v)); p.yaw = this.yaw; p.pose = 'sit'; p.hostSpeed = 0; const g = p.model.group; g.rotation.x = this.pitch; g.rotation.z = this.roll; g.visible = true; if (!this.held && input.hit('act')) L.beam.click(p); return true;
  }
  #pose() { const g = this.level.tern.group; g.position.copy(this.pos); g.rotation.set(this.pitch, this.yaw, this.roll); g.updateMatrixWorld(true); }
  /** Something is in the way: she is pushed back gently, and one hears it */
  #touch(dt) {
    let room = 1e9; const T = this.level.tern.group; for (const z of NEAR) { v.set(0, 0, z).applyQuaternion(T.quaternion).add(this.pos); for (const f of [far, ...this.level.solids]) { const d = f(v, n); room = Math.min(room, d); if (d < R) { this.pos.addScaledVector(n, R - d); const into = this.vel.dot(n); if (into < 0) { this.vel.addScaledVector(n, -into * 1.25); if (into < -0.8 && this.jolt <= 0) { this.jolt = 0.5; this.game.audio.whump(clamp(-into / 6, 0.15, 0.7)); this.game.rig.shake = 0.12; } } } } }
    this.jolt -= dt; this.room = damp(this.room, room, room < this.room ? 12 : 3, dt);
  }
  /** She does not go further out than there is something to find: around the ship, or around the small world. In between there is nothing, and that way she flies by herself (rush.js) */
  #edge(dt) { const L = this.level, by = L.world.high < 3000, far = by ? 1400 : L.wide; away.subVectors(by ? PLACE : L.middle, this.pos); const d = away.length(); if (d < far) return; away.normalize(); const out = -this.vel.dot(away), may = Math.max(-3, (far + 25 - d) * 0.8); if (out > may) this.vel.addScaledVector(away, out - may); if (d > far + 12 && this.push.lengthSq() > 0.01 && (!this.told || L.time - this.told > 12)) { this.told = L.time; this.game.hud.hint(by ? 'That\u2019s far enough. Press B to fly back to the ship' : !L.world.open ? 'Tern 2 can\u2019t fly any farther out without the ship\u2019s beacon' : 'That\u2019s far enough. To fly to Matti\u2019s World, turn toward it and click', 5); } }
  /** Where one looks from: behind the pilot, or behind the boat */
  camera(cam, dt) {
    this.out = damp(this.out, this.want, 4.5, dt); const T = this.level.tern, u = smooth(0.02, 0.98, this.out), g = T.group; q.copy(g.quaternion); if (this.fresh) { look.copy(q); this.fresh = false; } look.slerp(q, 1 - Math.exp(-(u > 0.5 ? 5 : 14) * dt)); v.lerpVectors(EYE, this.stand ? away.fromArray(this.stand) : OUT, u).applyQuaternion(u > 0.5 ? look : q); /* from outside: not through the ship */ { let k = 1; if (u > 0.05) for (let i = 4; i <= 12; i++) if (far(n.copy(g.position).addScaledVector(v, i / 12)) < 0.7) { k = Math.max(0.3, (i - 1) / 12); break; } this.short = k < (this.short ?? 1) ? damp(this.short ?? 1, k, 10, dt) : damp(this.short ?? 1, k, 2.5, dt); v.multiplyScalar(u > 0.05 ? this.short : 1); } cam.position.copy(g.position).add(v); const s = this.game.rig.shake; if (s > 0) { this.game.rig.shake = Math.max(0, s - dt); cam.position.x += (Math.random() - 0.5) * s * 0.12; cam.position.y += (Math.random() - 0.5) * s * 0.12; }
    cam.quaternion.copy(look).multiply(HALF).multiply(q.setFromEuler(E.set(-0.09 - u * 0.05, 0, 0))); cam.fov = damp(cam.fov, 62 + 6 * smooth(10, 60, this.vel.length()) + 20 * (this.level.rush?.k || 0), 3, dt); cam.near = 0.05; cam.far = 9000; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); T.inside.visible = u < 0.35; T.outside.visible = u >= 0.35; this.game.player.model.group.visible = u < 0.35;
  }
  released() {}
}
