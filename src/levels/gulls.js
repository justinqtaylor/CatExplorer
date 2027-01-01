import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../core/util.js';
import { makeGull } from '../entities/waterbirds.js';
import { Toy } from './toy.js';

// Gulls that stand around and wait for somebody to forget something. They fly up when she comes running, circle over the water, and come back to where they were.

const V3 = THREE.Vector3, PI = Math.PI, tmp = new V3(), rnd = (a, b) => a + (b - a) * Math.random();

export class Gulls extends Toy {
  /** spots: [{ at: V3, r: which flock, kind, stays: it stands on a post }]. note: what their flock is called in the notes. ground: (x, z, gull) => how high it stands there. out: which way they fly off over the water, [x, z] */
  constructor(level, spots, { note = 'gl_', ground = level.heightAt, sea = 0, out = [0, -14] } = {}) {
    super(level, 'gulls'); Object.assign(this, { mark: note, ground, sea, out }); this.list = spots.map(({ at, r, kind, stays }) => { const g = makeGull(kind); g.group.scale.setScalar(kind === 'black' ? 1.55 : kind ? rnd(1.26, 1.36) : 1.05); g.group.rotation.order = 'YXZ'; level.scene.add(g.group); return { g, r, stays, kind, home: at, pos: at.clone(), yaw: rnd(-PI, PI), t: rnd(0, 5), s: {}, air: 0, v: new V3() }; });
  }
  #cry(o) { const d = o.pos.distanceTo(this.cat.pos), k = 0.035 * smooth(70, 6, d), A = this.game.audio; if (k < 0.002) return; o.cry = 1; for (let i = 0; i < 4; i++) A.tone({ f: 880 - i * 30, f1: 1150 - i * 50, t: 0.16, g: k, a: 0.03, type: 'sawtooth', delay: i * 0.24, wet: 1, bus: A.air }); }
  update(dt) {
    const p = this.cat, G = this.game; for (const o of this.list) {
      const d = o.pos.distanceTo(p.pos); if (d > 260) continue; o.t -= dt; o.cry = Math.max(0, (o.cry || 0) - dt * 0.8);
      if (!o.air) {
        if (d < (p.speed > 5 ? 3.6 : p.stalking ? 1.2 : 2.1) && !p.host) { o.air = 1; o.a = Math.atan2(o.pos.x - p.pos.x, o.pos.z - p.pos.z); o.t = rnd(7, 12); o.v.set(Math.sin(o.a) * 2, 3.4, Math.cos(o.a) * 2); G.audio.hiss({ f0: 500, f1: 1000, t: 0.3, g: 0.05, q: 0.8 }); this.#cry(o); if (this.list.filter((q) => q.air && q.r === o.r).length === 1 && !G.noted(this.mark + o.r)) { G.note(this.mark + o.r); G.treat(1, 'Gulls', o.pos); } continue; }
        if (o.t < 0) { const r = Math.random(); o.t = rnd(2, 7); o.s = r < 0.35 ? { yaw: rnd(-1.2, 1.2) } : r < 0.6 && !o.stays ? { walk: 1 } : r < 0.68 ? { cry: 1 } : {}; if (o.s.walk) { o.t = rnd(1, 2.4); o.goal = o.pos.distanceTo(o.home) > 3.5 ? Math.atan2(o.home.x - o.pos.x, o.home.z - o.pos.z) : rnd(-PI, PI); } if (o.s.cry) { o.t = 1.4; this.#cry(o); } }
        if (o.s.walk) { o.yaw = dampAngle(o.yaw, o.goal, 3, dt); o.pos.x += Math.sin(o.yaw) * 0.55 * dt; o.pos.z += Math.cos(o.yaw) * 0.55 * dt; } if (!o.stays) o.pos.y = this.ground(o.pos.x, o.pos.z, o); o.g.group.position.copy(o.pos); o.g.group.rotation.set(0, o.yaw, 0); if (d < 90) o.g.pose(dt, { walk: o.s.walk || 0, yaw: d < 6 ? clamp(wrapAngle(Math.atan2(p.pos.x - o.pos.x, p.pos.z - o.pos.z) - o.yaw), -1.4, 1.4) : o.s.yaw || 0, cry: o.cry > 0.2 ? 1 : 0 }); continue;
      }
      const back = o.t < 0; o.a += dt * 0.4; if (back) tmp.copy(o.home).setY(o.home.y + Math.min(6, o.pos.distanceTo(o.home) * 0.2)); else tmp.set(o.home.x + this.out[0] + Math.sin(o.a) * 22, this.sea + 9 + Math.sin(o.t) * 2, o.home.z + this.out[1] + Math.cos(o.a) * 16); const to = back ? o.pos.distanceTo(o.home) : 20; tmp.sub(o.pos); const l = tmp.length() || 1; tmp.multiplyScalar(Math.min(8.5, back ? to * 1.3 + 0.6 : 8.5) / l); o.v.lerp(tmp, 1 - Math.exp(-(back && to < 4 ? 5 : 1.8) * dt)); o.pos.addScaledVector(o.v, dt); o.pos.y = Math.max(o.pos.y, o.stays ? o.home.y - 1 : this.ground(o.pos.x, o.pos.z, o)); const w = o.yaw; if (Math.hypot(o.v.x, o.v.z) > 0.6) o.yaw = dampAngle(o.yaw, Math.atan2(o.v.x, o.v.z), 4, dt); o.bank = damp(o.bank || 0, clamp(-wrapAngle(o.yaw - w) / Math.max(dt, 1e-3) * 0.5, -0.7, 0.7), 4, dt); o.g.group.position.copy(o.pos); o.g.group.rotation.set(-o.v.y * 0.05, o.yaw, o.bank); o.g.pose(dt, { wings: 1, fast: back || o.v.y > 0.6 || Math.sin(o.t * 1.3) > 0.3 ? 9 : 0.9, legs: back && to < 1.5 ? 0 : 1 });
      if (back && to < 0.2) { if (p.pos.distanceTo(o.home) < 3) { o.t = 6; continue; } o.air = 0; o.pos.copy(o.home); o.v.set(0, 0, 0); o.t = rnd(1, 3); o.s = {}; }
    }
  }
}
