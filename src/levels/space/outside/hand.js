import * as THREE from 'three';
import { clamp, damp, smooth } from '../../../core/util.js';

// What she does with a paw while she floats in the bubble: she turns to it, drifts closer, and what she hits pushes her back a little.

const V = THREE.Vector3, UP = new V(0, 1, 0), v = new V(), w = new V(), n = new V(), M = new THREE.Matrix4(), q = new THREE.Quaternion();
export const STILL = { move: { x: 0, y: 0 }, is: () => false, hit: () => false };
/** Which way she looks: at a place in the world */
export function face(B, pos, dt, speed = 9) { n.copy(pos).sub(B.c).normalize(); v.crossVectors(UP, n); if (v.lengthSq() < 1e-4) return; v.normalize(); w.crossVectors(n, v); q.setFromRotationMatrix(M.makeBasis(v, w, n)); const k = 1 - Math.exp(-speed * dt); B.aim.slerp(q, k); B.Q.slerp(q, k); }
/** The view comes round to what matters, unless somebody is turning it. `pos`: a place in the world, `speed`: how quickly */
export function look(game, B, pos, dt, speed = 2, most = 1.1) { const rig = game.rig; if (B.idle < 0.5) return; n.copy(pos).sub(B.c); const k = 1 - Math.exp(-speed * dt), yaw = Math.atan2(-n.x, -n.z), pitch = -Math.atan2(n.y, Math.hypot(n.x, n.z)); rig.yaw += Math.atan2(Math.sin(yaw - rig.yaw), Math.cos(yaw - rig.yaw)) * k; rig.pitch += (clamp(pitch, -most, most) - rig.pitch) * k; }
/** One paw at `pos`. `then()` when it hits. `o.long`: for how long a click too many does nothing, `o.push`: how hard it sends her back, `o.view`: false leaves the camera alone, a place turns it there instead, `o.each()`: with every picture */
export function paw(game, walk, pos, then, o = {}) {
  const B = walk.float, p = game.player; let t = 0, done = 0; walk.does = (dt) => {
    t += dt; B.steer(dt, STILL); face(B, pos, dt); if (o.view !== false) look(game, B, o.view || pos, dt, 3); o.each?.(); v.copy(pos).sub(B.c); const l = v.length(), near = (o.near ?? 0.12) + B.size; v.divideScalar(l || 1); if (t < 0.34) B.v.lerp(w.copy(v).multiplyScalar(clamp((l - near) * 5, 0, 2.6)), 1 - Math.exp(-9 * dt)); if (!(done & 1) && t > 0.16) { done |= 1; p.swat(); }
    if (!(done & 2) && t > 0.36) { done |= 2; v.copy(pos).sub(B.c).normalize(); B.v.addScaledVector(v, -(o.push ?? 0.7)); B.jolt = 1; then(); } return t < (typeof o.long === 'function' ? o.long() : o.long ?? 0.7);
  };
}
/** For what takes over the controls for a while: does she want to end it? A key ends it at once, a click with the next picture, otherwise the same click would send her back into the shuttle. `me`: something of its own that remembers it, `from`: not before that */
export function ends(me, input, t, from = 1) { if (me.out) return true; const m = input.move; if (t > from && input.hit('act')) { me.out = true; return false; } return t > from && Math.hypot(m.x, m.y) > 0.3; }
/** She lies down out here. `o.pos`: the ground under her, `o.q`: how it lies (z is where she looks), `o.view`: what there is to see from there, `o.near`: how close the camera comes, `o.off`: toward there she drifts away again, `o.beds`: where whoever is with her lies down, if there's no room right beside her (as in `NAP`, see company.js). Any key of hers or a click ends it */
export function rest(game, walk, o) {
  const B = walk.float, p = game.player, from = B.c.clone(), q0 = B.Q.clone(), at = new V(0, 0.34, 0.03).applyQuaternion(o.q).add(o.pos), O = walk.level.around, end = {}; let t = 0; O.beds = o.beds || null; walk.does = (dt, me, input) => {
    t += dt; if (ends(end, input, t, 1.2) || (t > 1.2 && (input.is('jump') || input.is('stalk')))) { O.up(); B.v.copy(o.off).sub(B.c).normalize().multiplyScalar(0.9); return false; }
    const k = smooth(0, 1.5, t), more = Math.max(0, (B.wide || 0) - 0.66); /* with friends in there the bubble is larger, and she lies a little below its middle, always equally far, otherwise its skin lifts them off the ground */ if (B.seat) { v.set(0, 1, 0).applyQuaternion(o.q); B.seat.addScaledVector(v, (-Math.min(more * 0.6, 0.22) - B.seat.dot(v)) * k); } B.t += dt; B.c.lerpVectors(from, w.copy(at).sub(B.seat || v.set(0, 0, 0)), k); if (B.long) B.long = damp(B.long, 0, 3, dt); q.slerpQuaternions(q0, o.q, k); B.Q.copy(q); B.aim.copy(q); B.v.set(0, 0, 0); B.speed = 0; B.legs = damp(B.legs, 0, 4, dt); B.size = damp(B.size, Math.max(0.645, (B.wide || 0) * 0.97), 3, dt); B.pose = t < 1.2 ? 'float' : t < 2.1 ? 'stand' : t < 5.5 ? 'loaf' : 'sleep'; p.happy = t > 3 ? 1 : 0; p.model.purr = damp(p.model.purr || 0, t > 3 ? 1 : 0, 1.6, dt); O.lies = true; if (o.near) O.near(o.near + more * 1.2); O.show(p.pos, 0.16 + Math.min(0.4, more * 1.1)); if (o.view) look(game, B, o.view, dt, 1.4); if (t > 4 && !o.told) { o.told = true; o.then?.(); } return true;
  };
}
