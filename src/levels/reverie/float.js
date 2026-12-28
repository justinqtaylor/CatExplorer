import * as THREE from 'three';
import { clamp, damp, smooth } from '../../core/util.js';

// She floats, and turns slowly. W A S D paddle her along, the way the camera looks; the mouse looks around, the wheel goes nearer or further. It takes over like a toy does (`control`, see entities/player.js).

const V = THREE.Vector3, Q4 = THREE.Quaternion, UP = new V(0, 1, 0), a = new V(), b = new V(), f = new V(), u = new V(), q = new Q4(), M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ');
/** How high above her paws the middle of her is */
export const HIGH = 0.36;

export class Float {
  constructor(level) {
    this.level = level; this.game = level.game; this.c = new V(0, HIGH, 0); this.v = new V(0, -0.12, 0); this.Q = new Q4(); this.head = 0; this.nod = 0; this.t = 0; this.legs = 0; this.exit = ['Space', 'Skip']; this.yaw = 0.9; this.pitch = 0.1; this.toYaw = this.yaw; this.toPitch = this.pitch; this.dist = 3.1; this.want = 2.7; this.idle = 9; this.fall = 0; this.lift = -0.14; this.eye = new V(); this.aim = new V(); this.fresh = true;
  }
  /** The way the camera looks, and what is to the right of it */
  look(out) { return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)); }
  control(dt, p, input) {
    const L = this.level, m = input.move, s = this.game.settings; this.t += dt; if (input.hit('jump')) L.skip(); if (input.hit('act')) L.click(p); const to = L.pull;
    this.idle = Math.abs(input.lookX) + Math.abs(input.lookY) > 0 ? 0 : this.idle + dt; if (!to) { this.toYaw -= input.lookX * 0.0021 * s.sens; this.toPitch = clamp(this.toPitch + input.lookY * 0.0018 * s.sens * (s.invert ? -1 : 1), -1.3, 1.3); this.want = clamp(this.want + input.zoom * 0.25, 1.4, 5); }
    // Paddling: slow, and she glides on for a while
    this.look(f); a.copy(f).multiplyScalar(m.y); a.x += Math.cos(this.yaw) * m.x; a.z -= Math.sin(this.yaw) * m.x; if (input.is('stalk')) a.y -= 1; const want = to ? 0 : Math.min(1, a.length()); if (want > 0.05) { a.normalize(); const now = this.v.dot(a), top = input.is('sprint') ? 1.7 : 1.15; if (now < top) this.v.addScaledVector(a, Math.min(1.5 * dt, top - now) * want); }
    this.v.multiplyScalar(Math.exp(-dt * (want > 0.05 ? 0.35 : 0.42))); this.v.y += Math.sin(this.t * 0.5) * 0.012 * dt * 8; this.legs = damp(this.legs, want > 0.05 ? 1 : 0, want > 0.05 ? 4 : 1.6, dt); if (to) this.v.lerp(b.copy(L.void.way).multiplyScalar(L.calm ? 0.5 : 0.3 + this.fall * 7), 1 - Math.exp(-dt * 1.6)); this.c.addScaledVector(this.v, dt);
    // Left to herself she turns round herself, all of her, and never the same way for long. When she paddles she looks where she is going, and when it pulls she cannot help looking there
    const lazy = (1 - this.legs) * (to ? 0 : 1); this.head += dt * (0.17 + Math.sin(this.t * 0.11) * 0.05) * lazy; E.set(Math.sin(this.t * 0.23 + 0.6) * 0.42 + Math.sin(this.t * 0.13) * 0.2, this.head, Math.sin(this.t * 0.19 + 2) * 0.36 + Math.sin(this.t * 0.09 + 1) * 0.16); q.setFromEuler(E);
    if (this.at && (this.atT -= dt) < 0) this.at = null; const at0 = want > 0.05 || to ? null : this.at; /* she turns to what she has touched */ if (want > 0.05 || to || at0) { f.copy(to ? L.void.way : at0 ? b.copy(at0).sub(this.c).normalize() : a); u.copy(UP).addScaledVector(f, -f.y); if (u.lengthSq() < 0.05) u.set(0, 1, 0).applyQuaternion(this.Q); u.normalize(); b.crossVectors(u, f).normalize(); u.crossVectors(f, b); M.makeBasis(b, u, f); q.setFromRotationMatrix(M); if (to) q.multiply(new Q4().setFromEuler(E.set(Math.sin(this.t * 0.7) * 0.1, 0, Math.sin(this.t * 0.5) * 0.22 + this.fall * this.fall * (L.calm ? 0 : 1.4)))); b.set(0, 0, 1).applyQuaternion(this.Q); this.head = Math.atan2(b.x, b.z); }
    this.Q.slerp(q, 1 - Math.exp(-dt * (want > 0.05 || at0 ? 1.7 : to ? 1.1 : 0.7)));
    // Her head goes to whatever is near, or else looks about by itself
    const k = p.model.lookT, at = to ? null : L.near(this.c); if (at) { a.copy(at).sub(this.c).applyQuaternion(q.copy(this.Q).invert()); const y = Math.atan2(a.x, a.z), n = -Math.atan2(a.y, Math.hypot(a.x, a.z)), seen = Math.abs(y) < 1.9 ? 1 : 0; k.yaw = clamp(y, -1, 1) * seen; k.pitch = clamp(n, -0.6, 0.6) * seen; } else k.yaw = k.pitch = 0;
    p.pos.copy(this.c).y -= HIGH; p.vel.copy(this.v); p.speed = 0; p.hostSpeed = 0; p.yaw = this.head; p.model.paddle = this.legs; p.pose = 'float'; return true;
  }
  released() {}
  /** After the player has put her where she is: turned round her own middle */
  settle(p) { const g = p.model.group; g.quaternion.copy(this.Q); a.set(0, HIGH, 0).applyQuaternion(this.Q); g.position.copy(this.c).sub(a); }
  /** Where one looks from. Nobody at the mouse: the view goes slowly round her */
  camera(cam, dt) {
    const L = this.level, to = L.pull; this.lift = damp(this.lift, to ? 0.15 : L.void.wantTense >= 1 ? 0.03 : -0.14, 0.7, dt); if (this.idle > 4 && !to && !L.calm) this.toYaw += dt * 0.028 * smooth(4, 8, this.idle); if (to) { /* behind her, and she goes on ahead */ const w = L.void.way, y = Math.atan2(-w.x, -w.z), n = Math.atan2(-w.y, Math.hypot(w.x, w.z)), k = smooth(0, 0.45, to); this.toYaw += Math.atan2(Math.sin(y - this.toYaw), Math.cos(y - this.toYaw)) * (1 - Math.exp(-dt * 1.5 * k)); this.toPitch = damp(this.toPitch, n + 0.16 * (1 - to), 1.5 * k, dt); }
    this.yaw = damp(this.yaw, this.toYaw, 7, dt); this.pitch = damp(this.pitch, this.toPitch, 7, dt); this.dist = damp(this.dist, to ? 2.7 + this.fall * (L.calm ? 0.5 : 4.5) : this.want, to ? 1.5 : 2.2, dt); if (this.fresh) { this.fresh = false; this.aim.copy(this.c); } this.aim.lerp(this.c, 1 - Math.exp(-dt * 6));
    this.look(f); u.crossVectors(b.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw)), f); this.eye.copy(this.aim).addScaledVector(f, -this.dist).addScaledVector(u, this.lift * this.dist * (1 - this.fall)); /* she is a little above the middle, and the words are below her. Before the way out opens she sinks below the middle, so that she has it in front of her */ cam.position.copy(this.eye); cam.quaternion.setFromEuler(E.set(-this.pitch, this.yaw, 0)); cam.fov = damp(cam.fov, 50 + (L.calm ? 0 : this.fall * 16), 2, dt); cam.near = 0.05; cam.far = 80; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
}
